"""Jerry contre Barry - BO5 en parallèle. Sans --games, mesure sans écriture de modèle."""
import argparse, csv, importlib.util, json, os, random, sys, tempfile, time
from pathlib import Path
from contextlib import ExitStack
from collections import defaultdict, deque

root = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('jb', root/'Jerry-Barry-train-pytorch.py')
m = importlib.util.module_from_spec(spec)
sys.modules['jb'] = m
spec.loader.exec_module(m)
torch, np = m.torch, m.np
torch.set_num_threads(1)
base = m.CURRENT
archive = m.ARCHIVE
out = root/'turbo'
m.CHECKPOINTS = out/'checkpoints'
m.CURRENT = m.CHECKPOINTS/'current.pt'
m.ARCHIVE = m.CHECKPOINTS/'archive'
m.REPLAYS = out/'replays'

JS = """
let st, acts, actor;
readline.createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',line=>{
 try{
  const q=JSON.parse(line);
  let intermediate=null;
  if(q.budget) st=api.init(q.num,q.budget);
  else {
   const shop=st.stage==='shop';
   const next=shop?api.shopStep(st,acts[q.i],actor):api.transition(st,acts[q.i]);
   if(!next)throw Error('Action refusée '+JSON.stringify(acts[q.i]));
   st=shop?next:api.tick(next,actor,8);
   if(st.stage==='roundEnd'){intermediate=st;st=api.nextRound(st)}
  }
  actor=st.stage==='shop'?st.shopTeam:st.turn;
  acts=st.stage==='matchEnd'?[]:api.candidates(st,actor,st.stage==='shop'?128:48);
  if(!acts.length && st.stage!=='matchEnd')acts=[{op:'end',r:-1}];
  console.log(JSON.stringify({st,acts,actor,intermediate}));
 }catch(e){console.log(JSON.stringify({error:e.stack}))}
});
"""

def send(e, **q):
    e.proc.stdin.write(json.dumps(q)+'\n')
    e.proc.stdin.flush()

def read(e):
    line=e.proc.stdout.readline()
    if not line: raise RuntimeError('Moteur Node arrêté. Vérifie le message ci-dessus.')
    r=json.loads(line)
    if 'error' in r: raise RuntimeError(r['error'])
    return r

@torch.no_grad()
def decide(net, group):
    states=np.stack([m.state_features(g['st'],g['actor']) for g in group])
    feats=[m.encode_candidates(g['acts'],g['st'],g['actor']).copy() for g in group]
    n=max(map(len,feats))
    choices=np.zeros((len(group),n,m.ACTION_N),np.float32)
    mask=np.ones((len(group),n),bool)
    for i,f in enumerate(feats):
        choices[i,:len(f)]=f
        mask[i,:len(f)]=False
    dev=lambda a: torch.from_numpy(a).to(m.DEVICE)
    logits,values=net(dev(states),dev(choices))
    lp=logits.masked_fill(dev(mask),-torch.inf).log_softmax(-1)
    ids=torch.multinomial(lp.exp(),1)
    result=torch.stack([ids[:,0].float(),lp.gather(1,ids)[:,0],values],1).cpu().tolist()
    for i,(idx,logp,val) in enumerate(result):
        g=group[i]
        k=int(idx)
        if g['actor']!=g['old']:
            g['trace'][g['actor']].append(m.Sample(states[i],feats[i],k,logp,val))
        g['last']=(g['actor'],g['acts'][k])
        send(g['engine'],i=k)

def wave(engines,start,model,snaps,save):
    games=[]
    for j,e in enumerate(engines):
        num=start+j
        budget=(500,750,1000)[(num-1)%3]
        old=('J' if num//5%2 else 'B') if snaps and num%5==0 else None
        games.append(dict(engine=e,num=num,budget=budget,old=old,other=random.choice(snaps) if old else None,
                          trace={'J':[],'B':[]},steps=0,frames=[] if save and (num%10==0 or j==len(engines)-1) else None))
        send(e,num=num,budget=budget)
    active=games[:]
    while active:
        groups=defaultdict(list)
        for g in active[:]:
            r=read(g['engine'])
            g.update(r)
            st=r['st']
            if 'last' not in g:
                g['attack']=st.get('attack','J')
                if g['frames'] is not None:g['frames'].append(dict(state=st))
            else:
                g['steps']+=1
                if g['frames'] is not None:
                    team,act=g['last']
                    g['frames'].append(dict(state=r['intermediate'] or st,team=team,action=act))
                    if r['intermediate']:g['frames'].append(dict(state=st))
            if st['stage']=='matchEnd':
                active.remove(g)
                continue
            if g['steps']>=2500 or st['stage'] not in ('shop','play'):
                raise RuntimeError('BO5 inachevé, lot ignoré. Match '+str(g['num']))
            groups[g['other'] if g['actor']==g['old'] else model].append(g)
        for net,group in groups.items():decide(net,group)
    samples=[]
    for g in games:
        w=g['st'].get('winner')
        for team,trace in g['trace'].items():
            score=1. if w==team else -1. if w else 0.
            for s in reversed(trace):
                s.target=score
                s.advantage=score-s.value
                score*=m.GAMMA
            samples.extend(trace)
    return games,samples

def run(count,n,save):
    torch.manual_seed(42)
    random.seed(42)
    np.random.seed(42)
    path=m.CURRENT if m.CURRENT.exists() else base
    data=torch.load(path,map_location='cpu',weights_only=True)
    model=m.Policy().to(m.DEVICE)
    model.load_state_dict(data['model'])
    model.eval()
    opt=torch.optim.Adam(model.parameters(),lr=3e-4)
    if data.get('optimizer'):opt.load_state_dict(data['optimizer'])
    initial=int(data['games'])
    del data
    snaps=m.load_snapshots()
    if len(snaps)<8:
        own=m.ARCHIVE
        try:
            m.ARCHIVE=archive
            snaps=(m.load_snapshots()+snaps)[-8:]
        finally:m.ARCHIVE=own
    print(f'{n} partie(s) en parallèle | départ au match {initial} | {path}',flush=True)
    recent=deque(maxlen=100)
    with ExitStack() as stack:
        engines=[]
        for _ in range(n):
            e=m.Engine()
            stack.callback(e.close)
            engines.append(e)
        if save:
            m.ARCHIVE.mkdir(parents=True,exist_ok=True)
            log=out/'progression.csv'
            empty=not log.exists()
            f=stack.enter_context(log.open('a',newline='',encoding='utf-8'))
            writer=csv.writer(f)
            if empty:writer.writerow(['round','budget','attacker','winner','actions','win_rate_100','ppo_loss'])
        start=time.perf_counter()
        done=actions=0
        batch=[]
        while done<count:
            k=min(n,count-done)
            games,samples=wave(engines[:k],initial+done+1,model,snaps,save)
            batch.extend(samples)
            done+=k
            actions+=sum(g['steps'] for g in games)
            num=initial+done
            snapshot=(num-k)//50!=num//50
            update=len(batch)>=1024 or done==count or snapshot
            loss=0.
            if update:
                loss=m.update_policy(model,opt,batch)
                batch.clear()
            for g in games:
                st=g['st']
                w=st.get('winner')
                recent.append(1 if w=='J' else 0 if w=='B' else .5)
                avg=sum(recent)/len(recent)
                if save:
                    writer.writerow([g['num'],g['budget'],g['attack'],w,g['steps'],avg,loss])
                    if g['frames'] is not None:
                        m.write_replay(g['num'],g['budget'],g['attack'],w,st['score'],st['round'],g['frames'],g['steps'],(st.get('logs') or [''])[0])
            if save and update:
                m.save_checkpoint(model,opt,num,avg)
                f.flush()
            if snapshot:
                if save:
                    p=m.ARCHIVE/f'policy-{num:06d}.pt'
                    torch.save({'model':model.state_dict(),'games':num},p.with_suffix('.tmp'))
                    os.replace(p.with_suffix('.tmp'),p)
                snaps=(snaps+[m.copy.deepcopy(model).eval()])[-8:]
            elapsed=time.perf_counter()-start
            print(f'{done}/{count} BO5 | {done/elapsed:.3f} match/s | {actions/elapsed:.0f} actions/s',flush=True)
        return done/elapsed

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--games',type=int,default=0)
    p.add_argument('--parallel',type=int,choices=range(1,17))
    p.add_argument('--test',type=int,default=12)
    a=p.parse_args()
    if a.games<0 or a.test<1:p.error('Nombre de matchs invalide')
    if a.games and not a.parallel:p.error('Indique --parallel avec le nombre recommandé par le test.')
    if not (base.exists() or m.CURRENT.exists()):sys.exit('Modèle checkpoints/current.pt introuvable. Vérifie le dossier.')
    print('Appareil',torch.cuda.get_device_name(0) if m.DEVICE.type=='cuda' else 'CPU')
    src=m.BRIDGE.read_text(encoding='utf-8')
    prefix,sep,_=src.partition('const rl = readline.createInterface')
    if not sep or 'const api = factory(' not in prefix:sys.exit('Bridge incompatible. Aucun fichier modifié.')
    with tempfile.NamedTemporaryFile('w',dir=root,suffix='.cjs',encoding='utf8',delete=False) as tmp:
        tmp.write(prefix+JS)
    m.BRIDGE=Path(tmp.name)
    try:
        if a.games:
            run(a.games,a.parallel,True)
        else:
            print('Test PPO en mémoire. Les modèles et les replays restent intacts.')
            rates={n:run(a.test,n,False) for n in ([a.parallel] if a.parallel else [1,4,6,8])}
            for n,v in rates.items():print(f'{n} en parallèle | {v:.3f} BO5/s | 10 000 en environ {10000/v/3600:.2f} h hors sauvegardes')
            best=max(rates,key=rates.get)
            print('Meilleur réglage mesuré : --parallel',best)
            print(r'.\.venv\Scripts\python.exe .\turbo.py --games 100 --parallel',best)
    finally:m.BRIDGE.unlink(missing_ok=True)

if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:print('Arrêt. Reprise possible au dernier modèle enregistré.')
