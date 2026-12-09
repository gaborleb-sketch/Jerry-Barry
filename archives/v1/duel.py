import importlib.util,sys,tempfile,csv,json,argparse,random
from pathlib import Path
from datetime import datetime
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('jb',root/'Jerry-Barry-train-pytorch.py')
m=importlib.util.module_from_spec(spec);sys.modules['jb']=m;spec.loader.exec_module(m)
p=argparse.ArgumentParser()
p.add_argument('--matchs',type=int,default=6)
n=p.parse_args().matchs
if n<=0 or n%6:p.error('Choisis un multiple positif de 6.')
paths=sorted((root/'checkpoints').rglob('policy-*.pt'))
if (root/'checkpoints/current.pt').exists():paths.append(root/'checkpoints/current.pt')
if not paths:sys.exit('Aucun modèle trouvé dans checkpoints. Envoie la liste des fichiers .pt.')
out=root/'duels'/datetime.now().strftime('%Y%m%d-%H%M%S');out.mkdir(parents=True)
src=m.BRIDGE.read_text(encoding='utf8')
def change(old,new):
 global src
 if old not in src:sys.exit('Version du bridge incompatible. Envoie le fichier .cjs du bridge.')
 src=src.replace(old,new,1)
change('init: bridgeInit,',"""init: bridgeInit,
 omega:(st,h)=>{if(st.stage==='shop'){
 let bought=aiWith(st,()=>{om410Shop(s.shopTeam,OM410_PROFILE);return aiCopy(s)});
 return {state:bridgeShopStep(bought,{op:'finishShop'},st.shopTeam)}}
 return {plan:om410Choose(st,OM410_PROFILE,h).plan}},
 key:st=>v2Position(st),""")
change("case 'init':","case 'omega': result=api.omega(request.state,request.history);break; case 'key':result={key:api.key(request.state)};break; case 'init':")
with tempfile.NamedTemporaryFile(mode='w',encoding='utf8',dir=root,suffix='.cjs',delete=False) as f:
 f.write(src);m.BRIDGE=Path(f.name)
def play(model,i):
 team='JB'[i%2];budget=[500,750,1000][i//2%3]
 m.torch.manual_seed(42+i);random.seed(42+i)
 s=call('init',round=1,budget=budget)['state'];frames=[dict(state=s)];hist=[];plan=[]
 for j in range(2500):
  stage=s['stage']
  if stage=='matchEnd':break
  if stage=='roundEnd':
   s=call('nextRound',state=s)['state'];frames.append(dict(state=s));hist=[];plan=[];continue
  if stage not in ('play','shop'):raise ValueError(stage)
  shop=stage=='shop';t=s['shopTeam' if shop else 'turn']
  if t==team:
   plan=[]
   acts=call('candidates',state=s,actor=t,limit=128 if shop else 48)['actions']
   a=m.choose(model,s,acts,t,learn=False)[0]
  elif shop:
   s=call('omega',state=s,history=[])['state'];frames.append(dict(state=s,team=t,action=dict(op='finishShop')));continue
  else:
   if not plan:plan=call('omega',state=s,history=hist[-20:])['plan']
   hist.append(call('key',state=s)['key'])
   a=plan.pop(0) if plan else dict(op='end')
  s=call('step',state=s,action=a,actor=t,seconds=8)['state']
  frames.append(dict(team=t,action=a,state=s))
  if s['stage']!='play' or s['turn']!=t:plan=[]
 winner=s.get('winner') if s['stage']=='matchEnd' else None
 return team,budget,winner,s['score'],frames
try:
 engine=m.Engine();call=engine.call
 print('Résultats dans',out)
 with (out/'scores.csv').open('w',newline='',encoding='utf8') as f:
  w=csv.writer(f);w.writerow(['modele','entrainement','match','camp_pytorch','budget','gagnant','J','B'])
  for path in dict.fromkeys([paths[0],paths[-1]]):
   checkpoint=m.torch.load(path,map_location='cpu',weights_only=True)
   model=m.Policy().to(m.DEVICE);model.load_state_dict(checkpoint['model']);model.eval()
   wins=done=0
   print(path.name,'après',checkpoint.get('games','?'),'parties',flush=True)
   for i in range(n):
    t,b,v,score,frames=play(model,i)
    wins+=int(v==t);done+=int(v in ('J','B'))
    w.writerow([path.name,checkpoint.get('games'),i+1,t,b,v,score['J'],score['B']]);f.flush()
    if i<6:(out/f'{path.stem}-{i+1}.json').write_text(json.dumps(dict(frames=frames,winner=v,score=score,team=t),ensure_ascii=False),encoding='utf8')
    print(f'{i+1}/{n} | PyTorch {t} | {b} € | {score} | vainqueur {v} | {wins}/{done} victoires PyTorch',flush=True)
finally:
 if 'engine' in globals():engine.proc.terminate()
 m.BRIDGE.unlink(missing_ok=True)
