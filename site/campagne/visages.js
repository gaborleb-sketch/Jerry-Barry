// CAMPAGNE — visages et implants visibles, dessinés par calques sur le personnage commun (public/stick.js).
// La tête garde la couleur du camp : on reconnaît toujours Jerry et Barry. Sans `look`, rien ne change.
// Repère du personnage : tête centrée en (50, 21), rayon 13,5, tournée vers la droite.
const Visages = (() => {
  const noir = '#091822',
    acier = '#a9bdca',
    lueur = '#71efe0';
  const plein = (d, c, w = 1.8) => `<path d="${d}" fill="${c}" stroke="${noir}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`,
    trait = (d, c = noir, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // derrière la tête
  const DERRIERE = {
    long: c => plein('M38 14Q32 26 35 38L46 39Q44 28 46 20Z', c),
    queue: c => plein('M38 14Q26 13 25 24Q25 32 30 35Q30 25 40 21Z', c),
    boucles: c => [[37, 15], [35, 21], [37, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${c}" stroke="${noir}" stroke-width="1.6"/>`).join('')
  };
  const CHEVEUX = {
    chauve: () => trait('M44 11q3-2.4 7-2', '#fff', 1.8),
    ras: c => `<path d="M36.8 19A13.5 13.5 0 0 1 62 14.8Q50 11.5 36.8 19Z" fill="${c}" opacity=".85"/>`,
    court: c => plein('M36.5 22Q34 7 50 6.500Q63 6.500 64 16Q56 12 48 13.500Q42 15 41 22Z', c),
    brosse: c => plein('M37 18L38 4L43 7L47 2L51 6L56 2L59 7L64 5L63 15Q50 10 37 18Z', c),
    raie: c => plein('M36.500 23Q34 6 51 6.500Q66 7 64.500 18Q60 12 48 10.500Q41 13 41 23Z', c),
    long: c => plein('M36 23Q33 6 50 6Q64 6 64.500 17Q55 13 47 13Q42 17 41.500 24Z', c),
    crete: c => plein('M42 9L44-3L49 3L54-4L57 4L62 1L61 11Q51 6 42 9Z', c),
    iroquois: c => plein('M34 20L28 12L35 10L33 2L42 5L44-3L51 3L58-1L58 9Q42 7 40 20Z', c),
    couronne: c => plein('M36.700 24Q35 15 38 13Q42 15 41.500 24Z', c),
    queue: c => plein('M36.500 21Q35 7 50 6.500Q63 7 63.500 15Q52 10 41 18Z', c),
    bol: c => plein('M35.500 22Q33 5 50 5Q67 5 64.500 17Q50 14.500 35.500 22Z', c),
    boucles: c => [[41, 11], [47, 7.5], [54, 7], [60, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${c}" stroke="${noir}" stroke-width="1.600"/>`).join(''),
    banane: c => plein('M37 20Q34 8 46 7Q50 0 62 1Q71 3 67 11Q59 8 53 12Q43 12 41 20Z', c),
    meche: c => plein('M36.500 22Q34 7 50 6.500Q64 6.500 65 13L57 19L56 13Q46 13 41 22Z', c)
  };
  const MOUSTACHE = {
    fine: c => trait('M50 26.300Q55 24.300 56 25.500Q57 24.300 62 26.300', c, 2.2),
    epaisse: c => plein('M48 28.500Q50 23 56 24.500Q62 23 64 28.500Q59 27.500 56 28Q53 27.500 48 28.500Z', c),
    guidon: c => plein('M44.500 23.500Q46 28.500 52 26Q56 24 56 25Q56 24 60 26Q66 28.500 67.500 23.500Q68.500 31 60.500 30.500Q57 30 56 28Q55 30 51.500 30.500Q43.500 31 44.500 23.500Z', c, 1.500),
    crayon: c => trait('M52 25.600h3m2 0h3', c, 1.6),
    morse: c => plein('M48 24.500Q56 21.500 64 24.500L63 34Q60 31 56 28Q52 31 49 34Z', c),
    chevron: c => plein('M49 27.500L56 23.500L63 27.500L62 29L56 27L50 29Z', c, 1.5),
    brosse: c => plein('M52.500 24.300h7v3.800h-7Z', c, 1.5)
  };
  const BARBE = {
    bouc: c => plein('M53 31Q57 30 60 31L57.500 38Z', c),
    courte: c => plein('M40 25Q45 30 50 30Q56 33 63.500 26Q64 36 54 37Q43 37 40 25Z', c),
    longue: c => plein('M39.500 24Q45 30 50 30Q57 32 63.800 25Q66 42 55 50Q42 44 39.500 24Z', c),
    favoris: c => plein('M39.500 19L43.500 19L45.500 28L42 30Q39 26 39.500 19Z', c),
    collier: c => plein('M37.500 24Q41 35 51 35Q61 35 63.500 26Q60 31 51 31Q43 30 41 23Z', c),
    troisJours: c => [[46, 29], [49, 31.5], [53, 32.5], [57, 32], [60, 30], [44, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="${c}"/>`).join(''),
    tresse: c => plein('M51 31Q56 29 61 31L59 35L60.500 39L58 42L59 46L55.500 50L53.500 46L55 42L52.500 39L54 35Z', c)
  };
  const SOURCILS = {
    normaux: c => trait('M49 15.500h4.500m4 0h4.500', c, 2),
    epais: c => trait('M48.500 15h5m3.500 0h5', c, 3.4),
    fronces: c => trait('M48.500 14l5 2.200m4 0l5-2.200', c, 2.4),
    hauts: c => trait('M48.500 13.500q2.500-2 5 0m4 0q2.500-2 5 0', c, 1.900),
    mono: c => trait('M48.500 15.200Q55.500 14 62.500 15.200', c, 2.8)
  };
  const oeil = x => `<ellipse cx="${x}" cy="19.500" rx="2.300" ry="2.700" fill="#fff" stroke="${noir}" stroke-width=".9"/><circle cx="${x + 0.6}" cy="19.700" r="1.300" fill="${noir}"/>`;
  const YEUX = {
    points: () => `<circle cx="51.500" cy="19.500" r="1.800" fill="${noir}"/><circle cx="60" cy="19.500" r="1.800" fill="${noir}"/>`,
    plisses: () => trait('M49 19.500h5m3.500 0h5', noir, 2.200),
    ronds: () => oeil(51.5) + oeil(60),
    cernes: () => oeil(51.5) + oeil(60) + trait('M49.500 23.300q2 1 4 0m4.500 0q2 1 4 0', noir, 1),
    clin: () => oeil(51.5) + trait('M57.500 20q2.500-2 5 0', noir, 2)
  };
  const BOUCHE = {
    neutre: () => trait('M53 29h6', noir, 1.900), sourire: () => trait('M52 28.300q4 3.600 8 0', noir, 1.900), rictus: () => trait('M53 29.500q4 .5 6.500-2', noir, 1.900),
    moue: () => trait('M53 30q3.500-3 7 0', noir, 1.900), serre: () => plein('M52.500 27.800h7v2.800h-7Z', '#fff', 1.2) + trait('M55 27.800v2.800m2.300-2.800v2.800', noir, 0.8)
  };
  const LUNETTES = {
    rondes: () => `<g fill="#e8f6ff66" stroke="${noir}" stroke-width="1.700"><circle cx="51.300" cy="19.500" r="4"/><circle cx="60.300" cy="19.500" r="4"/></g>` + trait('M47 19L38 17.500', noir, 1.500),
    carrees: () => `<g fill="#e8f6ff55" stroke="${noir}" stroke-width="2"><rect x="46.800" y="16" width="7.600" height="7" rx="1"/><rect x="56.600" y="16" width="7.600" height="7" rx="1"/></g>` + trait('M54.400 18.500h2.200M46.800 18.500L38 17', noir, 1.800),
    aviateur: () => plein('M46.500 16.500h8q.5 7-3.500 7t-4.500-7Zm10 0h8q0 7-4 7t-4-7Z', '#1d2b33', 1.500) + trait('M46.500 16.500L38 15.500M49 18.500l2-1m8 1l2-1', '#e9c46a', 1.200),
    monocle: () => `<circle cx="60.300" cy="19.500" r="4.200" fill="#e8f6ff66" stroke="#e0b04a" stroke-width="1.700"/>` + trait('M62 23.500Q65 31 61 37', '#e0b04a', 1)
  };
  const MARQUE = {
    cicatriceJoue: () => trait('M46 24l4 5M46.500 27.500l2.500-2', '#fff', 1.300), cicatriceOeil: () => trait('M62.500 12.500L59 26', '#fff', 1.400),
    pansement: () => `<g transform="rotate(-22 47 26)"><rect x="43" y="24" width="8" height="3.600" rx="1.500" fill="#f0c9a0" stroke="${noir}" stroke-width=".9"/></g>`,
    grain: () => `<circle cx="62" cy="25.500" r="1.100" fill="${noir}"/>`, rougeur: () => `<ellipse cx="48" cy="24.500" rx="2.600" ry="1.600" fill="#fff" opacity=".45"/>`,
    dentOr: () => `<rect x="55.500" y="28" width="2.400" height="2.600" fill="#ffc53d" stroke="${noir}" stroke-width=".7"/>`
  };
  // implants posés : { place: id } (fiche du QG) ou liste d'identifiants (combat)
  function places(v) {
    const p = new Set();
    if (v.implants) for (const [k, id] of Object.entries(v.implants)) id && p.add(k);
    let bras = 0;
    for (const id of v.rpg?.i || []) {
      const ou = IMPLANTS[id]?.place;
      if (ou) p.add(ou === 'bras' ? (bras++ ? 'brasG' : 'brasD') : ou);
    }
    return p;
  }
  function tete(v, couleur) {
    const l = v.look,
      p = places(v),
      c = l.poil,
      f = (t, k, ...a) => t[k]?.(...a) || '';
    return (
      f(DERRIERE, l.cheveux, c) +
      `<circle cx="50" cy="21" r="13.500" fill="${couleur}" stroke="${noir}" stroke-width="2.500"/>` +
      f(MARQUE, l.marque) +
      f(BARBE, l.barbe, c) +
      f(BOUCHE, l.bouche) +
      f(YEUX, l.yeux) +
      f(SOURCILS, l.sourcils, c) +
      f(CHEVEUX, l.cheveux, c) +
      f(MOUSTACHE, l.moustache, c) +
      f(LUNETTES, l.lunettes) +
      (p.has('yeux') ? `<circle cx="60.300" cy="19.500" r="4.300" fill="${acier}" stroke="${noir}" stroke-width="1.500"/><circle cx="60.800" cy="19.500" r="2.200" fill="#ff4a3d"/>` : '') +
      (p.has('cerveau') ? plein('M37.500 15L45 12.500L47 18L39 21Z', acier, 1.500) + `<circle cx="42" cy="16.800" r="1.500" fill="${lueur}"/>` : '')
    );
  }
  const torse = v => {
    const p = places(v);
    return (p.has('coeur') ? `<circle cx="50" cy="42" r="4" fill="${noir}"/><circle cx="50" cy="42" r="2.600" fill="${lueur}"/>` : '') +
      (p.has('torse') ? plein('M45.500 48h9v9h-9Z', acier, 1.500) + trait('M47.500 51h5m-5 3h5', noir, 1) : '') +
      (p.has('nerfs') ? trait('M44 34v24', lueur, 1.500) : '');
  };
  const MEMBRES = { legL: 'jambes', legR: 'jambes', armL: 'brasD', armR: 'brasG' }; // de profil, le bras droit est devant
  const membre = (v, cls) => (places(v).has(MEMBRES[cls]) ? (cls.endsWith('R') ? '#7d929f' : acier) : null);
  return { tete, torse, membre, places };
})();
