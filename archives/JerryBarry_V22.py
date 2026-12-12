"""Jerry contre Barry — V2.2 autonome. Python 3.12, NumPy, PyTorch et Node.
Les règles embarquées sont figées au patch du 8 décembre. Aucun fichier V1 modifié.
Sans argument : tests et deux BO5 en mémoire. --games N : entraînement. --omega N : évaluation.
"""
import argparse, base64, csv, hashlib, json, os, random, subprocess, tempfile, time
from pathlib import Path
from contextlib import ExitStack
from collections import defaultdict
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

ROOT=Path(__file__).resolve().parent/'JerryBarry-V2.2'
SAVE=ROOT/'checkpoints'/'current.pt'
DEV=torch.device('cuda' if torch.cuda.is_available() else 'cpu')
torch.set_num_threads(1)
class Engine:
    def __init__(self,path):
        self.p=subprocess.Popen(['node',str(path)],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    def send(self,**msg):
        self.p.stdin.write((json.dumps(msg)+'\n').encode())
        self.p.stdin.flush()
    def read(self):
        line=self.p.stdout.readline()
        if not line:raise RuntimeError('Le moteur Node a quitté la simulation.')
        r=json.loads(line)
        if 'error' in r:raise RuntimeError(r['error'])
        return r
    def close(self):
        if self.p.poll() is None:self.p.terminate()
        self.p.wait()
        self.p.stdin.close()
        self.p.stdout.close()

def unpack(r):
    def arr(k,dt='<f4'):return np.frombuffer(base64.b64decode(r[k]),dtype=dt)
    return (arr('g','uint8').reshape(290,64),arr('u').reshape(31,80),arr('x'),arr('events').reshape(-1,384),arr('a').reshape(r['n'],-1))

class Policy(nn.Module):
    def __init__(self,xn,an):
        super().__init__()
        self.board=nn.Sequential(nn.Conv2d(64,24,3,padding=1),nn.SiLU(),nn.Conv2d(24,24,3,padding=1),nn.SiLU())
        self.pieces=nn.Sequential(nn.Linear(80,48),nn.SiLU(),nn.Linear(48,32),nn.SiLU())
        self.events=nn.Sequential(nn.Linear(384,64),nn.SiLU(),nn.Linear(64,48),nn.SiLU())
        self.world=nn.Sequential(nn.Linear(xn+48+32*30+24*16,256),nn.LayerNorm(256),nn.SiLU(),nn.Linear(256,96),nn.SiLU())
        self.value=nn.Sequential(nn.Linear(96,64),nn.SiLU(),nn.Linear(64,1))
        self.action=nn.Sequential(nn.Linear(an-5+64+48,96),nn.SiLU(),nn.Linear(96,96))
        self.score=nn.Sequential(nn.Linear(96,64),nn.SiLU(),nn.Linear(64,1))
    def forward(self,obs):
        g,u,x,events,a=zip(*obs)
        def tensor(y):return torch.from_numpy(y).to(DEV,dtype=torch.float32)
        b=len(obs)
        board=tensor(np.stack(g))[:,:289].reshape(b,17,17,64).permute(0,3,1,2)
        board=self.board(board)
        sq=F.pad(board.flatten(2).transpose(1,2),(0,0,0,1))
        unit=self.pieces(tensor(np.stack(u)))
        extra=np.zeros((b,max(map(len,events)),384),np.float32)
        for j,r in enumerate(events):extra[j,:len(r)]=r
        info=tensor(extra)
        summary=(self.events(info)*info[:,:,:1]).sum(1)
        glob=self.world(torch.cat([tensor(np.stack(x)),summary,unit[:,:30].flatten(1),F.adaptive_avg_pool2d(board,(4,4)).flatten(1)],1))
        n=max(map(len,a))
        buf=np.zeros((b,n,a[0].shape[1]),np.float32)
        buf[:,:,-1]=-torch.inf
        for j,r in enumerate(a):buf[j,:len(r)]=r
        aa=tensor(buf)
        row=torch.arange(b,device=DEV)[:,None]
        i,j,k,l=aa[:,:,:4].long().unbind(2)
        embedded=self.action(torch.cat([aa[:,:,4:-1],unit[row,i],unit[row,j],sq[row,k],sq[row,l]],2))
        logits=self.score(embedded+glob[:,None,:]).squeeze(-1)+aa[:,:,-1]
        return logits,self.value(glob).squeeze(1)

@torch.no_grad()
def decide(net,group,learn):
    obs=[g['obs'] for g in group]
    logits,values=net(obs)
    lp=logits.log_softmax(1)
    ids=torch.multinomial(lp.exp(),1)
    results=torch.cat((ids.float(),lp.gather(1,ids),values[:,None]),1).cpu().tolist()
    for g,o,(i,p,v) in zip(group,obs,results):
        if learn and len(o[4])>1:g['trace'][g['team']].append((o,int(i),p,v,g['round']))
        g['e'].send(i=int(i))

def optimize(net,opt,batch):
    if not batch:raise ValueError('Aucune décision à apprendre.')
    adv=np.asarray([s[3] for s in batch],np.float32)
    adv=(adv-adv.mean())/(adv.std()+1e-6)
    net.train()
    losses=[]
    for epoch in range(4):
        order=np.random.permutation(len(batch))
        for st in range(0,len(order),64):
            idx=order[st:st+64]
            obs,ids,old,_,ret=zip(*(batch[i] for i in idx))
            logits,val=net(obs)
            logp=logits.log_softmax(-1)
            p=logp.gather(1,torch.tensor(ids,device=DEV)[:,None]).squeeze(1)
            ratio=(p-torch.tensor(old,device=DEV)).exp()
            a=torch.as_tensor(adv[idx],device=DEV)
            entropy=-(logp.exp()*logp.masked_fill(torch.isneginf(logp),0)).sum(1).mean()
            loss=-torch.minimum(a*ratio,a*ratio.clamp(.8,1.2)).mean()+.5*F.mse_loss(val,torch.tensor(ret,device=DEV))-.015*entropy
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(),.5,error_if_nonfinite=True)
            opt.step()
            losses.append(loss.detach())
    net.eval()
    return torch.stack(losses).mean().item()

def atomic(path,save):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.tmp')
    save(tmp)
    os.replace(tmp,path)

def wave(engines,start,model,old,mode,record,budgets):
    games=[]
    for j,e in enumerate(engines):
        num=start+j
        opp=('B' if num%2 else 'J') if mode=='omega' else None
        side=('J' if num//5%2 else 'B') if old is not None and num%5==0 else None
        budget=budgets[((num-1)//(2 if opp else 1))%len(budgets)]
        e.send(init=True,budget=budget,omega=opp,record=record and (opp is not None or j==len(engines)-1 or num%50==0))
        games.append(dict(e=e,num=num,opp=opp,side=side,budget=budget,trace={'J':[],'B':[]}))
    live=games.copy()
    while live:
        groups=defaultdict(list)
        for g in live[:]:
            r=g['e'].read()
            if 'winner' in r:
                if r['winner'] not in ('J','B') or max(r['score'].values())!=3:raise ValueError('Match incomplet')
                live.remove(g)
                g.update(r)
                continue
            g['round']=r['round'];g['obs']=unpack(r);g['team']=r['team']
            groups[old if g['side']==r['team'] else model].append(g)
        for net,group in groups.items():decide(net,group,net is model and mode!='omega')
    batch=[]
    for g in games:
        for t,trace in g.pop('trace').items():
            batch.extend(targets(trace,t,g))
    return games,batch

def targets(trace,t,g):
    # One reward per completed round, plus the BO5 reward once at the last decision.
    running=5.0 if g['winner']==t else -5.0
    cursor=len(g['rounds'])
    for ob,i,p,v,number in reversed(trace):
        while cursor>=number:
            running+=1.0 if g['rounds'][cursor-1]['winner']==t else -1.0
            cursor-=1
        yield ob,i,p,running-v,running
        running*=.995

def metrics(g):
    rounds=g['rounds'];n=len(rounds);stats=g['stats']
    assert n==sum(g['score'].values()) and n in (3,4,5)
    assert sum(stats[k] for k in ('shop','deploy','play'))==g['steps']
    att=sum(r['attack']==r['winner'] for r in rounds)
    return [n,att,n-att,round(100*att/n,2),round(100*(n-att)/n,2),stats['plants'],
            sum(r['timer'] for r in rounds),stats['shop'],stats['deploy'],stats['play'],stats['limits'],
            '|'.join(r['reason'] for r in rounds)]

def run(args,stack):
    fake=dict(winner='J',rounds=[dict(winner=t) for t in 'JBJJ'])
    trace=[(None,0,0,0,k) for k in [1,2,3,4,4]]
    a=[x[-1] for x in targets(trace,'J',fake)]
    assert np.allclose(a,[6,6*.995,1+6*.995**2,-1+.995*(1+6*.995**2),1+.995*(-1+.995*(1+6*.995**2))])
    assert np.allclose(a,[-x[-1] for x in targets(trace,'B',fake)])

    training=bool(args.games)
    mode='train' if training else 'omega' if args.omega else 'test'
    n=args.games or args.omega or 2
    if mode=='omega' and not SAVE.exists():raise SystemExit('Entraîne la V2.2 avant de lancer les duels.')
    signature=hashlib.sha256(JS.encode()).hexdigest()
    tmp=Path(stack.enter_context(tempfile.TemporaryDirectory()))/'simulate.cjs'
    tmp.write_text(JS,encoding='utf8')
    engines=[]
    for _ in range(min(args.parallel,n)):
        e=Engine(tmp);stack.callback(e.close);engines.append(e)
    e.send(verify=True);r=e.read()
    print(f"Contrôles OK · {r['ops']} catégories · {r['trials']} exécutions · jusqu’à {r['max']} choix testés",flush=True)
    print("V2.2 · Pose 10:00 · Désamorçage 10:00 · Boutique sans bonus d’achat",flush=True)
    e.send(init=True,budget=750)
    ob=unpack(e.read());dims=(len(ob[2]),ob[4].shape[1])
    model=Policy(*dims).to(DEV).eval()
    opt=torch.optim.Adam(model.parameters(),lr=3e-4)
    start=0
    if SAVE.exists():
        d=torch.load(SAVE,map_location='cpu',weights_only=True)
        if d['rules']!=signature:raise RuntimeError('Version du moteur différente du modèle V2.2. Sauvegarde préservée.')
        model.load_state_dict(d['model']);opt.load_state_dict(d['optimizer']);start=d['games']
        print('Reprise V2.2 au match',start)
    else:print('Nouvelle IA V2.2 indépendante. Versions antérieures conservées.')
    print('Mode',mode,'·',torch.cuda.get_device_name(0) if DEV.type=='cuda' else 'CPU','·',len(engines),'moteurs',flush=True)
    if mode=='test':print('Deux BO5 de contrôle en mémoire, sans sauvegarde.',flush=True)
    if mode=='omega':start=0
    dest=ROOT if training else ROOT/'duels'/time.strftime('%Y%m%d-%H%M%S')
    if mode!='test':
        dest.mkdir(parents=True,exist_ok=True)
        log=dest/'progression.csv'
        f=stack.enter_context(log.open('a',encoding='utf8',newline=''))
        writer=csv.writer(f)
        if f.tell()==0:writer.writerow(['match','budget','J','B','vainqueur','decisions','loss','omega','ancienne_version',
            'manches','victoires_attaque','victoires_defense','attaque_pct','defense_pct','poses','temps_ecoule',
            'decisions_achats','decisions_deploiement','decisions_jeu','limites_achats','fins_de_manches'])
    done=wins=0;begin=time.perf_counter();old=None;loaded=None
    totals=np.zeros(11)
    while done<n:
        count=min(len(engines),n-done)
        if training and any(i%5==0 for i in range(start+done+1,start+done+count+1)):
            paths=sorted((SAVE.parent/'archive').glob('policy-*.pt'))[-8:]
            if paths:
                path=random.choice(paths)
                if loaded!=path:
                    old=Policy(*dims).to(DEV).eval()
                    old.load_state_dict(torch.load(path,weights_only=True,map_location='cpu')['model']);loaded=path
        games,batch=wave(engines[:count],start+done+1,model,old,mode,mode!='test',args.budgets)
        loss=optimize(model,opt,batch) if mode!='omega' else None
        del batch
        done+=count;num=start+done
        if mode=='test':
            assert np.isfinite(loss)
            with tempfile.TemporaryDirectory() as testdir:
                p=Path(testdir)/'model.pt'
                torch.save(dict(model=model.state_dict(),optimizer=opt.state_dict()),p)
                state=torch.load(p,map_location='cpu',weights_only=True)
                check=Policy(*dims);check.load_state_dict(state['model'])
                assert all(torch.equal(a.detach().cpu(),b) for a,b in zip(model.parameters(),check.parameters()))
        if training:
            d=dict(model=model.state_dict(),optimizer=opt.state_dict(),games=num,rules=signature)
            atomic(SAVE,lambda p:torch.save(d,p))
            if num//50!=(num-count)//50 or num==count:
                atomic(SAVE.parent/'archive'/f'policy-{num:08}.pt',lambda p:torch.save(dict(model=d['model'],games=num,rules=signature),p))
        for g in games:
            totals+=np.asarray(metrics(g)[:11])
            score=g['score'];w=g['winner']
            if g['opp']:wins+=int(w!=g['opp'])
            if mode!='test':
                writer.writerow([g['num'],g['budget'],score['J'],score['B'],w,g['steps'],loss,g['opp'],g['side'],*metrics(g)]);f.flush()
            if g['frames']:
                rep=dict(match=g['num'],format='BO5',rounds=sum(score.values()),score=score,winner=w,budget=g['budget'],frames=g['frames'],actions=g['steps'],attack='J',reason=(g['frames'][-1]['state']['logs'] or [''])[0])
                def write(p):p.write_text(json.dumps(rep,ensure_ascii=False,separators=(',',':')),encoding='utf8')
                atomic(dest/'replays'/'dernier.json',write)
                if g['num']%50==0 or mode=='omega':atomic(dest/'replays'/f"match-{g['num']}.json",write)
        rate=done/(time.perf_counter()-begin)
        print(f"Manches {int(totals[0])} · attaque {totals[1]/totals[0]:.1%} · défense {totals[2]/totals[0]:.1%} · poses {int(totals[5])} · temps écoulé {int(totals[6])} · décisions/BO5 achats {totals[7]/done:.1f}, placement {totals[8]/done:.1f}, jeu {totals[9]/done:.1f} · limites boutique {int(totals[10])}")
        print(f"{done}/{n} BO5 · {rate:.3f} match/s · dernier score {score['J']}-{score['B']} · "+(f'V2.2 contre Oméga {wins}/{done}' if mode=='omega' else f'PPO {loss:.5f} · compteur {num}'),flush=True)
    if mode=='test':print('TEST V2.2 OK · BO5, PPO et relecture validés. Aucun entraînement conservé.')
    else:print('Résultats',dest)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--games',type=int,default=0)
    group.add_argument('--omega',type=int,default=0)
    parser.add_argument('--parallel',type=int,default=2)
    parser.add_argument('--budgets',type=int,nargs='+',default=[500,750,1000])
    args=parser.parse_args()
    if min(args.games,args.omega)<0 or not 1<=args.parallel<=16 or min(args.budgets)<1:parser.error('Paramètres invalides')
    if args.omega and args.omega%(2*len(args.budgets)):parser.error('Utilise un nombre de matchs multiple de deux fois le nombre de budgets.')
    with ExitStack() as stack:
        if args.games:
            ROOT.mkdir(exist_ok=True)
            lock=stack.enter_context((ROOT/'entrainement.lock').open('a+b'))
            lock.write(b'0');lock.flush();lock.seek(0)
            try:
                if os.name=='nt':
                    import msvcrt
                    msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
                else:
                    import fcntl
                    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except OSError:raise SystemExit('Une autre session V2.2 utilise déjà cette sauvegarde.')
        run(args,stack)

JS=r'''const self = {};

const N=17, teams=['J','B'], names={J:'Jerry',B:'Barry'}, enemy=t=>t==='J'?'B':'J', dirs=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]], orth=[dirs[0],dirs[2],dirs[4],dirs[6]], dn=['N','NE','E','SE','S','SO','O','NO'];
const W={Pistolet:{d:1,r:3,m:3,p:0},Pompe:{d:2,r:2,m:3,p:350},Assaut:{d:1,r:4,m:3,p:300},Nonos:{d:1,r:1,m:3,p:350},Roquettes:{d:2,r:3,m:2,p:700,reload:1},AWP:{d:2,r:8,m:2,p:500,reload:1},Double:{d:1,r:3,m:3,p:200},Flammes:{d:1,r:3,m:3,p:300},Bouclier:{d:1,r:1,m:3,p:300},Minigun:{d:1,r:3,m:2,p:350},Chien:{d:1,r:1,m:4,p:0}};
const SHOES='Chaussures rapides';const accessories={Explosive:50,Fumigène:50,Flashbang:50,Molotov:100,Kit:50,[SHOES]:150}; const inside=(x,y)=>x>=0&&y>=0&&x<N&&y<N, key=(x,y)=>`${x},${y}`, edge=(x,y,a,b)=>[key(x,y),key(a,b)].sort().join('|'), dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)), man=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y), aligned=(a,b)=>a.x===b.x||a.y===b.y||Math.abs(a.x-b.x)===Math.abs(a.y-b.y), direction=(a,b)=>dirs.findIndex(d=>d[0]===Math.sign(b.x-a.x)&&d[1]===Math.sign(b.y-a.y));
const baseWalls=[];function wall(x,y,a,b){baseWalls.push(edge(x,y,a,b))}const hallSegments=[[0,5,2,5],[3,5,6,5],[7,5,9,5],[10,5,11,5],[4,0,4,2],[4,3,4,5],[8,0,8,3],[8,4,8,5],[11,0,11,4],[11,5,11,7],[11,7,13,7],[15,7,17,7],[0,12,1,12],[4,12,6,12],[7,12,9,12],[10,12,13,12],[15,12,17,12],[4,12,4,13],[4,16,4,17],[8,12,8,14],[8,15,8,17],[12,12,12,15],[12,16,12,17]];for(let [x,y,a,b] of hallSegments){if(x===a){for(let j=y;j<b;j++)wall(x-1,j,x,j)}else{for(let i=x;i<a;i++)wall(i,y-1,i,y)}}const vehicles=[{"x":2,"y":7,"w":3,"h":1,"asset":"truck.svg","name":"Camionnette de livraison","cells":["2,7","3,7","4,7"]},{"x":7,"y":8,"w":1,"h":2,"asset":"car.svg","name":"Voiture de service","cells":["7,8","7,9"]},{"x":12,"y":9,"w":3,"h":1,"asset":"van.svg","name":"Fourgon de maintenance","cells":["12,9","13,9","14,9"]}];const vehicleCells=vehicles.flatMap(v=>v.cells);const baseCrates=[...["0,3","6,1","9,1","16,2","5,9","15,10","10,14","0,16"],...vehicleCells];
const site=(x,y)=>x>=13&&x<=15&&y>=3&&y<=5?'A':x>=1&&x<=3&&y>=12&&y<=14?'B':''; const deployZones={"attack":[{"x":1,"y":2,"w":2,"h":4,"site":"B"},{"x":13,"y":11,"w":4,"h":2,"site":"A"}],"defense":[{"x":11,"y":0,"w":4,"h":2,"site":"A"},{"x":6,"y":12,"w":2,"h":4,"site":"B"}]};const inZone=(z,x,y)=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h;const spawn=(attack,x,y)=>deployZones[attack?'attack':'defense'].some(z=>inZone(z,x,y));const slots=attack=>Array.from({length:289},(_,i)=>({x:i%17,y:Math.floor(i/17)})).filter(p=>spawn(attack,p.x,p.y));
let fx=[],inspected=null,ecoOpen=false;const icons={Pistolet:'M2 5H15V8H9L7 14H3L5 8H2Z',Pompe:'M1 6H21V8H13L11 12H7L8 9H1Z',Assaut:'M1 5H22V7H14L16 13H12L10 8H8L6 12H3L4 8H1Z',AWP:'M1 6H23V8H13L11 12H7L8 9H1Z M9 3H16V5H9Z',Double:'M1 2H11V5H6L4 9H1L3 5H1Z M12 7H23V10H18L16 15H13L15 10H12Z',Roquettes:'M1 4H21L24 7L21 10H1Z M8 10H12V14H8Z',Flammes:'M1 5H17V9H1Z M19 2Q25 7 19 13Q16 10 19 7Z',Bouclier:'M6 1H18V10L12 15L6 10Z',Minigun:'M1 4H23V6H1Z M1 7H23V9H1Z M1 10H23V12H1Z M5 2H10V14H5Z',Nonos:'M4 3Q0 0 0 5Q0 8 4 8L19 8Q24 12 24 7Q24 3 19 4L4 4Z',Chien:'M2 5L5 2L8 5H18L21 2L23 3L20 9V14H17V10H8V14H5V9H2Z'};
function svgIcon(w){let e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 16');e.setAttribute('aria-label',w);let p=document.createElementNS(e.namespaceURI,'path');p.setAttribute('d',icons[w]||icons.Pistolet);p.setAttribute('fill','currentColor');e.append(p);return e}
function animate(a,b,kind='shot',txt=''){fx.push({a:{x:a.x,y:a.y},b:{x:b.x,y:b.y},kind,txt,time:Date.now()});fx=fx.filter(e=>Date.now()-e.time<1000)}
function cashIcon(){let ns='http://www.w3.org/2000/svg',e=document.createElementNS(ns,'svg');e.setAttribute('viewBox','0 0 32 28');e.setAttribute('aria-label','Mallette argent');let add=(tag,attrs,txt)=>{let a=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))a.setAttribute(k,v);if(txt)a.textContent=txt;e.append(a)};add('rect',{x:11,y:2,width:10,height:7,rx:2,fill:'none',stroke:'#27392c','stroke-width':2.5});add('rect',{x:2,y:7,width:28,height:19,rx:3,fill:'#245b40',stroke:'#142f24','stroke-width':1.5});add('path',{d:'M3 13H29',stroke:'#b8d5a5','stroke-width':1.2});add('rect',{x:6,y:11,width:3,height:5,rx:1,fill:'#ffde85'});add('rect',{x:23,y:11,width:3,height:5,rx:1,fill:'#ffde85'});add('text',{x:16,y:23,'text-anchor':'middle','font-size':15,'font-weight':900,fill:'#fff2a3'},'€');return e}
function groundIcon(k){if(W[k])return svgIcon(k);let e=el('span',k==='Bombe'?'●':k==='Kit'?'K':'◇');e.style.fontWeight='900';return e}
function groundPanel(parent,p){let stuff=s.drops.filter(o=>o.x===p.x&&o.y===p.y),cash=s.brief&&p.x===CASH.x&&p.y===CASH.y;if(!stuff.length&&!cash)return;let a=panel(parent,'Objets au sol · '+String.fromCharCode(65+p.x)+(p.y+1)),list=el('div','','lootList');if(cash){let rr=el('div','','lootRow');rr.append(cashIcon(),el('span','Mallette : +'+CASH.reward+' €'));list.append(rr)}for(let o of stuff){let rr=el('div','','lootRow');rr.append(groundIcon(o.k),el('span',o.k));list.append(rr)}a.append(list);label(a,'Place une unité sur cette case puis utilise une action pour ramasser.');return a}
function flameIcon(){let ns='http://www.w3.org/2000/svg',e=document.createElementNS(ns,'svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('class','flameFX');e.setAttribute('aria-hidden','true');for(let [d,c] of [['M12 1C14 7 20 8 20 15A8 8 0 0 1 4 15C4 11 7 8 8 6C8 10 10 11 11 8Z','#ff6b22'],['M13 8C14 12 17 13 17 17A5 5 0 0 1 7 17C7 14 10 12 10 10L11 14Z','#ffbe38'],['M12 14C14 17 15 18 13 21H11C9 19 10 17 12 14Z','#fff2ab']]){let p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill',c);e.append(p)}return e}
function shotRange(u,p,kind){if(!alive(u)||!aligned(u,p)||dist(u,p)===0)return false;let melee=kind==='knife'||u.dog||['Nonos','Bouclier'].includes(u.w);if(melee){if(u.blind&&kind!=='knife'&&!u.dog)return false;return dist(u,p)===1&&ray(u,p,{range:1,smoke:true})}if(u.blind||!u.loaded)return false;if(u.w==='AWP'&&live(enemy(u.t)).some(e=>dist(u,e)<=2))return false;return ray(u,p,{range:W[u.w].r,through:u.w==='Flammes',smoke:u.w==='Flammes',empty:u.w==='Roquettes'})}
function drawFX(board){let ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'svg');g.setAttribute('viewBox','0 0 17 17');g.setAttribute('class','fxlayer');let add=(tag,attrs,txt)=>{let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt)e.textContent=txt;g.append(e)};for(let f of fx.filter(e=>Date.now()-e.time<850)){let c=f.kind==='blocked'?'#86ceff':f.kind==='move'?'#91dfb4':f.kind==='fire'?'#ff8b38':'#ffe19a';if(f.kind==='knife'){let x=f.b.x+.5,y=f.b.y+.5;add('path',{d:'M'+(x-.48)+' '+(y+.36)+' Q'+(x-.12)+' '+(y-.55)+' '+(x+.5)+' '+(y-.25),fill:'none',stroke:'#fff8e9','stroke-width':'.14','stroke-dasharray':'1.6','class':'slash'});add('path',{d:'M'+(x-.38)+' '+(y+.44)+' L'+(x+.38)+' '+(y-.35),stroke:'#ff795a','stroke-width':'.07','class':'slash'});}else if(f.kind==='flameJet'){for(let [width,col] of [[.65,'#ef4e16'],[.40,'#ff9b2b'],[.15,'#fff0a0']])add('line',{x1:f.a.x+.5,y1:f.a.y+.5,x2:f.b.x+.5,y2:f.b.y+.5,stroke:col,'stroke-width':width,'class':'flameJet'});}else if(f.kind!=='damage'&&f.kind!=='blocked')add('line',{x1:f.a.x+.5,y1:f.a.y+.5,x2:f.b.x+.5,y2:f.b.y+.5,stroke:c,'stroke-width':'.11','stroke-linecap':'round'});if(!['move','knife','flameJet'].includes(f.kind))add('circle',{cx:f.b.x+.5,cy:f.b.y+.5,r:'.22',fill:c});if(f.txt)add('text',{x:f.b.x+.5,y:f.b.y+.18,'text-anchor':'middle','font-size':'.37',fill:c},f.txt)}board.append(g)}

function insurance(){return s.insurance||(s.insurance={seq:0,lost:[],settled:false})}
function insureLoss(t,k,value){if(value>0){let a=insurance();let r={id:++a.seq,t,k,value,recovered:false};a.lost.push(r);return r.id}return null}
function itemValue(k){return W[k]?.p||(k==='Kit'||k==='Bombe'?0:accessories[k]||0)}
function markRecovery(o,t){if(!o?.insuranceIds)return [];let ids=o.insuranceIds;for(let id of ids){let r=insurance().lost.find(e=>e.id===id);if(r&&r.t===t)r.recovered=true}return ids.filter(id=>!insurance().lost.find(e=>e.id===id)?.recovered)}
function settleInsurance(){let a=insurance();if(a.settled)return;a.settled=true;for(let u of s.units)if(u.dog&&alive(u))for(let k of u.inv)insureLoss(u.t,k,itemValue(k));for(let t of teams){let value=a.lost.filter(e=>e.t===t&&!e.recovered).reduce((n,e)=>n+e.value,0);let refund=value/2;earn(t,'insurance',refund);if(refund)log(names[t]+' : indemnité équipement +'+refund+' € (50 % de '+value+' €).')}}

function ledger(){if(!s.ledger)s.ledger={J:{start:s.money.J,shop:0,kills:0,knife:0,dogs:0,brief:0,result:0,insurance:0},B:{start:s.money.B,shop:0,kills:0,knife:0,dogs:0,brief:0,result:0,insurance:0}};return s.ledger}
function earn(t,k,n){if(k==='result'||(s.round>=2&&['kills','knife','dogs'].includes(k)))n*=1.5;ledger()[t][k]=(ledger()[t][k]||0)+n;s.money[t]+=n}function pay(t,n){ledger()[t].shop+=n;s.money[t]-=n}function showLedger(parent){let p=panel(parent,'Détail économique du round');for(let t of teams){let a=ledger()[t],q=el('div','','ledger');q.append(el('strong',names[t]));for(let [k,l] of [['start','Solde initial'],['shop','Achats'],['kills','Éliminations classiques'],['knife','Éliminations au couteau'],['dogs','Chiens éliminés'],['brief','Mallette'],['result','Résultat du round'],['insurance','Indemnité équipement (50 %)']]){let d=el('div');d.append(el('span',l),el('b',(k==='shop'?'-':k==='start'?'':'+')+(a[k]||0)+' €'));q.append(d)}let d=el('div');d.append(el('strong','Solde'),el('strong',s.money[t]+' €'));q.append(d);p.append(q,el('hr'))}label(p,'Budget de départ 750 €. Victoire +600 € · défaite +750 € pour le round suivant. Round 1 : élimination +50 € · couteau +150 € · chien +25 €. Dès le round 2 : +75 € · +225 € · +37,50 €. Mallette +500 € (2 actions). Les survivants gardent leur équipement. Indemnité : 50 % du matériel perdu, hors consommables utilisés et armure détruite.')}
const CASH={x:9,y:7,reward:500,cost:2};let inspectedGround=null;let moving=false;let previewWatch=null;const arrows=['↑','↗','→','↘','↓','↙','←','↖'];let s,selected=null,mode='move',item='',aiBusy=false,epoch=0,paused=false; const $=id=>document.getElementById(id); const log=t=>{s.logs.unshift(t);s.logs=s.logs.slice(0,30)}; const unit=id=>s.units.find(u=>u.id===id); const alive=u=>u&&u.hp>0; const humans=t=>s.units.filter(u=>u.t===t&&!u.dog);const live=t=>s.units.filter(u=>u.t===t&&alive(u)); const at=(x,y,except)=>s.units.find(u=>alive(u)&&u.id!==except&&u.x===x&&u.y===y);const solid=(x,y)=>!inside(x,y)||s.crates.includes(key(x,y)); const blocked=(x,y,a,b)=>s.walls.includes(edge(x,y,a,b)); const effect=(x,y,type)=>s.effects.some(e=>e.type===type&&e.cells.includes(key(x,y))); const current=()=>unit(selected);const mobility=u=>W[u.w].m+(!u.dog&&u.inv.includes(SHOES)?1:0);const free=u=>2-u.inv.length;const carry=u=>u.inv.includes('Bombe');
function fresh(ai=true){moving=false;epoch++;aiBusy=false;paused=false;s={ai,round:1,score:{J:0,B:0},money:{J:750,B:750},attack:'J',turn:'B',ap:2,stage:'shop',shopTeam:'J',units:[],walls:[...baseWalls],crates:[...baseCrates],effects:[],pending:[],drops:[],brief:true,bomb:null,clock:{attack:600,defuse:600},turnTime:40,logs:[],winner:null,roundWinner:null};for(const t of teams)for(let i=1;i<=5;i++)s.units.push({id:t+i,t,dog:false,x:-1,y:-1,hp:2,armor:0,w:'Pistolet',inv:[],loaded:true,cad:0,watch:null,shield:0,blind:0});prepareRound(true);}
function prepareRound(first=false){s.insurance={seq:0,lost:[],settled:false};s.walk=null;inspectedGround=null;s.ledger=null;ledger();fx=[];inspected=null;s.attack=s.round%2?'J':'B';s.turn=enemy(s.attack);s.ap=2;s.stage='shop';s.shopTeam='J';s.roundWinner=null;s.walls=[...baseWalls];s.crates=[...baseCrates];s.effects=[];s.pending=[];s.drops=[];s.brief=true;s.bomb=null;s.clock={attack:600,defuse:600};s.turnTime=40;s.units=s.units.filter(u=>!u.dog);for(const u of s.units){delete u.weaponInsuranceIds;delete u.cargoInsuranceIds;if(!alive(u)){u.w='Pistolet';u.armor=0;u.inv=[]}u.inv=u.inv.filter(v=>v!=='Bombe');Object.assign(u,{hp:2,x:-1,y:-1,loaded:true,cad:0,watch:null,blind:0});}const def=humans(enemy(s.attack));let kit=def.find(u=>free(u)>0);if(kit)kit.inv.push('Kit');else if(!def.some(u=>u.inv.includes('Kit'))){def[0].inv.pop();def[0].inv.push('Kit');log('Kit gratuit : un accessoire a été remplacé (prototype).')}let carrier=humans(s.attack).find(u=>free(u)>0);if(!carrier){carrier=humans(s.attack)[0];carrier.inv.pop()}carrier.inv.push('Bombe');selected=humans('J')[0].id;mode='move';log(`Round ${s.round} : ${names[s.attack]} attaquent.`);render();}
function shopBuy(u,k){if(!u||s.stage!=='shop'||u.t!==s.shopTeam)return;let cost=0;if(W[k]&&k!=='Chien'){if(u.w===k)return;cost=W[k].p;if(s.money[u.t]<cost)return;u.w=k;u.loaded=true;u.cad=0;}else if(k==='Légère'||k==='Lourde'){let target=k==='Légère'?1:2;if(u.armor>=target)return;cost=(target===2?250:100);if(s.money[u.t]<cost)return;u.armor=target;}else if(k in accessories){cost=accessories[k];if(free(u)<=0||s.money[u.t]<cost||k===SHOES&&u.inv.includes(SHOES))return;u.inv.push(k)}else return;pay(u.t,cost);render();}
function transferShop(u,v,kind,i){if(u===v)return;if(kind==='weapon'){[u.w,v.w]=[v.w,u.w]}else if(kind==='armor'){[u.armor,v.armor]=[v.armor,u.armor]}else if(free(v)>0&&!(u.inv[i]===SHOES&&v.inv.includes(SHOES))){v.inv.push(u.inv.splice(i,1)[0])}render();}
function deployDefaults(t){const list=humans(t), a=slots(t===s.attack);s.units=s.units.filter(u=>!u.dog||u.t!==t);let dogs=[];for(const u of list)if(u.w==='Nonos')for(let i=1;i<=2;i++)dogs.push({id:u.id+'c'+i,t,dog:true,hp:1,armor:0,w:'Chien',inv:[],loaded:true,cad:0,watch:null,blind:0,shield:0});s.units.push(...dogs);const zs=deployZones[t===s.attack?'attack':'defense'];const groups=zs.map(z=>{let goals=Array.from({length:N*N},(_,i)=>({x:i%N,y:Math.floor(i/N)})).filter(p=>site(p.x,p.y)===z.site);let d=routeDistances(goals);return a.filter(p=>inZone(z,p.x,p.y)).sort((p,q)=>(d.get(key(p.x,p.y))??999)-(d.get(key(q.x,q.y))??999)||p.y-q.y||p.x-q.x)});const preferred=[];for(let i=0;i<8;i++)for(let g of groups)if(g[i])preferred.push(g[i]);[...list,...dogs].forEach((u,i)=>Object.assign(u,preferred[i]));for(const u of list)u.shield=t===s.attack?0:4;}
function aiShop(t){for(const u of humans(t)){if(u.w!=='Pistolet')continue;let choices=['Pompe','Assaut','Double','AWP'];let k=choices[(Number(u.id[1])-1+s.round)%choices.length];if(s.money[t]>=W[k].p){u.w=k;pay(t,W[k].p);break}}if(s.money[t]>=150){let u=humans(t).find(u=>free(u)>0&&!u.inv.includes(SHOES)&&(carry(u)||u.w==='Bouclier'||u.w==='AWP'||u.w==='Minigun'))||humans(t).find(u=>free(u)>0&&!u.inv.includes(SHOES));if(u){u.inv.push(SHOES);pay(t,150)}}if(s.money[t]>=50){let u=humans(t).find(u=>free(u)>0);if(u){u.inv.push('Fumigène');pay(t,50)}}}
function nextShop(){let t=s.shopTeam;deployDefaults(t);if(t==='J'&&s.ai){s.shopTeam='B';aiShop('B');deployDefaults('B');s.stage='deploy';s.shopTeam='J';selected=humans('J')[0].id;}else if(t==='J'){s.stage='handoff';s.nextStage='shop';s.shopTeam='B'}else{s.stage='handoff';s.nextStage='deploy';s.shopTeam='J'}render();}
function nextDeploy(){if(s.shopTeam==='J'&&!s.ai){s.stage='handoff';s.nextStage='deploy';s.shopTeam='B'}else{s.stage='play';selected=null;mode='move';log(`${names[s.turn]} commencent.`)}render();schedule();}
function ray(a,b,{range=99,through=false,smoke=false,empty=false}={}){if(!inside(b.x,b.y)||!aligned(a,b)||dist(a,b)===0||dist(a,b)>range)return false;let dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y),x=a.x,y=a.y;if(!smoke&&effect(x,y,'smoke'))return false;for(let i=1;i<=dist(a,b);i++){let nx=x+dx,ny=y+dy;if(solid(nx,ny)&&!(empty&&i===dist(a,b)&&s.crates.includes(key(nx,ny))))return false;if(dx&&dy){if(blocked(x,y,nx,y)||blocked(x,y,x,ny)||blocked(nx,y,nx,ny)||blocked(x,ny,nx,ny)||(solid(nx,y)&&solid(x,ny)))return false}else if(blocked(x,y,nx,ny))return false;if(!smoke&&effect(nx,ny,'smoke'))return false;if(!through&&i<dist(a,b)&&at(nx,ny,a.id))return false;x=nx;y=ny;}return true;}
function paths(u,limit=mobility(u),noOccupied=false){let q=[{x:u.x,y:u.y,p:[]}],seen=new Map([[key(u.x,u.y),[]]]);for(let i=0;i<q.length;i++){let {x,y,p}=q[i];if(p.length>=limit)continue;for(let [dx,dy] of orth){let a=x+dx,b=y+dy,k=key(a,b);if(solid(a,b)||blocked(x,y,a,b)||seen.has(k)||noOccupied&&at(a,b,u.id))continue;let np=[...p,{x:a,y:b}];seen.set(k,np);q.push({x:a,y:b,p:np})}}seen.delete(key(u.x,u.y));for(let k of [...seen.keys()]){let [x,y]=k.split(',').map(Number);if(at(x,y,u.id))seen.delete(k)}return seen;}

function movementLeft(u){return s.walk?.id===u.id?s.walk.left:mobility(u)}
function walkPaths(u){return paths(u,movementLeft(u),true)}
function walkClose(){s.walk=null}
function canStartWalk(u){return s.stage==='play'&&alive(u)&&u.t===s.turn&&(s.walk?.id===u.id&&s.walk.left>0||s.ap>0)}
function walkStep(u,p,hook=()=>{}){if(!canStartWalk(u)||man(u,p)!==1||solid(p.x,p.y)||blocked(u.x,u.y,p.x,p.y)||at(p.x,p.y,u.id))return false;
if(s.walk?.id!==u.id){walkClose();s.ap--;s.walk={id:u.id,left:mobility(u),total:mobility(u)};u.watch=null;u.cad=0}
s.walk.left--;movementStep(u,p);hook(u,p);if(s.stage!=='play'||!alive(u)||s.walk.left===0){walkClose();if(s.stage==='play'&&s.ap===0)endTurn()}return true}
function finishWalk(){if(!s.walk)return false;walkClose();if(s.stage==='play'&&s.ap===0)endTurn();else render();return true}

function area(p){let out=[];for(let y=p.y-1;y<=p.y+1;y++)for(let x=p.x-1;x<=p.x+1;x++){if(!inside(x,y))continue;if(x===p.x&&y===p.y||ray(p,{x,y},{range:1,through:true,smoke:true,empty:true}))out.push(key(x,y))}return out;}
function drop(u,k){let o={x:u.x,y:u.y,k};let ids=(u.dog?u.cargoInsuranceIds:u.weaponInsuranceIds)||[];let value=itemValue(k);if(value>0){let existing=ids.find(id=>{let r=insurance().lost.find(e=>e.id===id);return r&&r.t===u.t&&!r.recovered});if(!existing)ids=[...ids,insureLoss(u.t,k,value)];o.insuranceIds=ids.filter(Boolean)}if(u.dog)delete u.cargoInsuranceIds;else if(W[k])delete u.weaponInsuranceIds;s.drops.push(o);if(W[k]&&k!=='Chien')log(u.id+' laisse '+k+' au sol en '+String.fromCharCode(65+u.x)+(u.y+1)+'.');}function kill(u,source,knife=false){if(!alive(u))return;u.hp=0;u.watch=null;if(!u.dog)drop(u,u.w);for(const k of u.inv){if(k==='Bombe'||k==='Kit'||u.dog)drop(u,k);else insureLoss(u.t,k,itemValue(k))}if(!u.dog&&u.armor>0)insureLoss(u.t,'Armure restante',u.armor*100);u.inv=[];if(source&&source.t!==u.t)earn(source.t,u.dog?'dogs':knife?'knife':'kills',u.dog?25:knife?150:50);log(`${u.id} éliminé.`);}
function damage(u,d,source,{knife=false,ballistic=false}={}){if(!alive(u))return;if((ballistic||knife)&&u.w==='Bouclier'&&source){let dr=direction(u,source);if([u.shield,(u.shield+1)%8,(u.shield+7)%8].includes(dr)){animate(source,u,'blocked','BLOQUÉ');log(`${u.id} bloque ${knife?'le couteau':'le tir'}.`);return}}animate(u,u,'damage','−'+Math.min(d,knife?u.hp:u.hp+u.armor));let n=d;if(!knife){let a=Math.min(u.armor,n);u.armor-=a;n-=a}if(n>=u.hp){kill(u,source,knife)}else u.hp-=n;log(`${u.id} : ${d} dégât(s).`);}
function finish(t,why){if(s.stage!=='play')return;settleInsurance();s.score[t]++;earn(t,'result',400);earn(enemy(t),'result',500);s.roundWinner=t;s.stage=s.score[t]>=3?'matchEnd':'roundEnd';if(s.stage==='matchEnd')s.winner=t;log(`${names[t]} gagnent : ${why}.`);selected=null;}
function check(){if(s.stage!=='play')return;let def=enemy(s.attack),a=humans(s.attack).some(alive),d=humans(def).some(alive);if(!d){finish(s.attack,'défense éliminée');return}if(!a&&!s.bomb){finish(def,'attaque éliminée');return}if(s.bomb&&!live(def).some(u=>u.inv.includes('Kit'))&&!s.drops.some(o=>o.k==='Kit'))finish(s.attack,'aucun kit disponible');}
function canAttack(u,p,kind='shoot'){if(u?.w==='Roquettes'&&kind!=='knife'){const foe=at(p.x,p.y,u.id);if(!foe||!alive(foe)||foe.t===u.t)return false;}if(!alive(u)||!inside(p.x,p.y)||!aligned(u,p)||dist(u,p)===0)return false;let v=at(p.x,p.y,u.id),melee=kind==='knife'||u.dog||u.w==='Nonos'||u.w==='Bouclier';if(melee){if(kind==='knife'&&(u.w==='Bouclier'||u.dog))return false;if(u.blind&&kind!=='knife'&&!u.dog)return false;return !!v&&dist(u,p)===1&&ray(u,p,{range:1,smoke:true});}if(u.blind||!u.loaded)return false;if(u.w==='AWP'&&live(enemy(u.t)).some(e=>dist(u,e)<=2))return false;if(u.w==='Flammes')return dist(u,p)<=3&&ray(u,p,{range:3,through:true,smoke:true});return (u.w==='Roquettes'||!!v)&&ray(u,p,{range:W[u.w].r,empty:u.w==='Roquettes'});}
function explosion(p,source,d=2){const cells=area(p);animate(p,p,'fire','BOUM');for(const v of s.units)if(alive(v)&&cells.includes(key(v.x,v.y)))damage(v,d,source);const destroyed=new Set(cells);for(let v of vehicles)if(v.cells.some(k=>destroyed.has(k)))for(let k of v.cells)destroyed.add(k);s.crates=s.crates.filter(k=>!destroyed.has(k));log('Explosion : zone résolue.');}
function fireLine(u,p){let dx=Math.sign(p.x-u.x),dy=Math.sign(p.y-u.y),cells=[];for(let i=1;i<=3;i++){let q={x:u.x+dx*i,y:u.y+dy*i};if(!ray(u,q,{range:3,through:true,smoke:true}))break;cells.push(key(q.x,q.y));let v=at(q.x,q.y);if(v)damage(v,1,u)}s.effects.push({type:'fire',cells,owner:u.t,left:2,source:u.id});}
function attack(u,p,kind='shoot',reaction=false){if(!canAttack(u,p,kind))return false;let v=reaction&&p.id?unit(p.id):at(p.x,p.y,u.id);u.watch=null;animate(u,p,kind==='knife'?'knife':u.w==='Flammes'?'flameJet':'shot');if(kind==='knife'){damage(v,1,u,{knife:true})}else if(u.w==='Roquettes'){u.loaded=false;explosion(p,u)}else if(u.w==='Flammes'){fireLine(u,p)}else if(u.w==='Double'&&!reaction){let targets=v&&v.t===u.t?[v]:live(enemy(u.t)).filter(e=>canAttack(u,e));for(let e of targets){animate(u,e);damage(e,1,u,{ballistic:true});}}else{let d=kind==='burst'?3:u.w==='Minigun'?Math.min(u.cad+1,3):W[u.w].d;if(u.w==='Minigun')u.cad=Math.min(u.cad+1,3);if(W[u.w].reload)u.loaded=false;damage(v,d,u,{ballistic:!['Chien','Nonos','Bouclier'].includes(u.w)})}check();return true;}
function watchTarget(u){return live(enemy(u.t)).filter(v=>direction(u,v)===u.watch&&canAttack(u,v)).sort((a,b)=>dist(u,a)-dist(u,b)||a.id.localeCompare(b.id))[0];}
function reactions(){let guard=0;while(s.stage==='play'&&guard++<50){const candidates=s.units.filter(u=>alive(u)&&u.watch!==null&&watchTarget(u));if(!candidates.length)break;let u=candidates[0],v=watchTarget(u);attack(u,v,'shoot',true);}}
function movementStep(u,q){let occupied=at(q.x,q.y,u.id),prev={x:u.x,y:u.y};u.x=q.x;u.y=q.y;let e=s.effects.find(e=>e.type==='fire'&&e.cells.includes(key(q.x,q.y)));if(e)damage(u,1,unit(e.source)||{t:e.owner});reactions();if(!alive(u)&&occupied){u.x=prev.x;u.y=prev.y}check();}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function moveAnimated(u,path){if(moving||!path.length||s.stage!=='play')return;moving=true;let serial=epoch;u.watch=null;u.cad=0;try{for(let q of path){if(serial!==epoch||!alive(u)||s.stage!=='play')break;render();let board=document.querySelector('.board'),from=board?.querySelector('[data-pos="'+key(u.x,u.y)+'"]'),to=board?.querySelector('[data-pos="'+key(q.x,q.y)+'"]'),pawn=from?.querySelector('.pawn');if(board&&from&&to&&pawn){let a=pawn.getBoundingClientRect(),b=board.getBoundingClientRect(),f=from.getBoundingClientRect(),z=to.getBoundingClientRect(),ghost=pawn.cloneNode(true);ghost.classList.add('movingPawn');Object.assign(ghost.style,{left:(a.left-b.left-board.clientLeft)+'px',top:(a.top-b.top-board.clientTop)+'px',width:a.width+'px',height:a.height+'px'});pawn.style.visibility='hidden';board.append(ghost);ghost.getBoundingClientRect();ghost.style.transform='translate('+(z.left-f.left)+'px,'+(z.top-f.top)+'px)';await wait(170)}else await wait(170);if(serial!==epoch)return;let before=u.hp+u.armor,oldFx=fx.length;movementStep(u,q);render();if(before!==u.hp+u.armor||fx.length!==oldFx){await wait(420);if(serial!==epoch)return}}if(serial===epoch)log(u.id+' se déplace.')}finally{if(serial===epoch){moving=false;spend()}}}
function move(u,p){u.watch=null;u.cad=0;for(let q of p){if(!alive(u)||s.stage!=='play')break;movementStep(u,q)}log(u.id+' se déplace.');}
function throwGrenade(u,p,k){if(!u.inv.includes(k)||!['Explosive','Fumigène','Flashbang','Molotov'].includes(k)||man(u,p)>4||man(u,p)===0||solid(p.x,p.y))return false;u.inv.splice(u.inv.indexOf(k),1);u.watch=null;if(k==='Fumigène'||k==='Molotov'){s.effects.push({type:k==='Fumigène'?'smoke':'fire',cells:area(p),owner:u.t,left:2,source:u.id})}else s.pending.push({type:k,x:p.x,y:p.y,owner:u.t,source:u.id});log(`${u.id} lance ${k}.`);reactions();return true;}
function endTurn(){if(moving||s.stage!=='play')return;walkClose();let t=s.turn;for(let u of live(t)){let e=s.effects.find(e=>e.type==='fire'&&e.cells.includes(key(u.x,u.y)));if(e)damage(u,1,unit(e.source)||{t:e.owner});if(u.blind>0)u.blind--;}let detonating=s.pending.filter(e=>e.owner!==t);s.pending=s.pending.filter(e=>e.owner===t);for(let e of detonating){let source=unit(e.source)||{t:e.owner};if(e.type==='Explosive')explosion(e,source);else for(let u of s.units)if(alive(u)&&dist(u,e)<=4&&man(u,e)<=4&&(dist(u,e)===0||ray(u,e,{range:4}))){u.blind=2;log(`${u.id} aveuglé pour 2 de ses tours.`)}}for(let e of s.effects)if(e.owner!==t)e.left--;s.effects=s.effects.filter(e=>e.left>0);check();if(s.stage!=='play'){render();return}s.turn=enemy(t);s.ap=2;s.turnTime=40;selected=null;mode='move';render();schedule();}
function collectCash(u){if(s.ap<CASH.cost||!s.brief||u.x!==CASH.x||u.y!==CASH.y)return false;s.brief=false;earn(u.t,'brief',CASH.reward);u.watch=null;log(u.id+' récupère la mallette +'+CASH.reward+' €');spend(CASH.cost);return true;}
function spend(n=1){if(s.stage==='play'){walkClose();s.ap-=n;if(s.ap<=0)endTurn();else {render();schedule()}}else render();}
function pickup(u,k){let idx=s.drops.findIndex(o=>o.x===u.x&&o.y===u.y&&o.k===k);if(idx<0)return false;if(u.dog){if(u.inv.length)return false;u.inv.push(k)}else if(W[k]){drop(u,u.w);u.w=k;u.loaded=true;u.cad=0}else{if(free(u)<=0||k===SHOES&&u.inv.includes(SHOES))return false;u.inv.push(k)}let ids=markRecovery(s.drops[idx],u.t);if(u.dog)u.cargoInsuranceIds=ids;else if(W[k])u.weaponInsuranceIds=ids;s.drops.splice(idx,1);u.watch=null;log(u.id+' récupère '+k+'.');spend();return true;}
function hand(u,v,k){if(!u||!v||u.t!==v.t||dist(u,v)!==1||!u.inv.includes(k))return false;if(v.dog){if(v.inv.length)return false;v.inv.push(k)}else if(W[k]){drop(v,v.w);v.w=k;v.loaded=true;v.cad=0}else{if(free(v)<=0||k===SHOES&&v.inv.includes(SHOES))return false;v.inv.push(k)}if(u.dog&&W[k]){if(v.dog)v.cargoInsuranceIds=u.cargoInsuranceIds||[];else v.weaponInsuranceIds=u.cargoInsuranceIds||[];delete u.cargoInsuranceIds}u.inv.splice(u.inv.indexOf(k),1);u.watch=null;spend();return true;}
function plant(u){if(u.dog||!carry(u)||!site(u.x,u.y)||s.bomb||s.ap<2)return;u.inv.splice(u.inv.indexOf('Bombe'),1);u.watch=null;s.bomb={x:u.x,y:u.y};log('Bombe posée.');spend(2)}function defuse(u){if(!s.bomb||u.dog||u.t===s.attack||!u.inv.includes('Kit')||s.ap<2||dist(u,s.bomb)!==0||effect(s.bomb.x,s.bomb.y,'fire'))return;finish(u.t,'bombe désamorcée');render();}
function actionCell(x,y){if(moving)return;let u=current(),v=at(x,y),p={x,y};if(s.stage==='deploy'){if(v&&v.t===s.shopTeam){selected=v.id;render();return}if(u&&u.t===s.shopTeam&&!v&&spawn(u.t===s.attack,x,y)){u.x=x;u.y=y;render()}return}if(s.stage!=='play'||paused||s.ai&&s.turn==='B')return;inspectedGround=p;if(s.ap===0&&mode!=='move')return;if(u&&mode==='hand'&&v&&hand(u,v,item))return;if(u&&mode==='grenade'&&throwGrenade(u,p,item)){spend();return}if(u&&mode==='watch'&&canWatch(u)&&dist(u,p)>0&&aligned(u,p)){previewWatch=direction(u,p);render();return}if(u&&['shoot','burst','knife'].includes(mode)&&s.ap>=(mode==='burst'?2:1)&&attack(u,p,mode)){spend(mode==='burst'?2:1);return}if(v&&v.t!==s.turn){inspected=v.id;render();return}if(v&&v.t===s.turn){selected=v.id;inspected=null;mode='move';render();return}if(u&&mode==='move'&&man(u,p)===1&&walkPaths(u).has(key(x,y))){localWalk(u,p);return}render()}
function watchCells(u,d){let out=[];if(!alive(u)||!canWatch(u)||d===null||d===undefined)return out;let [dx,dy]=dirs[d];for(let n=1;n<=W[u.w].r;n++){let q={x:u.x+dx*n,y:u.y+dy*n};if(!ray(u,q,{range:W[u.w].r,through:u.w==='Flammes',smoke:u.w==='Flammes'}))break;out.push(key(q.x,q.y));if(u.w!=='Flammes'&&at(q.x,q.y,u.id))break}if(u.w==='AWP'&&live(enemy(u.t)).some(e=>dist(u,e)<=2))return [];return out}
function activateWatch(u,d){if(!canWatch(u)||s.ap<1)return;u.watch=d;previewWatch=null;mode='move';log(u.id+' surveille '+dn[d]+'.');let v=watchTarget(u);if(v)attack(u,v,'shoot',true);spend()}
function canWatch(u){return !u.dog&&!['Bouclier','Nonos'].includes(u.w)&&u.loaded&&!u.blind;}
function schedule(){if(!s.ai||s.stage!=='play'||s.turn!=='B'||paused||aiBusy||moving)return;aiBusy=true;let e=epoch;setTimeout(()=>{if(e!==epoch)return;aiBusy=false;if(!paused&&s.stage==='play'&&s.turn==='B')aiStep()},850)}
function shieldBlocks(u,v){return v.w==='Bouclier'&&[v.shield,(v.shield+1)%8,(v.shield+7)%8].includes(direction(v,u))}
function impact(u,v,d,knife=false,ballistic=false){if((ballistic||knife)&&shieldBlocks(u,v))return 0;let effective=knife?v.hp:v.hp+v.armor;return Math.min(d,effective)*2+(d>=effective?(v.dog?2:6):0)+(v.inv.includes('Bombe')||v.inv.includes('Kit')?Math.min(d,effective):0)}
function attackValue(u,p,k='shoot'){if(!canAttack(u,p,k))return 0;let v=at(p.x,p.y,u.id),targets=[],d=k==='burst'?3:u.w==='Minigun'?Math.min(u.cad+1,3):W[u.w].d,knife=k==='knife',ballistic=!knife&&!['Chien','Nonos','Bouclier','Flammes','Roquettes'].includes(u.w);if(knife){targets=v?[v]:[];d=1}else if(u.w==='Roquettes'){let cells=area(p);targets=s.units.filter(e=>alive(e)&&cells.includes(key(e.x,e.y)))}else if(u.w==='Double'){targets=live(enemy(u.t)).filter(e=>canAttack(u,e))}else if(u.w==='Flammes'){targets=s.units.filter(e=>alive(e)&&e!==u&&direction(u,e)===direction(u,p)&&ray(u,e,{range:3,through:true,smoke:true}))}else if(v)targets=[v];return targets.reduce((n,e)=>n+(e.t===u.t?-1.65:1)*impact(u,e,d,knife,ballistic),0)}
function tactical(u){let best={value:0};for(let v of live(enemy(u.t)))for(let k of ['shoot','knife','burst']){if(k==='burst'&&(u.w!=='Assaut'||s.ap<2))continue;let value=attackValue(u,v,k)/(k==='burst'?1.5:1);if(value>best.value)best={value,u,p:v,k}}if(u.w==='Roquettes'&&u.loaded){for(let [dx,dy] of dirs)for(let n=1;n<=3;n++){let p={x:u.x+dx*n,y:u.y+dy*n},value=attackValue(u,p);if(value>best.value)best={value,u,p,k:'shoot'}}}return best}
function routeDistances(goals){let m=new Map(),q=[];for(let p of goals){if(solid(p.x,p.y))continue;let k=key(p.x,p.y);if(!m.has(k)){m.set(k,0);q.push(p)}}for(let i=0;i<q.length;i++){let p=q[i],d=m.get(key(p.x,p.y));for(let [dx,dy] of orth){let x=p.x+dx,y=p.y+dy,k=key(x,y);if(solid(x,y)||blocked(p.x,p.y,x,y)||m.has(k))continue;m.set(k,d+1);q.push({x,y})}}return m}
function aiStep(){let own=live('B'),foes=live('J');if(s.bomb&&s.attack!=='B'&&s.ap===2){let u=own.find(u=>!u.dog&&u.inv.includes('Kit')&&dist(u,s.bomb)===0&&!effect(s.bomb.x,s.bomb.y,'fire'));if(u){defuse(u);return}}if(!s.bomb&&s.attack==='B'&&s.ap===2){let u=own.find(u=>!u.dog&&carry(u)&&site(u.x,u.y));if(u){plant(u);return}}let b=s.ap>=CASH.cost&&own.find(u=>u.x===CASH.x&&u.y===CASH.y&&s.brief);if(b){collectCash(b);return}
let best={value:0};for(let u of own){let t=tactical(u);if(t.value>best.value)best={...t,do:'attack'};if(!u.dog){for(let k of new Set(u.inv)){if(!['Explosive','Molotov','Flashbang'].includes(k))continue;for(let x=Math.max(0,u.x-4);x<=Math.min(16,u.x+4);x++)for(let y=Math.max(0,u.y-4);y<=Math.min(16,u.y+4);y++){let p={x,y};if(man(u,p)>4||man(u,p)===0||solid(x,y))continue;let cells=area(p),v=0;for(let e of s.units.filter(alive)){let affected=k==='Flashbang'?man(e,p)<=4&&(dist(e,p)===0||ray(e,p,{range:4})):cells.includes(key(e.x,e.y));if(!affected)continue;let n=k==='Explosive'?impact(u,e,2)*.65:k==='Molotov'?impact(u,e,1)*.7:(!e.dog&&!e.blind?2:0);v+=(e.t==='B'?-1.6:1)*n}if(v>best.value)best={value:v,u,p,k,do:'grenade'}}}}
if(!u.loaded&&!u.blind){let val=foes.some(e=>dist(u,e)<=W[u.w].r&&ray(u,e,{range:W[u.w].r})&&!shieldBlocks(u,e))?4:1.2;if(val>best.value)best={value:val,u,do:'reload'}}
let kitGoal=s.bomb&&s.attack!=='B'&&u.inv.includes('Kit')&&!u.dog,plantGoal=s.attack==='B'&&carry(u)&&!s.bomb&&!u.dog;let goals=kitGoal?[s.bomb]:plantGoal?Array.from({length:289},(_,i)=>({x:i%17,y:Math.floor(i/17)})).filter(p=>site(p.x,p.y)):s.brief&&u.dog?[CASH]:foes;let distances=routeDistances(goals),before=distances.get(key(u.x,u.y))??99,orig={x:u.x,y:u.y},initial=tactical(u).value;for(let p of paths(u).values()){let last=p[p.length-1],after=distances.get(key(last.x,last.y))??99;let fire=p.filter(q=>effect(q.x,q.y,'fire')).length;if(fire>=u.hp+u.armor)continue;Object.assign(u,last);let next=tactical(u).value;let threat=foes.reduce((sum,e)=>sum+(e.loaded&&!e.blind?Math.max(0,attackValue(e,u)):0),0);let pending=s.pending.filter(e=>e.owner!=='B'&&e.type==='Explosive'&&area(e).includes(key(last.x,last.y))).length;Object.assign(u,orig);let score=(before-after)*.42+Math.max(0,next-initial)*(s.ap===2?.8:.43)-threat*.10-fire*2-pending*4;if(kitGoal||plantGoal)score+=(before-after)*1.25+(after===0?4:0);if(s.brief&&last.x===CASH.x&&last.y===CASH.y)score+=2;if(score>best.value)best={value:score,u,p,do:'move'}}}
if(best.do==='attack'){attack(best.u,best.p,best.k);spend(best.k==='burst'?2:1)}else if(best.do==='grenade'){throwGrenade(best.u,best.p,best.k);spend()}else if(best.do==='reload'){best.u.loaded=true;best.u.watch=null;spend()}else if(best.do==='move'){moveAnimated(best.u,best.p)}else endTurn();}
const AI_LEVELS={easy:{name:'Facile',depth:1,width:7,nodes:12,ms:260},normal:{name:'Normal',depth:2,width:7,nodes:90,ms:500},hard:{name:'Difficile',depth:4,width:7,nodes:240,ms:1050},expert:{name:'Expert',depth:6,width:8,nodes:450,ms:1600}};
const AI_SITES=Array.from({length:289},(_,i)=>({x:i%17,y:Math.floor(i/17)})).filter(p=>site(p.x,p.y));
let aiSimulating=false,aiLast=null,aiLabRun=0;
function aiCopy(x){return JSON.parse(JSON.stringify(x))}
function aiWith(st,fn){let saved={s,fx,selected,mode,previewWatch,inspected,inspectedGround,moving,paused,aiBusy,epoch,sim:aiSimulating};try{s=aiCopy(st);s.ai=false;fx=[];moving=false;paused=false;aiSimulating=true;return fn()}finally{s=saved.s;fx=saved.fx;selected=saved.selected;mode=saved.mode;previewWatch=saved.previewWatch;inspected=saved.inspected;inspectedGround=saved.inspectedGround;moving=saved.moving;paused=saved.paused;aiBusy=saved.aiBusy;epoch=saved.epoch;aiSimulating=saved.sim}}
function aiApply(a){let u=unit(a.id),t=s.turn;if(a.op!=='end'&&(!alive(u)||u.t!==t))return false;
switch(a.op){
case 'move':if(!canStartWalk(u)||!a.path?.length)return false;for(let p of a.path){if(s.stage!=='play'||s.turn!==t||!alive(u))break;if(!walkStep(u,p))return false}if(s.walk?.id===u.id)finishWalk();return true;
case 'attack':if(s.ap<(a.k==='burst'?2:1)||!attack(u,a.p,a.k))return false;spend(a.k==='burst'?2:1);return true;
case 'grenade':if(s.ap<1||!throwGrenade(u,a.p,a.k))return false;spend();return true;
case 'watch':if(s.ap<1||!canWatch(u))return false;activateWatch(u,a.d);return true;
case 'reload':if(s.ap<1||u.loaded||!W[u.w].reload)return false;u.loaded=true;u.watch=null;spend();return true;
case 'rotate':if(s.ap<1||u.w!=='Bouclier'||u.shield===a.d)return false;u.shield=a.d;u.watch=null;spend();return true;
case 'cash':return collectCash(u);
case 'pickup':return s.ap>0&&pickup(u,a.k);
case 'plant':if(t!==s.attack||u.dog||s.ap<2||!carry(u)||!site(u.x,u.y)||s.bomb)return false;plant(u);return true;
case 'defuse':if(t===s.attack||u.dog||s.ap<2||!s.bomb||!u.inv.includes('Kit')||dist(u,s.bomb)!==0||effect(u.x,u.y,'fire'))return false;defuse(u);return true;
case 'end':endTurn();return true;default:return false}}
function aiTransition(st,a){return aiWith(st,()=>aiApply(a)?aiCopy(s):null)}
function aiThreat(u,foes){let max=0;for(let e of foes){if(!alive(e))continue;let v=attackValue(e,u,'shoot');if(dist(e,u)===1)v=Math.max(v,attackValue(e,u,'knife'));if(e.w==='Assaut')v=Math.max(v,attackValue(e,u,'burst')*.80);max=Math.max(max,v)}return max}

const aiTerrainCache=new Map(),aiPlanCache=new WeakMap();
const aiSitesBy={A:AI_SITES.filter(p=>site(p.x,p.y)==='A'),B:AI_SITES.filter(p=>site(p.x,p.y)==='B')};
function aiSiteMaps(){let sig=s.walls.join(';')+'#'+s.crates.join(';'),v=aiTerrainCache.get(sig);if(!v){v={A:routeDistances(aiSitesBy.A),B:routeDistances(aiSitesBy.B)};if(aiTerrainCache.size>16)aiTerrainCache.clear();aiTerrainCache.set(sig,v)}return v}
function aiSiteD(u,siteName,maps=aiSiteMaps()){return maps[siteName].get(key(u.x,u.y))??45}
function aiOtherSite(x){return x==='A'?'B':'A'}
function aiStrategic(t){
 let by=aiPlanCache.get(s);if(!by){by={};aiPlanCache.set(s,by)}if(by[t])return by[t];
 let own=humans(t).filter(alive),foes=humans(enemy(t)).filter(alive),maps=aiSiteMaps(),att=t===s.attack,assign={},roles={},demand={A:0,B:0},counts={A:0,B:0};
 for(let e of foes){let a=aiSiteD(e,'A',maps),b=aiSiteD(e,'B',maps),p=a<b?'A':b<a?'B':(e.x>=8?'A':'B');counts[p]++;let confidence=Math.min(1,Math.abs(a-b)/6);let w=1+(carry(e)?1.5:0);demand[p]+=w*(.55+.45*confidence);demand[aiOtherSite(p)]+=w*(.45-.45*confidence)}
 let carrier=own.find(carry),focus='A',quota=own.length,mode=att?'Assaut coordonné':'Défense équilibrée';
 if(s.bomb){focus=site(s.bomb.x,s.bomb.y)|| (s.bomb.x>=8?'A':'B');quota=own.length;mode=att?'Protection de la bombe':'Reprise du site'}
 else if(att){let value={};for(let k of ['A','B']){let d=own.map(u=>aiSiteD(u,k,maps)),avg=d.reduce((a,b)=>a+b,0)/Math.max(1,d.length),block=foes.reduce((n,u)=>n+Math.max(0,10-aiSiteD(u,k,maps))/10*(1+(W[u.w]?.p||0)/800),0);value[k]=avg*.65+(carrier?aiSiteD(carrier,k,maps)*.9:0)+block*4.4}focus=value.A<=value.B?'A':'B';mode='Concentration sur '+focus}
 else {focus=demand.A>=demand.B?'A':'B';let total=demand.A+demand.B,share=total?demand[focus]/total:.5;let max=counts[focus];quota=Math.min(own.length,Math.max(Math.ceil(own.length/2),Math.round(own.length*share)));if(own.length>=4&&foes.length>=3&&max>=Math.ceil(foes.length*.75)&&share>=.66){quota=Math.min(own.length-1,Math.max(quota,own.length-1));mode='Renfort anticipé '+focus}else if(own.length>1)quota=Math.min(own.length-1,quota)}
 // Reserve the closest weak-site anchor; all other units are deliberately reassigned.
 let weak=aiOtherSite(focus),reserved=att||s.bomb?[]:own.slice().sort((a,b)=>(aiSiteD(a,weak,maps)-aiSiteD(a,focus,maps))-(aiSiteD(b,weak,maps)-aiSiteD(b,focus,maps))||a.id.localeCompare(b.id)).slice(0,Math.max(0,own.length-quota));
 for(let u of own){assign[u.id]=reserved.includes(u)?weak:focus;roles[u.id]=reserved.includes(u)?'Ancre':carry(u)?'Porteur':u.inv.includes('Kit')?'Kit':u.w==='AWP'?'Couverture':u.w==='Bouclier'?'Protection':u.inv.some(k=>['Fumigène','Molotov','Explosive','Flashbang'].includes(k))?'Soutien':'Renfort'}
 return by[t]={focus,weak,quota,counts,demand,assign,roles,mode,maps,active:own.length>=3&&foes.length>=3,att}
}
function aiStrategicWeight(u){let p=aiStrategic(u.t);if(!p.active||u.dog||s.bomb)return 0;let k=p.assign[u.id];if(!k)return 0;let d=aiSiteD(u,k,p.maps);if(p.att)return carry(u)?1.65:d>4?1.05:.30;if(p.mode.startsWith('Renfort')&&k===p.focus)return d>4?2.45:.65;return d>5?.85:.30}
function aiStrategicScore(t){let p=aiStrategic(t);if(!p.active||s.bomb)return 0;let score=0;for(let u of humans(t).filter(alive)){let k=p.assign[u.id],d=aiSiteD(u,k,p.maps);if(!k)continue;let w=aiStrategicWeight(u); // fixed positive positional rewards, never a penalty for being alive
 if(p.att)score+=Math.max(0,32-d)*(carry(u)?1.3:.85);
 else score+=Math.max(0,32-d)*(p.mode.startsWith('Renfort')&&k===p.focus?1.85:.55);
 }return score}
function aiDescribe(st,t){return aiWith(st,()=>{let p=aiStrategic(t);return {mode:p.mode,focus:p.focus,quota:p.quota,counts:p.counts,assign:{...p.assign},distances:Object.fromEntries(humans(t).filter(alive).map(u=>[u.id,aiSiteD(u,p.assign[u.id]||p.focus,p.maps)]))}})}

function aiGoals(u,foes){let t=u.t;if(t===s.attack&&!s.bomb){if(carry(u)){let p=aiStrategic(t);return p.active?aiSitesBy[p.focus]:AI_SITES}if(!live(t).some(carry)){let d=s.drops.filter(o=>o.k==='Bombe');if(d.length&&!u.dog&&free(u)>0)return d}}if(t!==s.attack&&s.bomb){if(u.inv.includes('Kit'))return [s.bomb];if(!live(t).some(v=>v.inv.includes('Kit'))){let d=s.drops.filter(o=>o.k==='Kit');if(d.length&&free(u)>0&&!u.dog)return d}}if(s.brief&&u.dog)return [CASH];if(!s.bomb&&!u.dog){let p=aiStrategic(t),k=p.assign[u.id];if(p.active&&k)return aiSitesBy[k]}if(s.bomb&&t===s.attack)return [s.bomb,...foes];if(!s.bomb&&t!==s.attack){let carrier=foes.find(carry);return carrier?[carrier,...AI_SITES]:AI_SITES}return foes}
function aiObjective(u){return !s.bomb&&u.t===s.attack&&carry(u)||s.bomb&&u.t!==s.attack&&u.inv.includes('Kit')}

function aiEval(st,t){return aiWith(st,()=>{if(s.stage!=='play')return s.roundWinner===t?10000:-10000;let score=0,pressure=s.bomb?enemy(s.attack):s.attack,clock=s.clock[s.bomb?'defuse':'attack'],urgent=1+(1-Math.min(1,clock/600))*.65;
for(let team of teams){let own=live(team),foes=live(enemy(team)),v=0;for(let u of own){v+=(u.dog?4:20)+u.hp*4+u.armor*2.7+(W[u.w].p||0)*.009+u.inv.reduce((n,k)=>n+itemValue(k)*.006,0);if(!u.loaded)v-=1.5;if(u.blind)v-=2;if(effect(u.x,u.y,'fire'))v-=5;if(u.watch!==null)v+=.45+Math.min(5,watchCells(u,u.watch).length)*.16;
let threat=aiThreat(u,foes);v-=threat*(s.turn===team?.19:.60);
let goals=aiGoals(u,foes),d=Math.min(35,...goals.map(p=>man(u,p)));if(aiObjective(u)){v+=4+(25-Math.min(25,d))*.40*urgent}else v+=(18-Math.min(18,d))*(team===pressure?.17:.09);
if(!s.bomb&&team===s.attack&&carry(u)&&site(u.x,u.y))v+=4*urgent;
if(s.bomb&&team!==s.attack&&u.inv.includes('Kit')&&dist(u,s.bomb)===0)v+=8*urgent;
if(s.pending.some(e=>e.owner!==team&&e.type==='Explosive'&&area(e).includes(key(u.x,u.y))))v-=6;if(s.pending.some(e=>e.owner!==team&&e.type==='Flashbang'&&man(u,e)<=4&&(dist(u,e)===0||ray(u,e,{range:4}))))v-=3.5;
if(s.brief&&u.x===CASH.x&&u.y===CASH.y)v+=.6;
}for(let e of s.effects.filter(e=>e.owner===team&&e.type==='smoke')){let cells=e.cells,blockedW=foes.filter(f=>f.watch!==null&&e.cells.some(k=>{let [x,y]=k.split(',').map(Number);let p={x,y};return direction(f,p)===f.watch&&dist(f,p)<=W[f.w].r&&aligned(f,p)})).length;let protectedOwn=own.filter(u=>cells.includes(key(u.x,u.y))&&(carry(u)||u.inv.includes('Kit'))).length;v+=Math.min(4,blockedW*2.5+protectedOwn*1.1)}v+=s.money[team]*.010;v+=aiStrategicScore(team);if(s.bomb&&team===s.attack)v+=80;if(s.bomb&&team!==s.attack&&!own.some(u=>u.inv.includes('Kit')))v-=6;score+=(team===t?1:-1)*v}
return score})}
function aiSafePaths(u,foes){let watchers=foes.filter(e=>e.watch!==null&&canWatch(e));if(!watchers.length&&!s.effects.some(e=>e.type==='fire'))return walkPaths(u).values();let from={x:u.x,y:u.y},limit=movementLeft(u),costs=new Map(),best=new Map(),visited=new Set([key(u.x,u.y)]);
function risk(p){let k=key(p.x,p.y);if(costs.has(k))return costs.get(k);let old={x:u.x,y:u.y};Object.assign(u,p);let value=effect(p.x,p.y,'fire')?6:0;for(let e of watchers)if(direction(e,u)===e.watch&&canAttack(e,u))value+=Math.max(1,attackValue(e,u))*1.7;Object.assign(u,old);costs.set(k,value);return value}
function walk(p,path,cost){if(path.length>=limit)return;for(let [dx,dy] of orth){let q={x:p.x+dx,y:p.y+dy},k=key(q.x,q.y);if(visited.has(k)||solid(q.x,q.y)||blocked(p.x,p.y,q.x,q.y)||at(q.x,q.y,u.id))continue;let np=[...path,q],nc=cost+risk(q)+.20,prev=best.get(k);if(!prev||nc<prev.cost)best.set(k,{path:np,cost:nc});visited.add(k);walk(q,np,nc);visited.delete(k)}}walk(from,[],0);return [...best.values()].map(v=>v.path)}

function aiCandidates(st,limit){return aiWith(st,()=>{let own=live(s.turn),foes=live(enemy(s.turn)),out=[],add=(a,r)=>out.push({...a,r});for(let u of own){let id=u.id,threat=aiThreat(u,foes);
if(s.ap===2&&s.bomb&&u.t!==s.attack&&!u.dog&&u.inv.includes('Kit')&&dist(u,s.bomb)===0&&!effect(u.x,u.y,'fire'))add({op:'defuse',id},1000);
if(s.ap===2&&!s.bomb&&u.t===s.attack&&!u.dog&&carry(u)&&site(u.x,u.y))add({op:'plant',id},50);
if(s.ap>=CASH.cost&&s.brief&&u.x===CASH.x&&u.y===CASH.y)add({op:'cash',id},4.2);
for(let o of s.drops.filter(o=>o.x===u.x&&o.y===u.y)){if((u.dog?u.inv.length===0:W[o.k]||free(u)>0)&&(!W[o.k]||W[o.k].p>W[u.w].p||u.dog))add({op:'pickup',id,k:o.k},['Kit','Bombe'].includes(o.k)?18:1+itemValue(o.k)/120)}
for(let v of foes)for(let k of ['shoot','knife','burst']){if(k==='burst'&&(u.w!=='Assaut'||s.ap<2))continue;let r=attackValue(u,v,k);if(r>0)add({op:'attack',id,p:{x:v.x,y:v.y},k},r*1.25/(k==='burst'?1.5:1))}
if(u.w==='Roquettes'&&u.loaded)for(let [dx,dy] of dirs)for(let n=1;n<=3;n++){let p={x:u.x+dx*n,y:u.y+dy*n},r=attackValue(u,p);if(r>0)add({op:'attack',id,p,k:'shoot'},r*1.2)}
if(!u.loaded)add({op:'reload',id},1.6+(threat>0?1:0));
if(u.w==='Bouclier')for(let d of [0,2,4,6])if(d!==u.shield){let old=u.shield;u.shield=d;let gain=threat-aiThreat(u,foes);u.shield=old;if(gain>0)add({op:'rotate',id,d},gain*.9)}
if(canWatch(u))for(let d=0;d<8;d++){if(u.watch===d)continue;let cells=watchCells(u,d),near=foes.reduce((n,e)=>n+(cells.some(k=>{let [x,y]=k.split(',').map(Number);return man(e,{x,y})<=mobility(e)})?1:0),0);if(cells.length&&near)add({op:'watch',id,d},.8+near*.65+cells.length*.08)}
let goals=aiGoals(u,foes),distances=routeDistances(goals),before=distances.get(key(u.x,u.y))??40,orig={x:u.x,y:u.y},tac=tactical(u).value;
let moves=[];for(let path of aiSafePaths(u,foes)){let last=path.at(-1),after=distances.get(key(last.x,last.y))??40,fire=path.filter(q=>effect(q.x,q.y,'fire')).length;if(fire>=u.hp+u.armor)continue;
let react=0;for(let q of path){Object.assign(u,q);for(let e of foes)if(e.watch!==null&&direction(e,u)===e.watch&&canAttack(e,u))react=Math.max(react,attackValue(e,u))}
Object.assign(u,last);let danger=aiThreat(u,foes),next=tactical(u).value;Object.assign(u,orig);
let objective=Math.max(aiObjective(u)?2.0:.68,aiStrategicWeight(u));
let r=(before-after)*objective+(next-tac)*.32+(threat-danger)*.58-react*1.45-fire*4;if(last.x===CASH.x&&last.y===CASH.y&&s.brief)r+=3;if(s.pending.some(e=>e.owner!==u.t&&e.type==='Explosive'&&area(e).includes(key(last.x,last.y))))r-=5;
moves.push({op:'move',id,path,r})}moves.sort((a,b)=>b.r-a.r);out.push(...moves.slice(0,4));
if(!u.dog)for(let k of new Set(u.inv)){if(!['Explosive','Molotov','Flashbang','Fumigène'].includes(k))continue;let gs=[];for(let x=Math.max(0,u.x-4);x<=Math.min(16,u.x+4);x++)for(let y=Math.max(0,u.y-4);y<=Math.min(16,u.y+4);y++){let p={x,y};if(man(u,p)>4||man(u,p)===0||solid(x,y))continue;let cells=area(p),v=0;if(k==='Fumigène'){for(let e of foes)if(e.watch!==null){let wc=watchCells(e,e.watch);v+=wc.filter(k=>cells.includes(k)).length*.9}if(cells.includes(key(u.x,u.y)))v+=threat*.45;for(let f of foes)if(f.watch!==null){v+=cells.filter(k=>{let [x,y]=k.split(',').map(Number);let q={x,y};return aligned(f,q)&&direction(f,q)===f.watch&&dist(f,q)<=W[f.w].r}).length*.45}}else{for(let e of s.units.filter(alive)){let affected=k==='Flashbang'?man(e,p)<=4&&(dist(e,p)===0||ray(e,p,{range:4})):cells.includes(key(e.x,e.y));if(!affected)continue;v+=(e.t===u.t?-1.7:1)*(k==='Explosive'?impact(u,e,2)*.65:k==='Molotov'?impact(u,e,1)*.7:(!e.dog&&!e.blind?2:0))}}if(k==='Molotov'&&!s.bomb){let plan=aiStrategic(u.t);if(plan.active&&!plan.att&&foes.some(f=>man(f,p)<=3)&&!own.some(f=>cells.includes(key(f.x,f.y))))v+=Math.max(0,3-man(p,aiSitesBy[plan.focus][4])*.18)}if(v>0)gs.push({op:'grenade',id,p,k,r:v})}gs.sort((a,b)=>b.r-a.r);out.push(...gs.slice(0,2))}
}
out.sort((a,b)=>b.r-a.r);let chosen=[],seen=new Set();for(let a of out){let k=JSON.stringify({...a,r:0});if(seen.has(k))continue;seen.add(k);chosen.push(a);if(chosen.length>=limit)break}let addUnique=a=>{if(a&&!chosen.some(z=>JSON.stringify({...z,r:0})===JSON.stringify({...a,r:0})))chosen.push(a)};addUnique(out.find(a=>a.op==='move'));if(limit>=5){let movers=new Set(chosen.filter(a=>a.op==='move').map(a=>a.id));addUnique(out.find(a=>a.op==='move'&&!movers.has(a.id)));addUnique(out.find(a=>a.op==='grenade'&&a.r>=1.8))}chosen.push({op:'end',r:-1});return chosen})}

function aiChoose(st,level='normal',maxMs){let conf=AI_LEVELS[level]||AI_LEVELS.normal;maxMs=maxMs??conf.ms;let root=st.turn,nodes=0,start=Date.now(),done=1,exhausted=false;
const budget=()=>nodes>=conf.nodes||Date.now()-start>maxMs;
function expand(x,limit){let out=[];for(let a of aiCandidates(x,limit)){if(nodes>=conf.nodes)break;let next=aiTransition(x,a);if(!next)continue;nodes++;let value=aiEval(next,x.turn);if(a.op==='end'&&next.stage==='play')value-=.65;out.push({a,next,value})}return out.sort((a,b)=>b.value-a.value)}
function terminal(v){return v.stage!=='play'}
function fullTurn(x,width,secondWidth,forced=null){let actor=x.turn,first=forced||expand(x,width),plans=[];for(let z of first){if(budget()&&plans.length){exhausted=true;break}if(terminal(z.next)||z.next.turn!==actor){plans.push({a:z.a,next:z.next,value:z.value,path:[z.a]});continue}
let rest=expand(z.next,secondWidth);if(!rest.length){exhausted=true;continue}for(let y of rest){if(y.next.turn!==actor||terminal(y.next))plans.push({a:z.a,next:y.next,value:y.value,path:[z.a,y.a]})}
}return plans.sort((a,b)=>b.value-a.value)}
let first=expand(st,conf.width);if(!first.length)return {action:{op:'end'},nodes,ms:Date.now()-start,depth:0};let best={...first[0],path:[first[0].a]},initial=best;
if(first[0].value>=10000||level==='easy')return {action:best.a,nodes,ms:Date.now()-start,depth:1};
let plans=fullTurn(st,conf.width,level==='normal'?4:5,first);if(plans.length){best=plans[0];done=Math.max(...best.path.map((_,i)=>i+1))}if(!plans.length||level==='normal'||best.value>=10000)return {action:best.a,nodes,ms:Date.now()-start,depth:done};
let candidates=[],seen=new Set();for(let z of plans){let sig=JSON.stringify({...z.a,r:0});if(seen.has(sig))continue;seen.add(sig);candidates.push(z);if(candidates.length>=(level==='expert'?4:3))break}
let tested=[];for(let z of candidates){if(budget())break;if(terminal(z.next)){tested.push({...z,robust:z.value,reply:null});continue}
let reply=fullTurn(z.next,level==='expert'?4:3,2);if(!reply.length)break;let worst=reply[0],r=aiEval(worst.next,root);
// Penalize own unit losses under the opponent's best reply, retain some
// immediate positional merit for equally robust plans.
tested.push({...z,robust:r*.86+z.value*.14,reply:worst.next});
}if(tested.length===candidates.length&&tested.length){tested.sort((a,b)=>b.robust-a.robust);best=tested[0];done=4}
if(level==='expert'&&done===4&&tested.length&& !budget()){let deeper=[];for(let z of tested.slice(0,2)){if(budget())break;if(!z.reply||terminal(z.reply)){deeper.push({...z,deep:z.robust});continue}let continuation=fullTurn(z.reply,3,2);if(!continuation.length)break;deeper.push({...z,deep:continuation[0].value*.70+z.robust*.30})}if(deeper.length===Math.min(2,tested.length)){deeper.sort((a,b)=>b.deep-a.deep);best=deeper[0];done=6}}
return {action:best.a,nodes,ms:Date.now()-start,depth:done,plan:best.path}}
function aiApplyLive(a){if(a.op==='move'){let u=unit(a.id);if(!u)return endTurn();aiMovePath(u,a.path);return}if(!aiApply(a))endTurn()}
async function aiMovePath(u,path){let serial=epoch,t=s.turn;moving=true;try{for(let p of path){if(serial!==epoch||s.stage!=='play'||s.turn!==t||!alive(u))break;render();let b=document.querySelector('.board'),f=b?.querySelector('[data-pos="'+key(u.x,u.y)+'"]'),to=b?.querySelector('[data-pos="'+key(p.x,p.y)+'"]'),pawn=f?.querySelector('.pawn');if(b&&f&&to&&pawn){let a=pawn.getBoundingClientRect(),r=b.getBoundingClientRect(),z=to.getBoundingClientRect(),q=f.getBoundingClientRect(),g=pawn.cloneNode(true);g.classList.add('movingPawn');Object.assign(g.style,{left:(a.left-r.left-b.clientLeft)+'px',top:(a.top-r.top-b.clientTop)+'px',width:a.width+'px',height:a.height+'px'});pawn.style.visibility='hidden';b.append(g);g.getBoundingClientRect();g.style.transform='translate('+(z.left-q.left)+'px,'+(z.top-q.top)+'px)';await wait(170)}if(serial!==epoch)return;moving=false;if(!walkStep(u,p))break;if(s.stage!=='play'||s.turn!==t)break;moving=true}}finally{if(serial===epoch){moving=false;if(s.walk?.id===u.id)finishWalk();render();schedule()}}}

let aiQueued=null;
function aiBoardKey(st){return JSON.stringify([st.stage,st.turn,st.ap,st.bomb,st.units.map(u=>[u.id,u.x,u.y,u.hp,u.armor,u.loaded,u.watch,u.shield,u.blind,u.inv]),st.drops,st.effects,st.pending,st.walls,st.crates,st.brief])}
function aiStepNew(){if(s.stage!=='play'||s.turn!=='B')return;let action,level=s.aiLevel||'normal';if(aiQueued&&aiQueued.epoch===epoch&&aiQueued.key===aiBoardKey(s)&&aiTransition(s,aiQueued.action)){action=aiQueued.action;aiQueued=null}else{aiQueued=null;aiLast=aiChoose(s,level);action=aiLast.action;let next=aiTransition(s,action);if(aiLast.plan?.length>1&&next?.turn==='B'&&next.stage==='play')aiQueued={epoch,key:aiBoardKey(next),action:aiLast.plan[1]}}aiApplyLive(action)}


function aiShopNew(t){let own=humans(t),att=t===s.attack,budget=s.money[t],support=own.find(u=>carry(u)||u.inv.includes('Kit'))||own[0],others=own.filter(u=>u!==support);
 let buy=(u,k)=>{if(!u)return false;let before=s.money[t];shopBuy(u,k);return s.money[t]<before};
 let give=(u,k)=>{if(u&&free(u)>0&&!u.inv.includes(k)&&s.money[t]>=accessories[k])return buy(u,k);return false};
 let fighter=others.find(u=>u.w==='Assaut'||u.w==='Pompe'||u.w==='AWP')||others[0],utility=others.filter(u=>u!==fighter).sort((a,b)=>free(b)-free(a)||a.id.localeCompare(b.id))[0]||fighter;
 // First build a balanced combat + utility package, then fill out the squad.
 if(fighter?.w==='Pistolet'&&s.money[t]>=300)buy(fighter,'Assaut');
 if(att){give(support,'Fumigène');give(utility,'Flashbang');if(s.money[t]>=100&&support.armor===0)buy(support,'Légère')}
 else {give(utility,'Molotov');give(support,'Fumigène');if(s.money[t]>=100&&fighter?.armor===0)buy(fighter,'Légère')}
 let priorities=att?['Bouclier','Pompe','Assaut','AWP']:['AWP','Pompe','Assaut','Double'];
 for(let w of priorities){let u=others.find(u=>u.w==='Pistolet');if(u&&s.money[t]>=W[w].p+50)buy(u,w)}
 for(let u of own){if(s.money[t]<50)break;if(u===support||u.w==='Bouclier')give(u,'Fumigène');else if(att){give(u,'Flashbang');if(s.money[t]>=100)give(u,'Explosive')}else{if(s.money[t]>=100)give(u,'Molotov');give(u,'Flashbang')}}
 for(let u of own)if(s.money[t]>=100&&u.armor===0)buy(u,'Légère');
 if(s.money[t]>=150&&free(support)>0)give(support,SHOES);
}
function aiScenario(kind=0){return aiWith(s||{},()=>{fresh(false);s.stage='play';s.turn='B';s.attack='J';s.ap=2;s.brief=false;s.money={J:500,B:500};s.units=s.units.filter(u=>Number(u.id[1])<=2);s.walls=[];s.crates=[];let a=unit('J1'),a2=unit('J2'),b=unit('B1'),b2=unit('B2');Object.assign(a,{x:4,y:5,w:kind===0?'AWP':'Assaut',inv:['Fumigène'],armor:1});Object.assign(a2,{x:5,y:7,w:'Pompe',inv:[]});Object.assign(b,{x:9,y:5,w:kind===0?'AWP':'Assaut',inv:['Fumigène'],armor:1});Object.assign(b2,{x:8,y:7,w:'Pompe',inv:[]});
if(kind===0){a.inv=['Bombe'];b.inv=['Kit'];s.clock.attack=80}
if(kind===1){Object.assign(a,{x:13,y:4,w:'Pistolet',inv:['Bombe'],armor:0});Object.assign(b,{x:10,y:4,w:'Assaut',inv:['Kit'],armor:1});Object.assign(a2,{x:13,y:6,w:'Pompe'});Object.assign(b2,{x:10,y:6,w:'Pompe'});s.turn='J';s.clock.defuse=60;s.clock.attack=100}
if(kind===2){s.bomb={x:2,y:13};Object.assign(b,{x:2,y:13,inv:['Kit'],w:'Pistolet'});Object.assign(a,{x:5,y:13,w:'AWP',watch:null});s.turn='B'}
if(kind===3){Object.assign(b,{x:4,y:5,hp:1,armor:0,w:'Pistolet',inv:['Bombe']});Object.assign(a,{x:8,y:5,w:'AWP',watch:6});Object.assign(b2,{x:3,y:7,w:'Pompe'});Object.assign(a2,{x:9,y:7,w:'Pompe'});s.attack='B';s.clock.attack=80}
if(kind===4){Object.assign(b,{x:7,y:6,w:'Pistolet',hp:2,armor:0,inv:['Kit']});Object.assign(b2,{x:7,y:8,w:'Pistolet',hp:2,armor:0});Object.assign(a,{x:9,y:6,w:'Pompe',armor:0,hp:2,inv:['Bombe']});Object.assign(a2,{x:10,y:9,w:'AWP',armor:0,hp:2});s.turn='B';s.clock.attack=80}
if(kind===5){fresh(false);s.shopTeam='J';aiShopNew('J');deployDefaults('J');s.shopTeam='B';aiShopNew('B');deployDefaults('B');s.stage='play';s.ap=2;s.turn='B';s.clock.attack=100;s.clock.defuse=70}
return aiCopy(s)})}
function aiLabTick(st,actor,seconds=8){if(st.stage!=='play')return st;let a=aiCopy(st),pressured=a.bomb?enemy(a.attack):a.attack,k=a.bomb?'defuse':'attack';if(actor===pressured){a.clock[k]=Math.max(0,a.clock[k]-seconds);if(a.clock[k]===0)return aiWith(a,()=>{finish(a.bomb?a.attack:enemy(a.attack),'temps simulé écoulé');return aiCopy(s)})}return a}
function aiMetrics(st){let o={};for(let t of teams)o[t]={hp:st.units.filter(u=>u.t===t).reduce((n,u)=>n+Math.max(0,u.hp),0),alive:st.units.filter(u=>u.t===t&&u.hp>0&&!u.dog).length,money:st.money[t],gear:st.units.filter(u=>u.t===t&&u.hp>0).reduce((n,u)=>n+(W[u.w]?.p||0)+u.armor*100+u.inv.reduce((v,k)=>v+itemValue(k),0),0)};return o}


function aiComboScenario(n){let st=aiScenario(0);st.units=st.units.filter(u=>u.id==='B1'||u.id==='J1');st.brief=true;st.attack='J';st.turn='B';st.ap=2;st.clock.attack=100;let b=st.units.find(u=>u.t==='B'),j=st.units.find(u=>u.t==='J');Object.assign(b,{x:9,y:7,w:'Pompe',armor:0,hp:2,inv:['Kit'],loaded:true});let d=[[4,0],[0,4],[-4,0],[0,-4],[3,2],[-3,2],[4,1],[-4,-1]][n%8];Object.assign(j,{x:9+d[0],y:7+d[1],w:'Pistolet',armor:0,hp:2,inv:['Bombe'],loaded:true});return st}
function aiTrapScenario(n){let st=aiScenario(0);st.attack='J';st.turn='B';st.ap=2;st.brief=false;st.clock.attack=100;let b=st.units.find(u=>u.id==='B1'),b2=st.units.find(u=>u.id==='B2'),j=st.units.find(u=>u.id==='J1'),j2=st.units.find(u=>u.id==='J2');let sets=[[[7,7],[7,10],[9,7],[11,8]],[[7,7],[7,10],[9,7],[10,5]],[[7,7],[4,7],[7,9],[9,10]],[[7,7],[5,8],[9,7],[10,9]],[[7,7],[5,6],[9,7],[11,7]],[[7,7],[6,9],[9,7],[10,10]]][n%6];
for(let [i,u] of [b,b2,j,j2].entries())Object.assign(u,{x:sets[i][0],y:sets[i][1],hp:i===2?1:2,armor:0,w:i===3?'Pompe':i===1?'Assaut':'Pistolet',inv:[],watch:null,loaded:true,blind:0,cad:0});j.inv=['Bombe'];b2.inv=['Kit'];return st}
function aiRunTurn(st,level){let actions=[],nodes=0,ms=0,depth=0,actor=st.turn;while(st.stage==='play'&&st.turn===actor&&actions.length<2){let z=aiChoose(st,level);let next=aiTransition(st,z.action);if(!next)throw Error('Action non valide');actions.push(z.action.op);nodes+=z.nodes;ms+=z.ms;depth+=z.depth;st=next}return {st,actions,nodes,ms,depth}}


function aiRushScenario(k='A'){return aiWith(s||{},()=>{fresh(false);deployDefaults('J');deployDefaults('B');s.stage='play';s.turn='B';s.attack='J';s.ap=2;s.brief=false;let coords=k==='A'?[[13,11],[14,11],[15,11],[16,11],[13,12]]:[[1,2],[2,2],[1,3],[2,3],[1,4]];for(let [i,u] of humans('J').entries())Object.assign(u,{x:coords[i][0],y:coords[i][1],w:i===0?'Assaut':'Pistolet',armor:0,inv:i===0?['Bombe']:[]});for(let [i,u] of humans('B').entries()){u.inv=i===0?['Kit']:[];u.w=i===1?'Assaut':'Pistolet'}return aiCopy(s)})}
function aiRotationDistance(st,t,k,ids){return aiWith(st,()=>humans(t).filter(u=>alive(u)&&ids.includes(u.id)).reduce((n,u)=>n+aiSiteD(u,k),0))}
function aiShopFixture(t,amount,att){return aiWith(s||{},()=>{fresh(false);s.attack=att;s.shopTeam=t;s.money[t]=amount;aiShopNew(t);return {left:s.money[t],spent:amount-s.money[t],units:humans(t).map(u=>({id:u.id,w:u.w,armor:u.armor,inv:u.inv}))}})}
function aiUtilityScenario(kind){let st=aiScenario(0);st.attack='J';st.turn='B';st.ap=2;st.brief=false;let b=st.units.find(u=>u.id==='B1'),b2=st.units.find(u=>u.id==='B2'),j=st.units.find(u=>u.id==='J1'),j2=st.units.find(u=>u.id==='J2');Object.assign(b,{x:6,y:7,w:'Pistolet',inv:[kind],armor:0});Object.assign(b2,{x:5,y:5,w:'Pistolet',inv:['Kit'],armor:0});Object.assign(j,{x:9,y:7,w:'Pompe',hp:2,armor:0,inv:['Bombe'],watch:null});Object.assign(j2,{x:9,y:8,w:'Pompe',hp:2,armor:0,inv:[],watch:null});return st}

/* EXPERT ONLY. aiChoose and aiShopNew from 0.6 are retained verbatim. */
const aiNormal06=aiChoose;
const EXP_CONFIG={ms:2200,nodes:720};
const expCache=new WeakMap();

const expRouteCache=new Map();
function expRoute(points){let keys=points.map(p=>key(p.x,p.y)).sort().join(';'),sig=s.walls.join(';')+'#'+s.crates.join(';')+'#'+keys;let d=expRouteCache.get(sig);if(!d){d=routeDistances(points);if(expRouteCache.size>400)expRouteCache.clear();expRouteCache.set(sig,d)}return d}
function expDist(u,m){return m.get(key(u.x,u.y))??45}
function expObjectiveInfo(){let att=s.attack,def=enemy(att),attackers=humans(att).filter(alive),defenders=humans(def).filter(alive),carrier=attackers.find(carry),kits=defenders.filter(u=>u.inv.includes('Kit')),drop=s.drops.find(o=>o.k==='Kit'),maps=aiSiteMaps(),focus=s.bomb?(site(s.bomb.x,s.bomb.y)||'B'):carrier?['A','B'].sort((a,b)=>aiSiteD(carrier,a,maps)-aiSiteD(carrier,b,maps))[0]:aiStrategic(def).focus;
let target=s.bomb?[s.bomb]:aiSitesBy[focus],targetMap=expRoute(target),carrierMap=carrier?expRoute([carrier]):targetMap;
return {att,def,attackers,defenders,carrier,kits,drop,maps,focus,target,targetMap,carrierMap}}
function expObjectiveBonus(t){let p=expObjectiveInfo(),{att,def,attackers,defenders,carrier,kits,drop,targetMap,carrierMap}=p,score=0,sign=t===att?1:-1;
let kd=Math.min(45,...kits.map(u=>expDist(u,targetMap))),nearDef=defenders.map(u=>expDist(u,targetMap)).sort((a,b)=>a-b);
if(!s.bomb){
 if(carrier){let cd=expDist(carrier,targetMap),supports=attackers.filter(u=>u!==carrier).map(u=>expDist(u,carrierMap)).sort((a,b)=>a-b),siteSupport=attackers.filter(u=>u!==carrier).map(u=>expDist(u,targetMap)).sort((a,b)=>a-b);
 // A carrier far ahead of everybody is an exposed objective, not progress.
 score-=Math.max(0,(supports[0]??22)-4)*1.8+Math.max(0,(supports[1]??22)-7)*.65;
 score+=Math.max(0,14-(siteSupport[0]??25))*.9;
 if(cd<=4)score-=Math.max(0,(siteSupport[0]??25)-5)*1.8+Math.max(0,(siteSupport[1]??25)-8)*.7;
 if(cd<=3&&aiThreat(carrier,defenders)>0)score-=6;
 }
 // Rotate a kit before the plant and keep one defender close to support it.
 if(kits.length){score+=Math.min(32,kd)*2.5;if(kits.length>1)score-=5;for(let u of kits){if(aiThreat(u,attackers)>0)score+=aiThreat(u,attackers)*.75}}
 else score+=32;
}else{
 // A kit at the objective threatens an immediate loss. Support and denial
 // outweigh conserving a few ordinary hit points.
 let bd=attackers.map(u=>expDist(u,targetMap)).sort((a,b)=>a-b);
 score-=Math.max(0,(bd[0]??30)-2)*3+Math.max(0,(bd[1]??30)-5)*1.5;
 if(kits.length){score+=Math.min(22,kd)*1.5;for(let u of kits){let d=expDist(u,targetMap),threat=aiThreat(u,attackers);score+=threat*(d<=7?2.1:1.0);if(d===0)score-=85;else if(d<=mobility(u))score-=35;if(d<=7&&u.hp+u.armor<=2&&threat>0)score+=6}}
 else if(drop){let dm=expRoute([drop]),recoverers=defenders.filter(u=>free(u)>0),d=Math.min(45,...recoverers.map(u=>expDist(u,dm)));score+=Math.min(35,d)*3+8;}
 // Presence on the objective and ability to contest its nearest kit.
 if(s.effects.some(e=>e.type==='fire'&&e.cells.includes(key(s.bomb.x,s.bomb.y))))score+=18;
}

 // Reinforce the contested site before the plant and retain initiative after it.
 let helpers=defenders.filter(u=>!u.inv.includes('Kit')).map(u=>expDist(u,targetMap)).sort((a,b)=>a-b);
 let cd=carrier?expDist(carrier,targetMap):12;
 if(!s.bomb){
  let urgency=carrier?Math.max(.5,Math.min(1.7,(16-cd)/8)):.8;
  score+=helpers.slice(0,3).reduce((n,d,i)=>n+Math.min(24,d)*[3.0,2.1,1.05][i],0)*urgency;
  if(kits.length===0&&drop){let m=expRoute([drop]);score+=Math.min(30,...defenders.filter(u=>free(u)>0).map(u=>expDist(u,m)))*2.8;}
  if(carrier){let danger=aiThreat(carrier,defenders);score-=danger*1.1;}
 }else{
  let urgency=1+Math.max(0,1-s.clock.defuse/600)*2;
  score+=helpers.slice(0,2).reduce((n,d,i)=>n+Math.min(22,d)*[2.3,1.25][i],0)*urgency;
  score+=Math.min(30,kd)*2.2*urgency;
  if(kits.length&&kd<=5){let closest=kits.slice().sort((a,b)=>expDist(a,targetMap)-expDist(b,targetMap))[0];let contest=attackers.filter(u=>expDist(u,targetMap)<=4);let cover=defenders.filter(u=>u!==closest);score+=contest.reduce((n,u)=>n+Math.max(0,4-expDist(u,targetMap))*1.5,0)*urgency;for(let u of contest)score-=aiThreat(u,cover)*.45*urgency;}
 }

return sign*score}
function expGoals(u,p){if(u.dog)return null;if(!s.bomb){if(u.t===p.def){if(!p.kits.length&&p.drop&&free(u)>0)return [p.drop];return p.target;}if(u.t===p.att&&!carry(u)&&p.carrier)return [p.carrier];if(u.t===p.att&&carry(u))return p.target}
else if(u.t===p.def){if(u.inv.includes('Kit'))return p.target;if(!p.kits.length&&p.drop&&free(u)>0)return [p.drop];return p.target}else{let k=p.kits.slice().sort((a,b)=>expDist(a,p.targetMap)-expDist(b,p.targetMap))[0];return k&&expDist(k,p.targetMap)<=7?[k]:p.target}
return null}

function expEval(st,t){let saved=expCache.get(st);if(saved&&saved[t]!==undefined)return saved[t];let val=aiWith(st,()=>{if(s.stage!=='play')return s.roundWinner===t?10000:-10000;let maps=aiSiteMaps(),att=s.attack,def=enemy(att),own=live(t),foes=live(enemy(t)),pressure=s.bomb?def:att,remaining=s.clock[s.bomb?'defuse':'attack'],urg=1+Math.max(0,1-remaining/600)*1.6;
function sideValue(team){let us=live(team),them=live(enemy(team)),v=0;for(let u of us){v+=(u.dog?5:28)+u.hp*5+u.armor*3.5+W[u.w].p*.012+u.inv.reduce((n,k)=>n+itemValue(k)*.009,0);if(!u.loaded)v-=2.2;if(u.blind)v-=3;if(effect(u.x,u.y,'fire'))v-=6;if(u.watch!==null)v+=1.2;let threat=aiThreat(u,them);v-=threat*(s.turn===team?.20:.95);if(s.turn===team&&s.ap>0)v+=tactical(u).value*.22;
if(s.pending.some(e=>e.owner!==team&&e.type==='Explosive'&&area(e).includes(key(u.x,u.y))))v-=9;if(s.pending.some(e=>e.owner!==team&&e.type==='Flashbang'&&man(u,e)<=4&&(dist(u,e)===0||ray(u,e,{range:4}))))v-=3;
let nearest=Math.min(25,...them.map(e=>man(u,e)));if(team===pressure)v+=(25-nearest)*.14;else v+=(25-nearest)*.05;
if(s.brief&&u.x===CASH.x&&u.y===CASH.y)v+=2.5;
}
v+=s.money[team]*.013;return v}
let v=sideValue(t)-sideValue(enemy(t));let attackers=live(att),defenders=live(def),carrier=attackers.find(carry),kits=defenders.filter(u=>u.inv.includes('Kit'));
let obj=0;if(!s.bomb){if(carrier){let ds=['A','B'].map(k=>{let distance=aiSiteD(carrier,k,maps),guard=defenders.reduce((n,u)=>n+Math.max(0,5-aiSiteD(u,k,maps))*.40,0);return {k,d:distance+guard}}).sort((a,b)=>a.d-b.d);let goal=ds[0];obj+=38-Math.min(38,goal.d)*2.1*urg;let d=aiSiteD(carrier,goal.k,maps);if(d===0)obj+=7;let support=attackers.filter(u=>u!==carrier).map(u=>Math.min(aiSiteD(u,goal.k,maps),man(u,carrier)+3)).sort((a,b)=>a-b);obj+=support.slice(0,2).reduce((n,x)=>n+Math.max(0,12-x)*.55,0);
let gd=defenders.map(u=>aiSiteD(u,goal.k,maps)).sort((a,b)=>a-b);obj-=gd.slice(0,Math.min(3,gd.length)).reduce((n,d)=>n+Math.max(0,13-d)*.75,0);
}else{let drop=s.drops.find(o=>o.k==='Bombe');obj-=drop?18+Math.min(30,...attackers.filter(u=>!u.dog&&free(u)>0).map(u=>man(u,drop)))*1.5:45}}
else{let dmap=routeDistances([s.bomb]);let kd=Math.min(40,...kits.map(u=>dmap.get(key(u.x,u.y))??40));obj+=68+kd*1.65*urg;if(kd===0)obj-=30;if(!kits.length){let drop=s.drops.find(o=>o.k==='Kit');obj+=drop?20:70}for(let u of attackers){let d=man(u,s.bomb);obj+=Math.max(0,8-d)*.5}if(effect(s.bomb.x,s.bomb.y,'fire'))obj+=12}
return v+(t===att?obj:-obj)+expObjectiveBonus(t)
});let z=saved||{};z[t]=val;expCache.set(st,z);return val}
function expActions(st,width){let base=aiCandidates(st,Math.max(12,width*2));return aiWith(st,()=>{let own=live(s.turn),foes=live(enemy(s.turn)),out=base.slice(),seen=new Set(base.map(a=>JSON.stringify({...a,r:0}))),push=a=>{let k=JSON.stringify({...a,r:0});if(!seen.has(k)){seen.add(k);out.push(a)}};
let info=expObjectiveInfo();for(let u of own){let orig={x:u.x,y:u.y},threat=aiThreat(u,foes),goal=expGoals(u,info)||aiGoals(u,foes),map=expRoute(goal),d0=map.get(key(u.x,u.y))??40,targets=[];
for(let path of aiSafePaths(u,foes)){let p=path.at(-1),fire=path.filter(q=>effect(q.x,q.y,'fire')).length;if(fire>=u.hp+u.armor)continue;let risk=0;for(let q of path){Object.assign(u,q);for(let f of foes)if(f.watch!==null&&direction(f,u)===f.watch&&canAttack(f,u))risk+=Math.max(0,attackValue(f,u))}Object.assign(u,p);let attack=tactical(u).value,danger=aiThreat(u,foes),progress=d0-(map.get(key(p.x,p.y))??40),obj=aiObjective(u);let important=u.inv.includes('Kit')||carry(u),score=attack*1.05-danger*(important?1.6:.68)-risk*(important?2.5:1.4)-fire*6+progress*(important?3.5:1.8);if(s.bomb&&u.inv.includes('Kit')&&dist(u,s.bomb)===0)score+=20;if(s.bomb&&!info.kits.length&&info.drop&&u.t===info.def&&free(u)>0&&dist(u,info.drop)===0)score+=18;if(!s.bomb&&carry(u)&&site(p.x,p.y))score+=12;if(s.brief&&p.x===CASH.x&&p.y===CASH.y)score+=4;Object.assign(u,orig);targets.push({op:'move',id:u.id,path,r:score})}
targets.sort((a,b)=>b.r-a.r);if(targets.length){push(targets[0]);let second=targets.find(a=>a.path.at(-1).x!==targets[0].path.at(-1).x||a.path.at(-1).y!==targets[0].path.at(-1).y);if(second)push(second);if(u.inv.includes('Kit')||carry(u)||s.bomb&&!info.kits.length&&info.drop&&u.t===info.def){let goalMove=targets.slice().sort((a,b)=>expDist(a.path.at(-1),map)-expDist(b.path.at(-1),map)||b.r-a.r)[0];push(goalMove)}}for(let v of foes){if(!v.inv.includes('Kit')&&!v.inv.includes('Bombe'))continue;for(let k of ['shoot','knife','burst'])if((k!=='burst'||u.w==='Assaut'&&s.ap>=2)&&attackValue(u,v,k)>0)push({op:'attack',id:u.id,p:{x:v.x,y:v.y},k,r:attackValue(u,v,k)+12})}for(let o of s.drops.filter(o=>o.x===u.x&&o.y===u.y&&['Kit','Bombe'].includes(o.k)))if(!u.dog&&free(u)>0)push({op:'pickup',id:u.id,k:o.k,r:25})
}
return out})}

function expPlantWindow(st){return aiWith(st,()=>{if(s.stage!=='play'||s.turn!==s.attack||s.bomb||s.ap!==2)return null;let p=expObjectiveInfo(),u=p.carrier;if(!u||!site(u.x,u.y))return null;let m=expRoute([u]),supports=p.attackers.filter(v=>v!==u),near=supports.filter(v=>expDist(v,m)<=5),kitD=Math.min(45,...p.kits.map(v=>expDist(v,m))),closeFoes=p.defenders.filter(v=>expDist(v,m)<=4).length,danger=aiThreat(u,p.defenders);
 let safe=(near.length>=1&&kitD>3&&danger<8)||(kitD>6&&danger===0&&closeFoes<=1)||(p.kits.length===0&&near.length>=1&&danger<8);
 if(s.clock.attack<=72&&kitD>3)safe=true;
 if(s.clock.attack<=24)safe=true;
 return safe?{op:'plant',id:u.id}:null})}

function expChoose(st,maxMs){let forced=expPlantWindow(st);if(forced)return {action:forced,plan:[forced],nodes:1,depth:1,ms:0};let start=Date.now(),limit=maxMs??EXP_CONFIG.ms,nodes=0,root=st.turn,done=1;const expired=()=>Date.now()-start>limit||nodes>=EXP_CONFIG.nodes;let value=x=>expEval(x,root);
function expand(x,w,wide=false){let out=[],actor=x.turn;let acts=wide?expActions(x,w):aiCandidates(x,w);for(let a of acts){if(nodes>=EXP_CONFIG.nodes)break;let y=aiTransition(x,a);if(!y)continue;nodes++;let v=expEval(y,actor);if(a.op==='end'&&y.stage==='play')v-=.5;out.push({a,next:y,value:v})}out.sort((a,b)=>b.value-a.value);return out}
function turns(x,w,second,wide=false){let actor=x.turn,first=expand(x,w,wide),rank=first.slice(0,w);let bestBy=new Set(rank.map(z=>z.a.id+':'+z.a.op));if(wide)for(let z of first){let k=z.a.id+':'+z.a.op;if(!bestBy.has(k)){rank.push(z);bestBy.add(k)}if(rank.length>=w+3)break}
let plans=[];for(let z of rank){if(expired()&&plans.length)break;if(z.next.stage!=='play'||z.next.turn!==actor){plans.push({a:z.a,next:z.next,value:z.value,path:[z.a]});continue}
let rest=expand(z.next,second,wide);for(let y of rest.slice(0,second+1)){if(y.next.stage!=='play'||y.next.turn!==actor)plans.push({a:z.a,next:y.next,value:y.value,path:[z.a,y.a]})}}
return plans.sort((a,b)=>b.value-a.value)}
let plans=turns(st,8,5,true);if(!plans.length){let a=aiNormal06(st,'normal');return {...a,ms:Date.now()-start,nodes:nodes+a.nodes}}let best=plans[0];done=best.path.length;if(best.value>=10000)return {action:best.a,plan:best.path,nodes,depth:done,ms:Date.now()-start};
let shortlist=[],seen=new Set();for(let z of plans){let sig=JSON.stringify({...z.a,r:0});if(seen.has(sig))continue;seen.add(sig);shortlist.push(z);if(shortlist.length>=6)break}
let tested=[];for(let z of shortlist){if(expired()&&tested.length)break;if(z.next.stage!=='play'){tested.push({...z,robust:z.value,reply:null});continue}
let replies=turns(z.next,4,3,false);if(!replies.length)break;let reply=replies[0],worst=value(reply.next);let robust=worst*.85+z.value*.15;tested.push({...z,robust,reply:reply.next})}
if(tested.length){tested.sort((a,b)=>b.robust-a.robust);best=tested[0];done=4}
if(tested.length>=2&&!expired()){let deep=[];for(let z of tested.slice(0,2)){if(expired())break;if(!z.reply||z.reply.stage!=='play'){deep.push({...z,deep:z.robust});continue}let continuation=turns(z.reply,3,2,false);if(!continuation.length)break;deep.push({...z,deep:continuation[0].value*.65+z.robust*.35})}if(deep.length===2){deep.sort((a,b)=>b.deep-a.deep);best=deep[0];done=6}}
return {action:best.a,plan:best.path,nodes,depth:done,ms:Date.now()-start}}
function expDispatch(st,l='normal',ms){return l==='expert'?expChoose(st,ms):aiNormal06(st,l,ms)}
/* Fixed test fixtures, no handicaps: full Hangar layout and same loadout policy for both. */
function expFixture(kind=0){return aiWith(aiScenario(5),()=>{s.clock={attack:600,defuse:600};s.brief=true;s.turn='B';s.ap=2;s.attack='J';if(kind===1||kind===2){let rush=aiRushScenario(kind===1?'A':'B');for(let u of humans('J')){let p=rush.units.find(v=>v.id===u.id);u.x=p.x;u.y=p.y}}
if(kind===3){for(let u of humans('J'))u.armor=1;for(let u of humans('B'))u.armor=1;}
return aiCopy(s)})}
function expReport(st){return {winner:st.roundWinner,reason:st.logs[0],bomb:!!st.bomb,clock:st.clock,metrics:aiMetrics(st)}}
function aiExpressUI(parent){let out=el('div','','aiLabResults');parent.append(btn('Tests tactiques · 4 niveaux',async()=>{let run=++aiLabRun;out.replaceChildren();let msg=el('p','Démarrage…');out.append(msg);for(let level of Object.keys(AI_LEVELS)){let combo=0,safe=0;for(let i=0;i<8;i++){if(run!==aiLabRun)return;let t=aiRunTurn(aiComboScenario(i),level);if(t.st.roundWinner==='B'&&t.st.units.find(u=>u.id==='B1').hp===2)combo++;msg.textContent=AI_LEVELS[level].name+' · '+(i+1)+'/8';await wait(0)}let d=aiScenario(2),w=aiScenario(3);let x=aiTransition(d,aiChoose(d,level).action),y=aiTransition(w,aiChoose(w,level).action);safe=(x?.roundWinner===d.turn?1:0)+(y?.units.find(u=>u.id==='B1').hp>0?1:0);out.append(el('p',AI_LEVELS[level].name+' : '+combo+'/8 combinaisons gagnantes · '+safe+'/2 tests objectif/survie'));await wait(0)}msg.textContent='Tests terminés.'}),out)}


function expTournamentFixture(k){return aiWith(expFixture(k===1||k===2?k:0),()=>{if(k>=3){fresh(false);s.money.J=s.money.B=k===3?1000:1500;for(let t of teams){s.shopTeam=t;aiShopNew(t);deployDefaults(t)}s.stage='play';s.turn='B';s.ap=2;s.clock={attack:600,defuse:600};if(k===4){let a=humans('J'),z=deployZones.attack[0],choices=slots(true).filter(p=>inZone(z,p.x,p.y)&&!solid(p.x,p.y));for(let [i,u] of a.entries())Object.assign(u,choices[i])}}return aiCopy(s)})}
const EXP_ROUNDS=['Départ classique · 500 €','Rush A · 500 €','Rush B · 500 €','Départ classique · 1 000 €','Rush B · 1 500 €'];
const EXP_REFERENCE=[[0,"B","expert",58,3,0,"Attaque éliminée"],[0,"J","expert",60,3,1,"Temps désamorçage écoulé"],[1,"B","expert",53,4,0,"Attaque éliminée"],[1,"J","expert",48,2,2,"Temps désamorçage écoulé"],[2,"B","expert",32,5,4,"Bombe désamorcée"],[2,"J","expert",56,2,3,"Temps désamorçage écoulé"],[3,"B","expert",60,3,2,"Temps attaque écoulé"],[3,"J","expert",64,3,1,"Temps désamorçage écoulé"],[4,"B","expert",32,5,3,"Bombe désamorcée"],[4,"J","expert",47,5,2,"Aucun kit disponible"]];

/* Expert V7: adversarial tactical verification, independent of Normal's beam. */
const expOldChoose=expChoose;
function expMaterial(st,t){let v=0;for(let u of st.units)if(u.t===t&&u.hp>0)v+=(u.dog?5:30)+u.hp*5+u.armor*3.5+(W[u.w]?.p||0)*.014+u.inv.reduce((n,k)=>n+(k==='Kit'||k==='Bombe'?15:itemValue(k)*.008),0);return v}
function expHarm(before,after,t){if(after.stage!=='play')return after.roundWinner===t?-10000:10000;let e=enemy(t);return expMaterial(before,t)-expMaterial(after,t)-.70*(expMaterial(before,e)-expMaterial(after,e))}
function expShotsHere(u,foes,ap){let a=[];for(let v of foes){for(let k of ['shoot','knife','burst']){if(k==='burst'&&(u.w!=='Assaut'||ap<2))continue;let r=attackValue(u,v,k);if(r>0)a.push({op:'attack',id:u.id,p:{x:v.x,y:v.y},k,r})}}
if(u.w==='Roquettes'&&u.loaded&&!u.blind)for(let [dx,dy] of dirs)for(let n=1;n<=3;n++){let p={x:u.x+dx*n,y:u.y+dy*n};if(foes.some(v=>dist(v,p)<=1)){let r=attackValue(u,p,'shoot');if(r>0)a.push({op:'attack',id:u.id,p,k:'shoot',r})}}
let seen=new Set();return a.filter(z=>{let k=JSON.stringify([z.id,z.p,z.k]);if(seen.has(k))return false;seen.add(k);return true})}

function expObjectiveActions(u,ap){let a=[];if(u.dog?u.inv.length===0:free(u)>0)for(let o of s.drops.filter(o=>o.x===u.x&&o.y===u.y&&['Kit','Bombe'].includes(o.k)))a.push({op:'pickup',id:u.id,k:o.k,r:o.k==='Kit'&&s.bomb?100:20});if(ap>=2&&!u.dog){if(s.bomb&&u.t!==s.attack&&u.inv.includes('Kit')&&dist(u,s.bomb)===0&&!effect(u.x,u.y,'fire'))a.push({op:'defuse',id:u.id,r:10000});if(!s.bomb&&u.t===s.attack&&carry(u)&&site(u.x,u.y))a.push({op:'plant',id:u.id,r:12})}return a}

function expImmediate(st){return aiWith(st,()=>{let own=live(s.turn),foes=live(enemy(s.turn)),out=[];for(let u of own){out.push(...expShotsHere(u,foes,s.ap),...expObjectiveActions(u,s.ap));}return out.sort((a,b)=>b.r-a.r)})}
function expThreatActions(st){return aiWith(st,()=>{let own=live(s.turn),foes=live(enemy(s.turn)),out=[];for(let u of own){out.push(...expShotsHere(u,foes,s.ap),...expObjectiveActions(u,s.ap));if(s.ap<2)continue;if(!u.loaded&&W[u.w].reload){let old=u.loaded;u.loaded=true;if(expShotsHere(u,foes,1).length)out.push({op:'reload',id:u.id,r:2});u.loaded=old}
let orig={x:u.x,y:u.y};for(let path of aiSafePaths(u,foes)){let p=path.at(-1);Object.assign(u,p);let shots=[...expShotsHere(u,foes,1),...expObjectiveActions(u,1)];Object.assign(u,orig);if(shots.length)out.push({op:'move',id:u.id,path,r:Math.max(...shots.map(a=>a.r))})}

}return out.sort((a,b)=>b.r-a.r)})}
const expThreatCache=new WeakMap();
function expPunishment(st,t){if(st.stage!=='play')return {loss:st.roundWinner===t?0:10000,reply:[],nodes:0};if(st.turn===t)return {loss:0,reply:[],nodes:0};let saved=expThreatCache.get(st);if(saved)return saved;let worst={loss:0,reply:[],nodes:0};function consider(x,path){if(!x)return;worst.nodes++;let loss=expHarm(st,x,t);if(loss>worst.loss){worst.loss=loss;worst.reply=path;worst.after=x}}
for(let a of expThreatActions(st)){let x=aiTransition(st,a);if(!x)continue;consider(x,[a]);if(worst.loss>=10000)break;if(x.stage==='play'&&x.turn===st.turn){for(let b of expImmediate(x)){let y=aiTransition(x,b);consider(y,[a,b]);if(worst.loss>=10000)break}}if(worst.loss>=10000)break}
expThreatCache.set(st,worst);return worst}
function expEscapeActions(st){return aiWith(st,()=>{let own=live(s.turn),foes=live(enemy(s.turn)),out=[];for(let u of own){let total=u.hp+u.armor,near=foes.some(v=>dist(u,v)<=W[v.w].r+mobility(v)+1);if(!near||u.dog)continue;
let orig={x:u.x,y:u.y},candidates=[];for(let path of aiSafePaths(u,foes)){let p=path.at(-1),risk=0;for(let q of path){Object.assign(u,q);for(let f of foes)if(f.watch!==null&&direction(f,u)===f.watch&&canAttack(f,u))risk+=Math.max(0,attackValue(f,u))}
Object.assign(u,p);let direct=aiThreat(u,foes),potential=0;for(let v of foes){let dd=dist(u,v),r=W[v.w].r,m=mobility(v),reach=Math.max(r,m+1);if(dd<=r+m&&v.loaded&&!v.blind){let lethal=W[v.w].d>=total||u.hp===1&&dd<=m+1;potential=Math.max(potential,(lethal?10:4)*Math.max(0,1-(dd-1)/(r+m+1)))}}
let score=-direct*2.7-risk*2.3-potential+Math.min(10,...foes.map(v=>dist(u,v)))*.32;let fire=path.filter(q=>effect(q.x,q.y,'fire')).length;score-=fire*12;candidates.push({op:'move',id:u.id,path,r:score});Object.assign(u,orig)}
candidates.sort((a,b)=>b.r-a.r);out.push(...candidates.slice(0,total<=2?3:1))}
return out})}


function expRetakeScore(st,t){if(st.stage!=='play'||!st.bomb||t===st.attack)return 0;return aiWith(st,()=>{let p=expObjectiveInfo(),bomb=s.bomb,m=p.targetMap,occupant=p.attackers.find(u=>dist(u,bomb)===0),kits=p.kits,own=p.defenders,foes=p.attackers;
let cost=Math.min(30,...kits.map(u=>Math.ceil(expDist(u,m)/mobility(u))));
if(!kits.length&&p.drop){let d=expRoute([p.drop]);cost=Math.min(30,...own.filter(u=>free(u)>0).map(u=>Math.ceil(expDist(u,d)/mobility(u))+1+Math.ceil(expDist(p.drop,m)/mobility(u))))}
let other=own.filter(u=>!u.inv.includes('Kit')),clear=0,distHelp=0;
if(occupant){let dm=expRoute([occupant]);distHelp=Math.min(15,...other.map(u=>Math.max(0,expDist(u,dm)-W[u.w].r)));clear=18+occupant.hp*15+occupant.armor*7+distHelp*2.8;for(let u of other){let shot=attackValue(u,occupant,'shoot');if(shot>0)clear-=Math.min(8,shot*.8)}}
let urgency=1+Math.max(0,1-s.clock.defuse/600)*1.4;
return -(cost*11+clear)*urgency
})}
function expRetakeActions(st){return aiWith(st,()=>{if(!s.bomb||s.turn===s.attack)return [];let p=expObjectiveInfo(),occupant=p.attackers.find(u=>dist(u,s.bomb)===0),out=[];
for(let u of p.defenders){let orig={x:u.x,y:u.y},goals=expGoals(u,p)||p.target,m=expRoute(goals),candidates=[];for(let path of aiSafePaths(u,p.attackers)){let q=path.at(-1);Object.assign(u,q);let shot=occupant?Math.max(attackValue(u,occupant,'shoot'),attackValue(u,occupant,'knife')):0;let score=(u.inv.includes('Kit')?-expDist(u,m)*5:shot*5-expDist(u,p.targetMap)*1.1);candidates.push({op:'move',id:u.id,path,r:score});Object.assign(u,orig)}candidates.sort((a,b)=>b.r-a.r);out.push(...candidates.slice(0,2))}
return out})}

function expChooseV7(st,maxMs){let start=Date.now(),root=st.turn,limit=maxMs??4500,searchNodes=0,oracleNodes=0;let time=()=>Date.now()-start;let forced=expPlantWindow(st);let old=expOldChoose(st,Math.min(900,limit*.25));searchNodes+=old.nodes||0;
if(old.action.op==='defuse'||old.action.op==='plant'&&forced&&st.clock.attack<=24)return {...old,ms:time()};
const keyA=a=>JSON.stringify({...a,r:0}),uniq=arr=>{let seen=new Set();return arr.filter(a=>{let k=keyA(a);if(seen.has(k))return false;seen.add(k);return true})};
let pressure=st.bomb?root!==st.attack:root===st.attack,remaining=st.clock[st.bomb?'defuse':'attack'],urgent=pressure&&remaining<=60,retake=!!st.bomb&&root!==st.attack;const evalPlan=x=>expEval(x,root)+expRetakeScore(x,root);
function expand(x,wide){let escape=expEscapeActions(x),escapeKeys=new Set(escape.map(keyA)),acts=uniq([...(wide?expActions(x,8):aiCandidates(x,8)),...escape,...expImmediate(x),...(retake?expRetakeActions(x):[])]),out=[];for(let a of acts){let y=aiTransition(x,a);if(!y)continue;searchNodes++;out.push({a,next:y,value:evalPlan(y),escape:escapeKeys.has(keyA(a))})}return out.sort((a,b)=>b.value-a.value)}
let first=expand(st,true);if(!first.length)return old;
let rank=first.slice(0,7);function addFirst(z){if(z&&!rank.includes(z))rank.push(z)}
let by=new Set();for(let z of first){let k=z.a.id+':'+z.a.op;if(!by.has(k)){by.add(k);addFirst(z)}if(rank.length>=13)break}
// Keep each unit's best actual retreat, even if its strategic score is low.
let escapeRaw=expEscapeActions(st),ids=new Set();for(let a of escapeRaw){if(ids.has(a.id))continue;ids.add(a.id);addFirst(first.find(z=>keyA(z.a)===keyA(a)))}
addFirst(first.find(z=>keyA(z.a)===keyA(old.action)));
let plans=[];for(let z of rank){if(z.next.stage!=='play'||z.next.turn!==root){plans.push({...z,path:[z.a]});continue}
if(time()>limit*.55&&plans.length>=16&&!z.escape)continue;let rest=expand(z.next,false),end=rest.filter(y=>y.next.stage!=='play'||y.next.turn!==root);let selected=end.slice(0,3);
let eKeys=expEscapeActions(z.next),eids=new Set();for(let a of eKeys){if(eids.has(a.id))continue;eids.add(a.id);let y=end.find(v=>keyA(v.a)===keyA(a));if(y&&!selected.includes(y))selected.push(y)}
for(let y of selected)plans.push({a:z.a,next:y.next,value:y.value,path:[z.a,y.a],escape:z.escape||y.escape,bothEscape:z.escape&&y.escape})}
let oldState=st,oldPath=old.plan||[old.action];for(let a of oldPath){let n=aiTransition(oldState,a);if(!n)break;oldState=n;if(n.stage!=='play'||n.turn!==root)break}
if(oldState!==st&&(oldState.stage!=='play'||oldState.turn!==root))plans.push({a:old.action,next:oldState,path:oldPath,value:evalPlan(oldState),old:true});
plans.sort((a,b)=>b.value-a.value);if(!plans.length)return old;
if(plans[0].value>=10000)return {action:plans[0].a,plan:plans[0].path,nodes:searchNodes,depth:2,ms:time(),oracleNodes};
let shortlisted=[],sigs=new Set(),distinct=new Set();function addPlan(z){if(!z)return;let sig=JSON.stringify(z.path.map(keyA));if(sigs.has(sig))return;sigs.add(sig);shortlisted.push(z)}
addPlan(plans.find(z=>z.old));for(let z of plans.slice(0,5))addPlan(z);
// Prioritize defensive alternatives in the validation order.
for(let z of plans.filter(z=>z.bothEscape)){let k=z.path.map(a=>a.id).join('/');if(!distinct.has(k)){distinct.add(k);addPlan(z)}if(shortlisted.length>=12)break}
distinct.clear();for(let z of plans.filter(z=>z.escape)){let k=z.path.map(a=>a.id+':'+a.op).join('/');if(!distinct.has(k)){distinct.add(k);addPlan(z)}if(shortlisted.length>=20)break}
distinct.clear();for(let z of plans){let sig=z.a.id+':'+z.a.op;if(!distinct.has(sig)){distinct.add(sig);addPlan(z)}if(shortlisted.length>=25)break}
for(let z of plans)if(shortlisted.length<36)addPlan(z);
let tested=[];for(let z of shortlisted){if(time()>limit&&tested.length>=4)break;let p=expPunishment(z.next,root);oracleNodes+=p.nodes;let weight=retake?(urgent?.75:1.55):urgent?1.1:2.6,ownDead=st.units.filter(u=>u.t===root&&u.hp>0&&!u.dog&&!((p.after||z.next).units.find(v=>v.id===u.id)?.hp>0)).length;let score=z.value-p.loss*weight-ownDead*(retake?8:urgent?8:28);tested.push({...z,score,p,ownDead})}
if(!tested.length)return old;tested.sort((a,b)=>b.score-a.score);let best=tested[0];return {action:best.a,plan:best.path,nodes:searchNodes+oracleNodes,depth:4,ms:time(),oracleNodes,threat:best.p.loss,reply:best.p.reply,alternatives:tested.length,ownDead:best.ownDead}}

function expFullProposal(st,proposal){let p=proposal.plan||[proposal.action],x=st,path=[];for(let a of p){if(x.stage!=='play'||x.turn!==st.turn)break;let y=aiTransition(x,a);if(!y)break;x=y;path.push(a)}if(x.stage==='play'&&x.turn===st.turn){let a={op:'end'},y=aiTransition(x,a);if(y){x=y;path.push(a)}}return {x,path}}
function expFatalCount(st,after,t){return st.units.filter(u=>u.t===t&&!u.dog&&u.hp>0&&!(after.units.find(v=>v.id===u.id)?.hp>0)).length}
function expChooseHybrid(st,maxMs){let start=Date.now(),root=st.turn,limit=maxMs??4500;
let old=expOldChoose(st,Math.min(2200,limit*.50)),planned=expFullProposal(st,old),danger=expPunishment(planned.x,root),fatal=expFatalCount(st,danger.after||planned.x,root);
let urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60,retake=!!st.bomb&&root!==st.attack;
if(planned.x.stage!=='play'&&planned.x.roundWinner===root||old.action.op==='defuse'||(!retake&&!fatal&&danger.loss<22)||!retake&&urgent&&danger.loss<10000&&fatal===0){return {...old,ms:Date.now()-start,nodes:(old.nodes||0)+danger.nodes,oracleNodes:danger.nodes,threat:danger.loss,reply:danger.reply,alternatives:1,depth:Math.max(old.depth||1,4)}}
let tactical=expChooseV7(st,Math.max(800,limit-(Date.now()-start))),next=expFullProposal(st,tactical),p=expPunishment(next.x,root),newFatal=expFatalCount(st,p.after||next.x,root);
let weight=retake?(urgent?.75:1.55):urgent?1.1:2.6,deathWeight=retake?8:urgent?8:28;let oldScore=expEval(planned.x,root)+expRetakeScore(planned.x,root)-danger.loss*weight-fatal*deathWeight,newScore=expEval(next.x,root)+expRetakeScore(next.x,root)-p.loss*weight-newFatal*deathWeight;
let chosen=newScore>=oldScore?tactical:old,selected=chosen===tactical?p:danger;
return {...chosen,ms:Date.now()-start,nodes:(old.nodes||0)+danger.nodes+(tactical.nodes||0)+p.nodes,oracleNodes:danger.nodes+(tactical.oracleNodes||0)+p.nodes,threat:selected.loss,reply:selected.reply,alternatives:(tactical.alternatives||0)+1,depth:Math.max(4,chosen.depth||1)}}

function expDispatchV7(st,l='normal',ms){return l==='expert'?expChooseHybrid(st,ms):aiNormal06(st,l,ms)}
function expThreatFixture(kind=0){return aiWith(aiScenario(0),()=>{s.units=s.units.filter(u=>['B1','B2','J1','J2'].includes(u.id));s.attack='J';s.turn='B';s.ap=2;s.brief=false;s.walls=[];s.crates=[];s.clock.attack=250;let b=unit('B1'),b2=unit('B2'),j=unit('J1'),j2=unit('J2');let weapons=['Pistolet','Pompe','Assaut','AWP','Roquettes','Minigun','Double','Flammes'];Object.assign(b,{x:4,y:7,hp:1,armor:0,w:'Pistolet',loaded:true,inv:['Kit'],watch:null});Object.assign(b2,{x:4,y:11,hp:2,armor:0,w:'Pistolet',loaded:true,inv:[],watch:null});Object.assign(j,{x:9,y:7,hp:2,armor:0,w:weapons[kind%8],loaded:true,inv:['Bombe'],watch:null});Object.assign(j2,{x:12,y:12,hp:2,armor:0,w:'Pistolet',loaded:true,inv:[],watch:null});if(kind===3)j.x=12;if(kind===1||kind===4)j.x=8;return aiCopy(s)})}
function expTurnPlan(st,choose){let z=choose(st),path=z.plan||[z.action],x=st;for(let a of path){let n=aiTransition(x,a);if(!n)break;x=n;if(x.stage!=='play'||x.turn!==st.turn)break}if(x.stage==='play'&&x.turn===st.turn){let n=aiTransition(x,{op:'end'});if(n)x=n}return {z,x}}

/* EXPERT MATCH ENGINE V9 — prior Expert and Normal retained as opponents. */
const matchOldExpert=expChooseHybrid,matchOldShop=aiShopNew;
const M9_CONFIG={ms:5000,rootWidth:10,replyWidth:5,deepWidth:4};
function m9Worth(st,t){let gear=st.units.filter(u=>u.t===t&&u.hp>0&&!u.dog).reduce((n,u)=>n+W[u.w].p+u.armor*100+u.inv.reduce((a,k)=>a+itemValue(k),0),0),insurance=st.insurance?.settled?0:(st.insurance?.lost||[]).filter(o=>o.t===t&&!o.recovered).reduce((n,o)=>n+o.value*.5,0);return {cash:st.money[t],gear,insurance,total:st.money[t]+gear+insurance}}
function m9Eval(st,t){let e=enemy(t),econ=m9Worth(st,t).total-m9Worth(st,e).total;
if(st.stage!=='play')return (st.roundWinner===t?1:-1)*(st.stage==='matchEnd'?20000:10000)+Math.max(-200,Math.min(200,econ*.035));
return aiWith(st,()=>{let att=s.attack,def=enemy(att),A=live(att),D=live(def),carrier=A.find(carry),kits=D.filter(u=>u.inv.includes('Kit')),pressure=s.bomb?def:att,remaining=s.clock[s.bomb?'defuse':'attack'],urgent=1+Math.max(0,1-remaining/600)*1.6;
let p=expObjectiveInfo(),maps=p.maps,focus=p.focus,goalMap=p.targetMap;
let matchPoint=s.score[t]===2||s.score[e]===2,material=0;
for(let team of teams){let own=live(team),foes=live(enemy(team)),v=0;for(let u of own){let equip=W[u.w].p||0;v+=(u.dog?5:28)+u.hp*5+u.armor*3.0+equip*.005;v+=u.inv.filter(k=>k==='Kit').length*2;
if(!u.loaded)v-=2.2;if(u.blind)v-=3.5;if(effect(u.x,u.y,'fire'))v-=5;
let direct=aiThreat(u,foes);v-=direct*(s.turn===team?.16:.65);if(u.watch!==null){let cells=watchCells(u,u.watch);v+=.4+Math.min(6,cells.length)*.22;if(foes.some(f=>cells.some(k=>{let [x,y]=k.split(',').map(Number);return man(f,{x,y})<=mobility(f)})))v+=1.2}
if(s.pending.some(g=>g.owner!==team&&g.type==='Explosive'&&area(g).includes(key(u.x,u.y))))v-=8;
if(s.pending.some(g=>g.owner!==team&&g.type==='Flashbang'&&man(u,g)<=4&&(dist(u,g)===0||ray(u,g,{range:4}))))v-=3;
let nearest=Math.min(25,...foes.map(f=>man(u,f)));if(team===pressure)v+=(25-nearest)*.14;else v+=(25-nearest)*.045;
if(s.brief&&u.x===CASH.x&&u.y===CASH.y)v+=1.5;
}
material+=(team===t?1:-1)*v}
let obj=0;
if(!s.bomb){
 if(carrier){let options=['A','B'].map(k=>{let m=maps[k],d=expDist(carrier,m),sup=A.filter(u=>u!==carrier).map(u=>expDist(u,m)).sort((a,b)=>a-b),guards=D.map(u=>expDist(u,m)).sort((a,b)=>a-b),kd=Math.min(35,...kits.map(u=>expDist(u,m)));return {k,d,sup,guards,kd,val:d*2.15*urgent+(sup[0]??22)*.63+(sup[1]??22)*.30+Math.max(0,9-(guards[0]??30))*1.1+Math.max(0,8-kd)*.5}}).sort((a,b)=>a.val-b.val);let best=options[0],m=maps[best.k],cm=expRoute([carrier]),near=A.filter(u=>u!==carrier).map(u=>expDist(u,cm)).sort((a,b)=>a-b);
 obj+=30-best.d*2.0*urgent-Math.max(0,(near[0]??22)-5)*1.25-Math.max(0,(near[1]??22)-8)*.35;
 obj+=Math.max(0,14-(best.sup[0]??25))*.9+Math.max(0,12-(best.sup[1]??25))*.45;
 if(best.d===0)obj+=9;if(best.d<=4)obj-=Math.max(0,(best.sup[0]??25)-5)*.8;
 obj+=Math.min(27,best.kd)*1.15;
 let defenders=D.filter(u=>!u.inv.includes('Kit')).map(u=>expDist(u,m)).sort((a,b)=>a-b);obj+=defenders.slice(0,3).reduce((n,d,i)=>n+Math.min(20,d)*[.75,.4,.18][i],0);
 if(!kits.length)obj+=14;
 }else{let drop=s.drops.find(o=>o.k==='Bombe');obj-=drop?18+Math.min(35,...A.filter(u=>!u.dog&&free(u)>0).map(u=>expDist(u,expRoute([drop]))))*1.8:65}
}else{
 let kd=Math.min(40,...kits.map(u=>expDist(u,goalMap))),bd=A.map(u=>expDist(u,goalMap)).sort((a,b)=>a-b),occupant=A.find(u=>dist(u,s.bomb)===0);
 obj+=67+Math.min(24,kd)*2.1*urgent;if(kd===0)obj-=100;else if(kits.some(u=>expDist(u,goalMap)<=mobility(u)))obj-=18;
 obj-=Math.max(0,(bd[0]??30)-2)*2.4+Math.max(0,(bd[1]??30)-5)*.9;
 if(!kits.length){let drop=s.drops.find(o=>o.k==='Kit');obj+=drop?24+Math.min(28,...D.filter(u=>free(u)>0).map(u=>expDist(u,expRoute([drop]))))*2.2:90}
 if(occupant){obj+=14+occupant.hp*5+occupant.armor*3;for(let u of D)if(attackValue(u,occupant,'shoot')>0)obj-=Math.min(6,attackValue(u,occupant,'shoot')*.5)}
 if(effect(s.bomb.x,s.bomb.y,'fire'))obj+=18;
 let ds=D.filter(u=>!u.inv.includes('Kit')).map(u=>expDist(u,goalMap)).sort((a,b)=>a-b);obj+=ds.slice(0,2).reduce((n,d,i)=>n+Math.min(20,d)*[1.2,.65][i],0)*urgent;
}
return material+(t===att?obj:-obj)+econ*(matchPoint?.012:.029)
})}
function m9Actions(st,wide=false){return aiWith(st,()=>{let t=s.turn,own=live(t),foes=live(enemy(t)),info=expObjectiveInfo(),out=[],seen=new Set();const push=a=>{let k=JSON.stringify({...a,r:0});if(!seen.has(k)){seen.add(k);out.push(a)}};
for(let u of own){
 let id=u.id,goals=expGoals(u,info)||aiGoals(u,foes),map=expRoute(goals),d0=expDist(u,map),orig={x:u.x,y:u.y},important=carry(u)||u.inv.includes('Kit'),pressure=s.bomb?t!==s.attack:t===s.attack;
 for(let a of expShotsHere(u,foes,s.ap))push(a);for(let a of expObjectiveActions(u,s.ap))push(a);
 if(s.ap>=CASH.cost&&s.brief&&dist(u,CASH)===0)push({op:'cash',id,r:5});
 for(let o of s.drops.filter(o=>dist(u,o)===0)){if(u.dog?u.inv.length===0:W[o.k]?W[o.k].p>W[u.w].p:free(u)>0)push({op:'pickup',id,k:o.k,r:W[o.k]?2+W[o.k].p/80:3})}
 if(!u.loaded&&W[u.w].reload)push({op:'reload',id,r:3});
 if(u.w==='Bouclier')for(let d of [0,2,4,6])if(d!==u.shield)push({op:'rotate',id,d,r:1});
 if(canWatch(u)){let watch=[];for(let d=0;d<8;d++){if(u.watch===d)continue;let cells=watchCells(u,d),near=foes.reduce((n,f)=>n+cells.some(k=>{let [x,y]=k.split(',').map(Number);return man(f,{x,y})<=mobility(f)})*1,0);if(cells.length)watch.push({op:'watch',id,d,r:near*2+cells.length*.12})}watch.sort((a,b)=>b.r-a.r);for(let a of watch.slice(0,wide?2:1))push(a)}
 let move=[];for(let path of aiSafePaths(u,foes)){let p=path.at(-1),risk=0;for(let q of path){Object.assign(u,q);if(effect(q.x,q.y,'fire'))risk+=8;for(let f of foes)if(f.watch!==null&&direction(f,u)===f.watch&&canAttack(f,u))risk+=Math.max(0,attackValue(f,u))*1.6}
 Object.assign(u,p);let danger=0,shot=0;for(let f of foes){if(dist(u,f)<=Math.max(W[u.w].r,1)){shot=Math.max(shot,attackValue(u,f,'shoot'),attackValue(u,f,'knife'))}if(dist(u,f)<=Math.max(W[f.w].r,1))danger=Math.max(danger,attackValue(f,u,'shoot'),attackValue(f,u,'knife'),f.w==='Assaut'?attackValue(f,u,'burst'):0)}
 let progress=d0-expDist(u,map),safe=-danger*1.6-risk*1.5+Math.min(12,...foes.map(f=>dist(u,f)))*.35,objective=progress*(important?3.2:pressure?1.45:.85),r=shot*1.5+objective+safe*.7;
 if(s.brief&&dist(u,CASH)===0)r+=6;if(s.bomb&&u.t!==s.attack&&u.inv.includes('Kit')&&dist(u,s.bomb)===0)r+=22;if(!s.bomb&&carry(u)&&site(u.x,u.y))r+=12;
 if(s.drops.some(o=>dist(u,o)===0&&['Kit','Bombe'].includes(o.k))&&free(u)>0)r+=10;
 move.push({op:'move',id,path,r,shot,progress,safe});Object.assign(u,orig)}
 let top=(k,n)=>move.slice().sort((a,b)=>b[k]-a[k]||b.r-a.r).slice(0,n);for(let a of [...top('r',wide?3:2),...top('shot',wide?2:1).filter(a=>a.shot>0),...top('progress',1),...top('safe',1)]){let {shot,progress,safe,...z}=a;push(z)}
 if(!u.dog)for(let k of new Set(u.inv)){if(!['Explosive','Fumigène','Flashbang','Molotov'].includes(k))continue;let gs=[];for(let x=Math.max(0,u.x-4);x<=Math.min(16,u.x+4);x++)for(let y=Math.max(0,u.y-4);y<=Math.min(16,u.y+4);y++){let p={x,y};if(man(u,p)>4||man(u,p)===0||solid(x,y))continue;let cells=area(p),v=0;
 if(k==='Fumigène'){for(let f of foes){if(f.watch!==null&&watchCells(f,f.watch).some(c=>cells.includes(c)))v+=5;if(cells.includes(key(f.x,f.y)))v+=1}if(cells.includes(key(u.x,u.y)))v+=aiThreat(u,foes)*.6;if(s.bomb&&cells.includes(key(s.bomb.x,s.bomb.y)))v+=u.t!==s.attack?4:1}
 else for(let f of s.units.filter(alive)){let affected=k==='Flashbang'?man(f,p)<=4&&(dist(f,p)===0||ray(f,p,{range:4})):cells.includes(key(f.x,f.y));if(!affected)continue;v+=(f.t===t?-1.5:1)*(k==='Explosive'?impact(u,f,2)*.65:k==='Molotov'?impact(u,f,1)*.65:!f.blind?2.8:0)}
 if(k==='Molotov'&&s.bomb&&t===s.attack&&cells.includes(key(s.bomb.x,s.bomb.y)))v+=12;
 if(v>0)gs.push({op:'grenade',id,p,k,r:v})}gs.sort((a,b)=>b.r-a.r);for(let a of gs.slice(0,wide?2:1))push(a)}
}
push({op:'end',r:-1});return out.sort((a,b)=>b.r-a.r)})}
function m9Search(st,maxMs){let start=Date.now(),limit=maxMs??M9_CONFIG.ms,root=st.turn,nodes=0,oracleNodes=0,depth=2,cache=new WeakMap(),memo=new Map();let elapsed=()=>Date.now()-start,expired=()=>elapsed()>limit;
function ev(x,t){let z=cache.get(x);if(z&&z[t]!==undefined)return z[t];let v=m9Eval(x,t);z=z||{};z[t]=v;z[enemy(t)]=-v;cache.set(x,z);return v}
function expand(x,wide){let out=[];for(let a of m9Actions(x,wide)){let y=aiTransition(x,a);if(!y)continue;nodes++;let value=ev(y,x.turn);if(a.op==='end'&&y.stage==='play')value-=.65;out.push({a,next:y,value})}return out.sort((a,b)=>b.value-a.value)}
function select(list,width,diversity){let chosen=list.slice(0,width),seen=new Set(chosen.map(z=>z.a.id+':'+z.a.op));for(let z of list){let k=z.a.id+':'+z.a.op;if(!seen.has(k)){seen.add(k);chosen.push(z)}if(chosen.length>=width+diversity)break}return chosen}
function turns(x,width,second,wide=false){let actor=x.turn,first=expand(x,wide),rank=select(first,width,wide?4:1),plans=[];for(let z of rank){if(expired()&&plans.length>=2)break;if(z.next.stage!=='play'||z.next.turn!==actor){plans.push({...z,path:[z.a]});continue}let rest=expand(z.next,false).filter(y=>y.next.stage!=='play'||y.next.turn!==actor);for(let y of select(rest,second,wide?1:0))plans.push({a:z.a,next:y.next,value:y.value,path:[z.a,y.a]})}plans.sort((a,b)=>b.value-a.value);return plans}
let plans=turns(st,M9_CONFIG.rootWidth,4,true);if(!plans.length){let old=matchOldExpert(st);return {...old,ms:elapsed()}}let win=plans.find(z=>z.next.stage!=='play'&&z.next.roundWinner===root);if(win)return {action:win.a,plan:win.path,nodes,depth:2,ms:elapsed(),oracleNodes};
let short=select(plans,7,5).slice(0,12),checked=[];
for(let z of short){if(expired()&&checked.length>=2)break;let p=expPunishment(z.next,root);oracleNodes+=p.nodes;let death=expFatalCount(st,p.after||z.next,root),urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<60,weight=urgent?1.0:1.55;let risk=p.loss*weight+death*(urgent?5:14);checked.push({...z,p,risk,robust:z.value-risk})}
checked.sort((a,b)=>b.robust-a.robust);let best=checked[0]||plans[0],tested=[];
for(let z of checked.slice(0,5)){if(expired()&&tested.length>=2)break;if(z.next.stage!=='play'){tested.push({...z,score:z.value,responses:[]});continue}let replies=turns(z.next,M9_CONFIG.replyWidth,3,false),response=replies.slice(0,2);
if(z.p?.after&&z.p.after!==z.next){let x=z.p.after;if(x.stage==='play'&&x.turn===z.next.turn){let end=aiTransition(x,{op:'end'});if(end)x=end}response.push({next:x,value:ev(x,z.next.turn),path:z.p.reply})}
if(!response.length){tested.push({...z,score:z.robust,responses:[]});continue}
response.sort((a,b)=>b.value-a.value);let worst=Math.min(...response.map(r=>ev(r.next,root)));let score=z.value*.28+worst*.72-z.risk*.28;tested.push({...z,score,responses:response.slice(0,3)})}
if(tested.length){tested.sort((a,b)=>b.score-a.score);best=tested[0];depth=4}
let deeper=[];for(let z of tested.slice(0,3)){if(expired()&&deeper.length>=1)break;let values=[];for(let r of z.responses.slice(0,2)){if(expired()&&values.length)break;if(r.next.stage!=='play'){values.push(ev(r.next,root));continue}if(r.next.turn!==root)continue;let counter=turns(r.next,M9_CONFIG.deepWidth,2,false);if(!counter.length)continue;let c=counter[0],v=ev(c.next,root);if(c.next.stage==='play'&&!expired()){let p=expPunishment(c.next,root);oracleNodes+=p.nodes;v-=p.loss*.70}values.push(v)}
if(values.length===Math.min(2,z.responses.length)&&values.length)deeper.push({...z,deep:z.score*.55+Math.min(...values)*.45})}
if(deeper.length>=2){deeper.sort((a,b)=>b.deep-a.deep);best=deeper[0];depth=6}
return {action:best.a,plan:best.path,nodes:nodes+oracleNodes,oracleNodes,depth,ms:elapsed(),alternatives:checked.length,threat:best.p?.loss||0,reply:best.p?.reply||[]}}
function m9Shop(t){let own=humans(t),att=t===s.attack,carrier=own.find(carry),kits=own.filter(u=>u.inv.includes('Kit'));let buy=(u,k)=>{if(!u)return false;let before=s.money[t];shopBuy(u,k);return s.money[t]<before},give=(u,k)=>u&&free(u)>0&&!u.inv.includes(k)&&buy(u,k);
if(!att&&kits.length<2&&s.money[t]>=50){let u=own.filter(u=>!u.inv.includes('Kit')&&free(u)>0).sort((a,b)=>b.armor-a.armor||a.id.localeCompare(b.id))[0];if(give(u,'Kit'))kits.push(u)}
let shooters=own.filter(u=>u!==carrier).sort((a,b)=>b.armor-a.armor||a.id.localeCompare(b.id));
let strong=own.filter(u=>['Pompe','AWP','Assaut','Roquettes','Minigun','Flammes','Double'].includes(u.w)).length;
while(s.money[t]>=350&&strong<3){let u=shooters.find(u=>u.w==='Pistolet');if(!u||!buy(u,'Pompe'))break;strong++}
if(strong===0&&s.money[t]>=300)buy(shooters.find(u=>u.w==='Pistolet'),'Assaut');
if(att&&carrier&&s.money[t]>=50)give(carrier,'Fumigène');
if(!att){let k=kits.find(u=>free(u)>0&&!u.inv.includes('Fumigène'));if(s.money[t]>=150)give(k,'Fumigène')}
let protectedOrder=own.slice().sort((a,b)=>((b.w==='Pompe'?4:0)+(b.inv.includes('Kit')?3:0)+(carry(b)?2:0))-((a.w==='Pompe'?4:0)+(a.inv.includes('Kit')?3:0)+(carry(a)?2:0))||a.id.localeCompare(b.id));for(let u of protectedOrder)if(s.money[t]>=100&&u.armor===0)buy(u,'Légère');
if(s.money[t]>=400){let u=shooters.find(u=>u.w==='Pistolet');if(u)buy(u,att?'Pompe':'AWP')}
for(let u of protectedOrder){if(s.money[t]<50)break;if(u.inv.includes('Kit')||carry(u))give(u,'Fumigène');else if(!att&&s.money[t]>=100)give(u,'Molotov');else give(u,'Flashbang')}
for(let u of protectedOrder)if(s.money[t]>=250&&u.armor<2&&u.w==='Pompe')buy(u,'Lourde');
}
function m9Deploy(t,variant=0){let own=humans(t),zs=deployZones[t===s.attack?'attack':'defense'],att=t===s.attack;let groups=zs.map(z=>{let m=routeDistances(AI_SITES.filter(p=>site(p.x,p.y)===z.site));return slots(att).filter(p=>inZone(z,p.x,p.y)&&!solid(p.x,p.y)).sort((a,b)=>expDist(a,m)-expDist(b,m)||a.y-b.y||a.x-b.x)});
if(own.length!==5||groups.some(g=>g.length<5))return;
let cnt=variant===1?[5,0]:variant===2?[0,5]:variant===3?[4,1]:variant===4?[1,4]:att?(s.round%4===3?[4,1]:[1,4]):[3,2];
if(!att&&variant===0){cnt=[3,2]}
let order=own.slice().sort((a,b)=>((b.w==='Pompe'?4:0)+(b.inv.includes('Kit')?2:0)+(carry(b)?1:0))-((a.w==='Pompe'?4:0)+(a.inv.includes('Kit')?2:0)+(carry(a)?1:0))||a.id.localeCompare(b.id));
let first=[],second=[],carrier=own.find(carry),kits=own.filter(u=>u.inv.includes('Kit'));
if(att&&carrier){(cnt[0]>=cnt[1]?first:second).push(carrier)}
if(!att&&kits.length>=2){if(cnt[0]>0)first.push(kits[0]);if(cnt[1]>0)second.push(kits[1]);else if(cnt[0]>1)first.push(kits[1])}
for(let u of order){if(first.includes(u)||second.includes(u))continue;let f=first.length<cnt[0],b=second.length<cnt[1];if(f&&b){let arm1=first.filter(v=>v.w!=='Pistolet').length,arm2=second.filter(v=>v.w!=='Pistolet').length;if(att?(cnt[0]>cnt[1]):arm1<=arm2)first.push(u);else second.push(u)}else if(f)first.push(u);else if(b)second.push(u)}
for(let [i,u] of first.entries())Object.assign(u,groups[0][i]);for(let [i,u] of second.entries())Object.assign(u,groups[1][i])
}
function m9Initial(oldTeam,kind){return aiWith(s||{},()=>{fresh(false);return aiCopy(s)})}
function m9Setup(st,newTeam,kind=0){return aiWith(st,()=>{for(let t of teams){s.shopTeam=t;if(t===newTeam)m9Shop(t);else matchOldShop(t)}
for(let t of teams){deployDefaults(t);if(t===newTeam)m9Deploy(t,s.round===1&&t===s.attack?kind:0);else if(s.round===1&&kind>0&&t===s.attack){let old=humans(t),z=deployZones[t===s.attack?'attack':'defense'],g=z.map(a=>slots(t===s.attack).filter(p=>inZone(a,p.x,p.y)&&!solid(p.x,p.y))),c=kind===1?[5,0]:kind===2?[0,5]:kind===3?[4,1]:[1,4],positions=g.flatMap((a,i)=>a.slice(0,c[i]));if(positions.length===5)for(let [i,u] of old.entries())Object.assign(u,positions[i])}}
s.stage='play';s.turn=enemy(s.attack);s.ap=2;return aiCopy(s)})}
function m9NextRound(st){return aiWith(st,()=>{s.round++;prepareRound();return aiCopy(s)})}
function m9Match(kind,newTeam,seconds=12){let st=m9Initial(null,kind),rounds=[],allNodes=0,allMs=0;while(!st.winner&&rounds.length<5){let initial={J:m9Worth(st,'J'),B:m9Worth(st,'B')};st=m9Setup(st,newTeam,kind);let bought={J:m9Worth(st,'J'),B:m9Worth(st,'B')},loadouts=st.units.filter(u=>!u.dog).map(u=>[u.id,u.w,u.armor,u.inv]);let n=0,q=null,stats={new:{n:0,ms:0,nodes:0},old:{n:0,ms:0,nodes:0}},utility={new:0,old:0};
while(st.stage==='play'&&n<125){let t=st.turn,l=t===newTeam?'new':'old',r,a;if(q&&q.key===aiBoardKey(st)&&aiTransition(st,q.a)){a=q.a;q=null}else{q=null;r=l==='new'?m9Search(st):matchOldExpert(st);a=r.action;let z=stats[l];z.n++;z.ms+=r.ms;z.nodes+=r.nodes}
let x=aiTransition(st,a);if(!x)throw Error('illegal '+JSON.stringify(a));if(r?.plan?.length>1&&x.stage==='play'&&x.turn===t)q={key:aiBoardKey(x),a:r.plan[1]};if(a.op==='grenade')utility[l]++;st=aiLabTick(x,t,seconds);n++}
let end={J:m9Worth(st,'J'),B:m9Worth(st,'B')};rounds.push({round:st.round,role:st.attack===newTeam?'attack':'defense',winner:st.roundWinner===newTeam?'new':st.roundWinner?'old':'unfinished',reason:st.logs[0],score:[st.score[newTeam],st.score[enemy(newTeam)]],actions:n,initial,bought,end,metrics:aiMetrics(st),insurance:{J:st.ledger?.J?.insurance||0,B:st.ledger?.B?.insurance||0},utility,stats,loadouts});if(st.stage==='play')break;if(st.winner)break;st=m9NextRound(st)}
return {kind,newTeam,winner:st.winner===newTeam?'new':st.winner?'old':'unfinished',score:[st.score[newTeam],st.score[enemy(newTeam)]],rounds}}

const m9RawSearch=m9Search;
function m9SafeSearch(st,maxMs){let start=Date.now(),root=st.turn,r=m9RawSearch(st,maxMs),p=expFullProposal(st,r),risk=expPunishment(p.x,root),fatal=expFatalCount(st,risk.after||p.x,root),nodes=r.nodes+risk.nodes;
if(p.x.stage!=='play'&&p.x.roundWinner===root)return r;
let urgency=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60;
if(!fatal&&risk.loss<30)return {...r,nodes,ms:Date.now()-start,threat:risk.loss,reply:risk.reply};
let old=matchOldExpert(st),op=expFullProposal(st,old),o=expPunishment(op.x,root),of=expFatalCount(st,o.after||op.x,root);nodes+=old.nodes+o.nodes;
let weight=urgency?1.05:2.5,death=urgency?8:40;
let evalPlan=(a,b,f)=>m9Eval(a.x,root)-b.loss*weight-f*death;
let useOld=evalPlan(op,o,of)>evalPlan(p,risk,fatal)||(fatal>of&&!urgency&&o.loss<risk.loss);
let z=useOld?old:r,q=useOld?o:risk;return {...z,nodes,ms:Date.now()-start,threat:q.loss,reply:q.reply,depth:Math.max(z.depth||1,4)}}
m9Search=m9SafeSearch;

const OMEGA_BUDGETS=[5000,15000,30000];
const omegaExpert=m9Search;
function omegaKey(x){return JSON.stringify([x.round,x.score,x.attack,x.turn,x.ap,x.stage,x.clock,x.turnTime,x.bomb,x.brief,x.money,x.walls,x.crates,x.drops,x.effects,x.pending,x.insurance,x.units.map(u=>[u.id,u.t,u.x,u.y,u.hp,u.armor,u.w,u.loaded,u.cad,u.watch,u.shield,u.blind,u.inv])])}
function omegaSearch(st,ms=5000,report=()=>{},seed=null){
 const start=Date.now(),deadline=start+ms,root=st.turn,tt=new Map(),evals=new Map(),plansCache=new Map();let nodes=0,hits=0,depth=0,stop=false;
 const expired=()=>Date.now()>=deadline;const check=()=>{if(expired()){stop=true;throw Error('OMEGA_LIMIT')}};
 const ev=x=>{let k=omegaKey(x);if(evals.has(k)){hits++;return evals.get(k)}let v=m9Eval(x,root);evals.set(k,v);return v};
 const fallback=seed||{action:{op:'end'},plan:[{op:'end'}],depth:0,nodes:0};
 let best=fallback,bestScore=-Infinity;
 function expand(x,wide){check();let a=m9Actions(x,wide),arr=[];for(let z of a){check();let y=aiTransition(x,z);if(!y)continue;nodes++;arr.push({a:z,next:y,v:ev(y)})}return arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v))}
 function turns(x,w,wide){let key=omegaKey(x)+'|'+w+'|'+wide;if(plansCache.has(key)){hits++;return plansCache.get(key)}let first=expand(x,wide),pick=first.slice(0,w),seen=new Set(pick.map(z=>z.a.id+':'+z.a.op));for(let z of first){let k=z.a.id+':'+z.a.op;if(!seen.has(k)&&pick.length<w+3){pick.push(z);seen.add(k)}}let arr=[];for(let z of pick){check();if(z.next.stage!=='play'||z.next.turn!==x.turn){arr.push({path:[z.a],next:z.next,v:z.v});continue}let rest=expand(z.next,false).filter(y=>y.next.stage!=='play'||y.next.turn!==x.turn);for(let y of rest.slice(0,wide?3:2))arr.push({path:[z.a,y.a],next:y.next,v:y.v})}arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v));let distinct=[],sig=new Set();for(let z of arr){let k=omegaKey(z.next);if(!sig.has(k)){sig.add(k);distinct.push(z)}}plansCache.set(key,distinct);return distinct}
 function minimax(x,d,a,b){check();if(x.stage!=='play'||d===0)return ev(x);let k=omegaKey(x)+'#'+d,entry=tt.get(k);if(entry!==undefined){hits++;return entry}let max=x.turn===root,oldA=a,oldB=b,v=max?-Infinity:Infinity;let plans=turns(x,d>=3?3:4,false).slice(0,d>=3?4:5);if(!plans.length)return ev(x);for(let z of plans){let val=minimax(z.next,d-1,a,b);v=max?Math.max(v,val):Math.min(v,val);if(max)a=Math.max(a,v);else b=Math.min(b,v);if(a>=b)break}if(v>oldA&&v<oldB)tt.set(k,v);return v}
 try{
 let base=turns(st,10,true);if(!base.length)return {...fallback,ms:Date.now()-start};
 let safe=[];for(let z of base.slice(0,22)){check();if(z.next.stage!=='play'&&z.next.roundWinner===root)return {action:z.path[0],plan:z.path,nodes,depth:2,ms:Date.now()-start,hits};let p=expPunishment(z.next,root);nodes+=p.nodes;let fatal=expFatalCount(st,p.after||z.next,root);let urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60;safe.push({...z,risk:p.loss*(urgent?1:1.9)+fatal*(urgent?5:28),fatal})}
 safe.sort((a,b)=>(b.v-b.risk)-(a.v-a.risk));if(safe.length){best={action:safe[0].path[0],plan:safe[0].path};depth=2;bestScore=safe[0].v-safe[0].risk;report({nodes,depth,hits,ms:Date.now()-start})}
 let candidates=safe.slice(0,8);
 for(let d=1;d<=9;d++){let rank=[];for(let z of candidates){check();let score=minimax(z.next,d,-Infinity,Infinity)-z.risk*.45;rank.push({...z,score})}rank.sort((a,b)=>b.score-a.score);if(!rank.length)break;best={action:rank[0].path[0],plan:rank[0].path};bestScore=rank[0].score;depth=(d+1)*2;candidates=rank.slice(0,Math.max(3,8-d));report({nodes,depth,hits,ms:Date.now()-start});if(bestScore>9000)break}
 }catch(e){if(e.message!=='OMEGA_LIMIT')throw e}
 return {...best,nodes:nodes+(seed?.nodes||0),depth:Math.max(depth,best.depth||0),hits,ms:Date.now()-start,score:bestScore,timedOut:stop}
}

function omegaChoose(st,ms=5000,report=()=>{}){
 let start=Date.now(),root=st.turn,base=omegaExpert(st,Math.max(100,Math.min(2200,ms*.32))),b=expFullProposal(st,base),br=expPunishment(b.x,root),bf=expFatalCount(st,br.after||b.x,root);
 let remain=Math.max(50,ms-(Date.now()-start)-120),z=omegaSearch(st,remain,report,base),p=expFullProposal(st,z),r=expPunishment(p.x,root),f=expFatalCount(st,r.after||p.x,root);
 let urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60;
 let good=p.x.stage!=='play'&&p.x.roundWinner===root,oldGood=b.x.stage!=='play'&&b.x.roundWinner===root;
 let useOld=!good&&(oldGood||(!urgent&&f>bf)||r.loss>=10000&&br.loss<10000||m9Eval(p.x,root)-r.loss*1.6-f*25<m9Eval(b.x,root)-br.loss*1.6-bf*25-16);
 let choice=useOld?base:z,selected=useOld?br:r;
 return {...choice,nodes:z.nodes+br.nodes+r.nodes,searchDepth:z.depth,depth:choice.depth,hits:z.hits||0,ms:Date.now()-start,threat:selected.loss,usedExpertFallback:useOld}
}
function omegaShop(t,profile={"Pompe":0.465340476190476,"AWP":0.34727430555555544,"Roquettes":0.2558728395061728,"Minigun":0.17798968253968253,"Assaut":0.20606962962962963,"Flammes":0.07693333333333326,"Double":0.06212999999999995,"Nonos":0.040335714285714266,"Bouclier":0.04344166666666666}){
 let own=humans(t),att=t===s.attack;let buy=(u,k)=>{if(!u)return false;let b=s.money[t];shopBuy(u,k);return s.money[t]<b};let carrier=own.find(carry),kits=own.filter(u=>u.inv.includes('Kit'));if(!att&&kits.length<2&&s.money[t]>=50)buy(own.find(u=>!u.inv.includes('Kit')&&free(u)>0),'Kit');
 let arsenal=['Pompe','Assaut','AWP','Double','Roquettes','Minigun','Flammes','Bouclier','Nonos'];
 let pri=arsenal.map(k=>({k,v:((W[k].d*(k==='Double'?1.5:1)+W[k].r*.18+W[k].m*.18)/(W[k].p/100))+(profile[k]||0)})).sort((a,b)=>b.v-a.v);
 let armed=own.filter(u=>u.w!=='Pistolet').length;
 for(let u of own.filter(u=>u!==carrier&&u.w==='Pistolet')){if(armed>=3)break;let choice=pri.find(z=>W[z.k].p<=s.money[t]-(armed?50:0));if(choice&&buy(u,choice.k))armed++}
 if(carrier&&free(carrier)>0&&s.money[t]>=50&&!carrier.inv.includes('Fumigène'))buy(carrier,'Fumigène');
 for(let u of own.filter(u=>u.inv.includes('Kit')))if(free(u)>0&&s.money[t]>=50&&!u.inv.includes('Fumigène'))buy(u,'Fumigène');
 for(let u of own.slice().sort((a,b)=>W[b.w].p-W[a.w].p))if(s.money[t]>=100&&u.armor===0)buy(u,'Légère');
 for(let u of own)if(s.money[t]>=50&&free(u)>0)buy(u,att?'Flashbang':s.money[t]>=100?'Molotov':'Flashbang');
}
function omegaLoadoutTrial(profile={},att=true,budget=500){return aiWith(s||{},()=>{fresh(false);s.attack=att?'B':'J';s.shopTeam='B';s.money.B=budget;omegaShop('B',profile);return {spent:budget-s.money.B,units:humans('B').map(u=>[u.w,u.armor,u.inv])}})}

/* Local deterministic weapon trials: exact game transitions; no hidden bonuses. */
function omegaWeaponTrial(w,kind=0){
 return aiWith(expThreatFixture(kind%8),()=>{let b=unit('B1'),j=unit('J1');b.w=w;b.hp=2;b.armor=0;b.inv=['Kit'];b.loaded=true;j.hp=2;j.armor=kind%3===0?1:0;j.loaded=true;b.x=5;b.y=7;j.x=kind%3===0?7:kind%3===1?9:11;j.y=kind%2?8:7;s.turn='B';s.ap=2;let initial=aiCopy(s),best=-Infinity,acts=0;for(let a of m9Actions(initial,true)){let x=aiTransition(initial,a);if(!x)continue;acts++;let v=m9Eval(x,'B');if(x.stage==='play'&&x.turn==='B'){let second=m9Actions(x,false).slice(0,12);for(let z of second){let y=aiTransition(x,z);if(!y)continue;acts++;v=Math.max(v,m9Eval(y,'B'))}}best=Math.max(best,v)}return {value:best-m9Eval(initial,'B'),acts}})
}
function omegaTrain(){let rows=[];for(let w of Object.keys(W).filter(k=>!['Pistolet','Chien'].includes(k))){let score=0,acts=0;for(let k=0;k<4;k++){let r=omegaWeaponTrial(w,k);score+=r.value;acts+=r.acts}rows.push({weapon:w,score:score/4,acts,price:W[w].p})}return rows.sort((a,b)=>b.score-a.score)}

function render(){}

function v2Clock(st,a,seconds=12){return aiWith(st,()=>{let pressure=s.bomb?enemy(s.attack):s.attack;if(s.stage==='play'&&s.turn===pressure){let k=s.bomb?'defuse':'attack';s.clock[k]=Math.max(0,s.clock[k]-seconds);if(!s.clock[k])finish(s.bomb?s.attack:enemy(s.attack),'temps simulé écoulé')}return s.stage==='play'?(aiApply(a)?aiCopy(s):null):aiCopy(s)})}
function v2Position(st){return JSON.stringify([st.round,st.turn,st.ap,st.bomb,st.units.map(u=>[u.id,u.x,u.y,u.hp,u.armor,u.w,u.inv,u.watch,u.loaded]),st.drops,st.effects,st.pending,st.brief])}
function v2Plan(st,t,previous=null){return aiWith(st,()=>{let p=expObjectiveInfo(),own=humans(t).filter(alive),foes=humans(enemy(t)).filter(alive),att=t===s.attack,focus=p.focus,mode=s.bomb?(att?'Protection bombe':'Reprise site'):(att?'Assaut coordonné':'Défense adaptative');if(att&&!s.bomb&&p.carrier){let options=['A','B'].map(k=>({k,v:aiSiteD(p.carrier,k,p.maps)*2+foes.reduce((n,u)=>n+Math.max(0,8-aiSiteD(u,k,p.maps)),0)*.7})).sort((a,b)=>a.v-b.v);focus=options[0].k;if(previous?.round===s.round&&previous.focus!==focus&&options[1].v-options[0].v<5)focus=previous.focus}
return {round:s.round,focus,mode,roles:Object.fromEntries(own.map(u=>[u.id,carry(u)?'Porteur':u.inv.includes('Kit')?'Kit':u.w==='AWP'?'Couverture':'Renfort']))}})}
function v2Eval(st,t,plan,history=[]){let val=m9Eval(st,t);if(st.stage!=='play')return val;return val+aiWith(st,()=>{let pressure=s.bomb?enemy(s.attack):s.attack,rem=s.clock[s.bomb?'defuse':'attack'],p=expObjectiveInfo(),cost=0;
if(s.bomb){let d=Math.min(45,...p.kits.map(u=>Math.ceil(expDist(u,p.targetMap)/mobility(u))));if(!p.kits.length&&p.drop){let m=expRoute([p.drop]);d=Math.min(45,...p.defenders.filter(u=>free(u)>0).map(u=>Math.ceil(expDist(u,m)/mobility(u))+1+Math.ceil(expDist(p.drop,p.targetMap)/mobility(u))))}cost=d+2;if(p.attackers.some(u=>dist(u,s.bomb)===0))cost+=2}
else if(p.carrier){cost=Math.min(...['A','B'].map(k=>Math.ceil(aiSiteD(p.carrier,k,p.maps)/mobility(p.carrier))))+2}else cost=8;
let urgency=Math.max(0,cost*12-rem+24),v=(pressure===t?-1:1)*urgency*1.6;
if(plan?.round===s.round&&!s.bomb&&t===s.attack){let maps=p.maps;for(let u of humans(t).filter(alive))v+=Math.max(0,25-aiSiteD(u,plan.focus,maps))*(carry(u)?.55:.25)}
if(pressure===t){let k=v2Position(st),repeat=history.filter(x=>x===k).length;v-=repeat*12}
return v})}
function v2Choose(st,ms=5000,report=()=>{},context={}){
let start=Date.now(),deadline=start+ms,root=st.turn,plan=v2Plan(st,root,context.plan),history=context.history||[],seconds=context.seconds||12,nodes=0,hits=0,depth=0,best={action:{op:'end'},plan:[{op:'end'}],depth:0,nodes:0},score=-Infinity,cache=new Map(),table=new Map();
const check=()=>{if(Date.now()>=deadline-40)throw Error('V2_LIMIT')},ev=x=>{let k=omegaKey(x);if(cache.has(k)){hits++;return cache.get(k)}let v=v2Eval(x,root,plan,history);cache.set(k,v);return v};
function publish(){report({nodes,depth,hits,ms:Date.now()-start,best:{...best,nodes,depth,searchDepth:depth,hits,ms:Date.now()-start,strategy:plan}})}
function expand(x,wide){check();let arr=[];for(let a of m9Actions(x,wide)){check();let y=v2Clock(x,a,seconds);if(!y)continue;nodes++;arr.push({a,next:y,v:ev(y)})}return arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v))}
function turns(x,width,wide){let first=expand(x,wide),arr=[];for(let z of first.slice(0,width)){check();if(z.next.stage!=='play'||z.next.turn!==x.turn){arr.push({path:[z.a],next:z.next,v:z.v});continue}for(let y of expand(z.next,false).filter(y=>y.next.stage!=='play'||y.next.turn!==x.turn).slice(0,wide?3:2))arr.push({path:[z.a,y.a],next:y.next,v:y.v})}return arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v))}
function mm(x,d,a,b){check();if(d===0||x.stage!=='play')return ev(x);let k=omegaKey(x)+'#'+d;if(table.has(k)){hits++;return table.get(k)}let max=x.turn===root,oa=a,ob=b,v=max?-Infinity:Infinity,ps=turns(x,4,false).slice(0,4);if(!ps.length)return ev(x);for(let z of ps){let n=mm(z.next,d-1,a,b);v=max?Math.max(v,n):Math.min(v,n);if(max)a=Math.max(a,v);else b=Math.min(b,v);if(a>=b)break}if(v>oa&&v<ob)table.set(k,v);return v}
try{let seed=omegaExpert(st,Math.min(700,ms*.15)),base=expFullProposal(st,seed),br=expPunishment(base.x,root),bf=expFatalCount(st,br.after||base.x,root);best=seed;depth=seed.depth||1;publish();let initial=expand(st,true);if(initial.length&&bf>0){let a=initial[0];if(a.next.stage!=='play'&&a.next.roundWinner===root){best={action:a.a,plan:[a.a]};depth=1;publish()}}let ps=turns(st,10,true),safe=[];for(let z of ps.slice(0,18)){check();let p=expPunishment(z.next,root);nodes+=p.nodes;let f=expFatalCount(st,p.after||z.next,root),urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60;if(urgent||f<=bf||z.next.stage!=='play'&&z.next.roundWinner===root)safe.push({...z,risk:p.loss*(urgent?1:1.9)+f*(urgent?5:28)})}
safe.sort((a,b)=>b.v-b.risk-a.v+a.risk);if(safe.length){best={action:safe[0].path[0],plan:safe[0].path};score=safe[0].v-safe[0].risk;depth=2;publish()}let candidates=safe.slice(0,6);for(let d=1;d<=9&&candidates.length;d++){let rank=[];for(let z of candidates){check();rank.push({...z,value:mm(z.next,d,-Infinity,Infinity)-z.risk*.65})}rank.sort((a,b)=>b.value-a.value);best={action:rank[0].path[0],plan:rank[0].path};depth=(d+1)*2;score=rank[0].value;publish();candidates=rank.slice(0,Math.max(3,6-d));if(score>9000)break}}
catch(e){if(e.message!=='V2_LIMIT')throw e}return {...best,nodes,depth,searchDepth:depth,hits,ms:Date.now()-start,score,strategy:plan}}


/* Evolving tactical weights, trained exclusively on the fictional game engine. */
const E3_DEFAULT={combat:1.15,grenade:1.2,coord:1.15,tempo:1.1,economy:1,kit:1.25,smoke:1.2,pump:.45,awp:.34,assault:.2,rocket:.25};
function e3Genome(g={}){return Object.fromEntries(Object.entries(E3_DEFAULT).map(([k,v])=>[k,Number.isFinite(g[k])?Math.max(k==='pump'||k==='awp'||k==='assault'||k==='rocket'?-1:.55,Math.min(2.4,g[k])):v]))}
function e3Utility(st,t,g){return aiWith(st,()=>{let own=live(t),foes=live(enemy(t)),v=0;for(let u of own){let threats=foes.map(f=>attackValue(f,u,'shoot')),hit=Math.max(0,...threats),shots=foes.map(f=>attackValue(u,f,'shoot')),shot=Math.max(0,...shots);v+=shot*.24*g.combat-hit*.34*g.combat;
if(u.inv.includes('Kit')&&t!==s.attack){v-=hit*.4*g.kit;let allies=own.filter(f=>f!==u&&!f.dog);v-=Math.max(0,Math.min(12,...allies.map(f=>man(u,f)))-4)*.7*g.coord}
if(carry(u)){let allies=own.filter(f=>f!==u&&!f.dog);v-=Math.max(0,Math.min(14,...allies.map(f=>man(u,f)))-4)*1.1*g.coord}}
for(let z of s.effects){let cells=z.cells;if(z.type==='fire'){let sign=z.owner===t?1:-1;for(let u of s.units.filter(alive))if(cells.includes(key(u.x,u.y)))v+=(u.t===z.owner?-1:1)*sign*(u.hp+u.armor<=1?5:2)*g.grenade;if(s.bomb&&cells.includes(key(s.bomb.x,s.bomb.y)))v+=(z.owner===s.attack?1:-1)*sign*10*g.grenade}
if(z.type==='smoke'){let sign=z.owner===t?1:-1;for(let u of live(z.owner))if((carry(u)||u.inv.includes('Kit'))&&cells.includes(key(u.x,u.y)))v+=sign*2*g.smoke}}
for(let z of s.pending){let sign=z.owner===t?1:-1;let cells=area(z);for(let u of s.units.filter(alive)){let affected=z.type==='Explosive'?cells.includes(key(u.x,u.y)):man(u,z)<=4&&(dist(u,z)===0||ray(u,z,{range:4}));if(!affected)continue;let exits=aiSafePaths(u,live(enemy(u.t))).some(path=>{let p=path.at(-1);return z.type==='Explosive'?!cells.includes(key(p.x,p.y)):man(p,z)>4});let value=(z.type==='Explosive'?5:3)*(exits?.45:1.4);v+=(u.t===z.owner?-1.5:1)*sign*value*g.grenade}}
return v})}
function e3Eval(st,t,plan,history,g){let base=v2Eval(st,t,plan,history);if(st.stage!=='play')return base;let econ=m9Worth(st,t).total-m9Worth(st,enemy(t)).total;let matchPoint=st.score[t]===2||st.score[enemy(t)]===2;return base+e3Utility(st,t,g)-e3Utility(st,enemy(t),g)+econ*(matchPoint?.002:.014)*(g.economy-1)+aiWith(st,()=>{let pressure=s.bomb?enemy(s.attack):s.attack,remaining=s.clock[s.bomb?'defuse':'attack'];return (pressure===t?-1:1)*Math.max(0,90-remaining)*.18*(g.tempo-1)})}
function e3Actions(st,wide,g){let out=m9Actions(st,wide);return aiWith(st,()=>{let t=s.turn,own=live(t),foes=live(enemy(t)),seen=new Set(out.map(a=>JSON.stringify([a.op,a.id,a.k,a.p,a.path,a.d]))),add=a=>{let key=JSON.stringify([a.op,a.id,a.k,a.p,a.path,a.d]);if(!seen.has(key)){seen.add(key);out.push(a)}};
for(let u of own.filter(u=>!u.dog)){for(let k of u.inv.filter(k=>['Fumigène','Molotov','Explosive','Flashbang'].includes(k))){let candidates=[];for(let x=Math.max(0,u.x-4);x<=Math.min(16,u.x+4);x++)for(let y=Math.max(0,u.y-4);y<=Math.min(16,u.y+4);y++){let p={x,y};if(man(u,p)>4||man(u,p)===0||solid(x,y))continue;let cells=area(p),v=0;
if(k==='Fumigène'){for(let f of foes.filter(f=>f.watch!==null)){let raycells=watchCells(f,f.watch);if(raycells.some(c=>cells.includes(c)))v+=5*g.smoke}for(let a of own.filter(a=>carry(a)||a.inv.includes('Kit')))if(cells.includes(key(a.x,a.y)))v+=3*g.smoke;if(s.bomb&&t===s.attack&&cells.includes(key(s.bomb.x,s.bomb.y)))v-=5}
else if(k==='Molotov'){for(let f of foes)if(cells.includes(key(f.x,f.y)))v+=f.hp+f.armor<=1?7:3;for(let a of own)if(cells.includes(key(a.x,a.y)))v-=8;if(s.bomb&&cells.includes(key(s.bomb.x,s.bomb.y)))v+=t===s.attack?14:-18}
else{for(let f of s.units.filter(alive)){let affected=k==='Explosive'?cells.includes(key(f.x,f.y)):man(f,p)<=4&&(dist(f,p)===0||ray(f,p,{range:4}));if(affected)v+=(f.t===t?-2:1)*(k==='Explosive'?4:3)}if(s.bomb&&t===s.attack&&cells.includes(key(s.bomb.x,s.bomb.y)))v+=4}
if(v>0)candidates.push({op:'grenade',id:u.id,k,p,r:v*g.grenade})}candidates.sort((a,b)=>b.r-a.r);for(let a of candidates.slice(0,wide?3:1))add(a)}}
return out.sort((a,b)=>b.r-a.r)})}
function e3Shop(t,g){g=e3Genome(g);omegaShop(t,{Pompe:g.pump,AWP:g.awp,Assaut:g.assault,Roquettes:g.rocket,Minigun:.18,Flammes:.08,Double:.06,Nonos:.04,Bouclier:.04})}
function e3Choose(st,ms=5000,report=()=>{},context={}){
let g=e3Genome(context.genome),start=Date.now(),deadline=start+ms,root=st.turn,plan=v2Plan(st,root,context.plan),history=context.history||[],seconds=context.seconds||12,nodes=0,hits=0,depth=0,best={action:{op:'end'},plan:[{op:'end'}],depth:0,nodes:0},score=-Infinity,cache=new Map(),table=new Map();
const check=()=>{if(Date.now()>=deadline-40)throw Error('V2_LIMIT')},ev=x=>{let k=omegaKey(x);if(cache.has(k)){hits++;return cache.get(k)}let v=e3Eval(x,root,plan,history,g);cache.set(k,v);return v};
function publish(){report({nodes,depth,hits,ms:Date.now()-start,best:{...best,nodes,depth,searchDepth:depth,hits,ms:Date.now()-start,strategy:plan}})}
function expand(x,wide){check();let arr=[];for(let a of e3Actions(x,wide,g)){check();let y=v2Clock(x,a,seconds);if(!y)continue;nodes++;arr.push({a,next:y,v:ev(y)})}return arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v))}
function turns(x,width,wide){let first=expand(x,wide),arr=[];for(let z of first.slice(0,width)){check();if(z.next.stage!=='play'||z.next.turn!==x.turn){arr.push({path:[z.a],next:z.next,v:z.v});continue}for(let y of expand(z.next,false).filter(y=>y.next.stage!=='play'||y.next.turn!==x.turn).slice(0,wide?3:2))arr.push({path:[z.a,y.a],next:y.next,v:y.v})}return arr.sort((a,b)=>(x.turn===root?1:-1)*(b.v-a.v))}
function mm(x,d,a,b){check();if(d===0||x.stage!=='play')return ev(x);let k=omegaKey(x)+'#'+d;if(table.has(k)){hits++;return table.get(k)}let max=x.turn===root,oa=a,ob=b,v=max?-Infinity:Infinity,ps=turns(x,4,false).slice(0,4);if(!ps.length)return ev(x);for(let z of ps){let n=mm(z.next,d-1,a,b);v=max?Math.max(v,n):Math.min(v,n);if(max)a=Math.max(a,v);else b=Math.min(b,v);if(a>=b)break}if(v>oa&&v<ob)table.set(k,v);return v}
try{let seed=omegaExpert(st,Math.min(700,ms*.15)),base=expFullProposal(st,seed),br=expPunishment(base.x,root),bf=expFatalCount(st,br.after||base.x,root);best=seed;depth=seed.depth||1;publish();let initial=expand(st,true);if(initial.length&&bf>0){let a=initial[0];if(a.next.stage!=='play'&&a.next.roundWinner===root){best={action:a.a,plan:[a.a]};depth=1;publish()}}let ps=turns(st,10,true),safe=[];for(let z of ps.slice(0,18)){check();let p=expPunishment(z.next,root);nodes+=p.nodes;let f=expFatalCount(st,p.after||z.next,root),urgent=(st.bomb?root!==st.attack:root===st.attack)&&st.clock[st.bomb?'defuse':'attack']<=60;if(urgent||f<=bf||z.next.stage!=='play'&&z.next.roundWinner===root)safe.push({...z,risk:p.loss*(urgent?1:1.9)+f*(urgent?5:28)})}
safe.sort((a,b)=>b.v-b.risk-a.v+a.risk);if(safe.length){best={action:safe[0].path[0],plan:safe[0].path};score=safe[0].v-safe[0].risk;depth=2;publish()}let candidates=safe.slice(0,6);for(let d=1;d<=9&&candidates.length;d++){let rank=[];for(let z of candidates){check();rank.push({...z,value:mm(z.next,d,-Infinity,Infinity)-z.risk*.65*g.combat})}rank.sort((a,b)=>b.value-a.value);best={action:rank[0].path[0],plan:rank[0].path};depth=(d+1)*2;score=rank[0].value;publish();candidates=rank.slice(0,Math.max(3,6-d));if(score>9000)break}}
catch(e){if(e.message!=='V2_LIMIT')throw e}return {...best,nodes,depth,searchDepth:depth,hits,ms:Date.now()-start,score,strategy:plan}}

/* Checkpointed tournament engine. A worker request commits at most one action. */
function tourWorth(st,t){return m9Worth(st,t)}
function tourSetup(st,omega,kind,opponent){return aiWith(st,()=>{for(let t of teams){s.shopTeam=t;t===omega?e3Shop(t,opponent.genome):e3Shop(t,opponent.champion)}for(let t of teams){deployDefaults(t);m9Deploy(t,s.round===1&&t===s.attack?kind:0)}s.stage='play';s.turn=enemy(s.attack);s.ap=2;return aiCopy(s)})}
function tourNew(config){if(![5000,15000,30000].includes(config.ms)||![2,10,20,50,100].includes(config.count)||!['accelerated','measured'].includes(config.clock))throw Error('Configuration invalide');return {version:1,engine:'OMEGA 1.0.1 / Expert 0.9.1',config:{...config},index:0,results:[],current:null,finished:false,created:new Date().toISOString(),revision:0}}
function tourStart(q){let omega=q.index%2?'J':'B',kind=Math.floor(q.index/2)%5,st=tourSetup(m9Initial(null,kind),omega,kind,q.config.opponent);return {omega,kind,state:st,queued:null,actions:0,rounds:[],trace:[],stats:tourStats(),loadout:tourLoadout(st),initial:tourResources(st,omega)}}
function tourStats(){return {omega:{decisions:0,ms:0,nodes:0,fallback:0},expert:{decisions:0,ms:0,nodes:0,fallback:0}}}
function tourLoadout(st){return st.units.filter(u=>!u.dog).map(u=>({id:u.id,w:u.w,armor:u.armor,inv:u.inv.slice()}))}
function tourResources(st,o){return {omega:tourWorth(st,o),expert:tourWorth(st,enemy(o))}}
function tourTick(st,actor,seconds){return aiWith(st,()=>{if(s.stage!=='play')return aiCopy(s);let pressured=s.bomb?enemy(s.attack):s.attack;if(actor===pressured){let k=s.bomb?'defuse':'attack';s.clock[k]=Math.max(0,s.clock[k]-seconds);if(s.clock[k]===0)finish(s.bomb?s.attack:enemy(s.attack),'temps simulé écoulé')}return aiCopy(s)})}
function tourStep(checkpoint,report=()=>{},testChooser=null){
 let q=aiCopy(checkpoint);if(q.version!==1)throw Error('Version de sauvegarde incompatible');if(q.finished)return q;
 if(!q.current)q.current=tourStart(q);
 let m=q.current,st=m.state;
 if(st.stage==='play'&&m.actions<240){
 let t=st.turn,l=t===m.omega?'omega':'expert',r,a,queued=false,start=Date.now();
 if(m.queued&&m.queued.key===aiBoardKey(st)&&aiTransition(st,m.queued.a)){a=m.queued.a;queued=true;m.queued=null}
 else{m.queued=null;r=testChooser?testChooser(st,l):e3Choose(st,q.config.ms,report,{genome:l==='omega'?q.config.opponent.genome:q.config.opponent.champion,plan:l==='omega'?m.strategy:m.otherStrategy,history:m.history||[],seconds:12});a=r.action;if(r.strategy){if(l==='omega')m.strategy=r.strategy;else m.otherStrategy=r.strategy}let z=m.stats[l];z.decisions++;z.ms+=r.ms||0;z.nodes+=r.nodes||0;z.fallback+=r.usedExpertFallback?1:0}
 let seconds=q.config.clock==='accelerated'?12:Math.max(1,Math.ceil(((r?.ms)||0)/1000)+1);
 // Charge the actor's clock before its action, including a terminal action.
 let timed=tourTick(st,t,seconds),next=timed.stage==='play'?aiTransition(timed,a):timed;
 if(!next)throw Error('Action illégale détectée : '+JSON.stringify(a));
 if(r?.plan?.length>1&&next.stage==='play'&&next.turn===t)m.queued={key:aiBoardKey(next),a:r.plan[1]};
 m.actions++;m.trace.push({round:st.round,n:m.actions,team:t,level:l,action:timed.stage==='play'?a:{op:'timeout'},queued,ms:r?.ms||0,nodes:r?.nodes||0,depth:r?.searchDepth||r?.depth||0,clock:next.clock,score:next.score,resources:tourResources(next,m.omega)});
 m.history=[...(m.history||[]),v2Position(st)].slice(-30);m.state=next;st=next;
 }
 if(st.stage!=='play'||m.actions>=240){
 let complete=st.stage!=='play',r={round:st.round,role:st.attack===m.omega?'attaque':'défense',winner:complete?(st.roundWinner===m.omega?'omega':st.roundWinner?'expert':'unfinished'):'unfinished',reason:complete?(st.logs[0]||'Manche terminée'):'Limite de 240 actions',score:[st.score[m.omega],st.score[enemy(m.omega)]],actions:m.actions,initial:m.initial,resources:tourResources(st,m.omega),survivors:[aiMetrics(st)[m.omega].alive,aiMetrics(st)[enemy(m.omega)].alive],stats:m.stats,loadout:m.loadout,trace:m.trace};
 m.rounds.push(r);
 if(st.winner||!complete||m.rounds.length>=5){
 q.results.push({id:q.index+1,omega:m.omega,kind:m.kind,winner:st.winner===m.omega?'omega':st.winner?'expert':'unfinished',score:[st.score[m.omega],st.score[enemy(m.omega)]],rounds:m.rounds});q.index++;q.current=null;q.finished=q.index>=q.config.count;
 }else{
 m.state=tourSetup(m9NextRound(st),m.omega,m.kind,q.config.opponent);m.actions=0;m.trace=[];m.queued=null;m.stats=tourStats();m.initial=tourResources(m.state,m.omega);m.loadout=tourLoadout(m.state);
 }
 }
 q.revision++;return q
}


function evoNew(ms=5000,generations=3,champion=E3_DEFAULT){return {version:1,ms,generations,generation:0,champion:e3Genome(champion),candidate:null,trial:0,duel:null,history:[],finished:false,revision:0,seed:1729}}
function evoMutate(q){let g={...q.champion};let rand=()=>{q.seed=(Math.imul(q.seed,1664525)+1013904223)>>>0;return q.seed/4294967296};for(let k of Object.keys(g))if(rand()<.45)g[k]+=(rand()-.5)*.8;return e3Genome(g)}
function evoStep(input,report=()=>{},testChooser=null){let q=aiCopy(input);if(q.finished)return q;if(!q.candidate)q.candidate=evoMutate(q);if(!q.duel)q.duel={version:1,config:{ms:q.ms,count:4,clock:'accelerated',opponent:{genome:q.candidate,champion:q.champion}},index:0,results:[],current:null,finished:false,revision:0};
q.duel=tourStep(q.duel,report,testChooser);if(q.duel.finished){let wins=q.duel.results.filter(r=>r.winner==='omega').length,loss=q.duel.results.filter(r=>r.winner==='expert').length,accepted=wins>=3&&loss<=1&&q.duel.results.every(r=>r.winner!=='unfinished');q.history.push({generation:q.generation+1,genome:q.candidate,wins,loss,accepted,results:q.duel.results});if(accepted)q.champion=q.candidate;q.generation++;q.duel=null;q.candidate=null;q.finished=q.generation>=q.generations}q.revision++;return q}


function fastFixture(i){let st=i%6===0?expThreatFixture(i%8):i%6===1?aiComboScenario(i):i%6===2?aiScenario(2):i%6===3?aiScenario(3):i%6===4?aiScenario(4):aiScenario(1);return aiWith(st,()=>{let own=live(s.turn);if(i%6===3||i%6===4||i%6===5){let u=own.find(u=>free(u)>0);if(u)u.inv.push(['Explosive','Fumigène','Flashbang','Molotov'][Math.floor(i/6)%4])}if(i>=24){let u=live(enemy(s.turn))[0];if(u)u.armor=i%2;s.clock.attack=80+i%3*24}return aiCopy(s)})}
function fastPolicy(st,g,ms=200){let start=Date.now(),root=st.turn,plan=v2Plan(st,root),nodes=0,best=null;let evalx=x=>e3Eval(x,root,plan,[],g);let first=[];for(let a of e3Actions(st,true,g)){let x=v2Clock(st,a,12);if(!x)continue;nodes++;first.push({a,x,v:evalx(x)});if(Date.now()-start>ms&&first.length>=1)break}first.sort((a,b)=>b.v-a.v);best=first[0];if(!best)return {action:{op:'end'},ms:Date.now()-start,nodes};let choices=[];for(let z of first.slice(0,4)){if(z.x.stage!=='play'||z.x.turn!==root){choices.push({...z,path:[z.a]});continue}for(let a of e3Actions(z.x,false,g)){if(Date.now()-start>ms&&choices.length)break;let y=v2Clock(z.x,a,12);if(!y)continue;nodes++;choices.push({a:z.a,x:y,v:evalx(y),path:[z.a,a]})}if(Date.now()-start>ms&&choices.length)break}choices.sort((a,b)=>b.v-a.v);let z=choices[0]||{...best,path:[best.a]};return {action:z.a,plan:z.path,ms:Date.now()-start,nodes}}
function fastOutcome(st,g){let root=st.turn,r=fastPolicy(st,g),x=aiCopy(st);for(let a of r.plan||[r.action]){if(x.stage!=='play'||x.turn!==root)break;let y=v2Clock(x,a,12);if(y)x=y}if(x.stage==='play'&&x.turn===root)x=v2Clock(x,{op:'end'},12)||x;if(x.stage==='play'){let z=fastPolicy(x,E3_DEFAULT);for(let a of z.plan||[z.action]){if(x.stage!=='play'||x.turn===root)break;let y=v2Clock(x,a,12);if(y)x=y}if(x.stage==='play'&&x.turn!==root)x=v2Clock(x,{op:'end'},12)||x}let before=aiMetrics(st),after=aiMetrics(x),e=enemy(root);let score=x.stage!=='play'?(x.roundWinner===root?100:-100):((after[root].alive-before[root].alive)-(after[e].alive-before[e].alive))*28+((after[root].hp-before[root].hp)-(after[e].hp-before[e].hp))*5+Math.max(-20,Math.min(20,(v2Eval(x,root,v2Plan(st,root),[])-v2Eval(st,root,v2Plan(st,root),[]))*.2));return {score,nodes:r.nodes,action:r.action.op}}
function fastNew(ms,gens,champion){return {...evoNew(ms,gens,champion),fast:true,phase:'screen',screen:[],candidateIndex:0,exercise:0,pool:[],screenHistory:[]}}
function fastStep(input,report=()=>{}){let q=aiCopy(input);if(q.finished)return q;if(q.phase==='screen'){if(!q.pool.length){q.pool=[q.champion,...Array.from({length:3},()=>evoMutate(q))];q.screen=q.pool.map(()=>({score:0,nodes:0,n:0}));q.candidateIndex=0;q.exercise=0}let i=q.candidateIndex,k=q.exercise,r=fastOutcome(fastFixture(k+q.generation*6),q.pool[i]);q.screen[i].score+=r.score;q.screen[i].nodes+=r.nodes;q.screen[i].n++;q.exercise++;if(q.exercise>=12){q.exercise=0;q.candidateIndex++}if(q.candidateIndex>=q.pool.length){let ranked=q.screen.map((v,i)=>({...v,i})).sort((a,b)=>b.score-a.score);q.screenHistory.push({generation:q.generation+1,ranked});if(ranked[0].i===0||ranked[0].score<=q.screen[0].score){q.history.push({generation:q.generation+1,wins:0,loss:0,accepted:false,screenRejected:true});q.generation++;q.finished=q.generation>=q.generations;q.pool=[]}else{q.candidate=q.pool[ranked[0].i];q.phase='validation';q.duel=null}}q.revision++;return q}let r=evoStep(q,report);if(r.generation>q.generation){r.phase='screen';r.pool=[];r.screen=[];r.candidateIndex=0;r.exercise=0}return r}


const A3_DEFAULT={combat:1.15,grenade:1.2,coord:1.15,tempo:1.1,economy:1,kit:1.25,smoke:1.2,lethality:1,reach:1,movement:1,efficiency:1,utility:1};
function a3Genome(g={}){return Object.fromEntries(Object.entries(A3_DEFAULT).map(([k,v])=>[k,Number.isFinite(g[k])?Math.max(.45,Math.min(2.5,g[k])):v]))}
function a3Weapon(k,g,att,hp=2,budget=500){let a=W[k],d=k==='Assaut'?Math.max(a.d,1.5):k==='Roquettes'?2:k==='Double'?1.5:k==='Minigun'?1.8:a.d;let shots=Math.ceil(hp/Math.max(1,d)),rate=(1/shots)/(a.reload?1.55:1),reach=Math.min(1.4,a.r/4),mob=a.m/3;return (rate*3*g.lethality+reach*g.reach+mob*g.movement+(k==='Bouclier'?.35:0))/(1+Math.max(0,a.p)/Math.max(100,budget)*g.efficiency)}
function a3Shop(t,g={}){g=a3Genome(g);let own=humans(t),att=t===s.attack,budget=s.money[t],hp=Math.max(1,...humans(enemy(t)).map(u=>u.hp+u.armor)),buy=(u,k)=>{let b=s.money[t],old=u.w;shopBuy(u,k);return s.money[t]!==b||u.w!==old};if(!att&&!own.some(u=>u.inv.includes('Kit')))buy(own.find(u=>free(u)>0),'Kit');
let keys=Object.keys(W).filter(k=>!['Pistolet','Chien','Nonos'].includes(k));let upgrades=[];for(let u of own){for(let k of keys){let p=W[k].p;if(k===u.w||p>budget)continue;let gain=a3Weapon(k,g,att,hp,budget)-a3Weapon(u.w,g,att,hp,budget);if(gain>0)upgrades.push({u,k,p,gain,score:gain/Math.max(25,p)*(carry(u)?.85:1)})}}upgrades.sort((a,b)=>b.score-a.score);let done=new Set();for(let z of upgrades){if(done.has(z.u.id)||z.p>s.money[t])continue;if(buy(z.u,z.k))done.add(z.u.id)}
let items=Object.keys(accessories).filter(k=>k!=='Kit').map(k=>({k,v:({Fumigène:att?1.4:1,Explosive:1.2,Flashbang:1.1,Molotov:att?1.2:1.4,[SHOES]:1.1}[k]||1)*g.utility/Math.max(1,accessories[k])})).sort((a,b)=>b.v-a.v);for(let u of own){if(!att&&own.filter(v=>v.inv.includes('Kit')).length<2&&free(u)>0&&!u.inv.includes('Kit')&&s.money[t]>=accessories.Kit)buy(u,'Kit');if(u.w!=='Pistolet'&&u.armor===0&&s.money[t]>=100)buy(u,'Légère');if(free(u)>0){let a=items.find(z=>accessories[z.k]<=s.money[t]&&!u.inv.includes(z.k));if(a)buy(u,a.k)}}}

const A3_WEAPONS=JSON.parse(JSON.stringify(W)),A3_ITEMS={...accessories};
function a3Rules(i,hold=false){let seed=(i+1+(hold?10007:0))>>>0,rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};let weapons={};for(let [k,v] of Object.entries(A3_WEAPONS)){let a={...v};if(v.p)a.p=Math.max(50,Math.round(v.p*(.45+rand()*1.4)/25)*25);if(['Pistolet','Pompe','Assaut','AWP'].includes(k)){a.d=1+Math.floor(rand()*4);a.r=1+Math.floor(rand()*8)}if(k!=='Chien')a.m=2+Math.floor(rand()*3);weapons[k]=a}let items=Object.fromEntries(Object.entries(A3_ITEMS).map(([k,v])=>[k,Math.max(25,Math.round(v*(.5+rand()*1.5)/25)*25)]));return {money:250+Math.floor(rand()*56)*50,weapons,items}}
function a3With(r,fn){let old=JSON.parse(JSON.stringify(W)),items={...accessories};try{for(let k of Object.keys(W))Object.assign(W[k],r.weapons[k]);Object.assign(accessories,r.items);return fn()}finally{for(let k of Object.keys(W))Object.assign(W[k],old[k]);Object.assign(accessories,items)}}
function a3Fixture(i,r){let st=fastFixture(i);return aiWith(st,()=>{for(let t of teams)s.money[t]=r.money;let own=live(s.turn),foes=live(enemy(s.turn));let n=Math.floor(i/6);for(let u of own.concat(foes)){u.hp=1+(n+Number(u.id[1]))%3;u.armor=(n+Number(u.id[1]))%2}if(i%6===1||i%6===4){let a=own[0],b=foes[0];if(a&&b){a.w=['Pompe','Assaut','AWP','Pistolet'][n%4];b.w=['Pistolet','AWP','Pompe','Assaut'][(n+1)%4]}}return aiCopy(s)})}
function a3Exercise(i,g,hold=false){let r=a3Rules(i,hold);return a3With(r,()=>{if(i%7===0){return aiWith(m9Initial(null,0),()=>{s.money.J=s.money.B=r.money;s.shopTeam='B';a3Shop('B',g);let cash=s.money.B,gear=humans('B').reduce((n,u)=>n+a3Weapon(u.w,A3_DEFAULT,false,2,r.money),0);return {score:gear*4+cash/Math.max(1,r.money)*2,nodes:0,kind:'achats'}})}let st=a3Fixture(i,r),z=fastOutcome(st,g);return {...z,kind:'tactique'}})}
function a3Mutate(q){let g={...q.champion};let rand=()=>{q.seed=(Math.imul(q.seed,1664525)+1013904223)>>>0;return q.seed/4294967296};for(let k of Object.keys(g))if(rand()<.6)g[k]+=(rand()-.5)*1.5;return a3Genome(g)}
function a3New(gens,champion){return {version:3,generations:gens,generation:0,champion:a3Genome(champion),seed:1729,revision:0,finished:false,pool:[],active:[],scores:[],phase:0,i:0,j:0,history:[],errors:[]}}
function a3Step(input){let q=aiCopy(input);if(q.finished)return q;let sizes=[8,16,24,20],keep=[8,4,2,2];if(!q.pool.length){q.pool=[q.champion,...Array.from({length:19},()=>a3Mutate(q))];q.active=q.pool.map((_,i)=>i);q.scores=q.pool.map(()=>({score:0,n:0}));q.phase=0;q.i=0;q.j=0}let idx=q.active[q.i],hold=q.phase===3,exercise=(q.generation*97+q.phase*31+q.j)%1000,z=a3Exercise(exercise,q.pool[idx],hold);q.scores[idx].score+=z.score;q.scores[idx].n++;if(idx===0&&z.score< -20&&!hold){q.errors.push({exercise,score:z.score});q.errors=q.errors.slice(-100)}q.j++;if(q.j>=sizes[q.phase]){q.j=0;q.i++}if(q.i>=q.active.length){let rank=q.active.slice().sort((a,b)=>q.scores[b].score-q.scores[a].score);if(q.phase===3){let cand=rank.find(i=>i!==0),accepted=cand!==undefined&&q.scores[cand].score>q.scores[0].score+5;q.history.push({generation:q.generation+1,accepted,championScore:q.scores[0].score,candidateScore:cand===undefined?null:q.scores[cand].score,genome:cand===undefined?null:q.pool[cand]});if(accepted)q.champion=q.pool[cand];q.generation++;q.pool=[];q.finished=q.generation>=q.generations}else{q.active=[0,...rank.filter(i=>i!==0).slice(0,keep[q.phase]-1)];q.phase++;q.i=0;q.j=0;q.scores=q.pool.map(()=>({score:0,n:0}))}}q.revision++;return q}


function om410Objective(st){return aiWith(st,()=>{let t=s.bomb?enemy(s.attack):s.attack,own=humans(t).filter(alive),target=s.bomb?'Kit':'Bombe',route=expRoute(s.bomb?[s.bomb]:AI_SITES),holders=own.filter(u=>u.inv.includes(target)),drop=s.drops.find(o=>o.k===target);let d=Math.min(60,...holders.map(u=>expDist(u,route)/mobility(u)));if(!holders.length&&drop){let m=expRoute([drop]);d=Math.min(60,...own.filter(u=>free(u)>0).map(u=>expDist(u,m)/mobility(u)+1+expDist(drop,route)/mobility(u)))}return {t,d,rem:s.clock[s.bomb?'defuse':'attack']}})}
function om410Evaluation(st,t,model){
 if(st.stage!=='play')return m9Eval(st,t);
 let o=om410Objective(st),v=m9Eval(st,t)+(o.t===t?1:-1)*(-o.d*(15+Math.max(0,120-o.rem)*.13))+(st.bomb?(st.attack===t?100:-100):0);
 return v+aiWith(st,()=>{
 let att=s.attack,A=humans(att).filter(alive),D=humans(enemy(att)).filter(alive),carrier=A.find(carry),bonus=0;
 if(!s.bomb&&carrier){let routes=['A','B'].map(k=>({k,m:expRoute(AI_SITES.filter(p=>site(p.x,p.y)===k))}));let best=routes.map(({k,m})=>{let cd=expDist(carrier,m),sup=A.filter(u=>u!==carrier).map(u=>expDist(u,m)/mobility(u)).sort((a,b)=>a-b);return {k,m,cd,sup,v:cd/mobility(carrier)+.5*(sup[0]??10)+.25*(sup[1]??10)}}).sort((a,b)=>a.v-b.v)[0];let cm=expRoute([carrier]),armed=A.filter(u=>u!==carrier&&u.w!=='Pistolet'),support=armed.length?armed:A.filter(u=>u!==carrier),ds=support.map(u=>expDist(u,cm)/mobility(u)).sort((a,b)=>a-b);
 bonus-=3*Math.max(0,(ds[0]??8)-1)+2*(best.sup[0]??8)+1.5*(best.sup[1]??8);bonus-=2*Math.max(0,...D.map(f=>attackValue(f,carrier,'shoot')));if(best.cd<=4)bonus-=4*Math.max(0,(best.sup[0]??8)-1);
 if(model>=3){let near=D.map(u=>expDist(u,best.m)/mobility(u)).sort((a,b)=>a-b),cover=support.map(u=>expDist(u,best.m)/mobility(u)).sort((a,b)=>a-b);bonus-=Math.max(0,(cover[0]??10)-best.cd/mobility(carrier))*8;bonus-=Math.max(0,3-(near[0]??10))*5;bonus-=Math.max(0,3-(near[1]??10))*3;bonus+=Math.min(3,A.filter(u=>u!==carrier&&expDist(u,best.m)<=mobility(u)).length)*5;bonus-=Math.max(0,...D.map(f=>attackValue(f,carrier,'shoot')))*3;}}
 if(s.bomb){let m=expRoute([s.bomb]),ds=A.map(u=>expDist(u,m)/mobility(u)).sort((a,b)=>a-b);bonus-=5*Math.max(0,(ds[0]??8)-1)+3*Math.max(0,(ds[1]??8)-1);let kit=D.filter(u=>u.inv.includes('Kit')).sort((a,b)=>expDist(a,m)-expDist(b,m))[0];if(kit){bonus+=1.5*Math.max(0,...A.map(u=>attackValue(u,kit,'shoot')));if(dist(kit,s.bomb)===0)bonus-=30}if(effect(s.bomb.x,s.bomb.y,'fire'))bonus+=10;if(model>=3){let cover=A.filter(u=>u.loaded&&!u.blind&&aligned(u,s.bomb)&&ray(u,s.bomb,{range:W[u.w].r,empty:true}));bonus+=cover.length*9;bonus+=A.filter(u=>dist(u,s.bomb)===0).length*12;if(kit){bonus+=Math.min(5,expDist(kit,m)/mobility(kit))*5;bonus+=Math.max(0,...A.map(u=>attackValue(u,kit,'shoot')))*3}}}
 return (t===att?1:-1)*bonus
 })
}
function om410Choose(st,p,hist){
 let start=Date.now(),t=st.turn,orig=om410Objective(st),press=orig.t===t,nodes=0,all=m9Actions(st,true),def=all.find(a=>a.op==='defuse');
 if(def){let x=v2Clock(st,def,6);if(x&&x.roundWinner===t)return {plan:[def],ms:Date.now()-start,nodes:1}}
 let model=p.hybrid?(st.attack===t?3:1):3,critical=p.hybrid&&(!!st.bomb||all.some(a=>['attack','plant','defuse'].includes(a.op))),wide=critical?8:6;
 let val=x=>om410Evaluation(x,t,model)-(press&&x.stage==='play'?hist.filter(k=>k===v2Position(x)).length*35:0)+(p.material&&x.stage==='play'?p.material*(aiMetrics(x)[t].alive-aiMetrics(x)[enemy(t)].alive):0),first=[];
 for(let a of all){let x=v2Clock(st,a,6);if(!x)continue;nodes++;first.push({a,x,v:val(x)})}
 first.sort((a,b)=>b.v-a.v);let plans=[];
 for(let z of first.slice(0,wide)){if(z.x.stage!=='play'||z.x.turn!==t){plans.push({path:[z.a],x:z.x,v:z.v});continue}for(let a of m9Actions(z.x,false)){let x=v2Clock(z.x,a,6);if(!x)continue;nodes++;plans.push({path:[z.a,a],x,v:val(x)})}}
 plans.sort((a,b)=>b.v-a.v);if(!plans.length)return {plan:[first[0]?.a||{op:'end'}],ms:Date.now()-start,nodes};
 let shortlist=plans.slice(0,critical?7:5),best=null;
 for(let z of shortlist){
 let score=z.v;
 if(z.x.stage==='play'&&z.x.turn!==t){let worst=score,replies=m9Actions(z.x,false).slice(0,critical?12:8);
 for(let a of replies){let x=v2Clock(z.x,a,6);if(!x)continue;nodes++;worst=Math.min(worst,val(x));if(critical&&x.stage==='play'&&x.turn!==t&&['move','attack','pickup'].includes(a.op)){for(let b of m9Actions(x,false).filter(b=>['attack','defuse','plant'].includes(b.op)).slice(0,4)){let y=v2Clock(x,b,6);if(y){nodes++;worst=Math.min(worst,val(y))}}}}
 score=.35*score+.65*worst;
 }
 if(press&&z.x.stage==='play'&&om410Objective(z.x).t===t){let o=om410Objective(z.x);if(o.d>=orig.d&&z.path.every(a=>['end','watch'].includes(a.op)))score-=40}
 if(!best||score>best.score)best={...z,score}
 }
 return {plan:best.path,ms:Date.now()-start,nodes}
}
function om410Shop(t,p){let own=humans(t),att=t===s.attack,buy=(u,k)=>{if(!u)return false;let b=s.money[t];shopBuy(u,k);return s.money[t]<b};if(!att&&own.filter(u=>u.inv.includes('Kit')).length<2)buy(own.find(u=>!u.inv.includes('Kit')&&free(u)>0),'Kit');
 let keys=Object.keys(W).filter(k=>!['Pistolet','Nonos','Chien','Bouclier'].includes(k)),score=k=>{let a=W[k];return (a.d*1.6+Math.min(8,a.r)*(p.reach??.55)+a.m*.5)/(a.reload?1.18:1)};
 let sorted=own.filter(u=>u.w==='Pistolet').sort((a,b)=>Number(carry(a))-Number(carry(b))+Number(a.inv.includes('Kit'))-Number(b.inv.includes('Kit')));
 if(p.armKit&&!att)sorted.sort((a,b)=>Number(b.inv.includes('Kit'))-Number(a.inv.includes('Kit')));
 for(let u of sorted){let options=keys.filter(k=>W[k].p<=s.money[t]-(att?(p.reserve||0):0)).map(k=>({k,v:(score(k)-score('Pistolet'))/Math.pow(W[k].p,.7)*(1-(p.div??.18)*own.filter(v=>v.w===k).length)})).sort((a,b)=>b.v-a.v);if(options[0]&&options[0].v>0)buy(u,options[0].k)}
 if(p.reserve&&att){let u=own.find(carry);if(u&&free(u)>0&&!u.inv.includes('Fumigène'))buy(u,'Fumigène')}
 for(let u of own.slice().sort((a,b)=>W[b.w].p-W[a.w].p))if(u.armor===0&&s.money[t]>=100)buy(u,'Légère');
 for(let u of own){if(free(u)<=0)continue;let choices=att?(carry(u)?['Fumigène','Flashbang']:['Explosive','Flashbang','Fumigène']):['Molotov','Explosive','Flashbang'];for(let k of choices)if(!u.inv.includes(k)&&buy(u,k))break}
}
const OM410_PROFILE={"shop":true,"hybrid":true,"att":1,"def":4,"div":0.05,"reserve":50,"material":15,"id":"F","armKit":true};

self.onmessage=e=>{let m=e.data;try{if(m.rules){for(let k of Object.keys(W))if(m.rules.W[k])Object.assign(W[k],m.rules.W[k]);Object.assign(accessories,m.rules.accessories)}let z=om410Choose(m.state,OM410_PROFILE,m.history||[]);self.postMessage({id:m.id,result:z})}catch(err){self.postMessage({id:m.id,error:String(err.message||err)})}};


// Adaptateur V2. Le réseau choisit exclusivement un indice parmi les actions publiques.
const assert=require('node:assert/strict'), io=require('node:readline');
const kinds=['Explosive','Fumigène','Flashbang','Molotov'], goods=[...Object.keys(W),...Object.keys(accessories),'Bombe','Légère','Lourde'];
const price={...Object.fromEntries(Object.entries(W).map(([k,v])=>[k,v.p])),...accessories,Bombe:0,Légère:100,Lourde:250};
const ops=['buy','transfer','shopReset','finishShop','deploy','deployShield','deployDone','move','step','walkDone','attack','grenade','hand','pickup','reload','watch','rotate','plant','defuse','cash','end'];
const cardinal=[0,2,4,6], teamNow=()=>s.stage==='play'?s.turn:s.shopTeam;
let origin, options, frames, omega, history, plan, nsteps;
const itemOK=(v,k)=>v.dog?!v.inv.length:!!W[k]||free(v)>0&&!(k===SHOES&&v.inv.includes(k));
let shopSeen,shopCount,rounds,stats;
const shopKey=t=>JSON.stringify([s.money[t],humans(t).map(v=>[v.w,v.armor,[...v.inv].sort()])]);
function shopAllowed(a,t){
 if(a.op==='finishShop')return true;
 if(shopCount[t]>=48)return false;
 if(a.op==='shopReset')return shopKey(t)!==shopSeen[t][0];
 if(a.op==='buy'&&price[a.k]>0)return true;
 const u=unit(a.id),v=unit(a.to),prev=[u.w,u.armor,u.inv.slice()],other=v&&[v.w,v.armor,v.inv.slice()];
 if(a.op==='buy')u.w=a.k;else transferShop(u,v,a.kind,u.inv.indexOf(a.k));
 const key=shopKey(t);
 [u.w,u.armor,u.inv]=prev;if(v)[v.w,v.armor,v.inv]=other;
 return !shopSeen[t].includes(key)
}
function openShop(){
 shopSeen={J:[shopKey('J')],B:[shopKey('B')]};shopCount={J:0,B:0};

 origin=aiCopy({units:s.units,money:s.money,ledger:s.ledger});history=[];plan=[];
}
function init(q){
 rounds=[];stats={shop:0,deploy:0,play:0,plants:0,limits:0};fresh(false);s.money={J:q.budget,B:q.budget};s.units.forEach(u=>u.inv=[]);prepareRound(true);
 openShop();frames=q.record?[{state:aiCopy(s)}]:null;omega=q.omega;nsteps=0
}
function choices(){
 const t=teamNow(),out=[],add=(op,u,extra={})=>out.push({op,...(u?{id:u.id}:{}),...extra});
 if(s.stage==='shop'){
  for(const u of humans(t)){
   for(const k of goods){
    if(['Chien','Bombe'].includes(k)||price[k]>s.money[t])continue;
    if(W[k]?k!==u.w:k==='Légère'?u.armor<1:k==='Lourde'?u.armor<2:itemOK(u,k))add('buy',u,{k});
   }
   for(const v of humans(t))if(v!==u){
    for(const kind of ['weapon','armor'])if(u.id<v.id&&(kind==='weapon'?u.w!==v.w:u.armor!==v.armor))add('transfer',u,{to:v.id,kind});
    for(const k of new Set(u.inv))if(itemOK(v,k))add('transfer',u,{to:v.id,kind:'item',k})
   }
  }
  add('shopReset');add('finishShop');return out.filter(a=>shopAllowed(a,t))
 }
 if(s.stage==='deploy'){
  // The unconfirmed pieces are placeholders. Swapping them preserves every final permutation.
  const u=live(t).find(v=>!v.placed);
  if(u){
   for(const p of slots(t===s.attack))if(!at(p.x,p.y)?.placed)add('deploy',u,{p});
   return out
  }
  const b=live(t).find(v=>v.w==='Bouclier'&&!v.faced);
  if(b){for(const d of cardinal)add('deployShield',b,{d});return out}
  add('deployDone');return out
 }
 assert.equal(s.stage,'play');
 if(s.walk)add('walkDone',unit(s.walk.id));
 for(const u of live(t)){
  if(canStartWalk(u))for(const path of walkPaths(u).values()){
   add('move',u,{path});
   if(path.length===1&&movementLeft(u)>1)add('step',u,{path})
  }
  if(!s.ap)continue;
  if(s.ap>=2&&!u.dog){
   if(t===s.attack&&!s.bomb&&carry(u)&&site(u.x,u.y))add('plant',u);
   if(t!==s.attack&&s.bomb&&u.inv.includes('Kit')&&!dist(u,s.bomb)&&!effect(u.x,u.y,'fire'))add('defuse',u)
  }
  if(s.brief&&s.ap>=CASH.cost&&!dist(u,CASH))add('cash',u);
  for(const k of new Set(s.drops.filter(o=>!dist(o,u)).map(o=>o.k)))if(itemOK(u,k))add('pickup',u,{k});
  for(const k of new Set(u.inv)){
   for(const v of live(t))if(dist(v,u)===1&&itemOK(v,k))add('hand',u,{to:v.id,k});
   if(!u.dog&&kinds.includes(k))for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
    let p={x:u.x+dx,y:u.y+dy};if(man(u,p)>0&&man(u,p)<=4&&!solid(p.x,p.y))add('grenade',u,{p,k})
   }
  }
  if(!u.loaded&&W[u.w].reload)add('reload',u);
  if(u.w==='Bouclier')for(const d of cardinal)if(d!==u.shield)add('rotate',u,{d});
  for(const [d,[dx,dy]] of dirs.entries()){
   if(canWatch(u))add('watch',u,{d});
   for(let i=1;i<=Math.max(W[u.w].r,1);i++){
    let p={x:u.x+i*dx,y:u.y+i*dy};if(!inside(p.x,p.y))break;
    if(i===1&&canAttack(u,p,'knife'))add('attack',u,{p,k:'knife'});
    if(canAttack(u,p,'shoot')){
     add('attack',u,{p,k:'shoot'});
     if(u.w==='Assaut'&&s.ap>=2)add('attack',u,{p,k:'burst'})
    }
   }
  }
 }
 add('end');return out
}
function playAction(a){
 const t=teamNow(),u=unit(a.id),phase=s.stage;
 let ok=true,charge=phase==='play';
 if(phase==='play'&&s.walk&&!(a.op==='step'||a.op==='move'||a.op==='walkDone'||a.op==='end'))walkClose();
 switch(a.op){
  case 'buy':{let old=JSON.stringify(u);shopBuy(u,a.k);ok=old!==JSON.stringify(u);break}
  case 'transfer':transferShop(u,unit(a.to),a.kind,u.inv.indexOf(a.k));break;
  case 'shopReset':for(const v of humans(t))Object.assign(v,aiCopy(origin.units.find(z=>z.id===v.id)));
   s.money[t]=origin.money[t];s.ledger[t]=aiCopy(origin.ledger[t]);break;
  case 'finishShop':if(t==='J')s.shopTeam='B';else{deployDefaults('J');deployDefaults('B');s.stage='deploy';s.shopTeam='J'}break;
  case 'deploy':{
   const v=at(a.p.x,a.p.y);assert(!u.placed&&!v?.placed);
   if(v)Object.assign(v,{x:u.x,y:u.y});Object.assign(u,a.p,{placed:true});break}
  case 'deployShield':u.shield=a.d;u.faced=true;break;
  case 'deployDone':for(const v of live(t)){delete v.placed;delete v.faced}if(t==='J')s.shopTeam='B';else{s.stage='play';s.ap=2;s.turn=enemy(s.attack)}break;
  case 'hand':ok=hand(u,unit(a.to),a.k);break;
  case 'walkDone':ok=finishWalk();charge=false;break;
  case 'step':case 'move':charge=s.walk?.id!==a.id;
   for(const p of a.path){if(s.turn!==t||!alive(u)||s.stage!=='play')break;if(!walkStep(u,p)){ok=false;break}}
   if(a.op==='move'&&s.walk)finishWalk();break;
  default:ok=aiApply(a)
 }
 if(!ok)throw Error('Action refusée '+JSON.stringify(a));
 if(charge)s=aiLabTick(s,t,8);
 stats[phase]++;if(a.op==='plant')stats.plants++;
 if(phase==='shop'&&a.op!=='finishShop'){
  shopCount[t]++;if(shopCount[t]===48)stats.limits++;
  shopSeen[t].push(shopKey(t))
 }
 if(s.stage==='roundEnd'||s.stage==='matchEnd'){
  rounds.push({attack:s.attack,winner:s.roundWinner,timer:s.clock.attack===0||s.clock.defuse===0,reason:s.logs[0]})
 }
 nsteps++;
 if(frames)frames.push({team:t,action:a,state:aiCopy(s)});
 if(s.stage==='roundEnd'){s.round++;prepareRound();openShop();if(frames)frames.push({state:aiCopy(s)})}
 if(nsteps>6000)throw Error('Boucle de plus de 6000 décisions. Lot abandonné sans attribuer de victoire.')
}
function autoOmega(){
 while(s.stage!=='matchEnd'&&teamNow()===omega){
  if(s.stage==='shop'){om410Shop(omega,OM410_PROFILE);playAction({op:'finishShop'});continue}
  if(s.stage==='deploy'){playAction({op:'deployDone'});continue}
  if(!plan.length)plan=om410Choose(s,OM410_PROFILE,history.slice(-20)).plan;
  history.push(v2Position(s));playAction(plan.shift()||{op:'end'});
  if(s.stage!=='play'||s.turn!==omega)plan=[]
 }
}
const ix=p=>p&&p.x>=0&&p.y>=0?p.y*17+p.x:289;
const slot=(id,t)=>{if(!id)return 30;let [n,c]=id.slice(1).split('c');return (id[0]===t?0:15)+(c?5+(+n-1)*2+(+c-1):+n-1)};
const pack=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const coords=Array.from({length:289},(_,i)=>({x:i%17,y:Math.floor(i/17)}));
const xy=k=>{let [x,y]=k.split(',').map(Number);return{x,y}};
const one=(set,k)=>set.map(v=>+(v===k));
const rules=goods.flatMap(k=>[price[k]/1000,(W[k]?.r||0)/8,(W[k]?.m||0)/5,(W[k]?.d||0)/3,W[k]?.reload||0]);
const G=64,U=80;
function observe(acts){
 const t=teamNow(),foe=enemy(t),publicPlay=s.stage==='play',grid=new Uint8Array(290*G),units=new Float32Array(31*U);
 const cell=(p,c,v=1)=>{if(ix(p)<289)grid[ix(p)*G+c]+=v};
 const visible=s.units.filter(u=>publicPlay||u.t===t);
 for(const p of coords){
  if(site(p.x,p.y))cell(p,site(p.x,p.y)==='A'?0:1);
  if(spawn(true,p.x,p.y))cell(p,2);if(spawn(false,p.x,p.y))cell(p,3);
  cell(p,60,p.x);cell(p,61,p.y)
 }
 for(const edge of s.walls){let [a,b]=edge.split('|').map(xy);for(const [p,q] of [[a,b],[b,a]])if(inside(p.x,p.y))cell(p,4+direction(p,q)/2)}
 for(const k of s.crates)cell(xy(k),8);
 vehicles.forEach((v,i)=>v.cells.forEach(k=>{if(s.crates.includes(k))cell(xy(k),9,i+1)}));
 if(s.brief)cell(CASH,10);if(s.bomb)cell(s.bomb,11);
 for(const e of s.effects)for(const k of e.cells)cell(xy(k),12+(e.type==='fire'?0:4)+(e.owner===t?0:2)+(e.left===1?0:1));
 for(const e of s.pending){
  let b=20+(e.type==='Explosive'?0:4)+(e.owner===t?0:2);cell(e,b);
  let cells=e.type==='Explosive'?area(e).map(xy):coords.filter(p=>dist(p,e)<=4&&man(p,e)<=4&&(!dist(p,e)||ray(p,e,{range:4})));
  for(const p of cells)cell(p,b+1)
 }
 for(const o of s.drops){cell(o,28+goods.indexOf(o.k));for(const id of o.insuranceIds||[]){
  let z=s.insurance.lost.find(l=>l.id===id);if(z&&!z.recovered)cell(o,z.t===t?56:57)
 }}
 for(const u of visible){
  let i=slot(u.id,t),prev=origin.units.find(z=>z.id===u.id),w=W[u.w];
  if(alive(u)&&ix(u)<289){
   cell(u,48+(u.t===t?0:1),u.hp);cell(u,50+(u.t===t?0:1),u.armor);
   cell(u,52+(u.t===t?0:1),i+1);
   if(u.watch!=null)for(const k of watchCells(u,u.watch))cell(xy(k),54+(u.t===t?0:1));
   if(carry(u))cell(u,58);if(u.inv.includes('Kit'))cell(u,59)
  }
  let old=!publicPlay&&prev?prev:null;
  let row=[1,+!!u.placed,+!!u.faced,+alive(u),+(u.t===t),+u.dog,(u.x+1)/17,(u.y+1)/17,u.hp/2,u.armor/2,+u.loaded,u.cad/3,u.blind/2,
    mobility(u)/5,(u.dog?1-u.inv.length:free(u))/2,+(s.walk?.id===u.id),movementLeft(u)/5,
    w.p/1000,w.r/8,w.d/3,w.reload||0,...one(Object.keys(W),u.w),...one([0,2,4,6],u.shield),...one(dirs.map((_,j)=>j),u.watch),
    ...goods.map(k=>u.inv.filter(x=>x===k).length),old?old.armor/2:0,old?(goods.indexOf(old.w)+1)/20:0,
    ...[0,1].map(j=>old?(goods.indexOf(old.inv[j])+1)/20:0),
    ...[0,1].map(j=>(goods.indexOf(u.inv[j])+1)/20),
    ...[t,foe].map(side=>s.insurance.lost.filter(z=>z.t===side&&!z.recovered&&[...(u.weaponInsuranceIds||[]),...(u.cargoInsuranceIds||[])].includes(z.id)).length)];
  assert(row.length<=U);units.set(row,i*U)
 }
 let gl=[s.stage==='shop'?shopCount[t]/48:0,...one(['shop','deploy','play'],s.stage),+(t===s.attack),s.ap/2,s.round/5,s.score[t]/3,s.score[foe]/3,
 s.clock.attack/600,s.clock.defuse/600,s.turnTime/40,+s.brief,+!!s.bomb,s.walk?.left||0,s.walk?.total||0,
 CASH.cost/2,CASH.reward/1000,0.6,0.75,0.5,s.round>1?1.5:1,0.05,0.15,0.025,8/40,3/5,...rules];
 for(const side of [t,foe]){
  let hide=side===foe&&!publicPlay;
  gl.push(...[s.money[side],...['start','shop','kills','knife','dogs','brief','result','insurance'].map(k=>s.ledger[side][k]),
   ...goods.concat('Armure restante').map(k=>s.insurance.lost.filter(z=>z.t===side&&z.k===k&&!z.recovered).reduce((a,z)=>a+z.value,0))].map(x=>hide?0:x/1000))
 }
 // Une ligne par événement ou objet, sans plafond. La source et l'ordre sont conservés.
 const events=[];
 function event(kind,owner,source,p,cells=[],left=0,k='',value=0,recovered=false,id=0){
  const vec=new Float32Array(384);
  vec.set([1,(events.length+1)/32,+(owner===t),+(owner===foe),left/2,value/1000,+recovered,id/32,
    p?(p.x+1)/17:0,p?(p.y+1)/17:0,...one(['Explosive','Flashbang','smoke','fire','watch','drop','loss','equipment','cargo'],kind),
    ...one(Array.from({length:31},(_,i)=>i),slot(source,t)),...one(goods.concat('Armure restante'),k)]);
  for(const key of cells)vec[95+ix(xy(key))]=1;
  events.push(vec)
 }
 for(const z of s.pending){
  let cells=z.type==='Explosive'?area(z):coords.filter(p=>dist(p,z)<=4&&man(p,z)<=4&&(!dist(p,z)||ray(p,z,{range:4}))).map(p=>key(p.x,p.y));
  event(z.type,z.owner,z.source,z,cells,z.owner===t?2:1)
 }
 for(const z of s.effects)event(z.type,z.owner,z.source,null,z.cells,z.left);
 for(const u of visible){
  if(u.watch!=null&&alive(u))event('watch',u.t,u.id,u,watchCells(u,u.watch));
  for(const id of u.weaponInsuranceIds||[])event('equipment',u.t,u.id,u,[],0,u.w,0,false,id);
  for(const id of u.cargoInsuranceIds||[])event('cargo',u.t,u.id,u,[],0,u.inv[0],0,false,id)
 }
 for(const o of s.drops)for(const id of o.insuranceIds?.length?o.insuranceIds:[0])event('drop',null,null,o,[],0,o.k,itemValue(o.k),false,id);
 for(const z of s.insurance.lost)if(publicPlay||z.t===t)event('loss',z.t,null,null,[],0,z.k,z.value,z.recovered,z.id);
 const extra=new Float32Array(Math.max(1,events.length)*384);events.forEach((v,i)=>extra.set(v,384*i));
 const counts={};for(const a of acts)counts[a.op]=(counts[a.op]||0)+1;
 const data=[];
 for(const a of acts){
  let u=unit(a.id),p=a.p||a.path?.at(-1)||unit(a.to),v=a.to||((p&&at(p.x,p.y))?.id);
  let row=[slot(a.id,t),slot(v,t),ix(u),ix(p),...one(ops,a.op),...one([...goods,'shoot','knife','burst'],a.k),
   ...one(['weapon','armor','item'],a.kind),...one([0,1,2,3,4,5,6,7],a.d), (price[a.k]||0)/1000,
   (a.path?.length||0)/5, p?p.x/16:0,p?p.y/16:0,...Array.from({length:5},(_,i)=>a.path?.[i]?(direction(i?a.path[i-1]:u,a.path[i])+1)/8:0),
   -Math.log(counts[a.op])*(s.stage==='shop'?1:publicPlay?.33:.88)];
  data.push(row)
 }
 const flat=new Float32Array(data.length*data[0].length);data.forEach((r,i)=>flat.set(r,i*r.length));
 return {round:s.round,team:t,events:pack(extra),g:pack(grid),u:pack(units),x:pack(new Float32Array(gl)),a:pack(flat),n:acts.length}
}
function respond(q){
 if(q.init)init(q);else{assert(options[q.i]);playAction(options[q.i])}
 if(omega)autoOmega();
 if(s.stage==='matchEnd')return {winner:s.winner,score:s.score,steps:nsteps,frames,stats,rounds};
 options=choices();return observe(options)
}

function verifyClocks(){
 init({budget:750});
 for(let i=0;i<2;i++){
  assert.deepEqual(s.clock,{attack:600,defuse:600});
  deployDefaults('J');deployDefaults('B');s.stage='play';
  for(const planted of [false,true]){
   const actor=planted?enemy(s.attack):s.attack, k=planted?'defuse':'attack';
   let test=aiCopy(s);if(planted)test.bomb={x:13,y:4};
   test=aiLabTick(test,enemy(actor),8);assert.equal(test.clock[k],600);
   for(let j=0;j<74;j++)test=aiLabTick(test,actor,8);
   assert.equal(test.stage,'play');assert.equal(test.clock[k],8);
   test=aiLabTick(test,actor,8);assert.equal(test.clock[k],0);assert.equal(test.roundWinner,enemy(actor))
  }
  s.round++;s.clock.attack=0;s.clock.defuse=0;prepareRound()
 }
 init({budget:750});let list=choices(),ob=observe(list),buf=Buffer.from(ob.a,'base64'),width=buf.length/list.length;
 let mass={};list.forEach((a,i)=>mass[a.op]=(mass[a.op]||0)+Math.exp(buf.readFloatLE((i+1)*width-4)));
 for(const value of Object.values(mass))assert(Math.abs(value-1)<1e-5)
}
function verify(){
 verifyClocks();
 const tested=new Set();let trials=0,max=0;
 function probe(){
  let list=choices();max=Math.max(max,list.length);let original=aiCopy(s),seen=aiCopy(shopSeen),counts=aiCopy(shopCount);let o=observe(list);
  assert(new Float32Array(Buffer.from(o.a,'base64').buffer).length>0);
  for(let a of list){
   shopSeen=aiCopy(seen);shopCount=aiCopy(counts);s=aiCopy(original);playAction(a);tested.add(a.op);trials++
  }
  s=original;shopSeen=seen;shopCount=counts;return list
 }
 const obs=()=>JSON.stringify(observe(choices()));
 const act=(op,fn=()=>true)=>{let a=choices().find(z=>z.op===op&&fn(z));assert(a,op);playAction(a)};
 function deploy(){
  let count=0;
  while(choices()[0].op!=='deployDone'){
   let a=choices();if(!tested.has(a[0].op))probe();
   playAction(a.at(-1));assert(++count<=20)
  }
  if(!tested.has('deployDone'))probe();act('deployDone')
 }
 init({budget:1000});assert(!choices().some(a=>a.kind==='weapon'||a.kind==='armor'||a.op==='shopReset'));probe();act('buy',a=>a.k==='Lourde');assert.equal(s.money.J,750);
 probe();act('transfer',a=>a.kind==='armor'&&a.to==='J2');
 assert(!choices().some(a=>a.kind==='armor'&&a.id==='J1'&&a.to==='J2'));
 act('shopReset');assert.equal(s.money.J,1000);act('buy',a=>a.k==='Bouclier');act('finishShop');
 let z=obs();s.money.J=42;s.units[0].inv.push('Flashbang');s.units[0].armor=1;assert.equal(z,obs());
 act('finishShop');assert.equal(choices().length,16);deploy();z=obs();unit('J1').x=1;unit('J1').y=2;assert.equal(z,obs());deploy();
 init({budget:750});act('finishShop');act('finishShop');deploy();deploy();
 probe();s.walls=[];s.crates=[];s.units.forEach((v,i)=>{v.x=i;v.y=0;v.inv=[]});
 let b=unit('B1');Object.assign(b,{x:8,y:8,inv:['Explosive','Kit']});Object.assign(unit('B2'),{x:8,y:9});
 Object.assign(unit('J1'),{x:9,y:8});s.drops=[{x:8,y:8,k:'Pistolet'}];
 let a=probe();assert(a.length>48);
 for(let v of live('B'))assert.equal(a.filter(r=>r.id===v.id&&r.op==='move').length,walkPaths(v).size);
 let initial=aiCopy(s);for(let w of Object.keys(W)){
  s=aiCopy(initial);unit('B1').w=w;if(w==='Chien'){unit('B1').dog=true;unit('B1').inv=[]}
  probe()
 }
 s=aiCopy(initial);Object.assign(unit('B1'),{w:'AWP',loaded:false});probe();
 s=aiCopy(initial);act('step',v=>v.id==='B1');assert.equal(s.ap,1);probe();act('walkDone');assert.equal(s.ap,1);
 s=aiCopy(initial);s.bomb={x:8,y:8};probe();s.effects=[{type:'fire',cells:['8,8'],owner:'J',left:2}];assert(!choices().some(a=>a.op==='defuse'));
 s=aiCopy(initial);Object.assign(unit('B1'),CASH);probe();
 s=aiCopy(initial);s.attack='B';Object.assign(unit('B1'),{x:13,y:4,inv:['Bombe']});probe();
 s=aiCopy(initial);let before=observe(choices());
 for(const mutate of [()=>s.pending.push({type:'Explosive',owner:'J',x:8,y:8}),()=>s.pending.push({type:'Flashbang',owner:'J',x:8,y:8}),()=>unit('B1').inv=['Kit','Kit'],()=>unit('B1').inv=[SHOES],()=>unit('B1').blind=2,()=>unit('B1').cad=2,()=>s.drops[0].k='Bombe',()=>s.money.B=2300,()=>s.turnTime--]){
  s=aiCopy(initial);mutate();let after=observe(choices());assert(['x','g','u'].some(k=>before[k]!==after[k]))
 }
 s=aiCopy(initial);s.effects=[{type:'smoke',owner:'B',left:2,cells:['4,5']}];z=observe(choices()).g;s.effects[0].left=1;assert.notEqual(z,observe(choices()).g);
 s=aiCopy(initial);s.money.B=2100;z=observe(choices()).x;s.money.B=2400;assert.notEqual(z,observe(choices()).x);
 s=aiCopy(initial);s.pending=[{type:'Explosive',owner:'J',source:'J1',x:8,y:8},{type:'Explosive',owner:'J',source:'J2',x:8,y:8}];z=observe(choices()).events;s.pending.reverse();assert.notEqual(z,observe(choices()).events);
 for(let op of ops)assert(tested.has(op),op);return {trials,max,ops:tested.size}
}
io.createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',line=>{
 try{let q=JSON.parse(line);console.log(JSON.stringify(q.verify?verify():respond(q)))}
 catch(e){console.log(JSON.stringify({error:e.stack}));process.exitCode=1}
})
'''

if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:print('Arrêt. Le dernier lot sauvegardé est conservé.')
