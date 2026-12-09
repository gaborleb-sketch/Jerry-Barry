from pathlib import Path
import json,webbrowser,sys,collections as C,html
root=Path(__file__).resolve().parent
folder=root/'replays'
weapons='Double Pompe Assaut Nonos Roquettes AWP Flammes Bouclier Minigun'.split()
gren=['Explosive','Fumigène','Molotov','Flashbang']
armor=['Légère','Lourde']
def cat(k):
 return 'Armes payantes' if k in weapons else 'Grenades' if k in gren else 'Armures' if k in armor else 'Autres'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
files={int(p.stem[6:]):p for p in folder.glob('match-*.json') if p.stem[6:].isdigit()}
last=folder/'dernier.json'
if last.exists():
 try:files.setdefault(int(read(last)['match']),last)
 except Exception:print('Dernier replay illisible')
rows=[];matches=[];prices=C.defaultdict(set);errors=[]
for num in sorted(files,reverse=True):
 if len(matches)>=100:break
 try:
  d=read(files[num]);frames=d['frames'];groups={};pr=[]
  if d.get('winner') not in ['J','B'] or frames[-1]['state']['stage']!='matchEnd':raise ValueError('inachevé')
  for i,f in enumerate(frames):
   s=f['state'];r=s['round'];a=f.get('action') or {};op=a.get('op');t=f.get('team')
   if r not in groups:
    groups[r]={j:dict(num=num,b=d['budget'],r=r,t=j,buy=C.Counter(),money=C.Counter(),uses=C.Counter(),held=None,win=None) for j in 'JB'}
   g=groups[r]
   if s['stage']=='play' and g['J']['held'] is None:
    for j in g:g[j]['held']=sum(u['w'] in weapons for u in s['units'] if u['t']==j and not u.get('dog'))
   if s['stage'] in ('roundEnd','matchEnd'):
    for j in g:g[j]['win']=int(s['roundWinner']==j)
   if not i or t not in g:continue
   old=frames[i-1]['state'];z=g[t];k=a.get('k');uid=a.get('id')
   if op=='buy':
    cost=old['money'][t]-s['money'][t]
    if cost<0:raise ValueError('prix')
    z['buy'][k]+=1;z['money'][k]+=cost;pr.append((k,cost))
   if op=='grenade':z['uses'][k]+=1
   if op=='attack' and k!='knife':
    u=next(u for u in old['units'] if u['id']==uid)
    z['uses'][u['w']]+=1
   if old['stage']=='play' and old['round']==r:
    for j in g:
     for u in old['units']:
      if u['t']!=j or not u['armor']:continue
      v=next((v for v in s['units'] if v['id']==u['id']),None)
      if v and v['armor']<u['armor']:g[j]['uses']['Armure']+=1
  batch=[z for g in groups.values() for z in g.values()]
  if not pr or any(z['win']==None or z['held']==None for z in batch):raise ValueError('incomplet')
  for k,c in pr:prices[k].add(c)
  rows.extend(batch);matches.append(num)
 except Exception as e:errors.append(str(num)+' '+str(e))
if not rows:sys.exit('Aucun BO5 complet avec achats dans '+str(folder)+' '+str(errors[:3]))
def pct(x,y):return ('%.1f %%'%(100*x/y)).replace('.',',') if y else '—'
def cash(x):return f'{x:,} €'.replace(',',' ')
def esc(x):return html.escape(str(x))
def paid(z):return any(z['buy'][k] for k in weapons)
def rate(a):return pct(sum(z['win'] for z in a),len(a))
def table(headers,data):
 return '<div class="scroll"><table><tr>'+''.join('<th>'+esc(x)+'</th>' for x in headers.split('|'))+'</tr>'+''.join('<tr>'+''.join('<td>'+esc(x)+'</td>' for x in line)+'</tr>' for line in data)+'</table></div>'
total=sum(sum(z['money'].values()) for z in rows)
page="""<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jerry / Barry · Achats</title><style>
body{background:#0d1720;color:#edf4f6;font:15px/1.5 system-ui;margin:4vw auto;max-width:1120px;padding:0 18px}h1{font-size:clamp(28px,5vw,46px);margin:5px 0}h2{margin:32px 0 8px}b,summary{color:#7ee1ca}p,small{color:#b4c6d6}.scroll{overflow:auto;border-radius:12px}table{width:100%;border-collapse:collapse;background:#172734;white-space:nowrap}td,th{padding:9px 13px;text-align:right;border-bottom:1px solid #2c414f}th{color:#aac9df;background:#21394a;font-size:13px}td:first-child,th:first-child{text-align:left}tr:hover{background:#284352}section{display:flex;flex-wrap:wrap;gap:12px}article{flex:1;background:#192d3b;padding:18px;border-radius:12px;min-width:170px}strong{display:block;color:#ffda8b;font-size:29px}details{margin:15px 0}summary{cursor:pointer}</style><b>JERRY / BARRY　 ·　 OBSERVATOIRE DES ACHATS</b><h1>Où passe le budget ?</h1>"""
page+=f'<p>{len(matches)} BO5 enregistrés · nº {min(matches)} à {max(matches)} · {len(rows)//2} manches · {cash(total)} dépensés</p><section>'
for title,count in [('Sans achat d’arme payante',sum(not paid(z) for z in rows)),('Uniquement armures et/ou grenades',sum(bool(z['money']) and any(z['money'].values()) and all(k in armor+gren or not c for k,c in z['money'].items()) for z in rows)),('Au départ avec 5 pistolets',sum(z['held']==0 for z in rows))]:
 page+=f'<article><small>{title}</small><strong>{pct(count,len(rows))}</strong>{count} / {len(rows)} équipes-manches</article>'
page+='</section><p>Une équipe-manche correspond aux choix d’une équipe sur une manche. Les deux camps sont comptés séparément. Une arme conservée ne compte pas comme un nouvel achat.</p>'
def summary(label,A):
 a=[z for z in A if paid(z)];b=[z for z in A if not paid(z)]
 return [label,len(A),pct(len(a),len(A)),pct(sum(z['held']>0 for z in A),len(A)),rate(a),rate(b)]
page+='<h2>Achats et victoires</h2>'
data=[summary('Ensemble',rows)]
for key,label in [('b','Budget initial '),('r','Manche '),('t','Camp ')]:
 for v in sorted(set(z[key] for z in rows)):data.append(summary(label+str(v),[z for z in rows if z[key]==v]))
for i in range(0,len(matches),20):
 m=matches[i:i+20];data.append(summary(f'Nº {min(m)}–{max(m)}',[z for z in rows if z['num'] in m]))
page+=table('Groupe|Équipes-manches|Achat arme payante|Départ équipé¹|Victoires avec achat|Sans achat d’arme',data)
page+='<p>¹ Au moins une arme payante au départ. Les taux de victoire sont des associations. Les économies des manches précédentes et les achats simultanés peuvent influencer les résultats.</p><h2>Répartition des dépenses</h2>'
for name in ['Armes payantes','Armures','Grenades','Autres']:
 amount=sum(c for z in rows for k,c in z['money'].items() if cat(k)==name)
 page+=f'<p>{name} · {cash(amount)} · {pct(amount,total)}</p><div style="background:#263c49"><div style="height:9px;background:#65d7c1;width:{100*amount/max(total,1)}%"></div></div>'
items=list(dict.fromkeys(weapons+armor+gren+['Chaussures rapides','Kit','Pistolet']+sorted(prices)))
def detail(A):
 data=[]
 for k in items:
  a=[z for z in A if z['buy'][k]];b=[z for z in A if not z['buy'][k]]
  use='Armure' if k in armor else k
  data.append([k,sum(z['buy'][k] for z in a),pct(len(a),len(A)),cash(sum(z['money'][k] for z in a)),pct(sum(z['uses'][use]>0 for z in a),len(a)) if k in weapons+armor+gren+['Pistolet'] and k!='Nonos' else '—',rate(a),rate(b)])
 return table('Équipement|Quantité|Fréquence|Dépenses|Usage observé|Victoire avec|Sans',data)
page+='<h2>Détail des équipements</h2>'+detail(rows)+'<p>Fréquence = part des équipes-manches avec achat. Usage = part de ces équipes-manches avec une attaque explicite, un lancer du même type ou une perte d’armure dans l’équipe. Les réactions automatiques et le suivi individuel des objets ne sont pas inclus. Le pistolet gratuit est compté uniquement si la boutique enregistre son choix. — indique une mesure indisponible.</p>'
for key,label in [('b','Budget initial '),('r','Manche ')]:
 for v in sorted(set(z[key] for z in rows)):page+=f'<details><summary>{label}{esc(v)}</summary>'+detail([z for z in rows if z[key]==v])+'</details>'
page+='<h2>Contrôle des versions</h2><p>Prix réellement débités. Plusieurs prix pour un objet peuvent signaler un changement de règles.</p>'+table('Objet|Prix observés',[(k,' / '.join(map(cash,sorted(prices[k])))) for k in sorted(prices)])
page+='<details><summary>Matchs retenus et fichiers écartés</summary>'+esc(matches)+'<p>'+esc(errors)+'</p></details></html>'
report=root/'rapport-achats.html'
report.write_text(page,encoding='utf8')
print(len(matches),'matchs analysés',report)
webbrowser.open(report.as_uri())
