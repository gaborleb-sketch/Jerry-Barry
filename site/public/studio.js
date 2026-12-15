// Local previews only.
(() => {
  const params = new URLSearchParams(location.search);
  const combined = params.get("rpg") === "demo";
  if (!net && (combined || params.get("chien") === "demo")) {
    demoFiche = true;
    fresh(false);
    const owner = combined ? "B3" : "B2";
    for (const id of ["J1", owner]) {
      if (combined && id === owner)
        for (const item of ["Double", "Kit", "Explosive", "Légère"])
          shopBuy(unit("B2"), item);
      shopBuy(unit(id), "Nonos");
      nextShop();
      s.stage = s.nextStage;
    }
    nextDeploy();
    s.stage = s.nextStage;
    nextDeploy();
    Object.assign(unit(owner + "c1"), { x: 9, y: 6 });
    Object.assign(unit("J1c1"), { x: 8, y: 6 });
    selected = combined ? "B2" : "B2c1";
    render();
    if (combined && !inventoryDesktop.matches)
      document.querySelector(".rpgOpen")?.click();
    return;
  }
  if (new URLSearchParams(location.search).get("studio") !== "1" || net) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/studio.css";
  document.head.append(css);
  const root = document.createElement("main");
  root.id = "studio";
  document.body.classList.add("inStudio");
  document.body.append(root);
  root.innerHTML = `
 <div class="studioHead"><div><small>JERRY / BARRY &nbsp; • &nbsp; HANGAR 17</small><h1>Atelier des personnages</h1></div><a href="/?rpg=demo">Essayer sur le plateau &nbsp; →</a></div>
 <div class="desk">
 <section class="config"><h2>Personnage</h2><div id="teams"></div>
 <h3>Armes et compagnon</h3><div id="weapons"></div>
 <div class="load"><label>Armure<select id="armour"><option value="0">Aucune</option><option value="1">Légère</option><option value="2">Lourde</option></select></label>
 <label>Accessoire<select id="outfit"><option>Aucun</option><option>Bombe</option>${Object.keys({...accessories,...OBJETS}).map(k=>`<option value="${k}">${nomObjet(k)}</option>`).join("")}<option>Stéroïde actif</option></select></label></div>
 <div id="note"></div></section>
 <section class="preview"><div class="stage">
 <div class="stageTitle"><small id="identity"></small><b id="actTitle"></b></div>
 <div class="deck"></div><div id="model"></div>
 <div class="scale"><div id="tile"></div><span id="px"></span></div>
 <div class="sizes"><button id="scaleMode">Taille réelle</button></div>
 </div>
 <div class="transport"><button id="pauseArt">Pause</button><button id="restartArt" aria-label="Rejouer">↻</button><input id="seek" aria-label="Position dans l’animation" type="range" min="0" max="1000" value="0"><select id="rate" aria-label="Vitesse"><option value=".25">× 0,25</option><option value=".5">× 0,5</option><option value="1" selected>× 1</option><option value="2">× 2</option></select></div>
 </section>
 <section class="motions"><h2>Animations</h2><div id="actions"></div></section></div>
 <div class="footnote">Aperçu indépendant de la partie · Change de camp pour voir la pose en miroir.</div>`;
  const get = (id) => root.querySelector("#" + id);
  const namesW = {
    Double: "Double",
    Pompe: "Pompe",
    Assaut: "Assaut",
    Roquettes: "Roquettes",
    Flammes: "Flammes",
  };
  const labels = {
    idle: "Respiration",
    select: "Sélection",
    walk: "Marche",
    run: "Course",
    shoot: "Attaque",
    knife: "Couteau",
    watch: "Surveillance",
    throw: "Lancer",
    hit: "Impact",
    break: "Armure brisée",
    flash: "Éblouissement",
    pick: "Ramassage",
    plant: "Pose de bombe",
    defuse: "Désamorçage",
    win: "Victoire",
    death: "Chute",
    blast: "Projection",
    burn: "Feu",
  };
  let v = { id: "B2", t: "B", w: "Assaut", hp: 2, armor: 0, inv: [] },
    act = "shoot",
    small = false,
    playing = !matchMedia("(prefers-reduced-motion: reduce)").matches,
    time = 0,
    last = 0,
    models = [];
  function choice(id, k, text, fn) {
    const b = btn(text, () => {
      fn();
      refresh();
    });
    b.dataset.key = k;
    get(id).append(b);
    return b;
  }
  for (const t of ["J", "B"])
    choice("teams", t, names[t], () => {
      v.t = t;
      v.id = t + "2";
    });
  for (const w of Object.keys(icons)) {
    const b = choice("weapons", w, namesW[w] || w, () => {
      v.w = w;
      act = "shoot";
    });
    b.prepend(svgIcon(w));
  }
  for (const [k, l] of Object.entries(labels)) {
    const b = choice("actions", k, l, () => (act = k));
    b.prepend(
      el("span", String(get("actions").children.length).padStart(2, "0")),
    );
  }
  get("armour").onchange = get("outfit").onchange = refresh;
  function refresh() {
    time = 0;
    last = 0;
    v.dog = v.w === "Chien";
    v.id = v.t + (v.dog ? "2c1" : "2");
    v.hp = v.dog ? 1 : 2;
    root.querySelector(".load").style.display = v.dog ? "none" : "";
    root.querySelector(".studioHead a").href = v.dog
      ? "/?chien=demo"
      : "/?rpg=demo";
    const strong = !v.dog && get("outfit").value === "Stéroïde actif";
    const title = (k) => strong && k === "shoot" ? "Coup de poing" : (v.dog && k === "shoot" ? "Morsure" : labels[k]);
    let index = 0;
    for (const b of get("actions").children) {
      const k = b.dataset.key;
      const hidden = v.dog
        ? ["knife", "watch", "throw", "break", "plant", "defuse"].includes(k)
        : k === "walk";
      b.style.display = hidden ? "none" : "";
      if (!hidden) b.firstChild.textContent = String(++index).padStart(2, "0");
      b.lastChild.textContent = title(k);
    }
    v.armor = v.dog ? 0 : Number(get("armour").value);
    const item = v.dog ? "Aucun" : get("outfit").value;
    v.dope = item === "Stéroïde actif" ? 2 : 0;
    v.inv = v.dope || item === "Aucun" ? [] : [item];
    root.dataset.team = v.t;
    for (const b of root.querySelectorAll("button[data-key]"))
      b.setAttribute(
        "aria-pressed",
        String([v.w, v.t, act].includes(b.dataset.key)),
      );
    get("identity").textContent =
      names[v.t].toUpperCase() + "  /  " + v.w.toUpperCase();
    get("actTitle").textContent = title(act);
    get("note").textContent =
      item === "Jetpack"
        ? "Aperçu visuel uniquement"
        : act === "break" && !v.armor
          ? "Sélectionne une armure pour voir le plastron."
          : "";
    models = ["model", "tile"].map((id, i) => {
      const frame = get(id);
      const token = Stick.create(v, i === 1 || small);
      if (i === 1 || small) {
        const bar = document.createElementNS(token.namespaceURI, "g");
        const n = v.hp + v.armor;
        for (let j = 0; j < n; j++) {
          const box = document.createElementNS(token.namespaceURI, "rect");
          for (const [k, val] of Object.entries({
            x: 4 + (j * 92) / n,
            y: 90,
            width: 92 / n - 2,
            height: 8,
            fill: j < 2 ? "#87f6a8" : "#85caff",
            stroke: "#0b1922",
            "stroke-width": 2,
          }))
            box.setAttribute(k, val);
          bar.append(box);
        }
        token.append(bar);
      }
      frame.replaceChildren(token);
      return token;
    });
    paint();
  }
  function paint() {
    const progress = Math.min(1, time / Stick.durations[act]);
    for (const token of models) Stick.pose(token, v.dope && act==="shoot" ? "punch" : act, progress);
    get("seek").value = progress * 1000;
    get("pauseArt").textContent = playing ? "Pause" : "Lire";
  }
  get("scaleMode").onclick = () => {
    small = !small;
    root.classList.toggle("real", small);
    get("scaleMode").textContent = small ? "Agrandir" : "Taille réelle";
    refresh();
  };
  get("pauseArt").onclick = () => {
    playing = !playing;
    last = 0;
    paint();
  };
  get("restartArt").onclick = () => {
    time = last = 0;
    playing = true;
    paint();
  };
  get("seek").oninput = (e) => {
    playing = false;
    time = (e.target.value * Stick.durations[act]) / 1000;
    paint();
  };
  function loop(now) {
    if (playing) {
      if (last) time += (now - last) * Number(get("rate").value);
      if (
        time >
        Stick.durations[act] +
          (act === "idle" || act === "run" || act === "walk" ? 0 : 460)
      )
        time = 0;
      last = now;
      paint();
    }
    requestAnimationFrame(loop);
  }
  function resize() {
    const size = Math.round(
      Math.max(
        15,
        Math.min(
          innerHeight - 74,
          innerWidth -
            (inventoryDesktop.matches
              ? Math.min(innerWidth * 0.19, 304) +
                Math.min(innerWidth * 0.22, 300) +
                40
              : innerWidth >= 760 && innerWidth > innerHeight
                ? Math.min(300, innerWidth * 0.25) + 40
                : 20),
        ) / 17,
      ),
    );
    root.style.setProperty("--cell", size + "px");
    get("px").textContent = "≈ " + size + " px";
  }
  window.addEventListener("resize", resize);
  if (Object.hasOwn(icons,params.get("arme"))) v.w=params.get("arme");
  if (params.has("chien")) v.w = "Chien";
  if (params.get("effet") === "steroide") get("outfit").value = "Stéroïde actif";
  resize();
  refresh();
  requestAnimationFrame(loop);
})();
