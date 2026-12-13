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
function draw() {
  const u = actor();
  for (let p of cells) {
    let x = X(p) - 32,
      y = Y(p) - 32,
      t = g.site(p.x, p.y);
    box(x, y, 64, 64, "#222e39");
    box(
      x + 1,
      y + 1,
      62,
      62,
      t ? "#706044" : (p.x + p.y) % 2 ? "#394956" : "#354551",
    );
    box(x + 5, y + 5, 3, 3, "#62717a");
    if (t) {
      let mid = cells.filter((q) => g.site(q.x, q.y) === t)[4];
      if (key(mid) === key(p)) textAt(p, t, gold, 61);
      else textAt(p, "∙", gold);
    }
    if (s.stage === "deploy" && g.spawn(team() === s.attack, p.x, p.y))
      tint([key(p)], color[team()] + "55");
    if (s.crates.includes(key(p)))
      c.drawImage(assets["crate.svg"], x + 1, y + 1, 62, 62);
  }
  for (let v of g.vehicles)
    if (v.cells.every((k) => s.crates.includes(k)))
      c.drawImage(assets[v.asset], 64 * v.x, 64 * v.y, 64 * v.w, 64 * v.h);
  for (let wall of s.walls) {
    let [a, b] = wall.split("|").map(parse),
      x = (X(a) + X(b)) / 2,
      y = (Y(a) + Y(b)) / 2,
      w = a.x === b.x ? 68 : 13,
      h = 81 - w;
    box(x - w / 2 - 3, y - h / 2, w + 6, h + 7, "#101922", 3);
    box(x - w / 2, y - h / 2, w, h, "#cad6d8", 2);
  }
  if (s.brief) textAt(g.CASH, "▣ €", gold);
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
    ks.forEach((k) => textAt(parse(k), g.arrows[d], color[v.t], 32));
  }
  for (let e of s.pending) {
    if (e.type === "Explosive") tint(g.area(e), "#ff534235");
    box(X(e) - 30, Y(e) - 24, 60, 48, "#981f27", 10);
    textAt(e, e.type === "Explosive" ? "HE" : "FL");
    textAt(e, "FIN", gold, 14, 17);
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
          box(X(p) - 6, Y(p) - 6, 12, 12, color[u.t], 6);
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
    box(X(p) - 31, Y(p) - 26, 62, 52, gold, 6);
    textAt(p, "×" + list.length, "#181e27", 21, -11);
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
        y = Y(v),
        r = v.t === "J" ? 29 : 9;
      if (v.id === id) box(x - 32, y - 32, 64, 64, "#fff", r);
      box(x - 29, y - 29, 58, 58, "#09131d", r);
      box(x - 25, y - 25, 50, 50, color[v.t], r);
      textAt(v, v.id, "#07131d", 24, -3);
      textAt(v, "•".repeat(v.hp) + "▴".repeat(v.armor), "#07131d", 17, 14);
      if (
        v.inv.includes("Bombe") ||
        v.inv.includes("Kit") ||
        loot(v).length ||
        (s.bomb && key(v) === key(s.bomb))
      ) {
        box(x - 24, y - 37, 48, 17, gold, 3);
        textAt(
          v,
          loot(v).length
            ? "↓" + loot(v).length
            : v.inv.includes("Kit")
              ? "KIT"
              : "B!",
          "#141c23",
          16,
          -28,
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
      for (let k of ["crate.svg", ...g.vehicles.map((v) => v.asset)])
        this.load.svg(k, "/" + k, { scale: 2 });
    },
    create() {
      scene = this;
      for (let k of ["crate.svg", ...g.vehicles.map((v) => v.asset)])
        assets[k] = this.textures.get(k).getSourceImage();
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
      ["move", "↗ Déplacer"],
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
