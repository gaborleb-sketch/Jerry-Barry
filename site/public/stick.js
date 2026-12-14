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
  const poses = {
    // illustration bounds, tilt, arm anchors, stance width, body lean, kick
    Pistolet: [46, 37, 48, -8, 55, 57, 60, 52, 16, 2, 7],
    Double: [26, 24, 70, 0, 33, 45, 68, 54, 22, 0, 7],
    Pompe: [20, 28, 76, -8, 42, 58, 70, 48, 21, 6, 13],
    Assaut: [23, 29, 69, -14, 39, 57, 68, 45, 17, 5, 7],
    AWP: [14, 30, 82, -4, 40, 56, 71, 51, 24, 9, 10],
    Roquettes: [10, 23, 82, 1, 39, 54, 68, 47, 22, -6, 12],
    Flammes: [24, 30, 74, -4, 40, 60, 63, 52, 20, 3, 5],
    Minigun: [16, 30, 77, 1, 37, 56, 66, 57, 25, -5, 4],
    Bouclier: [31, 31, 69, 0, 51, 54, 69, 43, 19, 7, 5],
    Nonos: [32, 29, 59, -24, 43, 54, 69, 42, 15, 0, 4],
  };
  const colors = { J: "#55caff", B: "#ff786f" };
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

  function create(v, hud = true) {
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
    const color = colors[v.t],
      w = v.w,
      arms = poses[w] || poses.Pistolet;
    const gear = jet || bomb || kit || w === "Flammes";
    const tag = (x, width, t, bg, fg) =>
      `<rect x="${x}" y="0" width="${width}" height="22" rx="5" fill="${bg}"/><text x="${x + width / 2}" y="17" font-family="Arial" font-weight="900" font-size="19" text-anchor="middle" fill="${fg}">${t}</text>`;
    const weapon = (name, box) =>
      `<g transform="translate(${box[0]} ${box[1]}) rotate(${box[3]} ${box[2] / 2} ${box[2] / 3}) scale(${box[2] / 24})"><path d="${icons[name] || icons.Pistolet}" fill="${ivory}" stroke="${dark}" stroke-width="1.55" paint-order="stroke" stroke-linejoin="round"/></g>`;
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
    const limb = (cls, width) =>
      `<g class="${cls}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="${dark}" stroke-width="${width + 4 + (dope ? (cls.startsWith("arm") ? 10 : 4) : 0)}"/><path stroke="${color}" stroke-width="${width + (dope ? (cls.startsWith("arm") ? 10 : 4) : 0)}"/>${dope ? '<path class="vein" stroke="#ff4d3a" stroke-width="1.6"/>' : ""}</g>`;
    svg.innerHTML = `
    <ellipse cx="50" cy="82" rx="37" ry="7" fill="#05101999" stroke="${color}" stroke-width="2" class="baseRing"/>
    ${dope ? '<ellipse class="dopeAura" cx="50" cy="46" rx="43" ry="41" fill="#ff5a3c22" stroke="#ff6a3c" stroke-width="3"/>' : ""}
    <g class="faceDir"><g class="bodyPose">
     ${limb("legL", 8)}${limb("legR", 8)}
     <g class="torso">
     ${jet ? Equipment.pack : gear ? `<g class="pack" stroke="${dark}" stroke-width="2.4"><rect x="28" y="33" width="17" height="25" rx="5" fill="${bomb ? "#ffcd53" : kit ? "#f7b751" : "#d78359"}"/><path d="M29 43h14M35 42v5" fill="none"/></g>` : ""}
     ${Equipment.worn(v)}
     <path d="M50 32V61" stroke="${dark}" stroke-width="15"/>
     <path d="M50 31V61" stroke="${color}" stroke-width="${dope ? 14 : 10}"/>
     ${v.armor ? `<g class="plate"><path d="M${v.armor > 1 ? "33 36H67L62 60H37Z" : "39 37H61L58 57H42Z"}" fill="#355571" stroke="${dark}" stroke-width="2"/><path d="M44 40l6 4 6-4" stroke="#90d7ff" stroke-width="3" fill="none"/></g>` : ""}
     <g class="helmet"><circle cx="50" cy="21" r="13.5" fill="${color}" stroke="${dark}" stroke-width="2.5"/><path d="M46 21h16" stroke="${dark}" stroke-linecap="round" stroke-width="7"/><path d="M54 19.8h6" stroke="${dope ? "#ff3b30" : "#fff"}" stroke-width="${dope ? 3 : 2}" stroke-linecap="round"/></g>
     ${dope ? angry : ""}
     ${v.inv.includes("Ceinture explosive") ? Equipment.art("Ceinture explosive",32,43,36) : ""}
     ${limb("armL", 7)}${limb("armR", 7)}
     <g class="heldProp">${w === "Double" ? weapon("Pistolet", [21, 25, 48, -12]) + weapon("Pistolet", [57, 36, 45, 3]) : weapon(w, arms)}</g>
     <g fill="${color}" stroke="${dark}" stroke-width="2"><circle class="handL" r="4.3"/><circle class="handR" r="4.3"/></g>

     <g class="extra"></g></g><g class="feet" fill="none" stroke="${fast ? "#ffdc62" : color}" stroke-width="5" stroke-linecap="round"><path/><path/></g>
    </g></g>
    <g class="cue"></g>
    ${hud ? tag(0, 32, v.id, dark, color) + (bomb || kit ? tag(77, 23, bomb ? "B" : "K", "#ffdc78", dark) : "") : ""}`;
    if (dope) {
      svg.classList.add("doped");
      svg.querySelector(".helmet").style.display = "none";
      for (const fist of svg.querySelectorAll(".handL,.handR")) {
        fist.setAttribute("r", "10");
        fist.setAttribute("stroke-width", "3");
      }
    }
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
  function pose(svg, act, t) {
    const mirror = portraits.get(svg);
    if (mirror?.isConnected) {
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
      parts.set(svg, nodes);
    }
    const {
      faceDir,
      bodyPose,
      torso,
      helmet,
      legL,
      legR,
      armL,
      armR,
      handL,
      handR,
      heldProp,
      extra,
      feet,
      cue,
    } = nodes;
    svg.dataset.motion = act;
    const w = svg.dataset.equip,
      [, , , , lx, ly, rx, ry, width, tilt, kick] = poses[w] || poses.Pistolet;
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
      angle = 0,
      ax = 0,
      ay = 0,
      L = [lx, ly],
      R = [rx, ry],
      visual = "",
      effect = "",
      hide = false;
    const fast = svg.dataset.fast === "1";
    faceDir.setAttribute(
      "transform",
      svg.dataset.left ? "translate(100 0) scale(-1 1)" : "translate(0 0)",
    );
    if (act === "idle") dy = -sin(t * pi * 2) * 1.5;
    if (act === "select") dy = -5 * pulse;
    if (run) {
      lean += 11;
      dy = -5 * Math.abs(swing);
      angle = swing * 6;
    }
    if (watch) {
      drop = 6 * watch;
      lean += 6 * watch;
      ay = -5 * watch;
      angle = 6 * watch;
    }
    if (act === "shoot") {
      if (!["Bouclier", "Nonos"].includes(w)) {
        const n =
          w === "Minigun" ? 6 : w === "Double" ? 2 : w === "Assaut" ? 3 : 1;
        const light =
          t < 0.68 ? Math.max(0, 1 - (((t * n) / 0.68) % 1) * 3) : 0;
        if (light > 0)
          visual +=
            '<path d="M85 45l8 -8 -1 7 11 2 -12 3 2 6Z" fill="#ffdb85" opacity="' +
            light +
            '"/>';
      }
      const beat =
        w === "Minigun" ? 6 : w === "Assaut" ? 3 : w === "Double" ? 2 : 1;
      const f =
        t < 0.68 ? Math.abs(sin((pi * beat * t) / 0.68)) * (1 - t * 0.58) : 0;
      lean -= kick * f;
      ax = -kick * f * 0.55;
      angle = -kick * f;
      if (w === "Pompe") L[0] -= 16 * Math.max(0, -sin(2 * pi * t));
      if (w === "Double") {
        ax = angle = 0;
        L[1] -= 9 * f * (t < 0.34);
        R[1] -= 9 * f * (t >= 0.34);
      }
      if (w === "Bouclier") {
        ax = 9 * pulse;
        lean += 10 * pulse;
      }
      if (w === "AWP") drop = 7 * pulse;
      if (w === "Nonos") angle = -35 * pulse;
      if (w === "Minigun")
        visual +=
          '<path d="M66 ' +
          (47 + 13 * ((t * 9) % 1)) +
          'h26" stroke="#feaa47" stroke-width="3"/>';
      if (w === "Flammes")
        visual +=
          '<path transform="translate(82 47) scale(' +
          pulse +
          ')" d="M0 0Q15 -16 29 -6L24 0 34 8Q16 14 0 0" fill="#ff7c37"/>';
    }
    if (act === "knife") {
      hide = true;
      lean += 14 * pulse;
      R = [58 + 29 * pulse, 54 - 9 * pulse];
      visual =
        '<path d="M' + R[0] + " " + R[1] + 'l16 -6 -10 8Z" fill="#fff"/>';
    }
    if (act === "throw") {
      hide = true;
      const u = ease(t * 1.6);
      R = [38 + 48 * u, 39 - 35 * sin((0.13 + u * 0.85) * pi)];
      L = [34, 58];
      lean += -9 + 20 * u;
      if (t < 0.34)
        visual =
          '<circle cx="' +
          R[0] +
          '" cy="' +
          (R[1] - 4) +
          '" r="6" fill="#ffd565" stroke="#132535" stroke-width="2"/>';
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
      effect +=
        '<circle cx="' +
        (65 + 37 * q) +
        '" cy="' +
        (8 - 32 * sin(q * pi) + 65 * q) +
        '" r="5" fill="#ffdc70" stroke="#12212e" stroke-width="2"/>';
    }
    if (act === "flash") {
      hide = true;
      L = [38, 21];
      R = [60, 24];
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
      R = [61, 70 + 3 * swing];
      if (act !== "pick")
        visual =
          '<rect x="44" y="66" width="18" height="11" rx="2" fill="#2b2c2d" stroke="#ffd27a" stroke-width="2"/>';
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
        weapon(w, [36, 62, 28, 0]) +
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
      angle = 60 * q;
      hide = t > 0.48;
      bodyPose.style.opacity = String(1 - ease((t - 0.63) * 3));
    } else bodyPose.style.opacity = "1";
    const strong = svg.classList.contains("doped");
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
    const path = (g, d) => {
      for (const child of g.children) child.setAttribute("d", d);
    };
    bodyPose.setAttribute(
      "transform",
      `translate(${dx} ${dy}) rotate(${rot} 50 61)`,
    );
    torso.setAttribute(
      "transform",
      `translate(0 ${drop}) rotate(${lean} 50 60)`,
    );
    helmet.setAttribute("transform", `rotate(${-lean * 0.55} 50 21)`);
    for (const [i, leg] of [legL, legR].entries()) {
      const sign = i ? 1 : -1,
        step = run ? swing * sign : 0;
      const x = 50 + sign * (strong ? 18 : width) + step * 17,
        y = 81 - Math.max(0, -step) * 12;
      path(
        leg,
        `M50 ${59 + drop}L${50 + sign * (strong ? 19 : width * 0.64) + drop * 0.68 + step * 8} ${69 + drop * 0.4 - Math.max(0, step) * 10}L${x} ${y}h${sign * 6}`,
      );
      feet.children[i].setAttribute("d", `M${x - 2} ${y}h${sign * 9}`);
      if (fast && run)
        visual +=
          '<path d="M' +
          (x - 22) +
          " " +
          (y - 3) +
          'h15" stroke="#ffdd74" stroke-width="3"/>';
    }
    for (const [i, [x, y]] of [L, R].entries()) {
      const a = (angle * pi) / 180;
      const gx = 50 + ax + (x - 50) * Math.cos(a) - (y - 50) * sin(a),
        gy = 50 + ay + (x - 50) * sin(a) + (y - 50) * Math.cos(a),
        hand = i ? handR : handL;
      if (!strong && w === "Double")
        heldProp.children[i].style.translate =
          "0 " + (act === "shoot" ? y - (i ? ry : ly) : 0) + "px";
      path(
        i ? armR : armL,
        strong ? `M${i?71:29} 36Q${i?94:6} ${(gy+24)/2} ${gx} ${gy}` :
        `M50 37L${(gx + 50) / 2 + (i ? 10 : -12)} ${(gy + 37) / 2 + 7}L${gx} ${gy}`,
      );
      hand.setAttribute("cx", gx);
      hand.setAttribute("cy", gy);
    }
    heldProp.style.opacity = hide ? "0" : "1";
    heldProp.setAttribute(
      "transform",
      `translate(${ax} ${ay}) rotate(${angle} 50 50)`,
    );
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
      nodes.plate.style.opacity = act === "break" ? 1 - ease(t * 3) : 1;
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
    if (!svg || reduce.matches) return;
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
  function cue(board, v, act, delay = 0, target = null) {
    if (!v) return;
    const svg = board.querySelector(
      '.pawn[data-unit="' + CSS.escape(v.id) + '"] .actor',
    );
    if (!svg) return;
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
    if (actor?.dataset.equip === "Chien") {
      requestAnimationFrame(() => {
        const delta = parseFloat(ghost.style.transform.split("(")[1]);
        if (delta) actor.dataset.left = delta < 0 ? "1" : "";
      });
      animate(actor, "walk", 0, 166, 1);
    } else animate(actor, "run", 0, 340, 1);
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
