// CAMPAGNE — la base : vue en coupe et salles. Chaque salle a une vraie fonction ; tout passe par Campagne.* (données).
const Salles = (() => {
  const C = Campagne,
    { bouton, euros, pluriel } = QG;
  let choisi = null, // agent affiché
    tri = 'dispo',
    recherche = '',
    comparer = [],
    missionChoisie = null,
    rayon = 'arme',
    onglet = 'profil',
    famille = 'offensive',
    place = 'cerveau';
  const c = () => QG.campagne;
  const k = () => C.cfg(c());
  const o = () => c().options;
  const oublier = () => { choisi = missionChoisie = null; comparer = []; recherche = ''; };
  const cadre = (...x) => {
    QG.cadre(...x);
    // l'agent choisi reste visible dans une rangée qui défile
    for (const b of Ecran.racine.querySelectorAll('.choixAgent [aria-pressed=true]')) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 40;
  };
  const image = x => (W[x] ? svgIcon(x) : objetIcon(x));
  // fait une opération, enregistre, puis redessine la même salle au même endroit
  function faire(resultat, texte, ici) {
    QG.dire(resultat ? texte : 'Impossible pour le moment.');
    QG.sauver();
    const haut = Ecran.racine.scrollTop;
    ici();
    Ecran.racine.scrollTop = haut;
  }
  const portrait = (a, zoom = false) => {
    const f = figurine(a.faction || c()?.faction || 'J', { ...a, armor: a.armor || 0 });
    if (zoom) f.setAttribute('viewBox', '29 -5 42 42');
    return f;
  };
  const pastille = a => {
    const e = h('span.rarete.' + a.rarete, Agents.RARETES[a.rarete].nom);
    return e;
  };
  const texteEtat = a => (a.chirurgie ? 'Au bloc, encore ' + pluriel(a.chirurgie, 'mission') : a.indispo ? `${C.etat(a)}, encore ${pluriel(a.indispo, 'mission')}` : c().escouade.includes(a.id) ? 'Escouade' : 'Disponible');
  const listeAgents = () => c().agents;
  const courant = () => C.agent(c(), choisi) || C.agent(c(), c().escouade[0]) || listeAgents()[0];
  const segments = (choix, actuel, f) =>
    h('div.segments', ...choix.map(([id, nom]) => {
      const b = bouton(nom, () => f(id));
      b.setAttribute('aria-pressed', id === actuel);
      return b;
    }));
  const jauge = (v, max, classe = '') => {
    const j = h('div.jauge' + classe, h('i'));
    j.firstChild.style.width = Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100)) + '%';
    return j;
  };
  const stressDe = a => (o().stress ? CombatRpg.barreStress(a.stress) : null);
  // rangée d'agents à choisir en haut d'une salle
  const choixAgent = (ici, note = texteEtat) =>
    h('div.choixAgent', ...listeAgents().map(a => {
      const b = bouton('', () => { choisi = a.id; QG.dire(''); ici(); });
      b.setAttribute('aria-pressed', a === courant());
      b.append(portrait(a, true), h('span', Agents.nomCourt(a), h('small', note(a))));
      return b;
    }));

  // ---------- la base, en coupe ----------
  const DECORS = {
    operations: '<path d="M30 20h140v52H30Z" fill="#18303d"/><path d="M40 60l22-18 20 9 26-24 24 14 28-12" stroke="#ffcf5a" stroke-width="3" fill="none"/><circle cx="108" cy="27" r="5" fill="#ff786f"/><circle cx="62" cy="42" r="4" fill="#55caff"/><path d="M60 100h80l8 12H52Z" fill="#4a3a2a"/>',
    caserne: '<g fill="#5a4632"><path d="M14 54h54v6H14ZM14 88h54v6H14ZM132 54h54v6h-54ZM132 88h54v6h-54Z"/></g><g fill="#8fa3ae"><path d="M16 46h50v8H16ZM16 80h50v8H16ZM134 46h50v8h-50ZM134 80h50v8h-50Z"/></g><g stroke="#33454f" stroke-width="4"><path d="M14 40v72M68 40v72M132 40v72M186 40v72"/></g>',
    recrutement: '<path d="M66 12h68v88H66Z" fill="#8d2f46"/><path d="M74 22h52v44H74Z" fill="#12242f"/><path d="M100 22v16M92 46l8-8 8 8" stroke="#e8eef1" stroke-width="3" fill="none"/><circle cx="84" cy="60" r="6" fill="#aeb6c1"/><circle cx="98" cy="60" r="6" fill="#4da3ff"/><circle cx="112" cy="60" r="6" fill="#ff786f"/><path d="M76 76h22v12H76Z" fill="#12242f"/><circle cx="114" cy="80" r="5" fill="#ffcf5a"/>',
    armurerie: '<path d="M18 18h164v62H18Z" fill="#22343f"/><g stroke="#94adc1" stroke-width="5" stroke-linecap="round"><path d="M30 32h44M30 48h32M30 64h50M104 32h52M112 48h42M104 64h34"/></g><g fill="#6d4a2c"><path d="M40 90h34v22H40ZM126 86h40v26h-40Z"/></g>',
    infirmerie: '<path d="M20 74h70v8H20Z" fill="#dfe8ec"/><path d="M20 66h20v8H20Z" fill="#fff"/><path d="M24 82v28M86 82v28" stroke="#8fa3ae" stroke-width="4"/><path d="M128 20h40v40h-40Z" fill="#f4f7f8"/><path d="M148 27v26M135 40h26" stroke="#e0453d" stroke-width="8"/><path d="M104 30v80M98 34h14" stroke="#8fa3ae" stroke-width="3"/>',
    entrainement: '<path d="M36 24v26" stroke="#8fa3ae" stroke-width="3"/><path d="M26 50h20v44H26Z" fill="#a33b32"/><circle cx="160" cy="52" r="22" fill="#f1eadb"/><circle cx="160" cy="52" r="14" fill="#ff786f"/><circle cx="160" cy="52" r="6" fill="#f1eadb"/><path d="M160 74v38" stroke="#5a4632" stroke-width="5"/><path d="M84 108h44" stroke="#8fa3ae" stroke-width="4"/><path d="M80 98h8v18h-8ZM124 98h8v18h-8Z" fill="#33454f"/>',
    clinique: '<path d="M46 78h100v10H46Z" fill="#9fb6c1"/><path d="M60 88v24M132 88v24" stroke="#5d7480" stroke-width="5"/><path d="M96 10v18l22 12 8 20" stroke="#71efe0" stroke-width="5" fill="none"/><circle cx="126" cy="62" r="5" fill="#ff4a3d"/><path d="M16 26h34v26H16Z" fill="#0f2a2d"/><path d="M19 40h8l4-8 5 14 4-6h7" stroke="#71efe0" stroke-width="2" fill="none"/>',
    atelier: '<path d="M20 80h160v9H20Z" fill="#6d4a2c"/><path d="M30 89v24M170 89v24" stroke="#4a3220" stroke-width="7"/><path d="M34 28l18 18M52 28l-18 18" stroke="#94adc1" stroke-width="6" stroke-linecap="round"/><path d="M130 62h30v18h-30Z" fill="#4a5a64"/><path d="M124 62h42" stroke="#94adc1" stroke-width="5"/><circle cx="92" cy="70" r="9" fill="none" stroke="#ffcf5a" stroke-width="5"/>',
    memorial: '<g fill="#7d8a92"><path d="M30 112V66q0-16 15-16t15 16v46ZM86 112V58q0-18 16-18t16 18v54ZM144 112V70q0-14 13-14t13 14v42Z"/></g><path d="M95 62h14M102 55v24" stroke="#42515a" stroke-width="4"/><path d="M122 104v-12" stroke="#f1eadb" stroke-width="5"/><path d="M122 90q-4-6 0-11q4 5 0 11Z" fill="#ffcf5a"/>',
    detente: '<path d="M22 34h38v76H22Z" fill="#1567a5"/><path d="M28 42h26v22H28Z" fill="#0f2a2d"/><circle cx="35" cy="54" r="3" fill="#ffcf5a"/><path d="M40 54h10" stroke="#ff786f" stroke-width="3"/><circle cx="36" cy="75" r="4" fill="#ff786f"/><path d="M112 82h64v20h-64ZM106 70h12v32h-12ZM170 70h12v32h-12Z" fill="#7a4b33"/><path d="M84 88h14v14H84Z" fill="#f1eadb"/><path d="M98 91q8 0 4 7h-4" stroke="#f1eadb" stroke-width="3" fill="none"/>'
  };
  const LISTE = [
    ['operations', 'Opérations', () => operations()], ['recrutement', 'Recrut-O-Matic', () => recrutement()], ['caserne', 'Caserne', () => caserne()],
    ['armurerie', 'Armurerie', () => armurerie()], ['atelier', 'Atelier', () => atelier()], ['entrainement', 'Entraînement', () => entrainement()],
    ['infirmerie', 'Infirmerie', () => infirmerie()], ['clinique', 'Clinique cybernétique', () => clinique()], ['detente', 'Salle de détente', () => detente()], ['memorial', 'Mémorial', () => memorial()]
  ];
  const ouA = a => (a.chirurgie ? 'clinique' : a.indispo ? 'infirmerie' : c().escouade.includes(a.id) ? 'operations' : a.activite === 'entrainement' || a.activite === 'sport' ? 'entrainement' : a.activite !== 'repos' ? 'detente' : 'caserne');
  const ferme = id => {
    if (id === 'atelier' && !o().atelier && !o().reparations) return 'Désactivé';
    if (id === 'clinique' && !o().implants) return 'Désactivé';
    const des = { operations: 0, caserne: 0, armurerie: 1, infirmerie: 1, entrainement: 1 }[id] ?? 2,
      ou = ['mission1', 'mission2', 'libre'].indexOf(c().etape);
    if (ou < des) return des === 1 ? 'Après la 1re mission' : 'Après la 2e mission';
    return '';
  };
  function resumeSalle(id) {
    const x = c(),
      n = f => x.agents.filter(f).length;
    return {
      operations: `${pluriel(x.escouade.length, 'agent')} sur ${k().effectif.escouadeMax}`, caserne: `${x.agents.length} sur ${k().effectif.agentsMax}`, recrutement: pluriel(x.candidats.length, 'candidat'),
      armurerie: x.stock.length ? pluriel(x.stock.length, 'pièce') + ' en stock' : 'Stock vide', atelier: (u => (u ? pluriel(u, 'armure') + ' à réparer' : 'Rien à réparer'))(n(a => C.usureAgent(a) > 0) + x.stock.filter(p => p.usure).length),
      entrainement: (u => (u ? 'Points à dépenser' : 'Aptitudes'))(n(a => { const p = Agents.points(a, k(), o()); return (o().aptitudes && p.aptitudes > 0) || (o().ameliorations && p.plus > 0); })),
      infirmerie: (u => (u ? pluriel(u, 'blessé') : 'Personne'))(n(a => a.indispo)), clinique: (u => (u ? pluriel(u, 'agent') + ' au bloc' : 'Bloc libre'))(n(a => a.chirurgie)), detente: 'Activités', memorial: x.memorial.length ? pluriel(x.memorial.length, 'nom') : 'Aucun nom'
    }[id];
  }
  function base() {
    const x = c(),
      r = x.dernierResultat;
    if (!x) return QG.menu();
    const salles = LISTE.map(([id, nom, ouvrir]) => {
      const f = ferme(id),
        b = bouton('', () => { QG.dire(''); ouvrir(); }, 'salle s-' + id, !!f);
      const decor = document.createElement('span');
      decor.className = 'decor';
      decor.innerHTML = `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${DECORS[id]}</svg>`;
      const gens = x.agents.filter(a => ouA(a) === id).slice(0, 5);
      gens.forEach((a, i) => {
        const p = portrait(a);
        p.classList.add('occupant', 'n' + i);
        if (id === 'infirmerie' || id === 'clinique') p.classList.add('couche');
        if (id === 'entrainement') Stick.pose(p, 'punch', 0.45);
        decor.append(p);
      });
      b.append(decor, h('span.plaque', h('b', nom), h('small', f || resumeSalle(id))));
      return b;
    });
    const evt = EVENEMENTS_QG.find(e => e.id === x.evenement);
    const dispo = x.agents.filter(C.disponible).length;
    const attendre = classe => bouton('Attendre une semaine', () => { const n = C.attendre(x); faire(n, 'Une semaine passe. ' + (n?.join(' ') || 'Rien à signaler.'), base); }, classe);
    cadre(
      'La base',
      h(
        'main.base',
        CONSIGNES[x.etape] && dispo > 0 && h('div.consigne', h('b', CONSIGNES[x.etape][0]), h('p', CONSIGNES[x.etape][1])),
        evt && h('div.consigne.evenement', h('b', evt.titre), h('p', evt.texte), h('div', ...evt.choix.map((ch, i) => {
          const b = bouton('', () => faire(C.repondreEvenement(x, i), ch.nom + '. ' + consequences(ch.faire), base), '', x.budget + (ch.faire.argent || 0) < 0);
          b.append(h('b', ch.nom), h('small', consequences(ch.faire)));
          return b;
        }))),
        C.secoursOuvert(x) && h('div.consigne', h('b', 'La cellule est à court'), h('p', 'La direction envoie un volontaire, gratuitement, tant que tu as moins de trois agents.'), h('div', bouton('Accueillir le volontaire', () => { const a = C.secours(x); faire(a, a && Agents.nomComplet(a) + ' rejoint la cellule.', base); }, 'principal'))),
        !dispo && C.attentePossible(x) && h('div.consigne', h('b', 'Personne n’est en état de partir'), h('p', 'Laisse passer du temps : chaque semaine rapproche tes agents de la guérison.'), h('div', attendre('principal'))),
        h('div.coupe', ...salles),
        h(
          'div.piedBase',
          h('div', h('h2', 'Le temps'), h('p.note', 'Chaque mission fait passer une semaine : soins, repos et entraînement avancent.'), dispo && C.attentePossible(x) && attendre()),
          r && h('div.dernier.' + (r.victoire ? 'gagne' : 'perdu'), h('h2', 'Dernier rapport'), h('b', r.victoire ? 'Mission réussie' : 'Mission échouée'), h('p', `${r.mission}, ${pluriel(r.tours, 'tour')}. ${r.gain ? euros(r.gain) + ' gagnés. ' : ''}${r.pertes.length ? pluriel(r.pertes.length, 'agent') + ' perdu(s).' : 'Aucune perte.'}`)),
          h('div', h('h2', 'Règles de la campagne'), h('p.note', Equilibrage.PREREGLAGES[x.preset].nom + (x.parametres.ironman ? ', verrouillées par l’Ironman.' : ', modifiables à tout moment.')), bouton(x.parametres.ironman ? 'Voir les règles' : 'Règles et réglages', () => Laboratoire.reglages(x, base)))
        )
      )
    );
  }
  const CONSIGNES = {
    mission1: ['Introduction, étape 1 sur 2', 'Entre dans la salle des opérations et envoie tes trois agents dans l’entrepôt. Des conseils s’affichent pendant le combat.'],
    mission2: ['Introduction, étape 2 sur 2', 'L’armurerie est ouverte : dépense ta prime pour mieux équiper tes agents, puis repars en mission. Le reste de la base ouvre au retour.']
  };
  const consequences = f => [f.argent && (f.argent > 0 ? '+' : '−') + euros(Math.abs(f.argent)), f.stress && o().stress && `${f.stress > 0 ? '+' : '−'}${Math.abs(f.stress)} de stress pour tous`, f.xp && `+${f.xp} XP pour tous`, f.lien && o().relations && 'ils se rapprochent', f.rivaux && `les rivaux se rapprochent (${f.rivaux} points)`, f.xpEleves && `+${f.xpEleves} XP pour les élèves`, f.objet && 'tu reçois : ' + nomObjet(f.objet)].filter(Boolean).join(', ') || 'Aucune conséquence';

  // ---------- opérations ----------
  function operations() {
    const x = c(),
      ids = C.missionsOuvertes(x),
      id = ids.includes(missionChoisie) ? missionChoisie : (missionChoisie = ids[0]),
      m = C.mission(x, id),
      sait = C.renseigne(x) || x.etape !== 'libre',
      esc = x.escouade.map(i => C.agent(x, i)).filter(Boolean),
      max = k().effectif.escouadeMax;
    const total = q => q.ennemis.length + q.renforts.reduce((n, v) => n + v.unites.length, 0);
    const tableau = ids.map(i => {
      const q = C.mission(x, i),
        b = bouton('', () => { missionChoisie = i; QG.dire(''); operations(); }, 'mission d' + (q.difficulte ?? 0));
      b.setAttribute('aria-pressed', i === id);
      b.append(h('b', q.nom), h('span', q.type ? `${Missions.TYPES[q.type].nom}, ${Missions.DIFF[q.difficulte].nom.toLowerCase()}` : 'Introduction'), h('span', `${total(q)} ennemis, prime de ${euros(q.recompense)}`));
      return b;
    });
    const compte = {};
    for (const e of [...m.ennemis, ...m.renforts.flatMap(v => v.unites)]) compte[e.type || 'recrue'] = (compte[e.type || 'recrue'] || 0) + 1;
    const alertes = avertissements(m, esc);
    const fiche = h(
      'section.ordre',
      h('div.ordreTete', h('h2', m.nom), h('p', m.objectif || 'Éliminer tous les ennemis.')),
      apercuCarte(m),
      h('dl', h('div', h('dt', 'Prime'), h('dd', euros(m.recompense))), h('div', h('dt', 'Ennemis'), h('dd', String(m.ennemis.length))), h('div', h('dt', 'Ordres ennemis'), h('dd', `${m.ordres || 2} par tour`)), h('div', h('dt', 'Renforts'), h('dd', m.renforts.length ? m.renforts.map(v => `${v.unites.length} au tour ${v.tour}`).join(', ') : 'Aucun'))),
      m.secondaires?.length > 0 && h('div', h('h3', 'Objectifs secondaires'), h('ul', ...m.secondaires.map(q => h('li', `${Missions.SECONDAIRES[q].nom(m)} (+${euros(Missions.PRIMES_SEC[q])}, +${k().xp.secondaire} XP)`)))),
      m.butin && h('p.butin', 'Butin : ' + C.nomPiece(m.butin) + (m.butin.mod ? '. ' + Effets.texte(MODIFS[m.butin.mod]).join(' ') : '')),
      h('div', h('h3', 'Forces adverses'), sait
        ? h('ul.adverses', ...Object.entries(compte).map(([t, n]) => h('li' + (ENNEMIS[t].elite ? '.elite' : ''), figurine(x.faction === 'J' ? 'B' : 'J', { w: ENNEMIS[t].w, armor: ENNEMIS[t].armure === 'Lourde' ? 2 : ENNEMIS[t].armure ? 1 : 0 }), h('span', h('b', `${n} × ${ENNEMIS[t].nom}`), h('small', ENNEMIS[t].role)))))
        : h('p.note', `${m.ennemis.length} silhouettes aperçues${Object.keys(compte).some(t => ENNEMIS[t].elite) ? ', dont au moins une élite' : ''}. Un agent Éclaireur, Observation ou Vision augmentée dans l’escouade donnerait leur équipement.`)),
      Missions.TYPES[m.type]?.secours === false && h('p.alerte', 'Mission d’évacuation : un agent encore à terre quand les autres partent est perdu.')
    );
    const personne = a => {
      const dedans = x.escouade.includes(a.id),
        b = bouton('', () => faire(C.basculerEscouade(x, a.id), '', operations), 'recrueEscouade ' + a.rarete, !dedans && (!C.disponible(a) || esc.length >= max));
      b.setAttribute('aria-pressed', dedans);
      b.append(portrait(a), h('span', h('b', Agents.nomCourt(a)), h('small', 'Niv. ' + a.niveau), h('small', a.w + (a.armor ? ', armure ' + a.armor : '')), h('small', C.disponible(a) ? (o().stress ? 'Stress ' + a.stress : 'Prêt') : texteEtat(a))));
      return b;
    };
    cadre('Opérations', h('main.operations', h('section', h('h2', 'Missions', x.etape === 'libre' && h('small', 'Renouvelées après chaque mission')), h('div.missions', ...tableau)), fiche,
      h('section.depart', h('h2', 'Escouade', h('small', `${esc.length} sur ${max}`)), h('div.equipe', ...x.agents.map(personne)), liensEscouade(esc), ...alertes.map(a => h('p.alerte', a)),
        bouton(`Partir à ${esc.length} contre ${m.ennemis.length}`, () => QG.lancer(id), 'principal grand', !esc.length))));
  }
  function avertissements(m, esc) {
    const l = [];
    if (!esc.length) return ['Choisis au moins un agent.'];
    if (esc.length < m.ennemis.length / 2) l.push('Vous partez à moins d’un contre deux.');
    const nus = esc.filter(a => a.w === 'Pistolet' && !a.wm).length;
    if (nus === esc.length && (m.difficulte || 0) >= 1) l.push('Toute l’escouade est au pistolet.');
    if (o().stress) for (const a of esc.filter(a => a.stress >= k().stress.critique)) l.push(`${Agents.nomCourt(a)} est près de craquer (${a.stress} de stress).`);
    for (const a of esc.filter(a => C.usureAgent(a) > 0)) l.push(`L’armure de ${Agents.nomCourt(a)} est abîmée.`);
    if (o().aTerre && esc.length === 1) l.push('Seul en mission, personne ne pourra le relever.');
    if (m.type === 'sauvetage' || m.type === 'recuperation') l.push('Il faudra revenir au point de départ.');
    return l;
  }
  function apercuCarte(m) {
    const { w, h: H, segments: murs, caisses, vehicules } = m.carte,
      z = (l, cl) => l.map(r => `<rect class="${cl}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`).join('');
    const e = h('div.apercu');
    e.innerHTML = `<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Plan de la mission"><rect width="${w}" height="${H}" class="sol"/>${z(m.zones.joueur, 'nous')}${z(m.zones.ennemi, 'eux')}${m.sortie ? z(m.sortie, 'sortie') : ''}${m.zone ? z([m.zone], 'zone') : ''}${caisses.map(q => { const [x, y] = q.split(','); return `<rect class="caisse" x="${+x + 0.12}" y="${+y + 0.12}" width=".76" height=".76"/>`; }).join('')}${vehicules.map(v => `<rect class="caisse" x="${v.x + 0.1}" y="${v.y + 0.1}" width="${v.w - 0.2}" height="${v.h - 0.2}"/>`).join('')}${murs.map(([a, b, d, f]) => `<path class="mur" d="M${a} ${b}L${d} ${f}"/>`).join('')}${(m.points || []).map(p => `<circle class="point${p.bonus ? ' bonus' : ''}" cx="${p.x + 0.5}" cy="${p.y + 0.5}" r=".42"/>`).join('')}</svg>`;
    e.append(h('p.legende', h('span.nous', 'Départ'), h('span.eux', 'Ennemis'), m.sortie && h('span.sortie', 'Sortie'), m.zone && h('span.zone', 'Zone'), m.points?.length > 0 && h('span.point', 'Objectif')));
    return e;
  }

  // ---------- caserne ----------
  const TRIS = { dispo: 'Disponibilité', niveau: 'Niveau', rarete: 'Rareté', xp: 'XP', nom: 'Nom' };
  function caserne() {
    const x = c();
    const liste = h('div.agents');
    const remplir = () => {
      const cle = { dispo: a => a.indispo + a.chirurgie - (x.escouade.includes(a.id) ? 0.5 : 0), niveau: a => -a.niveau, rarete: a => -Agents.ORDRE.indexOf(a.rarete), xp: a => -(a.niveau * 1e5 + a.xp), nom: null }[tri];
      const l = x.agents.filter(a => Agents.nomComplet(a).toLowerCase().includes(recherche.toLowerCase())).sort((a, b) => (cle ? cle(a) - cle(b) : 0) || Agents.nomCourt(a).localeCompare(Agents.nomCourt(b), 'fr'));
      liste.replaceChildren(...l.map(ligne));
      if (!l.length) liste.append(h('p.vide', 'Aucun agent de ce nom.'));
    };
    const ligne = a => {
      const comp = comparer.includes(a.id);
      const b = bouton(comp ? 'Retirer' : 'Comparer', () => { comparer = comp ? comparer.filter(i => i !== a.id) : [...comparer, a.id].slice(-2); caserne(); });
      b.setAttribute('aria-pressed', comp);
      return h('article.agent.' + a.rarete, h('div.portrait', portrait(a)), h('div.agentTexte', h('b', Agents.nomComplet(a)), h('span', `Niv. ${a.niveau}, ${a.w}. ${texteEtat(a)}.`), h('small', a.traits.map(t => TRAITS[t].nom).join(', ') || 'Aucun trait')),
        h('div.agentActions', bouton('Fiche', () => { choisi = a.id; onglet = 'profil'; fiche(); }), b));
    };
    const champ = document.createElement('input');
    champ.type = 'search';
    champ.placeholder = 'Chercher un nom';
    champ.value = recherche;
    champ.setAttribute('aria-label', 'Chercher un agent');
    champ.oninput = () => { recherche = champ.value; remplir(); };
    remplir();
    const duo = comparer.map(i => C.agent(x, i)).filter(Boolean);
    cadre('Caserne', h('main.liste.large', h('div.outilsListe', champ, segments(Object.entries(TRIS), tri, t => { tri = t; caserne(); })), duo.length === 2 && comparaison(...duo), duo.length === 1 && h('p.note', `Choisis un deuxième agent à comparer avec ${Agents.nomCourt(duo[0])}.`), liste));
  }
  const STATS_FICHE = [['pv', 'PV'], ['action', 'Actions possibles'], ['mobilite', 'Mobilité'], ['portee', 'Portée'], ['degats', 'Dégâts'], ['lancer', 'Lancer'], ['delai', 'Survie à terre'], ['capacite', 'Capacité cyber']];
  const statsVisibles = () => STATS_FICHE.filter(([s]) => (s !== 'capacite' || o().implants) && (s !== 'delai' || o().aTerre));
  function comparaison(a, b) {
    const t = document.createElement('table');
    t.className = 'comparaison';
    const l = (nom, x, y) => { const r = t.insertRow(); r.insertCell().textContent = nom; for (const [v, w] of [[x, y], [y, x]]) { const q = r.insertCell(); q.textContent = v; if (typeof v === 'number' && v > w) q.className = 'mieux'; } };
    l('', Agents.nomCourt(a), Agents.nomCourt(b));
    l('Niveau', a.niveau, b.niveau);
    for (const [s, nom] of statsVisibles()) l(nom, Agents.detail(a, s, k(), o()).total, Agents.detail(b, s, k(), o()).total);
    l('Traits', a.traits.map(x => TRAITS[x].nom).join(', ') || 'Aucun', b.traits.map(x => TRAITS[x].nom).join(', ') || 'Aucun');
    return t;
  }

  // ---------- fiche ----------
  const carteEffet = (d, plus = '', classe = '') => h('article.effet' + classe, h('b', d.nom), plus && h('small', plus), ...Effets.texte(d).map(t => h('p', t)), h('em', d.mot));
  const POL = { '+': '.bon', '-': '.mauvais', '±': '.mixte' };
  function enTeteAgent(a, ici) {
    const p = Agents.points(a, k(), o()),
      titres = Agents.titres(a);
    const nom = h('h2', Agents.nomComplet(a));
    return h('section.identite.' + a.rarete, h('div.portrait', portrait(a)), h('div', nom, h('p', pastille(a), a.id && ` ${texteEtat(a)}, matricule ${a.matricule}.`),
      h('p', h('b', 'Niveau ' + a.niveau), a.niveau < k().niveaux.max ? `, ${a.xp} sur ${Agents.xpPour(a.niveau, k())} XP` : ' au maximum'), jauge(a.xp, a.niveau < k().niveaux.max ? Agents.xpPour(a.niveau, k()) : 0, '.xpJauge'),
      (p.aptitudes > 0 || p.plus > 0) && h('p.points', [o().aptitudes && p.aptitudes > 0 && pluriel(p.aptitudes, 'point') + ' d’aptitude', o().ameliorations && p.plus > 0 && pluriel(p.plus, 'point') + ' d’amélioration'].filter(Boolean).join(' et ') + ' à dépenser'),
      stressDe(a), titres.length > 0 && h('p.titres', ...titres.map(t => h('span', t))),
      ici && h('div.agentActions', bouton('Changer le surnom', () => Duel.saisir('Changer le surnom', 'Il s’affiche en premier. Laisse vide pour l’enlever.', a.surnom || '', 'Valider', t => faire(C.surnommer(c(), a.id, t), 'Surnom changé.', ici))),
        bouton('Renvoyer', () => Duel.demander(`Renvoyer ${Agents.nomCourt(a)} ?`, 'C’est définitif et sans remboursement. Son matériel revient au stock, ses implants sont perdus.', 'Renvoyer', () => { const n = Agents.nomComplet(a); faire(C.renvoyer(c(), a.id), n + ' quitte la cellule.', caserne); }), 'discret', c().agents.length <= 1))));
  }
  function statsAgent(a) {
    return h('div.stats', ...statsVisibles().map(([s, nom]) => {
      const d = Agents.detail(a, s, k(), o()),
        brut = d.lignes.reduce((n, l) => n + l.v, 0);
      return h('details.stat', h('summary', h('span', nom), h('b', String(d.total))), h('p', d.lignes.map((l, i) => `${i ? (l.v < 0 ? '− ' : '+ ') : ''}${l.nom} ${i ? Math.abs(l.v) : l.v}`).join(' ') + ` = ${brut}` + (brut !== d.total ? ` (limité à ${d.total})` : '')), ...d.conditions.map(l => h('p.cond', `${l.nom} : ${l.texte}`)));
    }));
  }
  function fiche() {
    const a = courant();
    if (!a) return caserne();
    choisi = a.id;
    const onglets = [['profil', 'Profil'], ['equipement', 'Équipement'], ['aptitudes', 'Aptitudes'], ['implants', 'Implants'], ['histoire', 'Histoire']].filter(([i]) => (i !== 'aptitudes' || o().aptitudes || o().ameliorations) && (i !== 'implants' || o().implants) && (i !== 'equipement' || C.armurerieOuverte(c())));
    if (!onglets.some(([i]) => i === onglet)) onglet = 'profil';
    const st = a.stats;
    const corps = {
      profil: () => [h('section', h('h2', 'Caractéristiques', h('small', 'Touche une ligne pour le calcul')), statsAgent(a)),
        h('section', h('h2', 'Traits'), h('div.effets', ...a.traits.map(t => carteEffet(TRAITS[t], TRAITS[t].famille, POL[TRAITS[t].pol])), ...a.acquis.map(t => carteEffet(TRAITS[t], 'Acquis en mission', POL[TRAITS[t].pol]))), !a.traits.length && !a.acquis.length && h('p.vide', 'Aucun trait. Ni défaut, ni manie : ça arrive.')),
        h('section', h('h2', 'Relations'), relations(a))],
      equipement: () => [vestiaire(a, fiche), stockPour(a, fiche)],
      aptitudes: () => [arbre(a, fiche)],
      implants: () => [corpsImplants(a, fiche)],
      histoire: () => [h('section', h('h2', 'États de service'), h('dl.service', ...[['Missions', st.missions], ['Réussites', st.victoires], ['Éliminations', st.elim], ['Au couteau', st.couteau], ['Dégâts infligés', st.degats], ['PV perdus', st.subis], ['Sauvetages', st.sauvetages], ['Fois à terre', st.aTerre], ['Craquages', st.craquages], ['Objectifs', st.objectifs]].map(([n, v]) => h('div', h('dt', n), h('dd', String(v)))))),
        h('section', h('h2', 'Chronologie'), h('ol.chrono', ...[...a.historique].reverse().map(e => h('li', h('small', 'Semaine ' + e.s), e.t))))]
    };
    cadre(Agents.nomCourt(a), h('main.fiche', choixAgent(fiche), enTeteAgent(a, fiche), segments(onglets, onglet, i => { onglet = i; QG.dire(''); fiche(); }), ...corps[onglet]()));
  }
  const etiquetteLien = t => h('b.lien' + (RELATIONS[t].bon ? '.bon' : t === 'rival' ? '.mauvais' : ''), RELATIONS[t].nom);
  function relations(a) {
    if (!o().relations) return h('p.vide', 'Relations désactivées dans cette campagne.');
    const l = c().agents.filter(b => b !== a && (C.lien(c(), a.id, b.id) > 0 || C.liens(c(), a.id, b.id).length)).sort((x, y) => C.liens(c(), a.id, y.id).length - C.liens(c(), a.id, x.id).length || C.lien(c(), a.id, y.id) - C.lien(c(), a.id, x.id));
    const guide = h('details.guideLiens', h('summary', 'Comment naissent les liens'), ...Object.values(RELATIONS).map(r => h('p', h('b', r.nom + ' : '), r.ne(k()))));
    if (!l.length) return h('div', h('p.vide', 'Il ne connaît encore personne. Les missions, les sauvetages et le café rapprochent.'), guide);
    return h('div', h('ul.liens', ...l.map(b => {
      const types = C.liens(c(), a.id, b.id),
        n = C.lien(c(), a.id, b.id),
        reste = k().relations.amitie - n;
      return h('li', portrait(b, true), h('div', h('p', h('strong', Agents.nomCourt(b)), ...types.map(etiquetteLien)), ...types.filter(t => t !== 'camarade').map(t => h('small', RELATIONS[t].effet(k(), o()))),
        !types.includes('frere') && reste > 0 && h('small', types.includes('rival') ? `Encore ${pluriel(reste, 'point')} de lien, ou un sauvetage, pour se réconcilier` : `Encore ${pluriel(reste, 'point')} avant de devenir amis`)));
    })), guide);
  }
  // liens utiles entre les agents choisis pour la mission
  function liensEscouade(esc) {
    if (!o().relations) return null;
    const l = [];
    for (const a of esc) for (const b of esc) for (const t of C.liens(c(), a.id, b.id)) {
      if (['camarade', 'eleve', 'creancier', 'protecteur'].includes(t) || (['ami', 'frere', 'rival'].includes(t) && a.id > b.id)) continue;
      const [x, y] = [Agents.nomCourt(a), Agents.nomCourt(b)];
      l.push(h('li', etiquetteLien(t), h('span', { ami: `${x} et ${y}`, frere: `${x} et ${y}`, rival: `${x} et ${y}`, mentor: `${y} forme ${x}`, dette: `${x} doit la vie à ${y}`, protege: `${x} protège ${y}` }[t])));
    }
    return l.length ? h('details.liensEscouade', h('summary', `Liens dans l’escouade (${l.length})`), h('ul', ...l)) : null;
  }

  // ---------- armurerie ----------
  const AIDE_EQUIPEMENT = {
    'Légère': '1 point d’armure', Lourde: '2 points d’armure', Explosive: '2 dégâts de zone à la fin du tour adverse', Fumigène: 'Masque les lignes de vue pendant 2 tours adverses',
    Flashbang: 'Aveugle les unités exposées pendant 2 de leurs tours', Molotov: 'Enflamme une zone pendant 2 tours adverses', [SHOES]: '+1 case de déplacement', ...OBJET_AIDE
  };
  const texteModif = id => (id ? h('small.modif', Effets.texte(MODIFS[id]).join(' ')) : null);
  function vestiaire(a, ici) {
    const emplacement = (nom, p, quoi, rangeable = true) => {
      const b = h('div.emplacement' + (p ? '' : '.libre'), h('small', nom), p ? image(p.k) : '', h('b', p ? C.nomPiece(p) : 'Libre'), p && texteModif(p.mod));
      if (p?.usure) b.append(h('small.alerte', `Abîmée : ${C.NIVEAU_ARMURE[p.k] - p.usure} sur ${C.NIVEAU_ARMURE[p.k]}`));
      if (p && rangeable) b.append(bouton('Ranger', () => faire(C.ranger(c(), a.id, quoi), C.nomPiece(p) + ' : au stock.', ici)));
      return b;
    };
    return h('section.vestiaire', h('h2', 'Équipement de ' + Agents.nomCourt(a)), h('div.emplacements', emplacement('Arme', { k: a.w, mod: a.wm }, 'arme', a.w !== 'Pistolet' || !!a.wm), emplacement('Armure', a.armure && { k: a.armure, mod: a.am, usure: C.usureAgent(a) }, 'armure'), emplacement('Accessoire 1', a.inv[0] && { k: a.inv[0] }, 0), emplacement('Accessoire 2', a.inv[1] && { k: a.inv[1] }, 1)));
  }
  function stockPour(a, ici) {
    const x = c();
    return h('section', h('h2', 'Stock de la base', h('small', x.stock.length ? pluriel(x.stock.length, 'pièce') : 'Vide')), !x.stock.length && h('p.vide', 'Rien en réserve.'),
      h('div.stock', ...x.stock.map((p, i) => {
        const refus = C.refus(a, p),
          v = C.prixVente(x, p),
          b = bouton('', () => faire(C.equiper(x, a.id, i), `${C.nomPiece(p)} : pour ${Agents.nomCourt(a)}.`, ici), '', !!refus);
        b.append(image(p.k), h('span', C.nomPiece(p), h('small', refus || (p.usure ? 'Abîmée. ' : '') + 'Donner à ' + Agents.nomCourt(a))));
        return h('div', b, bouton('Vendre ' + euros(v), () => { const vendre = () => faire(C.vendre(x, i), `${C.nomPiece(p)} vendu.`, ici); p.mod ? Duel.demander(`Vendre ${C.nomPiece(p)} ?`, `Tu en tires ${euros(v)}. La modification part avec.`, 'Vendre', vendre) : vendre(); }, 'discret'), texteModif(p.mod));
      })));
  }
  function armurerie() {
    const x = c(),
      a = courant();
    if (!a) return base();
    choisi = a.id;
    const article = q => {
      const w = W[q.k],
        refus = C.refus(a, q.k),
        cher = x.budget < q.prix,
        versStock = !!refus;
      const b = bouton('', () => faire(C.acheter(x, q.k, a.id), `${C.nomPiece(q)} acheté, ${versStock ? 'rangé au stock' : 'donné à ' + Agents.nomCourt(a)}.`, armurerie), 'article', cher);
      b.append(image(q.k), h('b', C.nomPiece({ k: q.k })), h('span', w ? `${q.k === 'Minigun' ? '1 à 3' : q.k === 'Assaut' ? '1 ou 3' : w.d} ${w.d === 1 && !['Minigun', 'Assaut'].includes(q.k) ? 'dégât' : 'dégâts'}, portée ${w.r}, déplacement ${w.m}${w.reload ? ', à recharger' : ''}` : AIDE_EQUIPEMENT[q.k] || ''), h('strong', euros(q.prix)), refus || cher ? h('small', cher ? 'Budget insuffisant' : 'Ira au stock') : '');
      return b;
    };
    cadre('Armurerie', h('main.armurerie', h('div', choixAgent(armurerie), vestiaire(a, armurerie), stockPour(a, armurerie)), h('section.magasin', segments([['arme', 'Armes'], ['armure', 'Armures'], ['objet', 'Accessoires']], rayon, r => { rayon = r; QG.dire(''); armurerie(); }), h('p.note', `Les achats vont à ${Agents.nomCourt(a)}. L’ancien matériel retourne au stock.`), h('div.articles', ...C.catalogue(x).filter(q => q.genre === rayon).map(article)))));
  }

  // ---------- atelier ----------
  function atelier() {
    const x = c(),
      a = courant();
    choisi = a.id;
    const reparations = [...x.agents.filter(q => C.usureAgent(q)).map(q => [Agents.nomCourt(q) + ', armure ' + q.armure.toLowerCase(), C.usureAgent(q), q.id]), ...x.stock.map((p, i) => [C.nomPiece(p) + ' (stock)', p.usure, i]).filter(l => l[1])];
    cadre('Atelier', h('main.liste.large', o().reparations && h('section', h('h2', 'Réparations'), reparations.length ? h('div.lignes', ...reparations.map(([n, u, id]) => h('div', h('span', `${n} : ${pluriel(u, 'point')} à refaire`), bouton('Réparer, ' + euros(C.prixReparation(x, u)), () => faire(C.reparer(x, id), 'Comme neuve, ou presque.', atelier), '', x.budget < C.prixReparation(x, u))))) : h('p.vide', 'Tout est en état.')),
      o().atelier && h('section', h('h2', 'Modifier l’équipement', h('small', 'Un avantage, une contrepartie')), choixAgent(atelier, q => q.w), vestiaire(a, atelier), h('p.note', 'Une seule modification par arme et par armure. En monter une nouvelle détruit l’ancienne.'),
        h('div.effets', ...Object.values(MODIFS).filter(m => !m.unique).map(m => {
          const r = C.refusModif(x, a, m.id),
            e = carteEffet(m, (m.pour.some(q => q in ARMURES) ? 'Armure ' : '') + m.pour.join(', '));
          e.append(bouton(r || 'Monter, ' + euros(m.prix), () => faire(C.modifier(x, a.id, m.id), m.nom + ' monté.', atelier), '', !!r));
          return e;
        })))));
  }

  // ---------- entraînement : aptitudes et améliorations ----------
  function arbre(a, ici) {
    const x = c(),
      p = Agents.points(a, k(), o());
    const carte = d => {
      const pris = a.aptitudes.includes(d.id),
        r = Agents.refusAptitude(a, d.id, k(), o()),
        e = carteEffet(d, `${d.actif ? 'Active' : 'Passive'}, ${pluriel(d.cout, 'point')}`, pris ? '.pris' : r ? '.ferme' : '.ouvert');
      if (d.prerequis.length) e.classList.add('suite');
      if (pris && d.actif) {
        const b = bouton(a.actives.includes(d.id) ? 'Équipée' : 'Équiper', () => faire(C.basculerActive(x, a.id, d.id), '', ici));
        b.setAttribute('aria-pressed', a.actives.includes(d.id));
        e.append(b);
      } else if (pris) e.append(h('small.acquise', 'Apprise'));
      else e.append(bouton(r || 'Apprendre', () => faire(C.apprendre(x, a.id, d.id), d.nom + ' appris.', ici), '', !!r));
      return e;
    };
    const NOMS = { basique: 'Basique', avancee: 'Avancée', experte: 'Experte', elite: 'Élite', ultime: 'Ultime' };
    const refusR = C.refusRecyclage(x, a);
    return h('section.arbre',
      o().ameliorations && h('div', h('h2', 'Améliorations de fond', h('small', `${pluriel(p.plus, 'point')} à dépenser, un de plus tous les ${k().niveaux.tousLes} niveaux`)), h('div.plus', ...Object.keys(k().ameliorations).map(n => {
        const r = Agents.refusAmelioration(a, n, k(), o()),
          b = bouton('', () => faire(C.ameliorer(x, a.id, n), Rpg.NOMS_PLUS[n] + '.', ici), '', !!r);
        b.append(h('b', Rpg.NOMS_PLUS[n]), h('small', `${a.plus[n] || 0} sur ${k().ameliorations[n].max}, ${(a.plus[n] || 0) >= k().ameliorations[n].max ? 'au maximum' : 'coûte ' + pluriel(k().ameliorations[n].cout, 'point')}`));
        return b;
      }))),
      o().aptitudes && h('div', h('h2', 'Aptitudes', h('small', `${pluriel(p.aptitudes, 'point')} à dépenser, ${a.actives.length} active${a.actives.length > 1 ? 's' : ''} sur ${Agents.maxActives(a, k(), o())}`)),
        segments(Object.entries(FAMILLES), famille, f => { famille = f; ici(); }),
        h('div.paliers', ...PALIERS.map(q => { const l = Object.values(APTITUDES).filter(d => d.famille === famille && d.palier === q); return l.length ? h('div', h('h3', NOMS[q], h('small', 'niveau ' + Agents.niveauPalier(a, q, k(), o()))), ...l.map(carte)) : null; })),
        h('p.recycler', bouton('Tout réapprendre, ' + euros(k().economie.recyclage), () => Duel.demander('Oublier toutes les aptitudes ?', `${Agents.nomCourt(a)} récupère tous ses points d’aptitude. Prix : ${euros(k().economie.recyclage)}.`, 'Tout oublier', () => faire(C.recycler(x, a.id), 'Points rendus.', ici)), '', !!refusR), refusR && h('small', ' ' + refusR))));
  }
  function entrainement() {
    const a = courant();
    choisi = a.id;
    cadre('Entraînement', h('main.fiche', choixAgent(entrainement, q => { const p = Agents.points(q, k(), o()); return `Niv. ${q.niveau}` + (p.aptitudes + p.plus > 0 ? `, ${p.aptitudes + p.plus} pt` : ''); }), arbre(a, entrainement)));
  }

  // ---------- clinique ----------
  const POINTS_CORPS = { cerveau: [50, 11], yeux: [60, 20], coeur: [50, 41], torse: [50, 53], brasG: [77, 61], brasD: [61, 55], jambes: [50, 74], nerfs: [45, 36] };
  function corpsImplants(a, ici) {
    const x = c(),
      cap = Agents.capacite(a, k(), o()),
      actuel = IMPLANTS[a.implants[place]];
    const corps = h('div.corpsCyber', portrait({ ...a, w: 'Pistolet', armor: 0, inv: [] }));
    for (const [id, [px, py]] of Object.entries(POINTS_CORPS)) {
      const b = bouton('', () => { place = id; ici(); }, 'pointCorps' + (a.implants[id] ? ' pose' : ''));
      b.style.left = px + '%';
      b.style.top = py + '%';
      b.setAttribute('aria-pressed', place === id);
      b.setAttribute('aria-label', EMPLACEMENTS[id] + (a.implants[id] ? ' : ' + IMPLANTS[a.implants[id]].nom : ' : libre'));
      corps.append(b);
    }
    const liste = Object.values(IMPLANTS).filter(d => Agents.placesDe(d.id).includes(place));
    const suivi = d => {
      const apres = { ...a, implants: { ...a.implants, [place]: d.id } };
      return statsVisibles().map(([s, nom]) => [nom, Agents.detail(a, s, k(), o()).total, Agents.detail(apres, s, k(), o()).total]).filter(l => l[1] !== l[2]).map(l => `${l[0]} ${l[1]} → ${l[2]}`).join(', ');
    };
    return h('section.clinique', h('div', corps, h('p.capacite', h('b', `Capacité : ${cap.prise} sur ${cap.max}`)), jauge(cap.prise, cap.max, '.cyber'),
      h('ul.poses', ...Object.entries(EMPLACEMENTS).map(([id, n]) => { const b = bouton('', () => { place = id; ici(); }); b.setAttribute('aria-pressed', place === id); b.append(h('b', n), h('small', a.implants[id] ? IMPLANTS[a.implants[id]].nom : 'Libre')); return h('li', b); }))),
      h('div', h('h2', EMPLACEMENTS[place], h('small', actuel ? 'Posé : ' + actuel.nom : 'Libre')), actuel && h('p.note', `Remplacer rembourse ${euros(C.repriseImplant(x, a, place))}, puis l’ancien implant est détruit.`), h('p.note', `Un implant appartient à son porteur : il ne se transmet pas et disparaît avec lui.${o().chirurgie ? ` L’opération l’immobilise ${pluriel(k().implants.duree, 'mission')}.` : ''}`),
        h('div.effets', ...liste.map(d => {
          const pose = a.implants[place] === d.id,
            r = pose ? 'En place' : C.refusImplant(x, a, d.id, place),
            s = !pose && suivi(d),
            e = carteEffet(d, `Capacité ${d.cap}, niveau ${d.niveau}`, pose ? '.pris' : r ? '.ferme' : '');
          if (s) e.append(h('p.apres', s));
          e.append(bouton(r || 'Installer, ' + euros(C.coutImplant(x, a, d.id, place)), () => { const poser = () => faire(C.implanter(x, a.id, d.id, place), d.nom + ' installé.', ici); actuel ? Duel.demander(`Remplacer ${actuel.nom} ?`, `${d.nom} prend sa place. L’ancien implant est détruit.`, 'Remplacer', poser) : poser(); }, '', !!r));
          return e;
        }))));
  }
  function clinique() {
    const a = courant();
    choisi = a.id;
    cadre('Clinique cybernétique', h('main.fiche', choixAgent(clinique, q => { const p = Agents.capacite(q, k(), o()); return `${p.prise} / ${p.max}`; }), corpsImplants(a, clinique)));
  }

  // ---------- infirmerie, détente ----------
  function infirmerie() {
    const x = c(),
      l = x.agents.filter(a => a.indispo || a.chirurgie);
    cadre('Infirmerie', h('main.liste.large', h('p.note', `Blessé : ${pluriel(k().soins.blesse, 'mission')} de repos. Relevé après être tombé : ${pluriel(k().soins.grave, 'mission')}. Les missions des autres font passer le temps.`), l.length ? h('div.agents', ...l.map(a => h('article.agent', h('div.portrait', portrait(a)), h('div.agentTexte', h('b', Agents.nomComplet(a)), h('span', texteEtat(a))), h('div.agentActions', a.indispo > 0 && bouton('Soigner, ' + euros(C.prixSoin(x, a)), () => faire(C.soigner(x, a.id), Agents.nomCourt(a) + ' est sur pied.', infirmerie), '', x.budget < C.prixSoin(x, a)))))) : h('p.vide', 'Tous les lits sont libres.'),
      x.etape === 'libre' && l.length > 0 && bouton('Attendre une semaine', () => { const n = C.attendre(x); faire(n, 'Une semaine passe. ' + n.join(' '), infirmerie); })));
  }
  function detente() {
    const x = c(),
      cout = x.agents.filter(a => !x.escouade.includes(a.id)).reduce((n, a) => n + ACTIVITES[a.activite].cout, 0);
    const texte = d => [d.cout ? euros(d.cout) : 'Gratuit', o().stress && (d.repos === false ? `+${d.stress} de stress` : `−${Math.abs(k().stress.repos + (d.stress || 0))} de stress`), d.xp && `+${d.xp} XP`, d.lien && o().relations && 'rapproche les participants'].filter(Boolean).join(', ');
    cadre('Salle de détente', h('main.liste.large', h('p.note', `Ce que fait chacun pendant la prochaine semaine, s’il ne part pas en mission. Prévu : ${euros(cout)}.`), h('div.agents', ...x.agents.map(a => {
      const s = document.createElement('select');
      s.setAttribute('aria-label', 'Activité de ' + Agents.nomCourt(a));
      for (const [id, d] of Object.entries(ACTIVITES)) { const q = document.createElement('option'); q.value = id; q.textContent = `${d.nom} (${texte(d)})`; s.append(q); }
      s.value = a.activite;
      s.onchange = () => faire(C.choisirActivite(x, a.id, s.value), `${Agents.nomCourt(a)} : ${ACTIVITES[s.value].nom.toLowerCase()}.`, detente);
      return h('article.agent.activite', h('div.portrait', portrait(a)), h('div.agentTexte', h('b', Agents.nomCourt(a)), stressDe(a), h('small', x.escouade.includes(a.id) ? 'Dans l’escouade : il ne profitera de l’activité que s’il reste à la base' : ACTIVITES[a.activite].detail)), s);
    }))));
  }

  // ---------- Recrut-O-Matic ----------
  function candidat(x, a, ici) {
    const prix = C.prixRecrue(x, a),
      plein = x.agents.length >= k().effectif.agentsMax;
    return h('article.candidat.' + a.rarete, h('div.portrait', portrait(a)), h('h3', Agents.nomComplet(a)), h('p', pastille(a), ` Niveau ${a.niveau}`), h('div.effets', ...a.traits.map(t => carteEffet(TRAITS[t], '', POL[TRAITS[t].pol])), !a.traits.length && h('p.note', 'Aucun trait particulier. Fiable, donc.')),
      bouton(plein ? 'Caserne pleine' : `Engager, ${euros(prix)}`, () => { const n = C.recruter(x, a.cle); faire(n, n && Agents.nomComplet(n) + ' rejoint la cellule.', ici); }, '', plein || x.budget < prix));
  }
  function recrutement() {
    const x = c(),
      n = x.bilan.victoires + x.bilan.defaites,
      reste = k().recrutement.renouvellement - (n % k().recrutement.renouvellement),
      caches = x.candidats.filter(a => !x.candidatsVus.includes(a.cle));
    const machine = h('div.machine', h('div.vitrine', h('div.rail', h('div.pince')), ...caches.map((a, i) => { const b = h('i.capsule'); b.style.left = 12 + i * 21 + '%'; b.dataset.cle = a.cle; return b; }), !caches.length && h('p', 'Vitrine vide')), h('div.pupitre', h('p', 'Ministère du Recrutement Approximatif. Un tour gratuit par capsule.')));
    const tirer = () => {
      const a = caches[0];
      C.reveler(x, a.cle); // enregistré avant l'animation : recharger la page ne change rien
      QG.sauver();
      const calme = matchMedia('(prefers-reduced-motion: reduce)').matches || !Reglages.lire('revelation');
      if (calme) return recrutement();
      Sons.jouer('treuil');
      const cap = machine.querySelector(`[data-cle="${a.cle}"]`);
      machine.style.setProperty('--x', cap.style.left);
      machine.className = 'machine saisit';
      for (const b of machine.querySelectorAll('button')) b.disabled = true;
      let fini = false;
      const montrer = () => {
        if (fini) return;
        fini = true;
        Sons.jouer(a.rarete);
        recrutement();
        const e = [...Ecran.racine.querySelectorAll('.candidat')].find(q => q.dataset.cle === a.cle);
        e?.classList.add('revele');
        e?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      cap.classList.add('prise', a.rarete);
      setTimeout(() => (machine.onclick = montrer), 0); // pas le clic qui vient de lancer la pince
      setTimeout(() => machine.isConnected && montrer(), 1700);
    };
    const vus = x.candidats.filter(a => x.candidatsVus.includes(a.cle));
    machine.querySelector('.pupitre').append(...[
      bouton(caches.length ? 'Actionner la pince' : 'Plus de capsule', tirer, 'principal grand', !caches.length),
      caches.length > 0 && bouton('Tout ouvrir sans animation', () => { for (const a of caches) C.reveler(x, a.cle); QG.sauver(); recrutement(); }),
      o().aveugle && bouton('Tirage à l’aveugle, ' + euros(k().prixRecrues.aveugle), () => Duel.demander('Tirer à l’aveugle ?', `Tu paies ${euros(k().prixRecrues.aveugle)} pour un agent inconnu, engagé d’office.`, 'Payer et tirer', () => { const a = C.tirerAveugle(x); if (a) Sons.jouer(a.rarete); faire(a, a && `${Agents.nomComplet(a)} (${Agents.RARETES[a.rarete].nom.toLowerCase()}) rejoint la cellule.`, recrutement); }), '', x.budget < k().prixRecrues.aveugle || x.agents.length >= k().effectif.agentsMax)].filter(Boolean));
    const total = Object.values(k().raretes).reduce((a, b) => a + b, 0);
    const cartes = vus.map(a => { const e = candidat(x, a, recrutement); e.dataset.cle = a.cle; return e; });
    cadre('Recrut-O-Matic', h('main.recrutement', machine, h('section', h('h2', 'Candidats', h('small', `${pluriel(x.agents.length, 'agent')} sur ${k().effectif.agentsMax}`)), h('p.note', `Regarder est gratuit, engager coûte une fois : pas de salaire. Nouveaux candidats dans ${pluriel(reste, 'mission')}.`), vus.length ? h('div.candidats', ...cartes) : h('p.vide', 'Ouvre une capsule pour voir qui est dedans.'), h('p.note', o().raretes ? 'Chances : ' + Agents.ORDRE.map(r => `${Agents.RARETES[r].nom.toLowerCase()} ${Math.round((k().raretes[r] / total) * 1000) / 10} %`).join(', ') + '. La rareté donne des traits, jamais de PV ni de dégâts d’office.' : ''))));
  }

  // ---------- mémorial ----------
  function memorial() {
    const x = c();
    cadre('Mémorial', h('main.liste.large', x.memorial.length ? h('div.tombes', ...[...x.memorial].reverse().map(m => h('article.tombe', h('div.portrait', portrait(m.agent)), h('h3', Agents.nomComplet(m.agent)), h('p', `Niveau ${m.agent.niveau}, ${pluriel(m.agent.stats.missions, 'mission')}`), h('p.epitaphe', m.epitaphe), h('small', `Semaine ${m.semaine}, ${m.mission}. Tombé face à : ${m.cause}.`), m.proches?.length > 0 && h('p.regrette', `Regretté par ${m.proches.join(', ')}.`), m.titres.length > 0 && h('p.titres', ...m.titres.map(t => h('span', t))), h('details', h('summary', 'Sa fiche'), ...[...m.agent.traits, ...m.agent.acquis].map(t => carteEffet(TRAITS[t])), h('ol.chrono', ...[...m.agent.historique].reverse().map(e => h('li', h('small', 'Semaine ' + e.s), e.t))))))) : h('p.vide', 'Le mur est vide. Continuez comme ça.')));
  }
  return { base, operations, caserne, fiche, armurerie, atelier, entrainement, clinique, infirmerie, detente, recrutement, memorial, oublier, portrait, carteEffet, POL, segments, statsAgent, arbre, choisir: id => (choisi = id) };
})();
