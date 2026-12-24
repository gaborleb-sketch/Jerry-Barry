// Interface de l'escarmouche (contre Barry, à deux, en ligne, spectateur). La campagne garde la sienne.
// Ce fichier n'affiche que l'état du jeu : les règles restent dans regles/regles.js et les boutons d'action
// sont ceux que le jeu fournit, seulement rangés et renommés.
// Principe : l'écran prend la couleur du camp qui joue. Jaune = le geste attendu, noir = ce qui est choisi, blanc = possible.
const Duel = (() => {
  const COEUR = 'M16 28 4 16C-3 6 10 0 16 9C22 0 35 6 28 16Z';
  const FOND = { J: '#1567a5', B: '#b02b2b', neutre: '#cfd2ca' };
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  function n(sel, ...enfants) {
    const [balise, ...classes] = sel.split('.');
    const e = el(balise, '', classes.join(' '));
    e.append(...enfants.flat().filter(x => x !== null && x !== undefined && x !== false && x !== ''));
    return e;
  }
  function trace(vue, d) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    g.setAttribute('viewBox', vue);
    g.setAttribute('aria-hidden', 'true');
    g.innerHTML = d;
    return g;
  }
  // bouton « nom + précision »
  function bouton(nom, precision, f, inactif = false, classe = '') {
    const b = btn('', f, inactif, classe);
    b.append(n('b', nom), precision ? n('small', precision) : '');
    return b;
  }
  // choix unique parmi quelques valeurs
  function choix(nom, valeurs, actuel, f) {
    const g = n('div.segs');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', nom);
    for (const [cle, titre, detail] of valeurs) {
      const b = bouton(titre, detail, () => {
        for (const x of g.children) x.setAttribute('aria-pressed', String(x === b));
        f(cle);
      });
      b.setAttribute('aria-pressed', String(cle === actuel));
      g.append(b);
    }
    return g;
  }
  function vie(v) {
    const e = n('span.vie');
    if (!(v.hp > 0)) return e;
    for (let i = 0; i < pvMax(v); i++) {
      const c = trace('0 0 32 30', `<path d="${COEUR}"/>`);
      if (i >= v.hp - (v.dopeHp || 0)) c.classList.add('vide');
      e.append(c);
    }
    for (let i = 0; i < (v.dopeHp || 0); i++) {
      const c = trace('0 0 32 30', `<path d="${COEUR}"/>`);
      c.classList.add('bonus');
      e.append(c);
    }
    for (let i = 0; i < v.armor; i++) e.append(objetIcon('Légère'));
    e.title = pluriel(v.hp, 'point') + ' de vie' + (v.armor ? `, armure ${v.armor}` : '');
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', e.title);
    return e;
  }
  const court = v => (v.dog ? 'C' + v.id.slice(-1) : v.id); // comme sur le plateau
  const arme = v => (v.dope > 0 ? 'Poings' : v.dog ? 'Chien de ' + v.id.split('c')[0] : v.w === 'Double' ? 'Double pistolet' : v.w);
  function objets(v, noms = false) {
    return v.inv.map(k => {
      const e = n('span.objet' + (['Bombe', 'Kit'].includes(k) ? '.objectif' : ''), Equipment.has(k) ? objetIcon(k) : W[k] ? svgIcon(k) : '', noms || !(Equipment.has(k) || W[k]) ? nomObjet(k) : '');
      e.title = nomObjet(k);
      if (!noms) e.setAttribute('aria-label', nomObjet(k));
      return e;
    });
  }
  // Le numéro reste visible partout : c'est lui qu'on lit sur le plateau.
  function agent(v) {
    const mort = !alive(v);
    return [
      Stick.create({ ...v, watch: null, inv: v.inv || [] }, false),
      n('b', court(v)),
      n('span.arme', mort ? 'Éliminé' : arme(v)),
      mort ? '' : vie(v),
      mort ? '' : n('span.sac', objets(v))
    ];
  }

  // le moteur écrit « Jerry gagnent » : ici, un camp est un personnage
  const recit = texte => texte.replace(/(Jerry|Barry) (commenc|attaqu|gagn|abandonn)ent/g, '$1 $2e').replace(/\bRound (\d)/g, 'Manche $1');

  // ---------- fenêtres ----------
  function fenetre(titre, ...corps) {
    const d = n('dialog.fenetre', n('h2', titre), ...corps);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => e.target === d && d.close());
    document.body.append(d);
    d.showModal();
    return d;
  }
  function demander(titre, texte, action, f) {
    const d = fenetre(titre, n('p', texte));
    d.append(n('div.reponses', btn('Annuler', () => d.close()), btn(action, () => { d.close(); f(); }, false, 'primary')));
  }
  function regles() {
    const partie = (titre, ...lignes) => [n('h3', titre), n('ul', lignes.map(x => n('li', x)))];
    const d = fenetre(
      'Règles',
      ...partie('Gagner la manche',
        'L’attaque pose la bombe en A ou en B, puis la protège jusqu’à l’explosion.',
        'La défense l’en empêche, ou désamorce la bombe avec un kit.',
        'Éliminer tout le camp adverse fait aussi gagner la manche.',
        'Se rendre : tu perds la manche tout de suite, tes agents en vie gardent leur équipement.'),
      ...partie('Ton tour',
        'Ton camp a 2 actions. Tu peux les donner au même agent ou à deux agents.',
        'Tu ne peux pas passer tant qu’un agent peut se déplacer.',
        'On se déplace en ligne droite, pas en diagonale. On tire dans 8 directions.',
        'Poser ou désamorcer coûte 2 actions, sur le site ou sur la bombe.',
        'Tes alliés ne gênent pas tes tirs. Un ennemi arrête la balle.'),
      ...partie('La bombe et le kit',
        'Seule l’attaque ramasse la bombe. Seule la défense ramasse le kit.',
        'Un kit tombé reste au sol. On ne peut pas désamorcer dans le feu.'),
      ...partie('Surveillance',
        'L’agent tire tout seul si un ennemi traverse la ligne choisie pendant le tour adverse.',
        'Elle dure jusqu’au tir ou jusqu’à la prochaine action de l’agent.',
        'Impossible dans une direction où un ennemi peut déjà être touché.'),
      ...partie('Grenades et feu',
        'Elles se lancent à 4 cases, en losange.',
        'Fumigène et Molotov durent 2 tours adverses. Le Molotov couvre 4 cases : la case visée, celle de droite, celle du dessous et la diagonale.',
        'Flashbang : l’agent aveuglé ne tire plus pendant 2 de ses tours. Le couteau et les chiens marchent encore.'),
      ...partie('Armes à part',
        'AWP : ne tire pas si un ennemi est collé à elle.',
        'Bouclier : bloque tous les dégâts venant des 3 directions protégées, mais pas le feu ni une grenade sous ses pieds ou derrière lui.',
        'Nonos : amène 3 chiens. Ils utilisent les actions du camp, et en tuer un ne rapporte rien.',
        'Minigun : 1, puis 2, puis 3 dégâts. Il repart à 1 à la manche suivante.',
        'Double pistolet : 2 dégâts en surveillance.',
        'Lance-flammes : son feu ignore l’armure et reste 2 tours adverses.'),
      ...partie('Le temps',
        'Chronomètre : il ne baisse que pendant les tours du camp qui doit poser ou désamorcer.',
        'Compteur de tours : il baisse à la fin des tours de ce camp. Le temps de réflexion ne compte pas.')
    );
    d.append(n('div.reponses', btn('Fermer', () => d.close(), false, 'primary')));
  }
  function menuPartie() {
    const d = fenetre('Menu');
    const aller = f => () => { d.close(); f(); };
    d.append(
      n('div.menuLiens',
        btn('Reprendre la partie', () => d.close(), false, 'primary'),
        btn('Règles', aller(regles)),
        btn('Nouveautés', aller(() => $('notesJB').showModal())),
        net ? '' : btn('Regarder une partie enregistrée', aller(() => $('replayOpen').onclick()))),
      n('h3', 'Vitesse des effets'),
      choix('Vitesse des effets', [['0.5', 'Lente'], ['1', 'Normale'], ['2', 'Rapide']], $('fxRate').value, k => ($('fxRate').value = k)),
      btn(net ? 'Quitter le salon' : 'Quitter la partie', aller(quitter), moving, 'discret')
    );
  }
  function quitter() {
    if (net) return demander('Quitter le salon ?', 'Tu pourras y revenir depuis ce navigateur.', 'Quitter le salon', leaveNet);
    if (['matchEnd', 'menu'].includes(s?.stage)) return menu();
    demander('Quitter la partie ?', 'Elle reste enregistrée. Tu pourras la reprendre depuis le menu.', 'Quitter la partie', menu);
  }

  // ---------- barre commune : score, manche, menu ----------
  function barre(app) {
    app.querySelector('.topmsg')?.remove();
    const score = n('div.score', n('b.J', 'Jerry ' + s.score.J), n('b.B', s.score.B + ' Barry'));
    score.append(n('small', `Manche ${s.round}, ${names[s.attack]} attaque`));
    const b = n('div.barre', btn('Menu', menuPartie, !!replayData, 'discret'), score);
    if (s.stage === 'play' && !net && !replayData) b.append(btn(paused ? 'Reprendre' : 'Pause', () => $('pause').onclick(), moving, paused ? 'primary' : 'discret'));
    app.prepend(b);
    return b;
  }

  // ---------- menu de l'escarmouche ----------
  const ADVERSAIRE = 'jb-duel-adversaire';
  function rang(t, armes) {
    return n('div.rang' + t, armes.map((w, i) => Stick.create({ id: t + (i + 1), t, dog: false, hp: 2, armor: 0, w, inv: [], dope: 0, watch: null }, false)));
  }
  function menuDuel(app) {
    const couverture = app.querySelector('.cover');
    if (!couverture || app.querySelector('.menuDuel')) return;
    const boutons = [...app.querySelectorAll('button')],
      trouver = debut => boutons.find(b => b.textContent.startsWith(debut));
    const barry = trouver('Jouer contre Barry'), deux = trouver('Deux joueurs'), reprise = trouver('Reprendre la partie'),
      creer = trouver('Créer un salon'), rejoindre = trouver('Rejoindre'), salon = trouver('Reprendre le salon'),
      niveau = couverture.querySelector('.aiDifficulty select'), etatIA = couverture.querySelector('[role=status]'),
      modeJeu = couverture.querySelector('.modeChoix'), code = app.querySelector('.netBox input'), etatNet = $('onlineStatus'),
      version = app.querySelector('.versionBar'), retour = app.querySelector('.retourAccueil') || trouver('← Menu principal'), plan = couverture.querySelector('.menuMap');

    barry.className = deux.className = creer.className = 'primary lancer';
    deux.textContent = 'Jouer à deux';
    retour.textContent = 'Retour';
    code.placeholder = 'Code reçu';
    code.setAttribute('aria-label', 'Code du salon');

    const panneaux = {
      barry: n('div', choix('Niveau de Barry', [['omega', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']], niveau.value, k => (niveau.value = k))),
      deux: n('p', 'Vous jouez sur cet écran et vous vous le passez pour les achats et le placement.'),
      ligne: n('div', n('p', 'Crée un salon et envoie le lien à ton ami, ou entre le code que tu as reçu.'), n('div.rejoindre', code, rejoindre), salon ? n('div.rejoindre', salon) : '')
    };
    const lancer = { barry: [barry, etatIA], deux: [deux], ligne: [creer, etatNet] };
    const details = n('div.precision'), depart = n('div.lancement');
    let qui = 'barry';
    try { qui = localStorage.getItem(ADVERSAIRE) || qui; } catch {}
    if (!panneaux[qui]) qui = 'barry';
    if (code.value) qui = 'ligne';
    const montrer = k => {
      details.replaceChildren(panneaux[k]);
      depart.replaceChildren(...lancer[k]);
    };
    montrer(qui);
    code.addEventListener('keydown', e => e.key === 'Enter' && rejoindre.click());

    let suite = '';
    if (reprise) {
      let etat = null;
      try { etat = JSON.parse(localStorage.getItem('jb-online-local-balance-01')); } catch {}
      reprise.textContent = 'Reprendre';
      reprise.className = 'primary';
      suite = n('div.cloture', n('p', n('b', 'Partie en cours'), etat?.score ? ` Manche ${etat.round}, Jerry ${etat.score.J}, Barry ${etat.score.B}.` : ''), reprise);
    }
    const bandeau = n('div.bandeau',
      n('div.camp.campB', rang('B', ['Pistolet', 'Bouclier', 'Flammes', 'AWP', 'Pompe'])),
      n('div.camp.campJ', rang('J', ['AWP', 'Minigun', 'Pistolet', 'Roquettes', 'Assaut'])),
      n('h1', 'Escarmouche'),
      n('nav', retour, btn('Règles', regles, false, 'discret'), btn('Nouveautés', () => $('notesJB').showModal(), false, 'discret'), btn('Spectateur', () => $('replayOpen').onclick(), false, 'discret')));
    retour.className = 'discret';
    app.replaceChildren(n('div.menuDuel',
      bandeau,
      n('div.prepa',
        n('div.reglages', suite,
          n('section', n('h2', 'Contre qui ?'), choix('Adversaire', [['barry', 'Barry'], ['deux', 'Un ami, ici'], ['ligne', 'Un ami, en ligne']], qui, k => {
            try { localStorage.setItem(ADVERSAIRE, k); } catch {}
            montrer(k);
          }), details),
          modeJeu, depart),
        n('figure', plan, n('figcaption', n('b', 'Hangar 17'), ' Deux sites où poser la bombe, et une mallette de 500 € au milieu.'))),
      version));
  }

  // ---------- passage d'écran, attente en ligne ----------
  function equipeDebout(t) {
    return n('div.debout', humans(t).filter(alive).map(v => Stick.create({ ...v, watch: null }, false)));
  }
  function relais(app) {
    const t = s.shopTeam;
    app.append(n('div.affiche', n('h1', `Passe l’écran à ${names[t]}`), n('p', `${names[enemy(t)]}, on ne regarde pas : ${s.nextStage === 'shop' ? 'ce sont ses achats' : 'il place ses agents'}.`), equipeDebout(t),
      btn(`C’est moi, ${names[t]}`, () => {
        s.stage = s.nextStage;
        selected = humans(t)[0].id;
        render();
      }, false, 'primary lancer')));
  }
  function attente(app) {
    const seul = !net.joined, autre = names[enemy(net.team)];
    app.append(n('div.affiche',
      n('h1', seul ? 'En attente de ton ami' : s.stage === 'shop' ? `${autre} fait ses achats` : `${autre} place ses agents`),
      seul ? n('div.code', net.code) : '',
      n('p', seul ? `Envoie-lui le lien ou ce code. Tu joues ${names[net.team]}.` : 'Tu ne vois rien de ce qu’il prépare. La partie reprend toute seule.'),
      seul ? '' : equipeDebout(net.team),
      btn('Copier le lien d’invitation', copyInvite, false, seul ? 'primary lancer' : 'discret'),
      n('p.netError', netError),
      seul ? btn('Quitter le salon', quitter, false, 'discret') : ''));
  }

  // ---------- boutique ----------
  const NOTES = {
    Assaut: 'Rafale : 2 actions', AWP: 'Un tir, une recharge', Roquettes: 'Un tir, une recharge', Minigun: 'Plus fort à chaque tir',
    Flammes: 'Laisse du feu', Bouclier: 'Bloque tout devant lui', Nonos: 'Amène 3 chiens', Double: '2 en surveillance'
  };
  function boutique(app) {
    const t = s.shopTeam, equipe = humans(t), u = equipe.find(v => v.id === selected) || equipe[0];
    selected = u.id;
    const rangee = n('div.casiers', equipe.map(v => {
      const b = btn('', () => { selected = v.id; render(); }, false, 'casier' + (v === u ? ' on' : ''));
      b.append(...agent(v).filter(Boolean));
      b.setAttribute('aria-pressed', String(v === u));
      return b;
    }));

    const liste = n('div.armes', n('div.colonnes', n('span', 'Arme'), n('span', 'Dégâts'), n('span', 'Portée'), n('span', 'Dépl.'), n('span', 'Prix')));
    for (const [k, w] of Object.entries(W)) {
      if (k === 'Chien') continue;
      const portee = u.w === k, b = btn('', () => shopBuy(u, k), portee || s.money[t] < w.p, portee ? 'porte' : '');
      if (k === 'Roquettes') b.title = 'Vise une case occupée par un adversaire';
      b.append(svgIcon(k), n('span.nom', n('b', k === 'Double' ? 'Double pistolet' : k), NOTES[k] ? n('small', NOTES[k]) : ''),
        n('span', k === 'Minigun' ? '1 à 3' : k === 'Assaut' ? '1 ou 3' : String(w.d)), n('span', String(w.r)), n('span', String(w.m)), n('b.prix', portee ? 'Porté' : w.p + ' €'));
      b.setAttribute('aria-label', `${k}, ${w.d} dégâts, portée ${w.r}, déplacement ${w.m}, ${w.p} €`);
      liste.append(b);
    }

    const cible = el('select');
    cible.setAttribute('aria-label', 'Agent avec qui échanger');
    for (const v of equipe.filter(v => v !== u)) {
      const o = el('option', v.id);
      o.value = v.id;
      cible.append(o);
    }
    const vers = () => unit(cible.value), places = free(u);
    const sac = n('div.sac', u.armor ? n('span.objet', objetIcon(u.armor > 1 ? 'Lourde' : 'Légère'), 'Armure ' + (u.armor > 1 ? 'lourde' : 'légère')) : '', objets(u, true),
      places > 0 ? n('span.libre', pluriel(places, 'place') + (places > 1 ? ' libres' : ' libre')) : '');
    const fiche = n('section.elu', n('h2', u.id), Stick.create({ ...u, watch: null }, false), n('b', arme(u)), sac,
      n('div.echange', n('label', 'Échanger avec ', cible), btn('Nos armes', () => transferShop(u, vers(), 'weapon')), btn('Nos armures', () => transferShop(u, vers(), 'armor')),
        u.inv.map((k, i) => btn('Donner : ' + nomObjet(k), () => transferShop(u, vers(), 'item', i)))));

    const materiel = n('section.materiel', n('h2', 'Matériel'));
    shopEquipment(materiel, u);
    const comptesRound = tiroir('comptes', 'Comptes de la manche');
    comptes(comptesRound);
    const p = n('div.shop',
      n('div.entete', n('h1', `${names[t]} s’équipe`), n('div.argent', s.money[t] + ' €')),
      rangee,
      n('div.rayons', fiche, n('section', n('h2', 'Armes'), liste), materiel),
      n('div.caisse',
        n('p.recu', 'Choisis un agent, puis ce que tu lui achètes.'),
        btn('Annuler mes achats', () => demander('Annuler tes achats ?', 'Tous les achats et échanges de cette manche sont annulés.', 'Tout annuler', () => (net ? sendNet({ op: 'shopReset' }) : shopReset(s.shopTeam))), !equipe.every(v => !!v.shopOrigin), 'discret'),
        btn('Valider les achats', nextShop, false, 'primary')),
      comptesRound);
    app.append(p);
  }

  // ---------- comptes de la manche ----------
  const LIGNES = [['start', 'Départ'], ['shop', 'Achats'], ['kills', 'Éliminations'], ['knife', 'Au couteau'], ['dogs', 'Chiens'], ['brief', 'Mallette'], ['result', 'Résultat de la manche'], ['insurance', 'Matériel perdu, remboursé à 50 %']];
  function comptes(parent) {
    const compte = ledger(), corps = n('tbody');
    for (const [k, nom] of LIGNES) {
      const [j, b] = teams.map(t => compte[t][k] || 0);
      if (!j && !b) continue;
      const val = x => n('td', !x ? '0 €' : (k === 'shop' ? '−' : k === 'start' ? '' : '+') + x + ' €');
      corps.append(n('tr', n('th', nom), val(j), val(b)));
    }
    parent.append(n('table.comptes', n('thead', n('tr', n('td'), n('th', names.J), n('th', names.B))), corps, n('tfoot', n('tr', n('th', 'En caisse'), teams.map(t => n('td', s.money[t] + ' €'))))),
      n('p.note', 'Une victoire rapporte 600 €, une défaite 750 €. Une élimination : 50 € à la première manche (150 € au couteau), puis 75 € (225 € au couteau). La mallette : 500 € pour 2 actions. Les survivants gardent leur équipement.'));
  }

  // ---------- fin de manche ----------
  function fin(app) {
    const p = n('div.resultCard'), match = s.stage === 'matchEnd';
    app.append(p);
    victory.show(p, s, !replayData || replayStepFX);
    p.append(btn(match ? 'Nouvelle partie' : 'Manche suivante', () => {
      if (net) return void sendNet({ op: 'next' });
      if (match) return menu();
      s.round++;
      prepareRound();
    }, false, 'primary lancer'));
    const compte = n('section', n('h2', 'Comptes de la manche'));
    comptes(compte);
    p.append(n('div.bilan', compte, n('section', n('h2', 'Ce qui s’est passé'), n('div.log', recit(s.logs.join('\n'))))));
  }

  // ---------- combat et placement ----------
  const ouverts = {};
  function tiroir(cle, titre) {
    const d = n('details.tiroir', n('summary', titre));
    d.open = !!ouverts[cle];
    d.addEventListener('toggle', () => (ouverts[cle] = d.open));
    return d;
  }
  // « Déplacer · 3 cases » et « Rafale (2) » deviennent un nom et une précision
  function etiqueter(b) {
    const texte = [...b.childNodes].filter(x => x.nodeType === 3).at(-1);
    if (!texte) return;
    const m = /^(.*?)(?: · (.+)| \((.+)\))$/.exec(texte.data) || [0, texte.data];
    let detail = m[2] || m[3] || '';
    if (/^\d$/.test(detail)) detail = pluriel(+detail, 'action');
    if (/ 1 cases$/.test(' ' + detail)) detail = '1 case';
    texte.replaceWith(n('b', m[1]), detail ? n('small', detail) : '');
  }
  function but(t) {
    const adv = names[enemy(t)];
    if (s.bomb) return t === s.attack ? `La bombe est posée : empêche ${adv} de la désamorcer.` : 'Désamorce la bombe avec un kit.';
    return t === s.attack ? 'Pose la bombe en A ou en B.' : `Empêche ${adv} de poser la bombe.`;
  }
  function ficheAgent(v) {
    const w = statsArme(v), svg = Stick.create({ ...v, watch: null }, false);
    const etats = [!v.loaded && 'Arme à recharger', v.w === 'Minigun' && !v.dog && `Prochain tir : ${Math.min(v.cad + 1, 3)} dégâts`, v.blind && `Aveuglé encore ${pluriel(v.blind, 'tour')}`].filter(Boolean);
    return n('div.portraitAgent', svg, n('h3', court(v), n('span', arme(v))), vie(v), n('p', `Portée ${w.r}, déplacement ${mobility(v)}`), n('div.sac', objets(v, true)), etats.length ? n('p.etat', etats.join('. ')) : '');
  }
  function equipe(t, boutons, unites, mienne) {
    const sec = n('section.bande.camp' + t + (mienne ? '.mienne' : ''), n('h2', names[t], n('small', s.money[t] + ' €')));
    const liste = n('div.membres');
    liste.style.setProperty('--n', Math.min(8, Math.max(5, unites.length)));
    boutons.forEach((b, i) => {
      const v = unites[i];
      if (!v) return;
      const joue = replayData?.frames[replayIndex]?.action?.id === v.id;
      b.className = 'membre' + (alive(v) ? '' : ' mort') + (b.classList.contains('picked') || b.classList.contains('on') || joue ? ' on' : '');
      b.disabled = !alive(v);
      b.replaceChildren(...agent(v).filter(Boolean));
      liste.append(b);
    });
    sec.append(liste);
    return sec;
  }
  function combat(app) {
    const plateau = app.querySelector('.layout');
    if (!plateau || plateau.dataset.duel) return;
    plateau.dataset.duel = '1';
    const jeu = s.stage === 'play', t = jeu ? s.turn : s.shopTeam, moi = net?.team || t,
      cote = plateau.querySelector('aside'), prendre = sel => cote.querySelector(sel);
    const tour = prendre('.turnPanel'), action = prendre('.actionPanel'), fin = prendre('.endTurn'), rendre = prendre('.surrender'),
      retour = prendre('.undoAction'), journal = prendre('.journalPanel .log'), legende = prendre('.compactLegend .legend'), triche = app.querySelector('.tricheBox'),
      salon = app.querySelector('.netBanner'), inventaire = app.querySelector('.inventory'), sol = inventaire?.querySelector('.floorList'), sousPied = prendre('.lootList')?.closest('.panel');

    // les deux camps
    const camps = n('div.camps');
    if (jeu && inventaire) {
      for (const c of teams)
        camps.append(equipe(c, [...inventaire.querySelectorAll(`.side${c}>button`)], s.units.filter(v => v.t === c && (!v.dog || alive(v))), c === moi));
      inventaire.remove();
    } else camps.append(equipe(moi, [...cote.querySelectorAll('.unitPanel button')], live(moi), true));
    plateau.before(camps);

    // qui joue, avec quoi, pour quoi faire
    const pense = jeu && !net && s.ai && t === 'B' && !replayData;
    const etat = n('section.tour', n('h1', pense ? 'Barry réfléchit' : net && t === net.team ? 'À toi de jouer' : jeu ? `${names[t]} joue` : `${names[t]} se place`));
    if (jeu) {
      const pas = tour.querySelector('.ap');
      pas.append(n('span', s.ap ? pluriel(s.ap, 'action') : 'Plus d’action'));
      etat.append(pas, n('p', but(t)));
      const c = $('clock'), tc = $('turnclock');
      if (c) etat.append(n('div.temps', c, tc));
      if (c?.classList.contains('toursCompteur')) {
        const presse = s.turn === toursPression();
        c.querySelectorAll('.tcTitre,.tcPression').forEach(x => x.remove());
        c.querySelector('.tcUnite').textContent = (s.tours > 1 ? 'tours' : 'tour') + (s.bomb ? ' pour désamorcer' : ' pour poser la bombe');
        tc.textContent = presse ? 'Un de moins à la fin de ce tour' : 'Il ne baisse pas ce tour-ci';
      }
      const marche = tour.querySelector('.walkCounter');
      if (marche) {
        marche.querySelector('strong').textContent = `${s.walk.id} se déplace`;
        marche.querySelector('span').textContent = `encore ${pluriel(s.walk.left, 'case')}`;
        marche.querySelector('.walkDots').remove();
        const b = marche.querySelector('button');
        if (b && (pense || (net && t !== net.team) || replayData)) b.remove();
        else if (b) { b.textContent = 'S’arrêter ici'; b.className = ''; }
        etat.append(marche);
      }
      if (paused && !net && !replayData) etat.append(n('p.etat', 'Partie en pause'));
    } else etat.append(n('p', `Touche un agent, puis une case verte. ${names[enemy(t)]} ne voit rien.`), n('p', but(t)));

    // l'agent choisi et ce qu'il peut faire
    const u = current(), choisi = n('section.elu');
    if (alive(u)) {
      const f = ficheAgent(u);
      f.id = 'unitLoadout';
      f.dataset.unitId = u.id;
      Stick.linkPortrait(app.querySelector(`.board .pawn[data-unit="${CSS.escape(u.id)}"] .actor`), f.querySelector('.actor'));
      choisi.append(f);
      const bouclier = action.querySelector('.shieldControl'), rangee = action.querySelector('.actions');
      if (bouclier && rangee) rangee.after(bouclier);
      const reste = [...action.children].filter(x => x.tagName !== 'STRONG').slice(2), aide = jeu && reste.at(-1)?.classList.contains('muted') ? reste.pop() : null;
      for (const x of reste) choisi.append(x);
      for (const b of choisi.querySelectorAll('.actions button')) etiqueter(b);
      if (aide && choisi.querySelector('.actions')) {
        aide.className = 'geste';
        if (mode === 'move') aide.textContent = canStartWalk(u) ? 'Touche une case vert vif. Orange : case surveillée.' : 'Cet agent ne peut plus se déplacer.';
        choisi.append(aide);
      }
    } else if (jeu && !pense && !replayData) choisi.append(n('p.geste', 'Touche un de tes agents.'));

    const suite = n('section.cloture');
    if (jeu) {
      fin.className = 'terminer' + (fin.disabled ? '' : ' primary');
      rendre.className = 'discret';
      rendre.onclick = () => demander('Se rendre ?', `${names[s.turn]} perd la manche tout de suite. Ses agents en vie gardent leur équipement.`, 'Se rendre', () => (net ? sendNet({ op: 'surrender' }) : abandon(s.turn)));
      suite.append(fin);
      if (retour) { retour.className = 'discret'; retour.textContent = 'Annuler l’action'; suite.append(retour); }
      suite.append(rendre);
    } else {
      const valider = tour.querySelector('button.primary');
      valider.textContent = 'Valider le placement';
      suite.append(valider);
    }

    const plus = n('section.tiroirs');
    const e = unit(inspected);
    if (jeu && alive(e) && e !== u) plus.append(n('h2', 'Adversaire observé'), ficheAgent(e));
    if (sousPied && !sol) plus.append(sousPied);
    if (sol) {
      sol.querySelector('h3').textContent = 'Au sol';
      plus.append(sol);
    }
    if (jeu) {
      const j = tiroir('journal', 'Journal'), c = tiroir('comptes', 'Comptes de la manche');
      journal.textContent = recit(journal.textContent);
      j.append(journal);
      comptes(c);
      plus.append(j, c);
    }
    if (legende) {
      const l = tiroir('legende', 'Couleurs du terrain');
      l.append(legende);
      plus.append(l);
    }
    if (triche) plus.append(triche);
    if (salon) {
      salon.querySelector('strong').textContent = `Salon ${net.code}`;
      plus.append(salon);
    }
    cote.className = 'commande';
    cote.replaceChildren(etat, choisi, suite, plus);
  }

  // ---------- couleur de l'écran ----------
  let campAvant = null, ecranAvant = '';
  function peindre(camp) {
    const fond = FOND[camp] || FOND.neutre;
    if (campAvant && campAvant !== camp && FOND[campAvant] && camp && !calme.matches) {
      const v = n('div.balayage');
      v.style.background = FOND[campAvant];
      document.body.append(v);
      v.animate([{ clipPath: 'polygon(0 0,125% 0,100% 100%,0 100%)' }, { clipPath: 'polygon(0 0,0 0,-25% 100%,0 100%)' }], { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => v.remove();
    }
    campAvant = camp;
    document.body.dataset.camp = camp || '';
    document.querySelector('meta[name=theme-color]').content = fond;
  }

  function brancher() {
    document.body.append($('notesJB'));
    $('rules').onclick = regles;
    const dessiner = render, ouvrirMenu = menu;
    render = function () {
      if (aiSimulating) return dessiner.apply(this, arguments);
      const app = $('app'), duel = !!s && !s.mission, haut = app.querySelector('.commande')?.scrollTop || 0;
      document.body.classList.toggle('duel', duel);
      const r = dessiner.apply(this, arguments);
      if (!duel || !s || s.stage === 'menu' || !app.firstChild) return r;
      peindre(net && !net.joined ? net.team : s.stage === 'play' ? s.turn : ['roundEnd', 'matchEnd'].includes(s.stage) ? s.roundWinner : net ? net.team : s.shopTeam);
      combat(app);
      const triche = app.querySelector('.tricheBox:not(.tiroir)');
      if (triche) {
        triche.classList.add('tiroir');
        triche.querySelector('summary').textContent = 'Triche, pour tester à deux';
        app.querySelector('.shop')?.append(triche);
      }
      if (!app.querySelector('.barre')) barre(app);
      const salon = app.querySelector(':scope > .netBanner');
      if (salon) {
        salon.querySelector('strong').textContent = `Salon ${net.code}`;
        if (!salon.querySelector('.netError')) app.append(salon);
      }
      const ecran = s.stage + (s.stage === 'play' ? '' : s.shopTeam);
      if (ecran !== ecranAvant) scrollTo(0, 0);
      ecranAvant = ecran;
      const cote = app.querySelector('.commande');
      if (cote) cote.scrollTop = haut;
      return r;
    };
    menu = function () {
      document.body.classList.add('duel');
      const r = ouvrirMenu.apply(this, arguments);
      peindre(null);
      ecranAvant = '';
      menuDuel($('app'));
      return r;
    };
  }
  return { brancher, boutique, relais, attente, fin, comptes, regles };
})();
