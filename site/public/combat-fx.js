// Display only. The game keeps ownership of fx, units and timers.
const combatFX = (() => {
  const seen = new WeakSet();
  let previous = null,
    layer = null;
  const active = new Map();
  const atPoint = (p, q) => p.x === q.x && p.y === q.y;
  const speed = () =>
    replayData
      ? Number($("replaySpeed").value)
      : Number(document.querySelector("#fxRate")?.value || 1);
  const ink = "#141c22",
    amber = "#ffbd60";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function reset() {
    previous = null;
    layer?.remove();
    layer = null;
    active.clear();
  }
  function mount(board) {
    if (layer?.parentNode === board) return;
    layer?.remove();
    layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    layer.setAttribute("viewBox", "0 0 1700 1700");
    layer.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:24;overflow:visible";
    layer.classList.add("combatFX");
    board.append(layer);
    for (const [node, play] of active) {
      layer.append(node);
      play();
    }
  }
  function shape(tag, attrs, parent = layer) {
    const el = document.createElementNS(layer.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  }
  const X = (p) => 100 * p.x + 50,
    Y = (p) => 100 * p.y + 50;
  const tr = (x, y) => "translate(" + x + "px," + y + "px)";
  function motion(node, frames, duration, delay = 0) {
    const rate = speed(),
      start = performance.now() + delay / rate;
    function play() {
      const elapsed = performance.now() - start;
      if (elapsed >= duration / rate) {
        node.remove();
        active.delete(node);
        return;
      }
      node.getAnimations().forEach((a) => a.cancel());
      const anim = node.animate(frames, {
        duration: duration / rate,
        delay: -elapsed,
        fill: "both",
      });
      anim.onfinish = () => {
        if (
          active.get(node) === play &&
          node.parentNode === layer &&
          anim.playState === "finished"
        ) {
          node.remove();
          active.delete(node);
        }
      };
    }
    active.set(node, play);
    play();
  }
  function caption(p, lines, delay, kind) {
    const group = shape("g", { "data-cue": kind });
    const x = Math.min(1610, Math.max(90, X(p))),
      y =
        kind === "death"
          ? p.y === 16
            ? Y(p) - 110
            : Y(p) + 44
          : p.y === 0
            ? 144
            : Y(p) - 48;
    lines.forEach(([txt, fill], i) => {
      const text = shape(
        "text",
        {
          x,
          y: y + i * 34,
          fill,
          "font-family": "Arial,sans-serif",
          "font-weight": 900,
          "font-size": 32,
          "text-anchor": "middle",
          stroke: ink,
          "stroke-width": 9,
          "stroke-linejoin": "round",
          "paint-order": "stroke",
        },
        group,
      );
      text.textContent = txt;
    });
    motion(
      group,
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.06 },
        { opacity: 1, offset: 0.74 },
        { opacity: 0, transform: tr(0, reduced.matches ? 0 : -38) },
      ],
      940,
      delay,
    );
  }
  function draw(board, events, state, network = false) {
    if (previous?.round !== state.round || (replayData && !replayStepFX))
      reset();
    mount(board);
    const old = previous?.units || [];
    const fresh = events.filter((e) => {
      if (seen.has(e)) return false;
      seen.add(e);
      return Date.now() - e.time < 1000;
    });
    const hits = new Map(),
      shots = new Set(),
      delayByCell = new Map();
    let impact = 0;
    for (const e of fresh) {
      const { a, b, kind, txt } = e,
        k = key(b.x, b.y);
      if (kind === "damage") {
        // One result per affected cell per batch, even for multiple traces.
        hits.set(k, e);
        continue;
      }
      if (["shot", "knife", "flameJet"].includes(kind)) {
        const source =
          old.find((u) => u.hp && atPoint(u, a)) ||
          state.units.find((u) => atPoint(u, a));
        const path = key(a.x, a.y) + ">" + k;
        if (shots.has(path)) continue;
        shots.add(path);
        Stick.cue(board, source, kind === "knife" ? "knife" : "shoot", 0, b);
        if (source?.dog) {
          impact = 180;
          const snap = shape("path", {
            d: "M-24 -9l10 14 9-14M5 -9l9 14 10-14",
            fill: "none",
            stroke: "#fff3cd",
            "stroke-width": 5,
            "stroke-linecap": "round",
            "data-cue": "bite",
          });
          const pos = tr(X(b), Y(b));
          motion(
            snap,
            [
              { transform: pos + " scale(1.25)", opacity: 0 },
              { transform: pos, opacity: 1, offset: 0.3 },
              { transform: pos + " scale(.7)", opacity: 0 },
            ],
            215,
            impact,
          );
        } else impact = shot(a, b, source, kind);
        delayByCell.set(k, impact);
      } else if (kind === "blocked" && txt === "BLOQUÉ") {
        sparks(b, impact, "#c9eeff");
        caption(b, [[txt, "#d7f0ff"]], impact, "blocked");
      } else if (kind === "fire" && txt === "BOUM") {
        if (
          network ||
          !previous?.pending.some(
            (o) => atPoint(o, b) && o.type === "Explosive",
          )
        )
          burst(b, "Explosive", impact);
      } else if (txt) caption(b, [[txt, "#fff2cd"]], 0, "notice");
    }
    for (const [k, e] of hits) {
      const v = state.units.find(
        (u) =>
          atPoint(u, e.b) &&
          old.some((o) => o.id === u.id && (o.hp > u.hp || o.armor > u.armor)),
      );
      const before = v && old.find((o) => o.id === v.id);
      const lines = [];
      if (before) {
        if (before.armor > v.armor)
          lines.push(["−" + (before.armor - v.armor) + " ARM", "#83d5ff"]);
        if (before.hp > v.hp)
          lines.push(["−" + (before.hp - v.hp) + " PV", "#ff8675"]);
      }
      if (!lines.length) lines.push([e.txt, "#ffecbc"]);
      const delay = delayByCell.get(k) ?? impact;
      caption(e.b, lines, delay, "damage");
      if (v) {
        if (v.hp)
          Stick.cue(board, v, before?.armor > v.armor ? "break" : "hit", delay);
        loss(
          board,
          v,
          delay,
          before,
          fresh.some((z) => z.txt === "BOUM")
            ? "blast"
            : state.effects.some(
                  (e) => e.type === "fire" && e.cells.includes(k),
                )
              ? "burn"
              : "death",
        );
      }
    }
    if (!network) {
      for (const e of state.pending) {
        const cell = board.querySelector('[data-pos="' + key(e.x, e.y) + '"]');
        if (!cell) continue;
        const badge = document.createElement("span");
        badge.textContent = e.type === "Explosive" ? "HE" : "FLASH";
        badge.title = e.type + " · fin du tour adverse";
        badge.style.cssText =
          "position:absolute;bottom:0;left:0;z-index:11;color:#211b13;background:#ffd26e;font:bold 10px sans-serif;padding:1px 3px;border-radius:3px;pointer-events:none";
        cell.append(badge);
        if (!previous?.pending.some((o) => o.type === e.type && atPoint(o, e)))
          badge.animate([{ opacity: 0 }, { opacity: 1 }], {
            delay: 505 / speed(),
            duration: 80,
            fill: "backwards",
          });
      }

      for (const v of state.units) {
        const before = old.find((o) => o.id === v.id);
        if (v.hp && v.watch != null && v.watch !== before?.watch) {
          watch(v);
          Stick.cue(board, v, "watch");
        }
        if (v.hp && before && before.blind < v.blind)
          Stick.cue(board, v, "flash");
        if (
          v.hp &&
          before &&
          !previous.bomb &&
          state.bomb &&
          atPoint(state.bomb, v) &&
          before.inv.includes("Bombe")
        )
          Stick.cue(board, v, "plant");
        if (
          v.hp &&
          before &&
          previous.drops.some(
            (d) =>
              atPoint(v, d) &&
              !state.drops.some((o) => atPoint(d, o) && d.k === o.k),
          ) &&
          (v.w !== before.w || v.inv.length > before.inv.length)
        )
          Stick.cue(board, v, "pick");
        if (before?.hp && !v.hp && !hits.has(key(v.x, v.y)))
          loss(board, v, impact);
      }
      previous = {
        round: state.round,
        bomb: !!state.bomb,
        drops: state.drops.map((o) => ({ ...o })),
        units: state.units.map(
          ({ id, x, y, w, hp, armor, watch, cad, t, inv, dog, blind }) => ({
            t,
            inv: [...inv],
            dog,
            blind,
            id,
            x,
            y,
            w,
            hp,
            armor,
            watch,
            cad,
          }),
        ),
        pending: state.pending.map((e) => ({ ...e })),
      };
    }
  }
  function sparks(p, delay, col) {
    if (reduced.matches) return;
    const group = shape("g", {});
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        r = 22 + i * 4;
      shape(
        "line",
        {
          x1: Math.cos(a) * 13,
          y1: Math.sin(a) * 13,
          x2: Math.cos(a) * r,
          y2: Math.sin(a) * r,
          stroke: i % 2 ? col : "#fff5da",
          "stroke-width": (i % 3) + 2,
        },
        group,
      );
    }
    const t = tr(X(p), Y(p));
    motion(
      group,
      [
        { transform: t + " scale(.2)" },
        { transform: t + " scale(1)", opacity: 1, offset: 0.33 },
        { transform: t + " scale(1.35)", opacity: 0 },
      ],
      245,
      delay,
    );
  }
  function shot(a, b, u, kind) {
    const w = u?.w,
      knife = kind === "knife",
      rocket = w === "Roquettes",
      jet = kind === "flameJet";
    const duration = knife
      ? 115
      : rocket || jet
        ? 270
        : w === "AWP"
          ? 100
          : 155;
    const angle = Math.atan2(Y(b) - Y(a), X(b) - X(a)),
      len = Math.hypot(X(b) - X(a), Y(b) - Y(a));
    const t = tr(X(a), Y(a)) + " rotate(" + angle + "rad)";
    if (!reduced.matches) {
      if (knife) {
        const slash = shape("path", {
          d: "M-40 31 Q-24 -45 43 -28 Q-22 -26 -40 31",
          fill: "#fffef2",
        });
        motion(
          slash,
          [
            { transform: tr(X(b) - 18, Y(b) + 16) },
            { transform: tr(X(b) + 15, Y(b) - 10), opacity: 0 },
          ],
          230,
        );
      } else {
        const flash = shape("path", {
          d: "M28 0L42 -11L40 -4L74 0L40 4L42 11Z",
          fill: "#fff3ae",
        });
        motion(
          flash,
          [{ transform: t }, { transform: t + " scale(.65)", opacity: 0 }],
          75,
        );
        const count =
          w === "Assaut" && mode === "burst"
            ? 3
            : w === "Pompe"
              ? 5
              : w === "Double"
                ? 2
                : w === "Minigun"
                  ? Math.min(3, (u.cad || 0) + 1)
                  : 1;
        for (let i = 0; i < count; i++) {
          const c =
            w === "AWP"
              ? "#d9f4ff"
              : jet
                ? "#ff8b38"
                : rocket
                  ? "#ffab50"
                  : "#ffdf95";
          const g = shape("g", { "data-cue": "trace" });
          const spread = w === "Assaut" ? 0 : (i - (count - 1) / 2) * 6;
          const width = jet ? 24 : rocket ? 10 : w === "Pompe" ? 2 : 4;
          shape(
            "line",
            {
              x1: 0,
              y1: spread,
              x2: Math.min(len * 0.43, jet ? 115 : 68),
              y2: spread,
              stroke: c,
              "stroke-width": width + 6,
              opacity: 0.32,
              "stroke-linecap": "round",
            },
            g,
          );
          shape(
            "line",
            {
              x1: 0,
              y1: spread,
              x2: Math.min(len * 0.43, jet ? 115 : 68),
              y2: spread,
              stroke: c,
              "stroke-width": width,
              "stroke-linecap": "round",
            },
            g,
          );
          motion(
            g,
            [
              { transform: t + " translateX(25px)" },
              {
                transform:
                  t +
                  " translateX(" +
                  Math.max(25, len - Math.min(len * 0.43, jet ? 115 : 68)) +
                  "px)",
              },
            ],
            duration,
            w === "Pompe" ? 0 : i * 38,
          );
        }
      }
    }
    sparks(b, duration, amber);
    return duration;
  }
  function watch(v) {
    const cells = watchCells(v, v.watch);
    caption(v, [[arrows[v.watch] + " VEILLE", "#ffe2a3"]], 0, "watch");
    cells.forEach((k, i) => {
      const [x, y] = k.split(",").map(Number);
      const box = shape("rect", {
        x: x * 100 + 5,
        y: y * 100 + 5,
        width: 90,
        height: 90,
        rx: 9,
        stroke: amber,
        fill: "#ffb34e33",
        "stroke-width": 4,
      });
      motion(
        box,
        [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }],
        500,
        i * 45,
      );
    });
  }
  function grenade(board, a, b, k, flight) {
    mount(board);
    if (!flight) return burst(b, k, 0);
    Stick.cue(
      board,
      s.units.find((v) => v.hp && atPoint(v, a)),
      "throw",
      0,
      b,
    );
    const bottle = k === "Molotov",
      col = bottle
        ? "#cb6934"
        : k === "Explosive"
          ? "#777c48"
          : k === "Flashbang"
            ? "#d8ecff"
            : "#8c9ca3";
    const shadow = shape("ellipse", { rx: 15, ry: 7, fill: "#16191888" });
    const ball = shape("g", { "data-cue": "flight" });
    shape(
      "rect",
      {
        x: -6,
        y: -20,
        width: 12,
        height: 15,
        rx: 2,
        fill: "#45433d",
        stroke: ink,
        "stroke-width": 3,
      },
      ball,
    );
    shape(
      "rect",
      {
        x: -12,
        y: -10,
        width: 24,
        height: bottle ? 34 : 26,
        rx: k === "Explosive" ? 10 : 4,
        fill: col,
        stroke: ink,
        "stroke-width": 4,
      },
      ball,
    );
    shape(
      "rect",
      { x: -8, y: -6, width: 4, height: 17, rx: 2, fill: "#ffffff93" },
      ball,
    );
    shape(
      "rect",
      {
        x: -11,
        y: 1,
        width: 22,
        height: 5,
        fill: bottle ? "#ffbf57" : "#efdfb1",
      },
      ball,
    );
    const frames = [],
      shades = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30,
        r = Math.min(t / 0.82, 1),
        x = X(a) + (X(b) - X(a)) * r,
        y = Y(a) + (Y(b) - Y(a)) * r;
      const h = reduced.matches
        ? 0
        : r < 1
          ? Math.min(116, Math.min(Y(a), Y(b)) - 22) * 4 * r * (1 - r)
          : Math.sin(((t - 0.82) / 0.18) * Math.PI) * 17;
      frames.push({
        transform:
          tr(x, y - h) + " rotate(" + (reduced.matches ? 0 : t * 450) + "deg)",
      });
      shades.push({ transform: tr(x, y + 12), opacity: 1 - h / 170 });
    }
    motion(shadow, shades, 515);
    motion(ball, frames, 515);
    if (bottle || k === "Fumigène") {
      const type = bottle ? "fire" : "smoke";
      for (const e of s.effects.filter(
        (e) => e.type === type && e.cells.includes(key(b.x, b.y)),
      )) {
        for (const pos of e.cells) {
          const cell = board.querySelector('[data-pos="' + pos + '"]');
          if (!cell) continue;
          // Delay only the new visual surface until the projectile lands.
          if (cell.classList.contains(type)) {
            cell.classList.remove(type);
            const surface = cell.animate([{ opacity: 1 }, { opacity: 1 }], {
              duration: 480 / speed(),
            });
            surface.onfinish = () => cell.classList.add(type);
          }
          for (const child of cell.querySelectorAll(".effectCount,.flameFX"))
            child.animate([{ opacity: 0 }, { opacity: 1 }], {
              delay: 475 / speed(),
              duration: 100,
              fill: "backwards",
            });
        }
      }
      burst(b, k, 510);
    }
  }
  function burst(p, k, delay) {
    const flash = k === "Flashbang",
      smoke = k === "Fumigène",
      fire = k === "Molotov";
    const t = tr(X(p), Y(p));
    const center = shape("circle", {
      r: 24,
      fill: flash ? "#f7ffff" : smoke ? "#ced6d9" : "#ffb355",
      stroke: flash ? "#accfff" : "#ffe6b7",
      "stroke-width": 1,
      "data-cue": "burst",
    });
    motion(
      center,
      [
        { transform: t + " scale(.3)", opacity: 0.9 },
        { transform: t + " scale(" + (flash ? 5 : 3) + ")", opacity: 0 },
      ],
      reduced.matches ? 120 : 400,
      delay,
    );
    if (reduced.matches) return;
    for (let i = 0; i < 21; i++) {
      const a = i * 2.4,
        r = 37 + ((i * 37) % 95),
        dx = Math.cos(a) * r,
        dy = Math.sin(a) * r;
      const haze = smoke || (!flash && !fire && i % 3 === 0);
      const col = haze
        ? smoke
          ? "#d2dbe1"
          : "#4d433b"
        : flash
          ? "#ecfbff"
          : i % 2
            ? "#ff862f"
            : "#ffe3a3";
      const part = haze
        ? shape("circle", { r: 34, fill: col })
        : shape("path", {
            d: fire
              ? "M0 10 Q-14 -10 3 -32 Q22 1 0 10"
              : "M0 0 L" + dx * 0.28 + " " + dy * 0.28,
            stroke: col,
            fill: col,
            "stroke-width": 4,
          });
      motion(
        part,
        [
          { transform: t + " scale(.2)", opacity: 0.95 },
          {
            transform: tr(X(p) + dx * 0.68, Y(p) + dy * 0.68),
            opacity: haze ? 0.4 : 0.9,
            offset: 0.46,
          },
          {
            transform:
              tr(X(p) + dx, Y(p) + dy - (haze || fire ? 42 : 0)) +
              " scale(" +
              (haze ? 1.5 : 0.6) +
              ")",
            opacity: 0,
          },
        ],
        haze ? 870 : fire ? 640 : flash ? 280 : 415,
        delay + i * 3,
      );
    }
  }
  function loss(board, v, delay, before, cause = "death") {
    const pawn = board.querySelector('[data-unit="' + CSS.escape(v.id) + '"]');
    const rate = speed();
    if (pawn && !reduced.matches)
      pawn.animate(
        [
          { filter: "brightness(1.7)", translate: "-3px 0" },
          { translate: "3px 0" },
          { filter: "none", translate: "0px 0" },
        ],
        { delay: delay / rate, duration: 145 / rate },
      );
    if (v.hp) return;
    const marker = shape("g", {});
    {
      const fallen = Stick.create(before || v, false);
      fallen.setAttribute("width", 100);
      fallen.setAttribute("height", 100);
      fallen.setAttribute("x", X(v) - 50);
      fallen.setAttribute("y", Y(v) - 50);
      marker.append(fallen);
      Stick.animate(fallen, cause, delay);
    }
    motion(
      marker,
      [{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
      delay + 1000,
    );
    caption(v, [["ÉLIMINÉ", "#ffb49a"]], delay + 360, "death");
    const loot = board.querySelector(
      '[data-pos="' + key(v.x, v.y) + '"] .groundLoot',
    );
    if (loot)
      loot.animate(
        [
          { opacity: 0 },
          {
            opacity: 1,
            translate: "0 -5px",
            filter: "drop-shadow(0 0 7px #ffcd52)",
            offset: 0.18,
          },
          { translate: "0 0", offset: 0.34 },
          { filter: "none", opacity: 1 },
        ],
        {
          delay: (delay + 510) / rate,
          duration: 820 / rate,
          fill: "backwards",
        },
      );
  }
  return { draw, grenade, reset };
})();
