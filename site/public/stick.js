// RELIEFS : la porte d'entrée des dessins en relief pour toute la page (portraits.js et scenes.js sont des modules, chargés
// après les scripts ordinaires). Un dessin demandé trop tôt est un canevas vide, rempli dès que le module est prêt.
// Sans WebGL 2, avec le réglage « à plat » ou si le module ne se charge pas, l'ancien dessin prend sa place.
const Reliefs = (() => {
  const reglage = () => { try { return localStorage.getItem("jb-relief"); } catch { return null; } };
  const possible = "WebGL2RenderingContext" in window;
  let plat = !possible || reglage() === "plat",
    portraits = null,
    scenes = null;
  const attente = new Set();
  const actif = () => !plat && window.Relief?.actif !== false;
  const module = plat ? null : import("/relief/portraits.js").then((m) => {
    portraits = m;
    for (const c of attente) m.suivre(c, c.demande);
    attente.clear();
    return m;
  });
  module?.catch(basculer);
  // la vue en relief n'a pas pu démarrer : retour au dessin à plat, partout
  function basculer() {
    if (plat) return;
    plat = true;
    for (const c of document.querySelectorAll("canvas.actor,canvas.objetIcon,canvas.armeIcon")) c.secours && c.replaceWith(c.secours());
    attente.clear();
    if (typeof s !== "undefined" && s && document.body.classList.contains("duel")) render();
  }
  addEventListener("load", () => setTimeout(() => window.Relief?.actif === false && basculer()));
  function canevas(classe, demande, secours) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    c.className = classe;
    c.demande = demande;
    c.secours = secours;
    portraits ? portraits.suivre(c, demande) : attente.add(c);
    return c;
  }
  // v : l'agent tel que le jeu le connaît ; options : { cadrage, geste, u, vivant }
  function perso(v, options, secours) {
    const c = canevas("actor", { v: { ...v, inv: [...(v.inv || [])] }, cadrage: "corps", ...options }, secours);
    c.setAttribute("aria-hidden", "true");
    c.dataset.equip = v.dog ? "Chien" : v.w;
    // l'histoire demande un visage de près en changeant le cadre du dessin : ici, c'est le cadrage qui change
    const poser = c.setAttribute;
    c.setAttribute = function (k, x) {
      if (k === "viewBox") return changer(c, { cadrage: "tete" });
      poser.call(this, k, x);
    };
    return c;
  }
  function changer(c, plus) {
    c.demande = { ...c.demande, ...plus, cle: null };
    if (portraits) portraits.suivre(c, c.demande);
  }
  function objet(nom, secours, classe = "objetIcon") {
    const c = canevas(classe, { nom }, secours);
    c.setAttribute("aria-label", nomObjet(nom));
    return c;
  }
  // joue un geste une fois, puis retour au repos ; rend une promesse
  const jouer = (c, geste, o = {}) => module?.then((m) => m.jouer(c, geste, o));
  // une petite scène vivante (scenes.js). Rend un canevas ; `c.scene` est posé quand elle est prête
  let derniere = null;
  function scene(nom, options = {}) {
    // la page se redessine à chaque action : une scène identique encore affichée continue, au lieu de repartir du début
    const cle = nom + JSON.stringify({ ...options, joue: 0 });
    if (derniere?.cle === cle && derniere.scene && !derniere.scene.finie && nom !== "accueil") return derniere;
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    c.className = "scene3d scene-" + nom;
    c.setAttribute("aria-hidden", "true");
    c.prete = (scenes ||= import("/relief/scenes.js")).then((m) => (c.scene = m.creer(c, nom, options)));
    c.prete.catch((e) => { console.error("Scène en relief", e); c.remove(); });
    c.cle = cle;
    return (derniere = c);
  }
  return { actif, possible, perso, objet, changer, jouer, scene, pret: () => plat || (!!portraits && portraits.pret()) };
})();

// Articulated tokens shared by the board and the animation viewer.
// Dimensions are in local SVG units. No simulation or game timers here.
const Stick = (() => {
  const ns = "http://www.w3.org/2000/svg",
    dark = "#091822",
    ivory = "#fff2ce";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const sin = Math.sin,
    pi = Math.PI;
  const durations = {
    idle: 2000,
    select: 500,
    walk: 950,
    run: 690,
    shoot: 640,
    punch: 460,
    surge: 480,
    knife: 490,
    watch: 1000,
    throw: 720,
    hit: 460,
    break: 760,
    flash: 1260,
    pick: 720,
    plant: 1150,
    defuse: 1150,
    win: 1400,
    death: 1050,
    blast: 1050,
    burn: 1050,
  };
  // Chaque dessin est dans le même repère que le personnage. Les points des mains
  // suivent la transformation du dessin, y compris dans le portrait et en miroir.
  const steel="#94adc1", gold="#ffb747", navy="#34475f", mint="#71efe0";
  const paint=(d,c=steel,w=2.7)=>`<path d="${d}" fill="${c}" stroke="${dark}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const trim=(d,c=ivory,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const pistol=paint("M0 0H30V9H13L9 21H1L4 9H0Z",navy)
    +paint("M0 0H31V7H0Z",ivory,2)+trim("M6 3h7",gold,3);
  const toy=(x,y)=>`<g transform="translate(${x} ${y})">${pistol}</g>`;
  const art={
    Pistolet:toy(57,36),
    Double:toy(62,36)+toy(14,39),
    Pompe:paint("M29 36H53L60 43L46 46L32 51Z","#b7683d")
      +paint("M50 35H95V42H83V46H53Z",navy)+trim("M54 38H92",ivory)
      +'<g data-slide="">'+paint("M60 41H78V50H60Z",gold,2)+trim("M65 44v3m5-3v3",dark)+'</g>',
    Assaut:paint("M31 35H49L55 43L34 47Z",navy)+paint("M48 40H62L67 55L59 58L54 47L48 55L42 52Z",navy)
      +paint("M43 34H74L80 37H93V42H78L75 46H43Z",steel)
      +trim("M48 37H62")+paint("M65 38H78V45H65Z",gold,2)+trim("M51 31h8",dark,4),
    AWP:paint("M24 37H48L55 44L43 52L38 44L26 49Z",navy)
      +paint("M42 35H78V37H98V42H74L68 46H42Z","#71baa5")
      +paint("M52 28H70V25H76V35H52Z",navy,2)+trim("M73 28V32",mint,3)+trim("M46 39H64"),
    Roquettes:paint("M24 31L40 35H79V46H40L24 50Z","#80925c")
      +paint("M77 31H86L98 40L86 50H77Z","#ff7445")
      +paint("M40 33H49V48H40ZM66 33H73V48H66Z",gold,2)+trim("M53 38H61"),
    Flammes:paint("M42 45Q24 65 32 41L36 42Q33 55 42 39Z",navy,2)
      +paint("M38 40H64V45H82V53H63L57 57H38Z","#e46138")
      +paint("M76 42L88 39V58L76 54Z",navy)+trim("M81 46v6",gold,3)
      +paint("M90 50Q89 46 95 43Q94 47 98 50Q95 56 90 50",gold,1.5),
    Minigun:paint("M55 46V34H71V46H65V40H61V46Z",steel,2)
      +paint("M32 43H60V62H32Z",navy)+paint("M58 45H94V59H58Z",steel)
      +trim("M61 49H92M61 55H92",dark,2)
      +paint("M58 43H65V61H58ZM82 43H88V61H82Z",gold,2)+trim("M37 48h11",gold,3),
    Bouclier:paint("M59 27H82L88 33V65L74 75L59 67Z",navy)
      +paint("M64 34H83V42H64Z",mint,2)+trim("M64 52L74 58L83 52M65 60L74 66L82 60",gold,3),
    Nonos:paint("M38 48C25 49 24 37 32 35C33 25 47 28 45 38L71 39C69 28 83 27 84 36C96 37 92 50 84 49C81 59 69 55 71 48L45 47C45 56 32 56 38 48Z",ivory)
      +trim("M56 41v4m5-4v4","#df8055",3)
  };
  // Main de devant (détente), main du fond (soutien), écart des pieds, inclinaison, amplitude, attitude au repos,
  // prise en main (décalage x, y et taille du dessin), point d'effet, cadre de l'icône.
  const poses={
    Pistolet:[[62,51],[68,54],15,1,7,5,[7,0,1],[88,39],[54,31,37,31]],
    Double:[[62,57],[71,46],21,0,8,3,[0,0,1],[93,39],[11,29,85,36]],
    Pompe:[[46,46],[70,51],21,4,12,2,[10,1,.9],[95,38],[26,29,72,28]],
    Assaut:[[46,51],[72,48],18,3,6,4,[10,0,.9],[93,39],[28,24,68,38]],
    AWP:[[43,48],[72,47],23,6,9,1,[9,0,.88],[98,39],[21,21,80,36]],
    Roquettes:[[46,48],[69,48],23,-5,11,-4,[7,0,.9],[98,40],[21,25,80,31]],
    Flammes:[[43,56],[66,57],20,3,4,2,[10,0,.9],[94,49],[23,33,78,32]],
    Minigun:[[42,57],[63,37],25,-5,3,3,[12,0,.9],[94,52],[29,30,69,36]],
    Bouclier:[[69,51],[72,43],19,6,2,-5,[0,0,1],null,[55,23,37,55]],
    Nonos:[[45,47],[72,49],16,-2,3,-15,[11,2,.9],null,[22,23,75,38]]
  };
  const oldIcon=svgIcon;
  const dessinArme=function(w){
    const svg=oldIcon(w);
    if(Object.hasOwn(art,w)){
      svg.setAttribute("viewBox",poses[w][8].join(" "));
      svg.innerHTML=art[w];
    }
    return svg;
  };
  svgIcon=(w)=>Reliefs.actif()&&Object.hasOwn(art,w)?Reliefs.objet(w,()=>dessinArme(w),"armeIcon"):dessinArme(w);
  // Akimbo : les deux dessins (fond, devant) sont ramenés devant le corps. L'icône garde leur place d'origine.
  const akimbo=[[3,-4],[42,4]];
  const colors = { J: "#55caff", B: "#ff786f" },
    ombres = { J: "#2b8fc6", B: "#c64a48" }; // bras et jambe du fond
  function dogToken(v, hud) {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "actor hound");
    svg.setAttribute("aria-hidden", "true");
    svg.dataset.equip = "Chien";
    svg.dataset.left = v.t === "B" ? "1" : "";
    const coat = colors[v.t],
      shade = v.t === "B" ? "#ad4241" : "#2076ac";
    const legs = (color) =>
      [0, 1]
        .map(
          () =>
            `<g class="paw" stroke-linecap="round" stroke-linejoin="round" fill="none"><path stroke="${dark}" stroke-width="12"/><path stroke="${color}" stroke-width="7"/><path stroke="#fff0d6" stroke-width="5"/></g>`,
        )
        .join("");
    const cargo = v.inv?.[0];
    svg.innerHTML = `
    <ellipse class="baseRing" cx="50" cy="82" rx="39" ry="7" stroke="${coat}" stroke-width="2" fill="#05101999"/>
    <g class="dogSide"><g class="stride" stroke="${dark}" stroke-width="3" stroke-linejoin="round">
      ${legs(shade)}
      <g class="wag"><path d="M29 52Q7 49 9 23Q12 22 17 30L22 32L21 37L34 44Z" fill="${coat}"/><path d="M10 26L18 33L13 34Z" stroke="#fff0d6" fill="#fff0d6" stroke-width="2"/></g>
      <path d="M20 52Q20 38 34 39L52 39L64 26L73 41L66 59Q63 67 52 63L35 59Q19 68 20 52Z" fill="${coat}"/>
      <path d="M36 55Q50 58 61 43L68 45L61 60Q57 64 36 55Z" stroke="none" fill="#fff2cf"/>
      ${legs(coat)}
      <g class="snout">
        <path d="M65 23L78 7L80 30Z" fill="${shade}"/>
        <g class="jaw"><path d="M61 32L94 36Q95 45 87 46L62 43Z" fill="${ivory}"/><path d="M77 40H90" stroke="#963d39" stroke-width="3"/></g>
        <path d="M53 39L55 25L50 7Q56 6 67 18L76 18L83 29L96 30L94 39H71L66 46Z" fill="${coat}"/>
        <path d="M56 13L62 21L57 23Z" fill="${shade}" stroke="none"/>
        <path d="M68 31L80 30L93 32L91 37L70 37L66 41L61 35Z" fill="${ivory}" stroke="none"/>
        <path d="M89 29H97L95 35H90Z" fill="${dark}"/>
        <circle cx="74" cy="26" r="4.3" stroke="none" fill="${dark}"/><circle cx="75" cy="25" r="1.45" stroke="none" fill="white"/>
        <path d="M51 34L67 44L63 51L47 40Z" fill="#213744"/><path d="M50 37L64 46" stroke="#ffce71" stroke-width="2"/>
        <circle cx="62" cy="49" r="3" fill="#ffd46a" stroke-width="1.5"/>
      </g>
      ${cargo ? '<rect x="26" y="34" width="21" height="17" rx="4" fill="#ffca59"/><path d="M27 41h18m-10 0v5"/>' : ""}
    </g></g><g class="dogCue"></g>`;
    if (hud) {
      const label = document.createElementNS(ns, "g");
      label.innerHTML = `<rect width="34" height="22" rx="5" fill="${dark}"/><text x="17" y="17" font-size="18" font-family="Arial" font-weight="900" text-anchor="middle" fill="${coat}"></text>`;
      label.lastChild.textContent = "C" + v.id.slice(-1);
      svg.append(label);
    }
    dogPose(svg, "idle", 0);
    return svg;
  }
  const dogs = new WeakMap();
  function dogPose(svg, act, t) {
    let nodes = dogs.get(svg);
    if (!nodes) {
      const find = (k) => svg.querySelector("." + k);
      nodes = {
        dir: find("dogSide"),
        body: find("stride"),
        jaw: find("jaw"),
        tail: find("wag"),
        head: find("snout"),
        legs: svg.querySelectorAll(".paw"),
        cue: find("dogCue"),
      };
      dogs.set(svg, nodes);
    }
    svg.dataset.motion = act;
    const { dir, body, jaw, tail, head, legs, cue } = nodes;
    const run = act === "run" || act === "walk",
      bite = act === "shoot",
      dead = ["death", "blast", "burn"].includes(act);
    const phase = 2 * pi * t,
      cycle = act === "run" ? phase * 2 : phase,
      wave = sin(phase),
      p = sin(t * pi);
    const fall = dead ? ease((t - 0.05) * 1.6) : 0;
    const lunge = bite ? ease(t * 3.4) - ease((t - 0.35) * 1.7) : 0;
    const crouch = act === "pick" ? p : 0,
      hop = act === "win" ? Math.abs(sin(phase)) : 0;
    const tilt = act === "hit" ? -13 * p : act === "flash" ? wave * 12 : 0;
    const jump = act === "blast" ? 22 * sin(pi * fall) : 0;
    const vertical = Number(svg.dataset.vertical || 0);
    const dx =
      (vertical ? 3 : svg.closest("#studio") ? 9 : 30) * lunge -
      (act === "hit" ? 10 * p : 0);
    const dy =
      fall * 24 -
      jump +
      crouch * 7 -
      hop * 16 -
      (run ? Math.abs(sin(cycle)) * 4 : 0) -
      (act === "select" ? p * 6 : 0) +
      lunge * (vertical ? vertical * 36 : -5);
    dir.setAttribute(
      "transform",
      svg.dataset.left ? "translate(100 0) scale(-1 1)" : "translate(0 0)",
    );
    body.setAttribute(
      "transform",
      `translate(${dx} ${dy}) rotate(${tilt + (vertical ? vertical * 42 : -10) * lunge - 11 * hop + fall * 8} 50 53)`,
    );
    body.style.opacity = String(1 - ease((t - 0.65) * 3) * fall);
    head.setAttribute(
      "transform",
      `rotate(${-6 * wave + 15 * lunge + 48 * crouch + 26 * fall - 18 * hop} 57 39)`,
    );
    const opening = bite
      ? (ease(t * 6) - ease((t - 0.24) * 10)) * 42
      : dead
        ? 0
        : 4 + wave * 3 + hop * 15;
    jaw.setAttribute("transform", `rotate(${opening} 63 36)`);
    tail.setAttribute(
      "transform",
      `rotate(${dead ? -58 * fall : sin(phase * 3) * 12 - 14 * hop} 28 47)`,
    );
    legs.forEach((g, i) => {
      const front = i % 2,
        near = i >= 2,
        offset = near ? 1 : -1;
      const x = (front ? 57 : 29) + offset * 4;
      const step = run ? sin(cycle + (front !== Number(near) ? pi : 0)) : 0;
      const lift = run
        ? Math.max(0, Math.cos(cycle + (front !== Number(near) ? pi : 0))) * 9
        : 0;
      const toe =
        x +
        (front ? 2 : -4) +
        step * (act === "run" ? 14 : 10) +
        fall * (front ? 11 : -10) +
        lunge * (front ? 13 : -12);
      const y =
        (near ? 80 : 76) -
        lift -
        fall * 23 -
        crouch * 7 -
        hop * (front ? 11 : 2);
      const d = `M${x} 54L${x + (front ? 0 : -7) + step * 4} ${65 - lift * 0.6 - fall * 10}L${toe} ${y}h5`;
      for (const path of [g.children[0], g.children[1]])
        path.setAttribute("d", d);
      g.children[2].setAttribute("d", `M${toe + 2} ${y}h4`);
    });
    let fx = "";
    if (act === "flash")
      fx =
        '<text x="31" y="24" font-size="21" fill="#fff79a" stroke="#463817" stroke-width=".7">✦ ✦</text>';
    if (act === "burn")
      fx =
        '<path d="M24 80Q12 57 35 44L32 62 45 49 56 70 70 52 78 79Z" fill="#ff973d" opacity="' +
        (1 - t) +
        '"/>';
    if (act === "blast")
      fx =
        '<circle cx="50" cy="61" r="' +
        45 * t +
        '" stroke="#ffd368" stroke-width="3" fill="none" opacity="' +
        (1 - t) +
        '"/>';
    if (fx || cue.firstChild) cue.innerHTML = fx;
  }

  // En relief : les portraits (hud = false) viennent de portraits.js ; les pions de la page, invisibles sous le plateau, restent vides.
  function create(v, hud = true, options = {}) {
    if (!Reliefs.actif()) return dessiner(v, hud);
    if (!hud) return Reliefs.perso(v, options, () => dessiner(v, false));
    const vide = document.createElementNS(ns, "svg");
    vide.setAttribute("class", "actor");
    vide.setAttribute("aria-hidden", "true");
    vide.dataset.vide = "1";
    return vide;
  }
  function dessiner(v, hud) {
    if (v.dog) return dogToken(v, hud);
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "actor");
    svg.setAttribute("aria-hidden", "true");
    const kit = v.inv.includes("Kit"),
      bomb = v.inv.includes("Bombe"),
      fast = v.inv.includes(SHOES),
      jet = v.inv.includes("Jetpack"),
      dope = v.dope > 0;
    // agent de campagne : visage et implants (campagne/visages.js) ; absent partout ailleurs
    const perso = !!v.look && typeof Visages !== "undefined";
    const color = colors[v.t],
      w = v.w;
    const gear = jet || bomb || kit || w === "Flammes";
    const tag = (x, width, t, bg, fg) =>
      `<rect x="${x}" y="0" width="${width}" height="22" rx="5" fill="${bg}"/><text x="${x + width / 2}" y="17" font-family="Arial" font-weight="900" font-size="19" text-anchor="middle" fill="${fg}">${t}</text>`;
    const angry = `<g stroke="${dark}" stroke-linejoin="round" stroke-width="3">
      <path d="M32 29Q15 23 14 42L24 49Q30 46 32 41L37 60H63L68 41Q72 47 76 48L86 42Q85 23 68 29Q50 22 32 29Z" fill="${color}"/>
      <path d="M24 37Q37 27 50 36Q64 26 76 37M50 36V47M31 43Q38 51 50 47Q63 51 69 43M41 54H59" fill="none" stroke-width="2.5"/>
      <path d="M29 33l9-2m24 0 8 2" stroke="#fff" opacity=".65" stroke-linecap="round"/>
      <path d="M34 10Q50-1 67 11L66 25L60 32H41L34 25Z" fill="${color}"/>
      <path d="M37 13L50 18L64 12L61 21L50 22L39 21Z" fill="${dark}"/>
      <path d="M41 17l6 2m7 0 6-3" stroke="#fff4b8"/>
      <path d="M42 28l3-4h12l3 4z" fill="#fff" stroke-width="1.6"/>
      <path d="M71 3l2 5 6-1m-6 10-1-5-5 1" stroke="#ff4731" fill="none"/>
    </g>`;
    // Le corps est vu de profil. Bras et jambe du fond passent derrière, dans une teinte plus sombre.
    // Bras, jambe et torse de devant partagent un seul contour : les traits noirs d'abord, les couleurs ensuite.
    // Aucun trait ne barre donc le torse.
    const ombre = ombres[v.t],
      gros = { arm: dope ? 17 : 7, leg: dope ? 12 : 8 },
      os = (m, c, plus = 0) => `<path data-m="${m}" stroke="${c}" stroke-width="${gros[m.slice(0, 3)] + plus}"/>`,
      noir = (m) => os(m, dark, 4.6),
      ton = (m, c) => (perso && Visages.membre(v, m)) || c, // un membre cybernétique est en métal
      teinte = (m, c) => os(m, ton(m, c)),
      veine = (m) => dope ? `<path data-m="${m}" stroke="#ff4d3a" stroke-width="1.6"/>` : "",
      lignes = (d) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${d}</g>`,
      pied = (i, c) => `<path data-pied="${i}" stroke="${fast ? "#ffdc62" : ton(i ? "legR" : "legL", c)}" stroke-width="5.4"/>`,
      buste = "M42.8 39Q42.8 33 50 33Q57.6 33 57.6 39L55.600 60Q50 64 44.400 60Z",
      main = (cls, c) => `<circle class="${cls}" r="4.3" fill="${c}" stroke="${dark}" stroke-width="2"/>`;
    svg.innerHTML = `
    <ellipse cx="50" cy="82" rx="37" ry="7" fill="#05101999" stroke="${color}" stroke-width="2" class="baseRing"/>
    ${dope ? '<ellipse class="dopeAura" cx="50" cy="46" rx="43" ry="41" fill="#ff5a3c22" stroke="#ff6a3c" stroke-width="3"/>' : ""}
    <g class="faceDir"><g class="bodyPose">
     ${lignes(noir("legR") + teinte("legR", dope ? color : ombre) + veine("legR") + pied(1, dope ? color : ombre))}
     <g class="torso fond">
     ${dope ? "" : lignes(noir("armR") + teinte("armR", ombre)) + main("handR", ton("armR", ombre))}
     ${jet ? Equipment.pack : gear ? `<g class="pack" stroke="${dark}" stroke-width="2.4"><rect x="28" y="33" width="17" height="25" rx="5" fill="${bomb ? "#ffcd53" : kit ? "#f7b751" : "#d78359"}"/><path d="M29 43h14M35 42v5" fill="none"/></g>` : ""}
     ${Equipment.worn(v)}
     </g>
     ${lignes(noir("legL"))}
     <g class="torso contour">${dope ? "" : lignes(noir("armL"))}<path d="${buste}" stroke="${dark}" stroke-width="4.6" stroke-linejoin="round"/></g>
     ${lignes(teinte("legL", color) + veine("legL") + pied(0, color))}
     <g class="torso">
     ${dope ? "" : lignes(teinte("armL", color))}
     <path d="${buste}" fill="${color}"/>
     ${v.armor ? `<g class="plate">${v.armor>1 ? Equipment.art("Lourde",29,25,42) : Equipment.art("Légère",33,28,34)}</g>` : ""}
     ${perso ? Visages.torse(v) : ""}<g class="helmet">${perso ? Visages.tete(v, color) : `<circle cx="50" cy="21" r="13.5" fill="${color}" stroke="${dark}" stroke-width="2.5"/><path d="M41 17.500Q43 12 48.500 10.800" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".5"/><path d="M46 21h16" stroke="${dark}" stroke-linecap="round" stroke-width="7"/><path d="M54 19.8h6" stroke="${dope ? "#ff3b30" : "#fff"}" stroke-width="${dope ? 3 : 2}" stroke-linecap="round"/>`}</g>
     ${dope ? lignes(["armL", "armR"].map((m) => noir(m) + teinte(m, color) + veine(m)).join("")) + angry : ""}
     ${v.inv.includes("Ceinture explosive") ? Equipment.art("Ceinture explosive",32,43,36) : ""}
     <g class="heldProp">${art[w]||art.Pistolet}</g>
     <g class="avantBras">${lignes(noir("armA") + (dope ? "" : os("armA", ton("armL", color))))}</g>
     ${main("handL", ton("armL", color))}${dope ? main("handR", color) : ""}
     <g class="extra"></g></g>
    </g></g>
    <g class="cue"></g>
    ${hud ? tag(0, v.id.length > 2 ? 43 : 32, v.id, dark, color) + (bomb || kit ? tag(77, 23, bomb ? "B" : "K", "#ffdc78", dark) : "") : ""}`;
    if (dope) {
      svg.classList.add("doped");
      svg.querySelector(".helmet").style.display = "none";
      for (const fist of svg.querySelectorAll(".handL,.handR")) {
        fist.setAttribute("r", "10");
        fist.setAttribute("stroke-width", "3");
      }
    }
    svg.dataset.projectile = v.inv.find(k=>["Molotov","Flashbang","Explosive","Fumigène"].includes(k)) || "";
    svg.dataset.equip = w;
    svg.dataset.fast = fast ? "1" : "";
    svg.dataset.left = v.t === "B" ? "1" : "";
    svg.dataset.watching = v.watch != null ? "1" : "";
    if (v.watch != null && ![0, 4].includes(v.watch))
      svg.dataset.left = v.watch > 4 ? "1" : "";
    pose(svg, svg.dataset.watching ? "watch" : "idle", 0.6);
    return svg;
  }
  const parts = new WeakMap();
  const portraits = new WeakMap();
  function linkPortrait(actor, portrait) {
    if (actor) portraits.set(actor, portrait);
  }
  // les mêmes gestes, sous leur nom en relief (animations.js)
  const GESTES = { idle: null, select: "choisi", walk: "marche", run: "course", shoot: "tir", punch: "poing", surge: "dopage", knife: "couteau", watch: "garde", throw: "lancer", hit: "touche", break: "armure", flash: "aveugle", pick: "ramasse", plant: "pose", defuse: "desamorce", win: "victoire", death: "mort", blast: "souffle", burn: "brule" };
  function pose(svg, act, t) {
    if (svg.dataset.vide) return;
    if (svg.tagName === "CANVAS") return Reliefs.changer(svg, { geste: GESTES[act], u: t });
    const mirror = portraits.get(svg);
    if (mirror?.isConnected) {
      mirror.dataset.projectile = svg.dataset.projectile;
      mirror.dataset.left = svg.dataset.left;
      mirror.dataset.vertical = svg.dataset.vertical || "0";
      pose(mirror, act, t);
    }
    if (svg.dataset.equip === "Chien") return dogPose(svg, act, t);
    let nodes = parts.get(svg);
    if (!nodes) {
      nodes = {};
      for (const e of svg.querySelectorAll("[class]"))
        nodes[e.getAttribute("class")] = e;
      nodes.torses = svg.querySelectorAll(".torso");
      nodes.pieds = [0, 1].map((i) => svg.querySelector(`[data-pied="${i}"]`));
      nodes.membres = {};
      for (const e of svg.querySelectorAll("[data-m]")) (nodes.membres[e.dataset.m] ||= []).push(e);
      parts.set(svg, nodes);
    }
    const {
      faceDir,
      bodyPose,
      torses,
      helmet,
      membres,
      pieds,
      avantBras,
      handL,
      handR,
      heldProp,
      extra,
      cue,
    } = nodes;
    svg.dataset.motion = act;
    const w = svg.dataset.equip,
      [[lx,ly],[rx,ry],width,tilt,kick,rest,[px,py,taille],tip] = poses[w] || poses.Pistolet;
    const swing = sin(t * pi * 4),
      pulse = sin(t * pi),
      run = act === "run",
      dead = ["death", "blast", "burn"].includes(act);
    const watch = act === "watch" ? ease(t * 3) : 0;
    let dx = 0,
      dy = 0,
      rot = 0,
      lean = tilt,
      drop = 0,
      angle = rest,
      ax = 0,
      ay = 0,
      L = [lx, ly],
      R = [rx, ry],
      visual = "",
      effect = "",
      hide = false,
      devant = false; // avant-bras de devant par-dessus le visage
    const fast = svg.dataset.fast === "1";
    faceDir.setAttribute(
      "transform",
      svg.dataset.left ? "translate(100 0) scale(-1 1)" : "translate(0 0)",
    );
    if (act === "idle") dy = -sin(t * pi * 2) * 1.5;
    if (act === "select") dy = -5 * pulse;
    const bulk=["Minigun","Roquettes","Bouclier"].includes(w);
    const stride=bulk?0.68:1;
    let slide=0, flash="", firing=-1;
    if (run) {
      lean += bulk?4:6;
      dy = -5*stride*Math.abs(swing);
      ax = 3*stride*swing;
      ay = -1.5*Math.abs(swing);
      angle += swing*(bulk?2:4);
      if(w==="Double"){L[1]+=4*swing;R[1]-=4*swing}
      if(w==="Bouclier")ax+=3;
    }
    if (watch) {
      drop = (bulk?4:6)*watch;
      lean += 4*watch;
      ay = (bulk||w==="Double"?-1:-3)*watch;
      angle = rest*(1-watch)-lean*watch;
    }
    if (act === "shoot") {
      const beat = w==="Minigun"?6:w==="Assaut"?3:w==="Double"?2:1;
      const phase=t*beat/.68;
      const f=t<.68?Math.abs(sin(pi*phase))*(1-t*.58):0;
      const aim=sin(pi*Math.min(t/.18,1)*.5)*(1-ease((t-.72)/.28));
      lean-=kick*f*.43;
      ax=-kick*f*.64;
      angle=rest*(1-aim)-tilt*aim-kick*f*.64;
      ay=-2*aim;
      if(w==="Pompe"){slide=-10*Math.max(0,-sin(2*pi*t));R[0]+=slide}
      if(w==="Double"){
        firing=t<.34?0:1;
        ax=0;angle=rest;
        (firing?R:L)[1]-=8*f;
      }
      if(w==="Bouclier"){ax=8*pulse; lean+=8*pulse;angle=-6*pulse}
      if(w==="AWP")drop=6*pulse;
      if(w==="Nonos")angle=rest-26*pulse;
      if(w==="Flammes")flash=`<g transform="translate(93 49) scale(${pulse})"><path d="M0 0Q15 -16 29 -6L24 0 34 8Q16 14 0 0" fill="#ff7c37"/><path d="M0 0L17 -4L13 2L22 6Z" fill="#fff49c"/></g>`;
      else if(tip && phase<beat){
        const light=Math.max(0,1-(phase%1)*2.5);
        const [x,y]=w==="Double"?(firing?[97,R[1]-11]:[88,L[1]-11]):tip;
        flash=`<g transform="translate(${x} ${y}) scale(${light})"><path d="M0 0L8 -9L8 -3L21 0L9 3L11 9Z" fill="#ffae37"/><path d="M0 0L6 -3L14 0L6 3Z" fill="#fff8d8"/></g>`;
      }
    }
    if (act === "knife") {
      hide = true;
      lean += 14 * pulse;
      L = [60 + 24 * pulse, 54 - 9 * pulse];
      R = [66 - 4 * pulse, 52];
      visual =
        `<g transform="translate(${L[0]} ${L[1]}) rotate(${-30+20*pulse})">${paint("M3 -4H24L17 3H3Z",ivory,2)}${trim("M5 -5V5",gold,3)}</g>`;
    }
    if (act === "throw") {
      hide = true;
      const u = ease(t * 1.6);
      L = [27 + 57 * u, 34 - 26 * sin(u * pi) + 12 * u];
      R = [70 - 8 * u, 46 + 8 * u];
      lean += -9 + 20 * u;
      if (t < 0.32)
        visual = Equipment.art(svg.dataset.projectile || "Explosive",L[0]-12,L[1]-16,24);
    }
    if (act === "hit" || act === "break") {
      lean -= 19 * sin(pi * Math.min(t * 2, 1));
      dx = -4 * pulse;
      if (act === "break")
        for (let i = 0; i < 9; i++)
          effect +=
            '<path d="M' +
            (50 + 40 * sin(i * 2.4) * t) +
            " " +
            (46 + 36 * Math.cos(i * 2.4) * t + 15 * t * t) +
            'l7 3 -6 5Z" fill="#99e3ff" opacity="' +
            (1 - t) +
            '"/>';
    }
    if (act === "throw" && t >= 0.34 && svg.closest("#studio")) {
      const q = (t - 0.34) / 0.66;
      effect += Equipment.art(svg.dataset.projectile || "Explosive",55+37*q,-2-32*sin(q*pi)+65*q,20);
    }
    if (act === "flash") {
      hide = true;
      L = [59, 21];
      R = [70, 33];
      devant = true;
      lean += 6 * swing;
      for (let i = 0; i < 3; i++)
        effect +=
          '<text x="' +
          (44 + 26 * sin(i * 2.1 + t * 7)) +
          '" y="' +
          (14 + 7 * Math.cos(i * 2.1 + t * 7)) +
          '" fill="#ffea6e" stroke="#53411d" stroke-width=".6" font-size="17">★</text>';
    }
    if (["pick", "plant", "defuse"].includes(act)) {
      hide = true;
      const q = Math.min(ease(t * 4), ease((1 - t) * 4));
      drop = 14 * q;
      lean += 26 * q;
      L = [46, 69];
      R = [63, 70 + 3 * swing];
      if (act !== "pick")
        visual = Equipment.art(act==="plant" ? "Bombe" : "Kit",40,57,26);
      if (act !== "pick")
        effect =
          '<rect x="26" y="86" width="48" height="5" rx="2" fill="#122231"/><rect x="26" y="86" width="' +
          48 * t +
          '" height="5" rx="2" fill="' +
          (act === "plant" ? "#ffbb57" : "#6ffac9") +
          '"/>';
    }
    if (dead && svg.closest("#studio") && t > 0.5) {
      const f = (t - 0.5) * 2;
      effect +=
        '<g transform="translate(0 ' +
        -12 * Math.abs(sin(f * pi * 2)) * (1 - f) +
        ')"><rect x="34" y="58" width="32" height="27" rx="4" fill="#251f14" stroke="#ffce6b" stroke-width="2"/>' +
        `<svg x="36" y="61" width="28" height="19" viewBox="${poses[w][8].join(" ")}">${art[w]}</svg>` +
        "</g>";
    }
    if (act === "win") {
      hide = true;
      dy = -10 * Math.abs(swing);
      L = [24, 16 + 6 * swing];
      R = [78, 14 - 6 * swing];
      lean = 4 * swing;
    }
    if (dead) {
      const q = ease((t - 0.1) * 1.9);
      rot = (act === "burn" ? 80 : -88) * q;
      dx = (act === "burn" ? -23 : 22) * q;
      dy = 11 * q - (act === "blast" ? 26 : 5) * sin(q * pi);
      drop = 9 * q;
      lean -= 17 * sin(pi * q);
      L = [28, 37 + 24 * q];
      R = [73, 28 + 30 * q];
      angle = rest+60*q;
      if(t<=.48){L=[lx,ly];R=[rx,ry]}
      hide = t > 0.48;
      bodyPose.style.opacity = String(1 - ease((t - 0.63) * 3));
    } else bodyPose.style.opacity = "1";
    // Laisser le visage lisible même pendant la visée et les rebonds.
    if(!hide){
      if(w==="AWP"){ay=6+ay*.3;ax+=4}
      if(w==="Roquettes")ay+=3;
      if(w==="Minigun")ay+=4;
      if(w==="Bouclier")ax+=3;
      if(w==="Assaut")ay+=2;
    }else angle=0;
    const strong = svg.classList.contains("doped");
    if (w==="Pompe") heldProp.querySelector("[data-slide]").setAttribute("transform",`translate(${slide} 0)`);
    const prise=`translate(${ax} ${ay}) rotate(${angle} 50 50) translate(${50+px} ${50+py}) scale(${taille}) translate(-50 -50)`;
    if(flash)visual+=`<g transform="${prise}">${flash}</g>`;
    const covered=w==="Bouclier"&&!hide&&!strong;
    handL.style.visibility=handR.style.visibility=covered?"hidden":"visible";
    if (strong) {
      hide = true;
      if (!dead) {
        const stride = run ? swing : 0;
        const hit = act === "punch" ? ease((t-.18)*5) * (1-ease((t-.44)*2)) : 0;
        const flex = act === "surge" ? pulse : 0;
        if (run) { dy = -9 * Math.abs(stride); rot = 6 * stride; }
        lean = 2 + 6 * stride + 11 * hit;
        dx += 15 * hit;
        ax = ay = angle = 0;
        L = [18-6*stride, 54+12*stride-34*flex];
        R = [82+6*stride+48*hit, 54-12*stride-19*hit-34*flex];
        if (act === "punch" && Number(svg.dataset.vertical)) {
          const vertical = Number(svg.dataset.vertical);
          dx = 0;
          dy += 12 * vertical * hit;
          lean = -5 * vertical * hit;
          R = [82 - 21 * hit, 54 + (vertical * 86 - 8) * hit];
        }
        if (run && Math.abs(stride)<.36) effect += '<path d="M9 80l11-3m57 1 12 3M5 74l9 1" stroke="#ffe0a2" stroke-width="4"/>';
      }
    }
    const path = (m, d) => {
      for (const e of membres[m] || []) e.setAttribute("d", d);
    };
    bodyPose.setAttribute(
      "transform",
      `translate(${dx} ${dy}) rotate(${rot} 50 61)`,
    );
    for (const e of torses) e.setAttribute("transform", `translate(0 ${drop}) rotate(${lean} 50 60)`);
    helmet.setAttribute("transform", `rotate(${-lean * 0.55} 50 21)`);
    for (const [i, leg] of ["legL", "legR"].entries()) {
      const sign = i ? 1 : -1,
        step = run ? swing * sign * stride : 0;
      const x = 50 + sign * (strong ? 18 : width) + step * (strong?13:Math.min(14,33-width)),
        y = 81 - (run ? Math.max(0,sign*Math.cos(t*pi*4))*12*stride : 0);
      path(
        leg,
        `M50 ${59 + drop}L${50 + sign * (strong ? 19 : width * 0.64) + drop * 0.68 + step * 7} ${69 + drop * 0.4 - Math.max(0, step) * 10}L${x} ${y}h${strong ? sign * 6 : 6}`,
      );
      pieds[i].setAttribute("d", `M${x - (strong ? 2 : 1)} ${y}h${strong ? sign * 9 : 8}`);
      if (fast && run)
        visual +=
          '<path d="M' +
          (x - 22) +
          " " +
          (y - 3) +
          'h15" stroke="#ffdd74" stroke-width="3"/>';
    }
    for (const [i, [x, y]] of [L, R].entries()) {
      const a = (angle * pi) / 180,
        tenu = !hide,
        hx = tenu ? px + (x - 50) * taille : x - 50,
        hy = tenu ? py + (y - 50) * taille : y - 50;
      const gx = 50 + ax + hx * Math.cos(a) - hy * sin(a),
        gy = 50 + ay + hx * sin(a) + hy * Math.cos(a),
        hand = i ? handR : handL;
      if (!strong && w === "Double") {
        const [ex, ey] = akimbo[1 - i];
        heldProp.children[1 - i].style.translate = `${ex}px ${ey + y - (i ? ry : ly)}px`;
      }
      // Bras de longueur constante : le coude se place tout seul entre l'épaule et la main.
      const ex = i ? 54 : 50, ey = 39.5,
        vx = gx - ex, vy = gy - ey,
        dist = Math.hypot(vx, vy) || 1,
        os = Math.max(13.5, dist / 2 + 0.3),
        pli = Math.sqrt(os * os - (dist * dist) / 4) * (vx < -6 ? -1 : 1),
        cx = ex + vx / 2 - (vy / dist) * pli,
        cy = ey + vy / 2 + (vx / dist) * pli;
      path(
        i ? "armR" : "armL",
        strong ? `M${i?71:29} 36Q${i?94:6} ${(gy+24)/2} ${gx} ${gy}` : `M${ex} ${ey}L${cx} ${cy}L${gx} ${gy}`,
      );
      if (!i) {
        avantBras.style.display = devant && !strong ? "" : "none";
        path("armA", `M${cx} ${cy}L${gx} ${gy}`);
      }
      hand.setAttribute("cx", gx);
      hand.setAttribute("cy", gy);
    }
    heldProp.style.opacity = hide ? "0" : "1";
    heldProp.setAttribute("transform", prise);
    if (w === "Nonos" && act === "shoot")
      for (let i = 0; i < 2; i++)
        effect +=
          '<g transform="translate(' +
          (72 + i * 15) +
          " " +
          (75 - i * 6 - t * 8) +
          ')" fill="#ffdc87"><circle r="4"/><circle cx="-5" cy="-5" r="2"/><circle cy="-7" r="2"/><circle cx="5" cy="-5" r="2"/></g>';
    if (act === "burn")
      for (let i = 0; i < 6; i++)
        effect +=
          '<path d="M' +
          (26 + i * 9) +
          " 78q-9 -10 3 -" +
          (13 + 9 * Math.abs(sin(t * 16 + i))) +
          'q12 19 -3 23" opacity="' +
          (1 - t) +
          '" fill="' +
          (i % 2 ? "#ff8b38" : "#ffce55") +
          '"/>';
    if (act === "blast")
      effect +=
        '<circle cx="50" cy="63" r="' +
        t * 65 +
        '" stroke="#ffce6b" fill="none" stroke-width="3" opacity="' +
        (1 - t) +
        '"/>';
    if (nodes.plate)
      nodes.plate.style.opacity = act === "break" && svg.closest("#studio") ? 1 - ease(t * 3) : 1;
    if (act === "watch")
      effect +=
        '<path d="M76 25l9 5 -9 5 M85 25l9 5 -9 5" transform="translate(' +
        5 * t +
        ' 0)" fill="none" stroke="#ffb751" stroke-width="3" opacity="' +
        (1 - t) +
        '"/>';
    if (visual || extra.firstChild) extra.innerHTML = visual;
    if (effect || cue.firstChild) cue.innerHTML = effect;
  }
  const jobs = new WeakMap();
  const speed = () =>
    +(replayData ? $("replaySpeed").value : $("fxRate").value) || 1;
  function animate(
    svg,
    act,
    delay = 0,
    duration = durations[act],
    rate = speed(),
  ) {
    if (!svg || svg.dataset.vide || reduce.matches) return;
    if (svg.tagName === "CANVAS") return void Reliefs.jouer(svg, GESTES[act], { delai: delay / rate, duree: duration / rate });
    const start = performance.now() + delay / rate;
    const tick = (now) => {
      if (!svg.isConnected || jobs.get(svg) !== tick) return;
      const t = ((now - start) * rate) / duration;
      if (t >= 0) pose(svg, act, clamp(t));
      if (t < 1) requestAnimationFrame(tick);
      else if (!["death", "burn", "blast"].includes(act))
        pose(svg, svg.dataset.watching ? "watch" : "idle", 0);
    };
    jobs.set(svg, tick);
    requestAnimationFrame(tick);
  }
  function cue(board, v, act, delay = 0, target = null, projectile = null) {
    if (!v) return;
    const svg = board.querySelector(
      '.pawn[data-unit="' + CSS.escape(v.id) + '"] .actor',
    );
    if (!svg) return;
    if (projectile) svg.dataset.projectile = projectile;
    if (v.dog || act === "punch")
      svg.dataset.vertical =
        target && target.x === v.x ? Math.sign(target.y - v.y) : 0;
    if (target && target.x !== v.x)
      svg.dataset.left = target.x < v.x ? "1" : "";
    animate(svg, act, delay);
  }
  let lastId = null;
  function dress(board) {
    const id = selected;
    for (const node of board.querySelectorAll(".pawn[data-unit]")) {
      const v = unit(node.dataset.unit);
      if (!v) continue;
      const svg = create(v);
      const keep = [
        ...node.querySelectorAll(".hpDots,.watchArrow,.shieldFront,.dopeBadge,.taseBadge"),
      ];
      node.classList.add("stickPawn");
      node.replaceChildren(svg, ...keep);
      if (v.blind) node.append(el("span", "✦" + v.blind, "dazzled"));
      if (v.id === id && id !== lastId) animate(svg, "select");
    }
    lastId = id;
  }
  function run(ghost) {
    const actor = ghost.querySelector(".actor");
    const card = document.getElementById("unitLoadout");
    if (card && ghost.dataset.unit === card.dataset.unitId)
      linkPortrait(actor, card.querySelector(".actor"));
    if (!actor || actor.dataset.vide || actor.tagName === "CANVAS") return;
    let lastX=0;
    const dog=actor.dataset.equip==="Chien";
    function step(now) {
      if(!ghost.isConnected)return;
      const x=parseFloat(ghost.style.transform.split("(")[1])||0;
      if(x!==lastX)actor.dataset.left=x<lastX?"1":"";
      lastX=x;
      if(!reduce.matches)pose(actor,dog?"walk":"run",(Math.max(0,now-start)%360)/360);
      requestAnimationFrame(step);
    }
    const start=performance.now();
    requestAnimationFrame(step);
  }
  function victoryCast(hero, state, disarmed, play, rate) {
    const team = state.units.filter((v) => v.t === state.roundWinner && v.hp);
    if (!team.length) return;
    const cast = el("div", "", "cast");
    for (const v of team) {
      const svg = create(v, false);
      cast.append(svg);
      if (play) animate(svg, "win", disarmed ? 1260 : 960, 1700, rate);
    }
    hero.append(cast);
    if (play)
      cast.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 280 / rate,
        delay: (disarmed ? 1150 : 800) / rate,
        fill: "backwards",
      });
    if (disarmed && play) {
      const v = team.find((v) => v.x === state.bomb.x && v.y === state.bomb.y);
      if (v) {
        const svg = create(v, false);
        svg.classList.add("securing");
        hero.append(svg);
        animate(svg, "defuse", 0, 1060, rate);
        svg.animate(
          [{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }],
          { duration: 1110 / rate, fill: "forwards" },
        );
      }
    }
  }
  return {
    linkPortrait,
    create,
    dress,
    run,
    pose,
    animate,
    cue,
    victoryCast,
    durations,
  };
})();
