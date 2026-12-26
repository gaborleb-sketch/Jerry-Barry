// CAMPAGNE — habillage RPG de l'écran de combat commun : objectifs, mise à terre, stress, actions personnelles,
// aptitudes, prévision des dégâts. Lit l'état du moteur, ne le modifie jamais (sauf par Rpg.activer, sur un bouton).
const CombatRpg = (() => {
  const nom = id => {
    const u = unit(id);
    return u?.nom || id;
  };
  const caseDe = (app, x, y) => app.querySelector(`.board [data-pos="${x},${y}"]`);
  const ICONES = {
    terminal: '<rect x="4" y="5" width="24" height="17" rx="2"/><path d="M11 28h10M16 22v6M9 11l4 3-4 3M16 17h6"/>', dossier: '<path d="M3 8h10l3 4h13v15H3Z"/><path d="M9 19h14"/>',
    otage: '<circle cx="16" cy="8" r="5"/><path d="M16 13v10M16 23l-6 7M16 23l6 7M7 17h18M9 14l-2 6M23 14l2 6"/>', coffre: '<rect x="4" y="7" width="24" height="20" rx="2"/><circle cx="16" cy="17" r="5"/><path d="M16 12v5l3 2"/>',
    sortie: '<path d="M5 4h13v24H5ZM18 16h11M24 11l5 5-5 5"/>',
    bombe: '<circle cx="14" cy="19" r="9"/><path d="M20 12l4-4M24 8c2-3 4-2 5 0M14 14v5l4 2"/>', soins: '<rect x="4" y="8" width="24" height="19" rx="2"/><path d="M12 8V4h8v4M16 12v11M10.500 17.500h11"/>',
    gilets: '<path d="M10 4l-5 4v8l3 2v10h16V18l3-2V8l-5-4c-1 4-11 4-12 0ZM16 8v20"/>', alarme: '<path d="M7 23V14a9 9 0 0 1 18 0v9M4 27h24M16 23v-9M3 6l3 3M29 6l-3 3"/>'
  };
  const icone = k => {
    const e = el('span', '', 'marqueur m-' + k);
    e.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONES[k]}</svg>`;
    return e;
  };
  // état de l'objectif, en une phrase courte
  function objectif(m) {
    const pts = (m.points || []).filter(p => !p.bonus),
      bonus = (m.points || []).filter(p => p.bonus && !p.fait);
    let t = m.objectif || 'Éliminer tous les ennemis.';
    if (m.type === 'bombe') t = m.bombe ? `Garde un agent près de la bombe : ${m.bombe.reste} tour${m.bombe.reste > 1 ? 's' : ''}.` : `Poser la bombe dans la salle ${m.salles[pts[0].salle].nom}.`;
    else if (m.type === 'sabotage') t = `Saboter les terminaux : ${pts.filter(p => p.fait).length} sur ${pts.length}.`;
    else if (m.extraction && pts.length) t = pts.every(p => p.fait) ? `Évacuer par la zone verte${pts[0].porteur ? ` (${nom(pts[0].porteur)} porte le dossier)` : ''}.` : m.type === 'sauvetage' ? 'Libérer l’otage.' : 'Prendre le dossier.';
    else if (m.type === 'assaut') t = `Tenir la zone : ${m.tenue || 0} tour sur ${m.victoire[0].tours}.`;
    else if (m.type === 'defense') t = `Tenir jusqu’à la fin du tour ${m.victoire[0].tours}.${m.perdue ? ' Zone perdue : reprends-la ce tour-ci !' : ''}`;
    return t + (bonus.length && !m.salles ? ' Bonus : ouvrir le coffre.' : '');
  }
  function plateau(app, m) {
    for (const z of m.sortie || []) for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) caseDe(app, x, y)?.classList.add('caseSortie');
    if (m.zone) for (let y = m.zone.y; y < m.zone.y + m.zone.h; y++) for (let x = m.zone.x; x < m.zone.x + m.zone.w; x++) caseDe(app, x, y)?.classList.add('caseZone');
    for (const p of m.points || []) {
      if (p.site) {
        if (p.x >= 0 && !p.fait) for (let y = 0; y < p.site.h; y++) for (let x = 0; x < p.site.w; x++) {
          const k = caseDe(app, p.site.x + x, p.site.y + y);
          k?.classList.add('caseBombe');
          k?.setAttribute('aria-label', k.getAttribute('aria-label') + ', site de la bombe');
        }
        continue;
      }
      if (p.fait && p.genre !== 'terminal') continue;
      const c = caseDe(app, p.x, p.y);
      if (!c) continue;
      const i = icone(p.genre);
      if (p.fait) i.classList.add('fait');
      i.title = p.nom + (p.fait ? ' (saboté)' : '');
      c.append(i);
      c.setAttribute('aria-label', c.getAttribute('aria-label') + ', ' + i.title);
    }
    if (m.bombe) {
      const c = caseDe(app, m.bombe.x, m.bombe.y),
        b = icone('bombe');
      b.classList.add('posee');
      b.append(el('b', String(Math.max(0, m.bombe.reste))));
      b.title = `Bombe : ${m.bombe.reste} tour(s)`;
      c?.append(b);
    }
    // accès de service : les renforts arrivent par là, l'équipe ne peut pas le prendre
    if (m.salles && m.points.some(p => p.genre === 'bombe' && p.salle === m.ici)) {
      const attendus = [...(m.vagues || []).slice(1), ...m.renforts].length > 0,
        b = el('span', attendus ? 'Renforts' : 'Fermé', 'porte acces' + (attendus ? '' : ' ferme'));
      b.dataset.cote = 'est';
      caseDe(app, m.carte.w - 1, m.carte.h / 2 - 1)?.append(b);
    }
    if (m.groupes) {
      const vues = casesVues();
      for (const c of app.querySelectorAll('.board>.cell')) if (vues.has(c.dataset.pos)) c.classList.add('caseVue');
      for (const v of guetteurs()) app.querySelector(`.board .pawn[data-unit="${v.id}"]`)?.classList.add('guet');
    }
    // portes de la salle : une bande au bord, sur deux cases, avec le nom de la salle d'en face
    const libre = enCalme() && !moving;
    for (const d of portesSalle()) {
      const c = caseDe(app, d.cases[0].x, d.cases[0].y),
        b = el('span', d.cases.some(q => at(q.x, q.y)) ? '' : m.salles[d.vers].nom, 'porte' + (libre ? ' ouverte' : ''));
      b.dataset.cote = d.dx ? (d.dx > 0 ? 'est' : 'ouest') : d.dy > 0 ? 'sud' : 'nord';
      c?.append(b);
      for (const q of d.cases) {
        const k = caseDe(app, q.x, q.y);
        k?.setAttribute('aria-label', `${k.getAttribute('aria-label')}, porte vers ${m.salles[d.vers].nom}`);
      }
    }
    for (const v of s.units) {
      if (!v.aTerre) continue;
      const c = caseDe(app, v.x, v.y);
      if (!c) continue;
      const b = el('span', '', 'corps'),
        f = Stick.create({ ...v, watch: null }, false);
      b.append(f, el('b', String(v.aTerre.reste)));
      b.title = `${nom(v.id)} à terre : ${v.aTerre.reste} tour(s) pour le relever`;
      c.append(b);
      c.setAttribute('aria-label', c.getAttribute('aria-label') + ', ' + b.title);
    }
    // sur une petite case, le nom gênerait : le numéro du pion suffit, la liste donne le nom en face
    const cote = m.groupes ? 26 : app.querySelector('.board .cell')?.clientWidth || 40, // très grande carte : pas de mesure, duel.js ajuste
      large = cote >= 46;
    app.querySelector('.board')?.classList.toggle('petitPlateau', cote < 28);
    for (const p of app.querySelectorAll('.board .pawn[data-unit]')) {
      const v = unit(p.dataset.unit);
      if (!v) continue;
      p.title = nom(v.id) + ', ' + v.w;
      if (large && (v.agent || v.vip || v.rpg?.elite)) p.append(el('span', v.nom || '', 'nomPion'));
      if (v.rpg?.craque) p.append(el('span', '!', 'alerteStress'));
      if (v.epuise) p.classList.add('epuise');
      if (v.rpg?.e?.marque) p.append(el('span', '⌖', 'marqueCible'));
      if (v.pa > 0 && v.t === s.turn && !enCalme()) p.append(el('span', '+' + v.pa, 'paPion'));
      if (v.rpg?.stress !== undefined && s.mission.rpg.o.stress) {
        const j = el('span', '', 'stressPion');
        j.style.setProperty('--v', Math.min(100, v.rpg.stress) + '%');
        j.dataset.palier = palier(v.rpg.stress);
        p.append(j);
      }
    }
  }
  const palier = n => (n >= 75 ? 3 : n >= 50 ? 2 : n >= 25 ? 1 : 0);
  const NOMS_STRESS = ['Calme', 'Tendu', 'Sous pression', 'Près de craquer'];
  // dégâts annoncés sur chaque cible du tir choisi : exactement ce que fera le moteur
  function previsions(app, u) {
    if (!u || !['shoot', 'burst', 'knife'].includes(mode)) return;
    for (const v of live(enemy(u.t))) {
      if (!canAttack(u, v, mode)) continue;
      const a = Rpg.apercu(u, v, mode),
        c = caseDe(app, v.x, v.y);
      if (!c) continue;
      const b = el('span', a.bloque ? 'Bloqué' : a.pv <= 0 ? 'KO' : a.pv < v.hp ? `−${v.hp - a.pv}` : a.absorbe ? 'arm.' : '0', 'prevision' + (a.pv <= 0 ? ' mortel' : ''));
      b.title = a.effets.join(', ');
      c.append(b);
    }
  }
  const barreStress = (n, max = 100) => {
    const b = el('div', '', 'barreStress');
    b.dataset.palier = palier(n);
    b.style.setProperty('--v', Math.min(100, (n / max) * 100) + '%');
    b.append(el('i'), el('span', `Stress ${n}, ${NOMS_STRESS[palier(n)].toLowerCase()}`));
    return b;
  };
  const effets = u => [...['t', 'a', 'i'].flatMap((k, i) => (u.rpg?.[k] || []).map(id => [TRAITS, APTITUDES, IMPLANTS][i][id])), MODIFS[u.wm], MODIFS[u.am]].filter(Boolean);
  // liens de l'agent avec les alliés présents sur la carte
  const liensPresents = u => s.units.filter(v => v !== u && v.t === u.t && v.agent && (v.hp > 0 || v.aTerre) && !v.evacue).flatMap(v => (u.rpg?.liens?.[v.agent] || []).filter(t => t !== 'camarade').map(t => [v, RELATIONS[t]]));
  function resume(u, ouvert = false) {
    const l = effets(u);
    const liens = liensPresents(u);
    if (!l.length && !liens.length) return null;
    const d = el('details', '', 'effetsAgent');
    d.open = ouvert;
    d.append(el('summary', 'Traits, aptitudes et liens'));
    for (const [v, r] of liens) {
      const p = el('p', '', 'lienCombat');
      p.append(el('b', `${r.nom} : ${nom(v.id)}. `), document.createTextNode(r.effet(Equilibrage.fusion(Equilibrage.DEFAUTS, s.mission.rpg), s.mission.rpg.o)));
      d.append(p);
    }
    for (const x of l) {
      const p = el('p');
      p.append(el('b', x.nom + ' '), document.createTextNode(Effets.texte(x).join(' ')));
      d.append(p);
    }
    return d;
  }
  let ouvert = false;
  function actions(app, u) {
    const panneau = app.querySelector('.actionPanel'),
      titre = panneau?.querySelector('strong');
    if (!panneau || !u) return;
    const consigne = [...panneau.querySelectorAll('.muted')].at(-1);
    if (titre) titre.textContent = `${nom(u.id)}, ${u.w}`;
    const aMoi = u.t === s.mission.camp && s.turn === u.t && !moving && !paused && s.stage === 'play';
    const infos = el('div', '', 'infosAgent');
    if (u.rpg?.stress !== undefined && s.mission.rpg.o.stress) infos.append(barreStress(u.rpg.stress, Rpg.seuilCraquage(u)));
    if (u.rpg?.craque) infos.append(el('p', 'Va craquer au début de son prochain tour : ' + Effets.CRAQUAGES[u.rpg.craque] + '. Calme-le avant (moins de stress), ou prépare-toi.', 'alerte'));
    if (u.epuise) infos.append(el('p', 'Vient d’être relevé : il agira au prochain tour.', 'alerte'));
    if (u.pa > 0) infos.append(el('p', `${u.pa === 1 ? 'Une action' : u.pa + ' actions'} pour lui seul, utilisée${u.pa > 1 ? 's' : ''} avant celles de l’équipe.`));
    if (u.rpg?.e?.concentre) infos.append(el('p', 'Tir concentré : +1 dégât au prochain tir.'));
    if (u.rpg?.e?.forteresse) infos.append(el('p', 'Forteresse : −1 dégât par coup reçu.'));
    const r = resume(u, ouvert);
    if (r) {
      r.ontoggle = () => (ouvert = r.open);
      infos.append(r);
    }
    const rangee = panneau.querySelector('.actions');
    panneau.insertBefore(infos, rangee || null);
    if (!aMoi || !rangee) return;
    const ajouter = (id, texte, cout, titreBouton, classe) => {
      const cibles = Rpg.cibles(u, id),
        // sur soi, ou un seul corps, un seul objectif : pas besoin de demander où
        direct = cibles.length === 1 && (['relever', 'interagir'].includes(id) || (cibles[0].x === u.x && cibles[0].y === u.y));
      const b = btn(texte + (cout ? ` (${cout})` : ' (gratuit)'), () => {
        if (direct) {
          const agir = () => {
            mode = 'move';
            Rpg.activer(u, id, cibles[0]);
          };
          return void (id === 'evacuer' ? evacuation(u, agir) : agir());
        }
        setMode('aptitude', id);
      }, !cibles.length, 'boutonRpg ' + classe + (mode === 'aptitude' && item === id ? ' on' : ''));
      b.title = titreBouton;
      rangee.append(b);
      return b;
    };
    if (s.units.some(v => v.aTerre && v.t === u.t)) ajouter('relever', 'Relever', Rpg.coutActif(u, 'relever'), 'Un allié à terre sur une case voisine (pas en diagonale). Il revient à 1 PV et agira au tour suivant.', 'secours');
    const pts = (s.mission.points || []).filter(p => !p.fait);
    if (pts.length && !u.vip) {
      const verbe = { terminal: 'Saboter', dossier: 'Prendre le dossier', otage: 'Libérer l’otage', coffre: 'Ouvrir le coffre', bombe: 'Poser la bombe', soins: 'Se soigner', gilets: 'Prendre les gilets', alarme: 'Couper l’alarme' };
      const pres = pts.find(p => Rpg.pointEn(u, p));
      if (pres) ajouter('interagir', verbe[pres.genre], Rpg.coutActif(u, 'interagir', pres), 'Depuis la case de l’objectif ou une case voisine', 'objectif');
    }
    if (Rpg.dansSortie(u)) ajouter('evacuer', 'Évacuer', Rpg.cout(u, 'evacuer', 1), s.mission.tour > 1 ? 'Cet agent quitte la mission, à l’abri.' : 'Possible à partir du deuxième tour', 'objectif');
    for (const id of u.rpg?.act || []) {
      const d = APTITUDES[id];
      if (!d) continue;
      const b = ajouter(id, d.nom, d.actif.cout, Effets.decrireActif(d.actif), 'aptitude'),
        n = Rpg.restantes(u, id);
      b.append(el('small', n > 0 ? 'reste ' + n : 'épuisée'));
    }
    if (mode === 'aptitude') {
      const d = APTITUDES[item];
      if (consigne) consigne.textContent = d ? `${d.nom}. ${Effets.decrireActif(d.actif)} Touche une case rouge.` : 'Touche une case rouge.';
    }
  }
  // demande confirmation seulement si ce départ coûte cher
  function evacuation(u, partir) {
    const reste = live(u.t).filter(v => v !== u),
      sol = s.units.filter(v => v.t === u.t && v.aTerre);
    if (!reste.length && sol.length) return Duel.demander(`${nom(u.id)} part en dernier ?`, `${sol.map(v => nom(v.id)).join(', ')} à terre : il n’y aura plus personne pour le relever.`, 'Partir quand même', partir);
    if (!reste.length && !objectifsFaits(s.mission)) return Duel.demander('Partir maintenant ?', 'L’objectif n’est pas rempli. La mission se termine par un repli, sans prime.', 'Se replier', partir);
    partir();
  }
  function listes(app) {
    // points d'action : ceux de l'équipe, puis ceux de l'agent choisi
    const ap = app.querySelector('.turnPanel .ap'),
      u = current();
    if (ap && u?.pa > 0 && u.t === s.turn) for (let i = 0; i < u.pa; i++) ap.append(el('b', '', 'on perso'));
    for (const b of app.querySelectorAll('.inventory section:not(.floorList) button')) {
      const id = b.querySelector('b')?.textContent,
        v = unit(id);
      if (!v) continue;
      if (v.nom) b.querySelector('div').prepend(el('strong', v.nom, 'nomListe'));
      const etat = b.querySelector('div>span');
      if (v.evacue && etat) etat.textContent = 'Évacué';
      if (v.aTerre && etat) {
        etat.textContent = `À terre, ${v.aTerre.reste} tour(s)`;
        b.classList.add('aTerre');
      }
    }
    const fichePin = app.querySelector('#unitLoadout .rpgTop strong');
    if (fichePin && u?.nom) fichePin.textContent = u.nom;
    const e = unit(inspected),
      panneau = app.querySelector('.enemyPanel');
    if (panneau && alive(e)) {
      const t = ENNEMIS[e.type]?.role;
      const bloc = el('div', '', 'infosAgent');
      bloc.append(el('b', (e.nom || e.id) + (e.rpg?.elite ? ', élite' : '')));
      const r = resume(e, true);
      if (t) bloc.append(el('p', t));
      if (r) bloc.append(r);
      panneau.append(bloc);
    }
    // journal : les noms à la place des numéros
    const log = app.querySelector('.journalPanel .log');
    if (log) log.textContent = log.textContent.replace(/\b[JB]\d{1,2}\b/g, x => (unit(x)?.nom ? unit(x).nom : x));
  }
  function decorer(app) {
    if (!s.mission?.rpg || !Array.isArray(s.units)) return;
    const m = s.mission,
      u = current();
    plateau(app, m);
    previsions(app, alive(u) ? u : null);
    actions(app, alive(u) ? u : null);
    listes(app);
  }
  return { decorer, palier, NOMS_STRESS, barreStress, objectif, icone, nom };
})();
