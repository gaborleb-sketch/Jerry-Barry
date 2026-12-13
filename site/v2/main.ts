import Phaser from "phaser";
type Point = { x: number; y: number };
const $ = (q: string) => document.querySelector(q) as HTMLElement;
const color = { J: "#50e4df", B: "#ffa464" },
  gold = "#ffda70",
  red = "#ff634e",
  name = { J: "Jerry", B: "Barry" };
const key = (p: Point) => p.x + "," + p.y,
  pos = (p: Point) => String.fromCharCode(65 + p.x) + (p.y + 1);
const cells = Array.from({ length: 289 }, (_, i) => ({
  x: i % 17,
  y: Math.floor(i / 17),
}));
const parse = (k) => {
  let [x, y] = k.split(",").map(Number);
  return { x, y };
};
let g = game(),
  s = g.get(),
  id = "J3",
  hover = null,
  mode = "move",
  inspect = null,
  busy = false,
  msg = "",
  cover = false;
const actor = () => s.units.find((u) => u.id === id);
const team = () => (s.stage === "play" ? s.turn : s.shopTeam);
const visible = (u) => !["shop", "deploy"].includes(s.stage) || u.t === team();
const demo = !location.search.includes("local");
if (demo) {
  for (let i = 0; i < 4; i++) g.apply(s.shopTeam, { op: s.stage + "Done" });
  // Hand-placed combat study. Subsequent actions use game.apply.
  const layout = [
    [3, 6, "Assaut", "Bombe"],
    [13, 11, "Pompe", "Molotov"],
    [6, 6, "Assaut", "Flashbang"],
    [4, 12, "Double", "Fumigène"],
    [10, 12, "AWP"],
    [12, 7, "AWP", "Kit"],
    [7, 13, "Pompe", "Kit"],
    [10, 6, "Assaut", "Kit"],
    [9, 4, "Double", "Kit"],
    [14, 7, "Pistolet", "Kit"],
  ];
  s.units.forEach((u, i) => {
    const [x, y, w, k] = layout[i];
    Object.assign(u, {
      x,
      y,
      w,
      inv: k ? [k] : [],
      armor: i % 3 === 0 ? 1 : 0,
    });
  });
  Object.assign(s, {
    turn: "J",
    round: 4,
    score: { J: 2, B: 1 },
    money: { J: 450, B: 600 },
  });
  Object.assign(s.units[7], { hp: 0, inv: [] });
  s.drops = ["Assaut", "Kit"].map((k) => ({ x: 10, y: 6, k }));
  s.pending = [{ x: 8, y: 11, type: "Explosive", source: "B2", owner: "B" }];
  s.units[5].watch = 6;
  inspect = { x: 10, y: 6 };
}
const assets = {};
let scene, tex, c: CanvasRenderingContext2D;
const X = (p) => p.x * 64 + 32,
  Y = (p) => p.y * 64 + 32;
function box(x, y, w, h, fill, r = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function textAt(p, str, fill = "#fff", size = 22, dy = 0) {
  c.font = "bold " + size + "px monospace";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = fill;
  c.fillText(str, X(p), Y(p) + dy);
}
function line(a, b, col, w = 5, arc = 0) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(X(a), Y(a));
  c.quadraticCurveTo((X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2 - arc, X(b), Y(b));
  c.stroke();
}
function tint(keys, col) {
  keys.forEach((k) => {
    let p = parse(k);
    box(X(p) - 30, Y(p) - 30, 60, 60, col, 4);
  });
}
let cacheKey = "",
  floor = document.createElement("canvas");
floor.width = floor.height = 1088;
function terrain() {
  const signature = JSON.stringify([s.walls, s.crates]);
  if (signature === cacheKey) {
    c.drawImage(floor, 0, 0);
    return;
  }
  const out = c;
  c = floor.getContext("2d")!;
  c.save();
  c.filter = "saturate(155%) contrast(112%)";
  c.drawImage(assets["hangar.svg"], 0, 0, 1088, 1088);
  c.restore();
  // Alternating warm skylights and blue shadows over the loading bay.
  const light = c.createLinearGradient(0, 0, 1088, 450);
  for (let [i, a] of [
    0, 0.08, 0.19, 0.24, 0.31, 0.46, 0.54, 0.59, 0.65, 0.82, 0.92, 1,
  ].entries())
    light.addColorStop(
      a,
      [
        "#12233c66",
        "#172c4344",
        "#ffd38138",
        "#ffebac36",
        "#14263555",
        "#17293c30",
        "#fff2c446",
        "#ffe29b29",
        "#18244548",
        "#13294239",
        "#ffcb7138",
        "#10182860",
      ][i],
    );
  c.fillStyle = light;
  c.fillRect(0, 0, 1088, 1088);
  for (let p of cells) {
    c.strokeStyle = "#1b201d50";
    c.lineWidth = 1.6;
    c.strokeRect(64 * p.x, 64 * p.y, 64, 64);
    let t = g.site(p.x, p.y);
    if (t) {
      let zone = cells.filter((q) => g.site(q.x, q.y) === t);
      if (key(zone[Math.floor(zone.length / 2)]) === key(p)) {
        c.save();
        c.translate(X(p), Y(p));
        c.strokeStyle = "#ffdb76";
        c.lineWidth = 4;
        c.setLineDash([18, 7]);
        c.strokeRect(-94, -94, 188, 188);
        c.setLineDash([]);
        c.fillStyle = "#ffb94429";
        c.fillRect(-94, -94, 188, 188);
        c.restore();
      }
    }
  }
  for (let [thick, col, offset] of [
    [22, "#1c151573", 7],
    [17, "#27292a", 0],
    [12, "#666055", 0],
    [9, "#ddd1b6", -1],
    [3, "#fff2cd", -4],
  ] as const) {
    for (let wall of s.walls) {
      let [a, b] = wall.split("|").map(parse),
        x = (X(a) + X(b)) / 2 + offset,
        y = (Y(a) + Y(b)) / 2 + offset,
        horizontal = a.x === b.x;
      let w = horizontal ? 64 + thick : thick,
        h = horizontal ? thick : 64 + thick;
      box(x - w / 2, y - h / 2, w, h, col, 2);
    }
  }
  for (let wall of s.walls) {
    let [a, b] = wall.split("|").map(parse),
      x = (X(a) + X(b)) / 2,
      y = (Y(a) + Y(b)) / 2;
    for (let d of [-16, 16])
      if (a.x === b.x) box(x + d, y - 6, 2, 12, "#61594b");
      else box(x - 6, y + d, 12, 2, "#61594b");
  }
  c.save();
  c.shadowColor = "#120d09de";
  c.shadowBlur = 9;
  c.shadowOffsetX = 5;
  c.shadowOffsetY = 8;
  const intact = g.vehicles.filter((v) =>
    v.cells.every((k) => s.crates.includes(k)),
  );
  for (let k of s.crates)
    if (!intact.some((v) => v.cells.includes(k))) {
      let p = parse(k);
      c.drawImage(assets["crate.svg"], X(p) - 28, Y(p) - 28, 56, 56);
    }
  c.filter = "saturate(170%) contrast(115%)";
  for (let v of intact)
    c.drawImage(assets[v.asset], 64 * v.x, 64 * v.y, 64 * v.w, 64 * v.h);
  c.restore();
  c = out;
  cacheKey = signature;
  c.drawImage(floor, 0, 0);
}
function token(v) {
  const x = X(v),
    y = Y(v),
    j = v.t === "J",
    accent = color[v.t],
    edge = j ? "#047c89" : "#af4819",
    dark = "#101c25";
  c.save();
  c.translate(x, y);
  c.shadowColor = "#0c100ec9";
  c.shadowBlur = 7;
  c.shadowOffsetY = 6;
  if (id === v.id) {
    c.shadowColor = accent;
    c.shadowBlur = 16;
    box(-32, -32, 64, 64, "#fffce7", j ? 32 : 12);
  }
  box(-29, -26, 58, 56, dark, j ? 27 : 10);
  c.shadowBlur = c.shadowOffsetY = 0;
  box(-26, -23, 52, 49, edge, j ? 24 : 8);
  box(-26, -24, 52, 43, accent, j ? 22 : 8);
  // Helmet shell, inset visor and shoulder guards.
  box(-21, -33, 42, 38, dark, j ? 19 : 10);
  let shade = c.createLinearGradient(-14, -33, 12, -10);
  shade.addColorStop(0, "#fff");
  shade.addColorStop(0.26, accent);
  shade.addColorStop(1, edge);
  box(-18, -30, 36, 33, shade, j ? 16 : 8);
  box(-4, -30, 8, 14, "#10252d66", 2);
  box(-15, -18, 30, 12, dark, 5);
  box(-12, -16, 23, 3, "#ffffffaa", 2);
  for (let k of [-1, 1]) box(k * 23 - 4, -10, 8, 19, dark, 4);
  box(-20, -6, 40, 26, dark, 5);
  c.restore();
  textAt(v, v.id, accent, 22, 7);
  let n = v.hp + v.armor,
    w = 38 / n;
  for (let i = 0; i < n; i++)
    box(x - 19 + i * w, y + 21, w - 2, 6, i < v.hp ? "#b8ff88" : "#91cbff", 1);
}
function draw() {
  const u = actor();
  terrain();
  if (s.stage === "deploy")
    for (let p of cells)
      if (g.spawn(team() === s.attack, p.x, p.y))
        tint([key(p)], color[team()] + "66");
  if (s.bomb) textAt(s.bomb, "BOMBE", red, 19);
  for (let e of s.effects) {
    tint(e.cells, e.type === "fire" ? "#ff602a99" : "#b0c5d899");
    for (let k of e.cells)
      textAt(parse(k), (e.type === "fire" ? "♨" : "≋") + e.left);
  }
  for (let v of s.units) if (visible(v) && v.watch != null) watch(v, v.watch);
  function watch(v, d) {
    let ks = g.watchCells(v, d);
    tint(ks, "#ff994844");
    ks.forEach((k) => {
      c.save();
      c.shadowColor = "#140d06";
      c.shadowBlur = 5;
      const p = parse(k);
      c.translate(X(p), Y(p));
      c.rotate((d * Math.PI) / 4);
      c.beginPath();
      c.moveTo(-14, -11);
      c.lineTo(0, -23);
      c.lineTo(14, -11);
      c.strokeStyle = "#4a2116";
      c.lineWidth = 9;
      c.stroke();
      c.strokeStyle = "#ffb053";
      c.lineWidth = 5;
      c.stroke();
      c.restore();
    });
  }
  if (s.brief) {
    let x = X(g.CASH),
      y = Y(g.CASH);
    c.save();
    c.shadowColor = "#2a1c0c";
    c.shadowBlur = 8;
    c.shadowOffsetY = 4;
    box(x - 29, y - 29, 58, 58, "#ffdb68", 9);
    c.restore();
    c.drawImage(assets.cash, x - 28, y - 25, 56, 49);
  }
  for (let e of s.pending) {
    if (e.type === "Explosive") tint(g.area(e), "#ff534235");
    let x = X(e),
      y = Y(e);
    c.save();
    c.shadowColor = "#ff2400";
    c.shadowBlur = 14;
    box(x - 29, y - 29, 58, 58, "#ff5537", 29);
    c.restore();
    box(x - 25, y - 25, 50, 50, "#451719", 25);
    box(x - 10, y - 30, 20, 10, "#161c20", 3);
    box(x - 9, y - 32, 26, 4, "#ffdda0", 2);
    box(x + 14, y - 31, 5, 14, "#dbc89b", 2);
    textAt(e, e.type === "Explosive" ? "HE" : "FL");
    textAt(e, "FIN", gold, 13, 15);
  }
  if (
    cursor < 0 &&
    u &&
    s.stage === "play" &&
    u.hp &&
    u.t === team() &&
    !busy
  ) {
    if (mode === "move") {
      for (let path of g.legalPaths(id))
        if (path.length) {
          let p = path.at(-1);
          box(X(p) - 7, Y(p) - 7, 14, 14, "#0c262e", 7);
          box(X(p) - 5, Y(p) - 5, 10, 10, color[u.t], 5);
          if (hover && key(p) === key(hover)) {
            let a = u;
            for (let b of path) {
              line(a, b, color[u.t]);
              a = b;
            }
          }
        }
    }
    if (hover && mode !== "move") {
      let a = command(hover);
      if (valid(a)) {
        if (a.op === "watch") watch(u, a.d);
        else {
          if (a.op === "grenade" && a.k !== "Flashbang")
            tint(
              a.k === "Molotov" ? g.molotovArea(hover) : g.area(hover),
              "#ff564966",
            );
          line(u, hover, gold, 4, a.op === "grenade" ? 100 : 0);
        }
      }
    }
  }
  for (let p of s.drops) {
    let list = loot(p);
    box(X(p) - 30, Y(p) - 27, 60, 54, gold, 6);
    box(X(p) - 27, Y(p) - 24, 54, 27, "#28201d", 4);
    const weapon = list.find((k) => g.icons[k]);
    if (weapon) {
      c.save();
      c.translate(X(p) - 26, Y(p) - 21);
      c.scale(1.48, 1.48);
      c.fillStyle = "#fff4c7";
      c.fill(new Path2D(g.icons[weapon]));
      c.restore();
    }
    textAt({ ...p, x: p.x + 0.27 }, String(list.length), gold, 16, -10);
    textAt(
      p,
      (list.includes("Bombe") ? "B! " : "") +
        (list.includes("Kit") ? "KIT" : "◆"),
      "#181e27",
      17,
      12,
    );
  }
  for (let v of s.units)
    if (v.hp && visible(v)) {
      let x = X(v),
        y = Y(v);
      token(v);
      if (
        v.inv.includes("Bombe") ||
        v.inv.includes("Kit") ||
        loot(v).length ||
        (s.bomb && key(v) === key(s.bomb))
      ) {
        box(x - 24, y - 46, 48, 17, gold, 3);
        textAt(
          v,
          loot(v).length
            ? "↓" + loot(v).length
            : v.inv.includes("Kit")
              ? "KIT"
              : "B!",
          "#141c23",
          16,
          -37,
        );
      }
    }
  tex.refresh();
}
const loot = (p) => s.drops.filter((o) => key(o) === key(p)).map((o) => o.k);
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 1088,
  height: 1088,
  parent: "board",
  scene: {
    preload() {
      for (let k of [
        "hangar.svg",
        "crate.svg",
        ...g.vehicles.map((v) => v.asset),
      ])
        this.load.svg(k, "/" + k, { scale: k === "hangar.svg" ? 1 : 2 });
    },
    create() {
      scene = this;
      for (let k of [
        "hangar.svg",
        "crate.svg",
        ...g.vehicles.map((v) => v.asset),
      ])
        assets[k] = this.textures.get(k).getSourceImage();
      const board = $("#board");
      for (let i = 0; i < 17; i++) {
        for (const row of [true, false]) {
          const tick = document.createElement("span");
          tick.textContent = row ? String(i + 1) : String.fromCharCode(65 + i);
          tick.style.cssText =
            "position:absolute;font:bold 11px monospace;color:#acbdc9;pointer-events:none;transform:translate(-50%,-50%);" +
            (row ? "left:-16px;top:" : "top:-12px;left:") +
            ((i + 0.5) * 100) / 17 +
            "%";
          board.append(tick);
        }
      }
      const cash = new Image();
      cash.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(g.cashIcon()));
      assets.cash = cash;
      cash.onload = () => draw();
      tex = this.textures.createCanvas("floor", 1088, 1088);
      c = tex.context;
      this.add.image(0, 0, "floor").setOrigin(0);
      const point = (p) => ({
        x: Math.floor(p.x / 64),
        y: Math.floor(p.y / 64),
      });
      this.input.on("pointermove", (p) => {
        if (!busy && !cover) {
          hover = point(p);
          draw();
        }
      });
      this.input.on("pointerdown", (p) => clickCell(point(p)));
      render();
    },
  },
});
// CONTROLS
let buttons = [],
  receipts = [],
  history = [],
  cursor = -1,
  playing = false;
function btn(title, fn, on = false) {
  return (
    '<button class="' +
    (on ? "on" : "") +
    '" data-i="' +
    (buttons.push(fn) - 1) +
    '">' +
    title +
    "</button>"
  );
}
document.onclick = (e) => {
  let b = (e.target as HTMLElement).closest("[data-i]");
  if (b && !busy) buttons[+b.getAttribute("data-i")]();
};
function command(p) {
  const u = actor(),
    d = (Math.round((Math.atan2(p.x - u.x, u.y - p.y) * 4) / Math.PI) + 8) % 8;
  return {
    id,
    ...p,
    d,
    op:
      s.stage === "deploy"
        ? "deploy"
        : mode === "watch"
          ? "watch"
          : mode === "move"
            ? "move"
            : ["shoot", "knife", "burst"].includes(mode)
              ? "attack"
              : "grenade",
    k: mode,
  };
}
function valid(a) {
  try {
    game(structuredClone(s)).apply(team(), a);
    return true;
  } catch {
    return false;
  }
}
function select(v) {
  id = v.id;
  mode = "move";
  inspect = v;
  render();
}
function clock() {
  let t = s.bomb ? "defuse" : "attack",
    n = s.clock[t];
  return (
    (t === "attack" ? "ATQ " : "DÉS. ") +
    Math.floor(n / 60) +
    ":" +
    String(n % 60).padStart(2, "0")
  );
}
function render() {
  buttons = [];
  let t = team(),
    u = actor(),
    shop = s.stage === "shop",
    play = s.stage === "play",
    dep = s.stage === "deploy",
    tint = color[t];
  $("#board").style.visibility = cover || shop ? "hidden" : "visible";
  if (cover) {
    $("header").innerHTML = btn("Passer à " + name[t] + " • Révéler", () => {
      cover = false;
      render();
    });
    for (let q of ["footer", "#left", "#right"]) $(q).innerHTML = "";
    return;
  }
  $("header").innerHTML =
    '<small>JB / HANGAR 17</small><span style="color:var(--J)">● JERRY ' +
    s.score.J +
    "</span> MANCHE " +
    s.round +
    ' <span style="color:var(--B)">' +
    s.score.B +
    ' BARRY ■</span><strong style="color:' +
    tint +
    '">' +
    name[t] +
    " • " +
    (play ? s.ap + " PA" : shop ? "Achats" : dep ? "Placement" : "Fin") +
    '</strong><i id="time">' +
    (play ? clock() : "") +
    "</i>";
  $("footer").innerHTML = ["J", "B"]
    .map(
      (a) =>
        '<article style="--team:' +
        color[a] +
        '"><label>' +
        ((shop || dep) && a !== t ? "Masqué" : s.money[a] + " €") +
        "</label><b>" +
        name[a].toUpperCase() +
        " / " +
        (a === s.attack ? "ATTAQUE" : "DÉFENSE") +
        "</b><nav>" +
        s.units
          .filter((v) => !v.dog && v.t === a)
          .map((v) =>
            !visible(v)
              ? '<div class="card">' + v.id + " • ?</div>"
              : '<div data-i="' +
                (buttons.push(() => select(v)) - 1) +
                '" class="card ' +
                (v.hp ? "" : "dead ") +
                (v.id === id ? "picked" : "") +
                '"><b>' +
                v.id +
                "</b> " +
                (v.hp ? v.hp + " PV ◇ " + v.armor : "× ÉLIMINÉ") +
                '<div><svg width="25" height="17" viewBox="0 0 24 16"><path d="' +
                (g.icons[v.w] || "") +
                '"/></svg> ' +
                v.w +
                "</div><i>" +
                v.inv.join(" · ") +
                "</i>" +
                (v.blind ? " Flash " + v.blind : "") +
                "</div>",
          )
          .join("") +
        "</nav></article>",
    )
    .join("");
  let panel =
    "<section><h4>UNITÉ / " +
    (u.x >= 0 ? pos(u) : "RÉSERVE") +
    '</h4><h2 style="color:' +
    color[u.t] +
    '">' +
    id +
    " · " +
    u.w +
    "</h2><p>" +
    u.hp +
    " PV &nbsp; ◇ " +
    u.armor +
    " armure</p>" +
    u.inv.join(" · ") +
    "</section>";
  const action = (l, a) =>
    valid({ id, ...a }) ? btn(l, () => run({ id, ...a })) : "";
  if (play && u.hp && u.t === t && cursor < 0) {
    panel += "<section><h4>ORDRES</h4>";
    for (let [k, l] of [
      ["move", "Déplacer"],
      ["shoot", "◎ Tir"],
      ["watch", "◉ Surveiller"],
      ["knife", "Contact"],
      ["burst", "Rafale"],
      ...u.inv.map((k) => [k, k]),
    ]) {
      if (
        (k === "burst" && u.w !== "Assaut") ||
        ["Kit", "Bombe", "Chaussures rapides"].includes(k) ||
        (k === "watch" && !valid({ id, op: "watch", d: 0 }))
      )
        continue;
      panel += btn(
        l,
        () => {
          mode = k;
          render();
        },
        mode === k,
      );
    }
    for (let [op, l] of Object.entries({
      cash: "Mallette",
      reload: "Recharger",
      plant: "Poser",
      defuse: "Désamorcer",
      walkDone: "Stop",
    }))
      panel += action(l, { op });
    for (let k of loot(u)) panel += action("Prendre " + k, { op: "pickup", k });
    panel +=
      "<p>Survole la grille pour viser. Clique pour confirmer.</p></section>";
  }
  if (shop) {
    panel +=
      "<section>" +
      Object.entries({
        ...Object.fromEntries(Object.entries(g.W).map(([k, v]) => [k, v.p])),
        ...g.ARMURES,
        ...g.accessories,
      })
        .map(([k, p]) => action(k + " " + p + " €", { op: "buy", k }))
        .join("") +
      "</section>";
  }
  if (cursor < 0)
    panel += play
      ? btn("Fin du tour →", () => run({ op: "end" }))
      : shop || dep
        ? btn("Valider →", () => run({ op: s.stage + "Done" }))
        : btn("Continuer", () => {
            g.resetRound();
            id = s.units.find((v) => v.t === team()).id;
            receipts = [];
            history = [];
            cover = true;
            render();
          });
  $("#left").innerHTML = panel;
  $("#board").style.display = shop ? "none" : "";
  $("main").classList.toggle("shop", shop);
  let ground = inspect && loot(inspect).length ? inspect : s.drops[0];
  let right =
    "<section><h4>" +
    (demo ? "ÉTUDE DE COMBAT" : "DUEL LOCAL") +
    "</h4>" +
    btn("Nouveau duel", () => (location.search = "?local")) +
    btn("Scénario", () => (location.href = "/v2/")) +
    '<p id="msg">' +
    msg +
    "</p></section>";
  if (shop) {
    right +=
      '<section>Transférer à <select id="to">' +
      s.units
        .filter((v) => v.t === t && v.id !== id && !v.dog)
        .map((v) => "<option>" + v.id + "</option>")
        .join("") +
      "</select><p>" +
      [u.w, "Armure", ...u.inv]
        .map((k, i) =>
          btn(k, () =>
            run({
              op: "transfer",
              id,
              to: $("#to").value,
              kind: i === 0 ? "weapon" : i === 1 ? "armor" : "item",
              index: i - 2,
            }),
          ),
        )
        .join("") +
      "</p>" +
      action("Annuler les achats", { op: "shopReset" }) +
      "<p>" +
      receipts.join("<br>") +
      "</p></section>";
  } else if (dep)
    right += "<section>Choisis une fiche puis une case colorée.</section>";
  else {
    if (ground)
      right +=
        "<section><h4>AU SOL / " +
        pos(ground) +
        "</h4><h2><i>↓ " +
        loot(ground).join(" + ") +
        "</i></h2>" +
        s.units
          .filter((v) => !v.hp && key(v) === key(ground))
          .map((v) => v.id + " éliminé")
          .join(" ") +
        "</section>";
    for (let e of s.pending)
      right +=
        "<section><h4>EN ATTENTE / " +
        pos(e) +
        '</h4><h2 style="color:#ff8269">' +
        e.type +
        "</h2>Fin du tour " +
        name[e.owner === "B" ? "J" : "B"] +
        " · " +
        e.source +
        "</section>";
    for (let v of s.units)
      if (v.watch != null)
        right +=
          '<section style="color:' +
          color[v.t] +
          '">' +
          v.id +
          " " +
          g.arrows[v.watch] +
          " Surveillance · " +
          g.watchCells(v, v.watch).length +
          " cases</section>";
    if (history.length)
      right +=
        "<section>" +
        (cursor < 0
          ? btn("Revoir les actions", () => replay(0))
          : btn(playing ? "Pause" : "Lecture", () => {
              playing = !playing;
              render();
            }) +
            btn("Pas →", step) +
            btn("Direct", () => replay(-1))) +
        "</section>";
  }
  $("#right").innerHTML = right;
  draw();
}
async function clickCell(p) {
  if (busy || cover || s.stage === "shop") return;
  const same = inspect && key(inspect) === key(p);
  inspect = p;
  const v = s.units.find((v) => visible(v) && v.hp && key(v) === key(p));
  if (loot(p).length && !same) {
    msg = "Objets en " + pos(p) + " · Clique à nouveau pour agir";
    return render();
  }
  if (v && (mode === "move" || s.stage === "deploy" || cursor >= 0))
    return select(v);
  if (cursor >= 0) return render();
  let a = command(p);
  if (a.op === "move") {
    let path = g
      .legalPaths(id)
      .find((q) => q.length && key(q.at(-1)) === key(p));
    if (!path || (loot(p).length && !same)) return render();
    let t = team();
    for (let q of path) {
      await run({ op: "move", id, ...q });
      if (team() !== t || !s.walk || !actor().hp) break;
    }
  } else if (valid(a)) await run(a);
  else {
    msg = "Case indisponible";
    render();
  }
}
const delay = (n) => new Promise((r) => setTimeout(r, n));
async function pulse(a, b, col, arc = 0) {
  let dot = scene.add.circle(X(a), Y(a), arc ? 12 : 7, col);
  await new Promise((resolve) =>
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: arc ? 510 : 280,
      onUpdate: (t) => {
        let f = t.getValue();
        dot.setPosition(
          X(a) + (X(b) - X(a)) * f,
          Y(a) + (Y(b) - Y(a)) * f - 4 * arc * f * (1 - f),
        );
      },
      onComplete: resolve,
    }),
  );
  dot.destroy();
}
async function animateFrame(f) {
  let { a, before, after, events } = f,
    v = before.units.find((v) => v.id === a.id);
  if (a.op === "move" || a.op === "grenade")
    await pulse(v, a, 0xffdb66, a.op === "grenade" ? 110 : 0);
  if (a.op === "watch") {
    msg = a.id + " en surveillance " + g.arrows[a.d];
    $("#msg").textContent = msg;
    await delay(400);
  }
  let info = [];
  for (let e of events)
    if (["shot", "knife", "flameJet"].includes(e.kind)) {
      await pulse(e.a, e.b, 0xffad48);
      info.push(
        (a.op === "attack" ? "Tir " : "Réaction ") +
          pos(e.a) +
          " → " +
          pos(e.b),
      );
    } else if (e.kind === "blocked") info.push("BLOQUÉ");
  for (let e of before.pending)
    if (
      !after.pending.some((q) => key(q) === key(e) && q.source === e.source)
    ) {
      let ring = scene.add.circle(
        X(e),
        Y(e),
        12,
        e.type === "Explosive" ? 0xff6326 : 0xffffff,
        0.85,
      );
      scene.tweens.add({
        targets: ring,
        scale: 9,
        alpha: 0,
        duration: 700,
        onComplete: () => ring.destroy(),
      });
      info.push(e.type + " · " + pos(e));
    }
  for (let v of after.units) {
    let old = before.units.find((w) => w.id === v.id);
    if (!old) continue;
    let label =
      (old.armor > v.armor ? "−" + (old.armor - v.armor) + " ARM " : "") +
      (old.hp > v.hp
        ? "−" + (old.hp - v.hp) + " PV " + (!v.hp ? "ÉLIMINÉ" : "")
        : "");
    if (label) {
      info.push(v.id + " " + label);
      let pop = scene.add
        .text(X(v), Y(v), label, {
          font: "bold 25px Arial",
          backgroundColor: "#741e27",
        })
        .setOrigin(0.5);
      scene.tweens.add({
        targets: pop,
        y: Y(v) - 56,
        duration: 1200,
        onComplete: () => pop.destroy(),
      });
    }
  }
  msg = info.join(" · ") || (a.op === "watch" ? msg : "");
}
async function run(a) {
  if (busy || cursor >= 0) return;
  let before = structuredClone(s),
    t = team(),
    next = game(structuredClone(s));
  try {
    next.apply(t, a);
  } catch (e) {
    msg = e.message;
    render();
    return;
  }
  busy = true;
  let f = {
    before,
    after: structuredClone(next.get()),
    events: [
      ...next.trace().flatMap((q) => q.steps.flatMap((k) => k.events)),
      ...next.events(),
    ],
    a,
  };
  if (before.stage === "play") {
    history.push(f);
    await animateFrame(f);
  }
  g = next;
  s = g.get();
  if (a.op === "buy" || a.op === "transfer")
    receipts.push(
      a.id +
        " " +
        (a.k ||
          [
            before.units.find((v) => v.id === id).w,
            "Armure",
            ...before.units.find((v) => v.id === id).inv,
          ][a.kind === "weapon" ? 0 : a.kind === "armor" ? 1 : a.index + 2] +
            " → " +
            a.to) +
        " · " +
        (before.money[t] - s.money[t]) +
        " €",
    );
  if (a.op === "shopReset") receipts = [];
  if (t !== team() || before.stage !== s.stage) {
    cover = s.stage === "shop" || s.stage === "deploy";
    receipts = [];
    id = s.units.find((v) => v.t === team() && v.hp)?.id || id;
    inspect = null;
  }
  busy = false;
  mode = "move";
  render();
}
function replay(i) {
  cursor = i;
  playing = false;
  s = i < 0 ? g.get() : history[i].before;
  render();
}
async function step() {
  if (busy || cursor < 0) return;
  if (cursor >= history.length) return replay(-1);
  busy = true;
  let f = history[cursor++];
  s = f.before;
  await animateFrame(f);
  s = f.after;
  busy = false;
  render();
}
setInterval(() => {
  if (busy || !scene) return;
  if (playing) return step();
  if (!demo && cursor < 0 && s.stage === "play") {
    g.advance(1);
    if (s.stage !== "play") render();
    else $("#time").textContent = clock();
  }
}, 1000);
