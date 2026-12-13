/* ===== Mode « Compteur de tours » : choix dans le menu et affichage du compteur =====
   La règle elle-même (baisse du compteur, remise à zéro à la pose, fin de manche) est dans regles/regles.js. */
(function () {
  const CLE = 'jb-mode-partie';
  let choix = { mode: 'chrono', avant: TOURS_DEFAUT.avant, apres: TOURS_DEFAUT.apres };
  try { choix = { ...choix, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch (e) {}
  const appliquer = () => {
    optionsPartie = choix.mode === 'tours' ? modePartie(choix) : { mode: 'chrono' };
    try { localStorage.setItem(CLE, JSON.stringify(choix)); } catch (e) {}
  };
  appliquer();

  const style = document.createElement('style');
  style.textContent = `
.modeChoix{margin:14px auto 10px;max-width:460px;text-align:left;border:1px solid #33454f;border-radius:10px;padding:10px 12px;background:rgba(10,18,23,.55)}
.modeChoix>strong{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#bdcbd3;margin-bottom:7px}
.modeBoutons{display:flex;gap:6px}.modeBoutons button{flex:1 1 50%;padding:8px 6px}.modeBoutons button.actif{outline:2px solid var(--gold,#e7c35a);background:#2a3a44;color:#fff}
.modeChoix p{margin:7px 0 0;font-size:12px;line-height:1.45;color:#aebcc4}
.modeChoix details{margin-top:7px;font-size:12px;color:#bdcbd3}.modeChoix summary{cursor:pointer}
.modeChoix label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px}.modeChoix input{width:64px;padding:4px;text-align:center}
.toursCompteur{--c:#4fc46a;border:2px solid var(--c);border-radius:10px;padding:7px 9px 8px;margin:4px 0 6px;background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.05));text-align:center;font-variant-numeric:tabular-nums}
.toursCompteur.jaune{--c:#e6c84a}.toursCompteur.orange{--c:#f08a2c}.toursCompteur.rouge{--c:#ec4b45}
.toursCompteur .tcTitre{font-size:11px;font-weight:800;letter-spacing:.1em;color:var(--c)}
.toursCompteur .tcNombre{font-size:34px;line-height:1.05;font-weight:900;color:var(--c);text-shadow:0 0 12px color-mix(in srgb,var(--c) 45%,transparent)}
.toursCompteur .tcUnite{font-size:11px;font-weight:700;letter-spacing:.08em;color:#d7e2e8}
.toursCompteur .tcBarre{height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin:6px 0 5px;overflow:hidden}.toursCompteur .tcBarre b{display:block;height:100%;background:var(--c);transition:width .4s}
.toursCompteur .tcPression{font-size:11px;line-height:1.35;color:#c8d4da}.toursCompteur .tcPression b.att{color:#f39a4a}.toursCompteur .tcPression b.def{color:#5fb0f0}
.toursCompteur.pulse{animation:tcPulse 1.1s ease-in-out infinite}
@keyframes tcPulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--c) 0%,transparent)}50%{box-shadow:0 0 14px 3px color-mix(in srgb,var(--c) 70%,transparent);transform:scale(1.025)}}
.toursCompteur.pose{animation:tcPose 1.3s ease-out}
@keyframes tcPose{0%{transform:scale(.85);filter:brightness(2.2);background:rgba(236,75,69,.55)}35%{transform:scale(1.07)}100%{transform:scale(1);filter:none}}
.tcTour{display:block;font-size:11px;margin-top:2px;color:#9fb0b9}.tcTour.compte{color:#fff;font-weight:700}`;
  document.head.append(style);

  // ----- menu : Chronomètre / Compteur de tours + paramètres avancés -----
  function blocMode() {
    const box = el('div', '', 'modeChoix');
    box.append(el('strong', 'Mode de jeu'));
    const ligne = el('div', '', 'modeBoutons');
    const texte = el('p');
    const maj = () => {
      for (const b of ligne.children) b.classList.toggle('actif', b.dataset.mode === choix.mode);
      texte.textContent = choix.mode === 'tours'
        ? `Compteur de tours : les attaquants ont ${choix.avant} tours pour poser la bombe ; après la pose, les défenseurs ont ${choix.apres} tours pour la désamorcer. Le temps de réflexion ne compte pas.`
        : 'Chronomètre : le temps réel s’écoule pendant les tours du camp qui doit poser ou désamorcer (règles habituelles).';
      details.hidden = choix.mode !== 'tours';
    };
    for (const [m, t] of [['chrono', 'Chronomètre'], ['tours', 'Compteur de tours']]) {
      const b = btn(t, () => { choix.mode = m; appliquer(); maj(); });
      b.dataset.mode = m;
      ligne.append(b);
    }
    const details = el('details');
    details.append(el('summary', 'Paramètres avancés'));
    for (const [k, t] of [['avant', 'Tours des attaquants avant la pose'], ['apres', 'Tours des défenseurs après la pose']]) {
      const l = el('label'), i = el('input');
      Object.assign(i, { type: 'number', min: 1, max: 99, value: choix[k] });
      i.onchange = () => { const v = modePartie({ mode: 'tours', [k]: i.value }); choix[k] = v[k]; i.value = choix[k]; appliquer(); maj(); };
      l.append(el('span', t), i);
      details.append(l);
    }
    box.append(ligne, texte, details);
    maj();
    return box;
  }
  const menuAvant = menu;
  menu = function () {
    menuAvant.apply(this, arguments);
    const cover = document.querySelector('.cover');
    if (!cover || cover.querySelector('.modeChoix')) return;
    const jouer = [...cover.querySelectorAll('button')].find(b => /^Jouer contre/.test(b.textContent));
    const ancre = jouer?.previousElementSibling?.tagName === 'LABEL' ? jouer.previousElementSibling : jouer;
    if (ancre) cover.insertBefore(blocMode(), ancre); else cover.append(blocMode());
    const salon = document.getElementById('onlineStatus');
    if (salon) salon.before(el('p', 'Le mode de jeu choisi plus bas s’applique aussi au salon que tu crées.', 'muted'));
  };

  // ----- en jeu : le compteur remplace le chronomètre -----
  let derniere = '', poseDepuis = 0;
  function couleur(n, max) {
    const seuil = x => Math.round((max * x) / 40);
    return n <= seuil(5) ? 'rouge' : n <= seuil(10) ? 'orange' : n <= seuil(20) ? 'jaune' : 'vert';
  }
  function compteur() {
    const c = document.getElementById('clock');
    if (!c || !s || s.mode !== 'tours' || s.stage !== 'play') return;
    const apresPose = !!s.bomb, max = s.toursMax[apresPose ? 'apres' : 'avant'], n = s.tours, press = toursPression();
    const role = press === s.attack ? 'att' : 'def';
    const box = el('div', '', 'toursCompteur ' + couleur(n, max));
    if (n <= Math.round((max * 5) / 40)) box.classList.add('pulse');
    const phase = s.round + ':' + apresPose;
    if (apresPose && derniere && derniere !== phase && derniere.startsWith(s.round + ':')) poseDepuis = Date.now();
    derniere = phase;
    const ecoule = Date.now() - poseDepuis;
    if (apresPose && ecoule < 1300) { box.classList.add('pose'); box.style.animationDelay = -ecoule + 'ms'; } // l'animation continue malgré les rafraîchissements
    const barre = el('div', '', 'tcBarre'), b = el('b');
    b.style.width = Math.max(0, Math.min(100, (100 * n) / max)) + '%';
    barre.append(b);
    const pression = el('div', '', 'tcPression');
    pression.append(document.createTextNode('Sous pression : '), el('b', `${names[press]} (${role === 'att' ? 'attaque' : 'défense'})`, role),
      document.createTextNode(apresPose ? ' doit désamorcer' : ' doit poser la bombe'));
    box.append(el('div', apresPose ? 'EXPLOSION' : 'POSE DE LA BOMBE', 'tcTitre'), el('div', String(n), 'tcNombre'),
      el('div', n > 1 ? 'TOURS RESTANTS' : 'TOUR RESTANT', 'tcUnite'), barre, pression);
    box.id = 'clock';
    c.replaceWith(box);
    const t = document.getElementById('turnclock');
    if (t) {
      t.className = 'tcTour' + (s.turn === press ? ' compte' : '');
      t.textContent = s.turn === press ? `Ce tour de ${names[s.turn]} fait baisser le compteur à la fin` : `Le tour de ${names[s.turn]} ne fait pas baisser le compteur`;
    }
  }
  const renderAvant = render;
  render = function () {
    const r = renderAvant.apply(this, arguments);
    try { compteur(); } catch (e) { console.error(e); }
    return r;
  };
})();
