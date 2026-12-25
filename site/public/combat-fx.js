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
    layer.setAttribute("viewBox", `${bord() * 100} ${bord() * 100} ${largeurCarte() * 100} ${hauteurCarte() * 100}`);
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
      if (node.dataset.traveller) maskArrival(layer.parentNode,node,duration/rate-elapsed);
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
    const x = Math.min(largeurCarte() * 100 - 90, Math.max(90, X(p))),
      y =
        kind === "death"
          ? p.y === hauteurCarte() - 1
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
    const steps=fresh.filter(e=>e.kind==="drag");
    const carrier=p=>old.find(u=>u.hp&&atPoint(u,p))||state.units.find(u=>u.hp&&atPoint(u,p));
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
      } else if (kind === "jetpack") {
        travel(board,carrier(a),[a,b],true);
        impact=reduced.matches?0:520;
      } else if (kind === "drag") {
        continue;
      } else if (OBJETS_FX[kind]) {
        // objets (14 décembre) : chaque animation suit ce que le moteur a appliqué
        if(kind==="lasso" && steps.length) {
          travel(board,carrier(b),[b,...steps.map(z=>z.b)],false);
        }
        // Le moteur applique le piège avant d'émettre le pas correspondant.
        const step=steps.findIndex(z=>atPoint(z.b,b));
        if(step>=0 && ["mine","wire","beltShot"].includes(kind) && !reduced.matches)
          impact=250+160*(step+1);
        const d = impact;
        OBJETS_FX[kind](a, b, d, board, state, old);
        if(kind==="punch") impact=155;
        if(kind==="taser") impact=120;
        if (txt) caption(b, [[txt, OBJETS_COL[kind] || "#fff2cd"]], d, "objet");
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
        if (before?.armor > v.armor) {
          const heavy=before.armor>1;
          ring(e.b,heavy?"#ffd16a":"#7ddcff",delay,32);
          if(!reduced.matches) {
            for(const sign of [-1,1]){
              const shard=shape("path",{d:"M0 -12L14 -6L7 12L0 6Z",fill:heavy?"#ffc45c":"#72d6fc",stroke:ink,"stroke-width":2});
              motion(shard,[{transform:tr(X(e.b),Y(e.b)),opacity:0},{opacity:1,offset:.12},
                {transform:tr(X(e.b)+sign*42,Y(e.b)+22)+" rotate("+sign*95+"deg)",opacity:0}],360,delay);
            }
          }
        }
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
        badge.className="pendingGear";
        badge.append(Equipment.icon(e.type));
        badge.title = e.type + " · fin du tour adverse";
        badge.style.cssText =
          "position:absolute;bottom:1%;left:1%;z-index:11;pointer-events:none";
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
          ({ id, x, y, w, hp, armor, watch, cad, t, inv, dog, blind, dope }) => ({
            dope,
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
  const OBJETS_COL = {
    dope: "#9fe6b0", heal: "#9fe6b0", taser: "#ffe066", punch: "#ffd27a", wire: "#d4dbe0",
    belt: "#ff8675", beltShot: "#ff8675", mine: "#ff8b38", mineSet: "#ffbd60", wireSet: "#d4dbe0",
    crateSet: "#e3b23c", crateOff: "#e3b23c", breach: "#c3ccd4",
  };
  function ring(p, col, delay, r = 46) {
    const c = shape("circle", { cx: 0, cy: 0, r, fill: "none", stroke: col, "stroke-width": 7 });
    const t = tr(X(p), Y(p));
    motion(c, [{ transform: t + " scale(.3)", opacity: 0.95 }, { transform: t + " scale(1.15)", opacity: 0 }], 520, delay);
  }
  function trait(a, b, col, delay, width = 7, dash = null, duration = 420) {
    const l = shape("line", { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), stroke: col, "stroke-width": width, "stroke-linecap": "round", ...(dash ? { "stroke-dasharray": dash } : {}) });
    motion(l, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], duration, delay);
  }
  // Transporter une seule silhouette. Le plateau peut être reconstruit en plein vol.
  function maskArrival(board, node, ms) {
    const pawn = board.querySelector('.pawn[data-unit="'+CSS.escape(node.dataset.traveller)+'"]');
    if (pawn && ms>0) pawn.animate([{opacity:0},{opacity:0}],{duration:ms});
  }
  function travel(board, v, points, flight) {
    if (!v || reduced.matches || points.length < 2) return;
    for (const node of active.keys()) {
      if (node.dataset.traveller !== v.id) continue;
      node.remove();
      active.delete(node);
    }
    const start=points[0], end=points.at(-1), duration=flight?540:250+160*(points.length-1);
    const group=shape("g",{"data-traveller":v.id});
    const token=Stick.create(v);
    for(const [k,val] of Object.entries({width:100,height:100,x:-50,y:-50})) token.setAttribute(k,val);
    token.querySelector(".baseRing")?.remove();
    group.append(token);
    const frames=[];
    if(flight){
      if(end.x!==start.x) token.dataset.left=end.x<start.x?"1":"";
      Stick.pose(token,"idle",0);
      const pack=token.querySelector(".pack");
      if(pack) pack.insertAdjacentHTML("beforeend",'<path class="plume" stroke="#ff742b" stroke-width="5" fill="#ffef78" d="M5 40h12L10 73ZM20 36h12l-8 30Z"/>');
      for(let i=0;i<=16;i++){
        const f=i/16, h=Math.sin(f*Math.PI);
        frames.push({transform:tr(X(start)+(X(end)-X(start))*f,Y(start)+(Y(end)-Y(start))*f-90*h)+' rotate('+(end.x<start.x?-17:17)*h+'deg) scale('+(1+.15*h)+')'});
      }
      ring(start,"#ffb341",0,35);
      ring(end,"#b8eeff",duration-40,41);
      sparks(end,duration-40,"#fec479");
    }else{
      shape("ellipse",{rx:37,ry:14,fill:"none",stroke:"#ffd184","stroke-width":6},group);
      frames.push({transform:tr(X(start),Y(start))});
      for(const [i,p] of points.entries()){
        frames.push({offset:(250+160*i)/duration,transform:tr(X(p),Y(p))+" rotate("+(i===points.length-1?0:i%2?12:-12)+"deg)"});
        if(i) trait(points[i-1],p,"#ffcf83",250+(i-1)*160,4,"9 9",210);
      }
    }
    motion(group,frames,duration);
  }
  function pop(k,p,d,angle=0) {
    const g=shape("g",{"data-sprite":k}), pos=tr(X(p),Y(p));
    g.innerHTML=Equipment.art(k,-31,-31,62);
    motion(g,[{transform:pos+" translateY(-35px) scale(.5) rotate("+angle+"deg)",opacity:0},
      {transform:pos+" scale(1.2)",offset:.55,opacity:1},{transform:pos,opacity:0}],320,d);
  }
  function detonate(p,d,belt){
    const c=belt?"#ff5044":"#ffb627";
    ring(p,c,d,belt?105:78);
    if(reduced.matches)return;
    const pos=tr(X(p),Y(p));
    const flare=shape("path",{d:"M0 -58L12 -21L47 -41L26 -7L61 10L21 14L34 54L0 28L-35 47L-23 11L-57 -2L-18 -14L-28 -49L-5 -24Z",fill:"#fff6bd",stroke:c,"stroke-width":7});
    motion(flare,[{transform:pos+" scale(.15)"},{transform:pos+" scale(1.45)",offset:.48},{transform:pos+" scale(1.1)",opacity:0}],310,d);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const shard=shape("path",{d:belt?"M-5 -10H5V10H-5Z":"M-7 6L-2 -10L6 3Z",fill:c,stroke:ink,"stroke-width":2});
      motion(shard,[{transform:pos,opacity:0},{opacity:1,offset:.12},
        {transform:tr(X(p)+105*Math.cos(a),Y(p)+95*Math.sin(a)-(belt?0:30))+" rotate("+i*125+"deg)",opacity:0}],410+i*18,d);
    }
  }
  const OBJETS_FX = {
    punch(a,b,d,board,state,old){
      const src=old.find(u=>u.hp&&atPoint(u,a))||state.units.find(u=>atPoint(u,a));
      Stick.cue(board,src,"punch",d,b);
      trait(a,b,"#fff0af",d+90,10,null,135);
      sparks(b,d+155,"#ffd27a");
      ring(b,"#fff6b8",d+150,34);
    },
    dope(a,b,d,board,state){
      Stick.cue(board,state.units.find(u=>u.hp&&atPoint(u,a)),"surge",d);
      ring(b,"#ff593e",d); sparks(b,d+90,"#f7a2ff");
    },
    heal(a,b,d){
      trait(a,b,"#91ffc6",d,5,"10 10");ring(b,"#63faad",d+140);
      for(const x of [-23,0,23]){
        const plus=shape("path",{d:"M-13 0h26M0 -13v26",stroke:"#9dffd8","stroke-width":9});
        motion(plus,[{transform:tr(X(b)+x,Y(b)+16),opacity:0},{opacity:1,offset:.3},{transform:tr(X(b)+x,Y(b)-58),opacity:0}],485,d+120+Math.abs(x)*5);
      }
    },
    taser(a,b,d){
      const dx=X(b)-X(a),dy=Y(b)-Y(a);
      for(let i=0;i<3;i++){
        const pts=Array.from({length:9},(_,j)=>{
          const w=j===0||j===8?0:(j%2?1:-1)*(.06+i*.05);
          return [X(a)+dx*j/8-dy*w,Y(a)+dy*j/8+dx*w].join(",");
        });
        const bolt=shape("polyline",{points:pts.join(" "),stroke:["#009bff","#ffe066","#edffff"][i],"stroke-width":10-i*3,fill:"none","stroke-linejoin":"round"});
        motion(bolt,[{opacity:0},{opacity:1,offset:.15},{opacity:.2,offset:.5},{opacity:1,offset:.72},{opacity:0}],285,d+i*53);
      }
      sparks(b,d+120,"#afffff");
    },
    lasso(a,b,d){
      const mid=tr((X(a)+X(b))/2,(Y(a)+Y(b))/2-54);
      const loop=shape("ellipse",{rx:38,ry:23,stroke:"#ffd085","stroke-width":6,fill:"none"});
      motion(loop,[{transform:tr(X(a),Y(a))+" scale(.25)"},{transform:mid+" rotate(-25deg)",offset:.48},
        {transform:tr(X(b),Y(b)),offset:.8},{transform:tr(X(b),Y(b))+" scale(.8)",opacity:0}],310,d);
      const line=shape("path",{d:`M${X(a)} ${Y(a)} Q${(X(a)+X(b))/2} ${(Y(a)+Y(b))/2-96} ${X(b)} ${Y(b)}`,fill:"none",stroke:"#f5bb64","stroke-width":5,pathLength:1,"stroke-dasharray":"1"});
      motion(line,[{strokeDashoffset:1},{strokeDashoffset:0,offset:.68},{opacity:0,strokeDashoffset:-1}],390,d);
    },
    wire:(a,b,d)=>{sparks(b,d,"#d4dbe0");ring(b,"#ff7864",d,36)},
    mine:(a,b,d)=>detonate(b,d,false),
    belt:(a,b,d)=>detonate(b,d,true),
    beltShot:(a,b,d)=>detonate(b,d,true),
    wireSet:(a,b,d)=>pop("Barbelés",b,d,-45),
    mineSet:(a,b,d)=>pop("Mine",b,d),
    crateSet:(a,b,d)=>pop("Caisse",b,d,12),
    crateOff:(a,b,d)=>{sparks(b,d,"#e3b23c");ring(b,"#e3b23c",d+80,44)},
    breach:(a,b,d)=>{pop("Outil de brèche",b,d,-70);sparks(b,d+160,"#c3ccd4")},
  };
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
      b, k,
    );
    const bottle = k === "Molotov";
    const shadow = shape("ellipse", { rx: 15, ry: 7, fill: "#16191888" });
    const ball = shape("g", { "data-cue": "flight", "data-kind": k });
    ball.innerHTML=Equipment.art(k,-25,-25,50);
    const release=reduced.matches?0:220;
    const source=board.querySelector('[data-pos="'+key(a.x,a.y)+'"] .actor');
    const handX=source?.dataset.left?-26:26;
    const frames = [],
      shades = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30,
        r = Math.min(t / 0.82, 1),
        x = X(a) + (X(b) - X(a)) * r + handX*(1-r),
        y = Y(a) + (Y(b) - Y(a)) * r - 34*(1-r);
      const h = reduced.matches
        ? 0
        : r < 1
          ? Math.min(116, Math.min(Y(a), Y(b)) - 22) * 4 * r * (1 - r)
          : Math.sin(((t - 0.82) / 0.18) * Math.PI) * 17;
      frames.push({
        opacity: i ? 1 : 0,
        transform:
          tr(x, y - h) + " rotate(" + (reduced.matches ? 0 : t * 450) + "deg)",
      });
      shades.push({ transform: tr(x, y + 12), opacity: i ? 1 - h / 170 : 0 });
    }
    motion(shadow, shades, 515-release, release);
    motion(ball, frames, 515-release, release);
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
      [{ opacity: 0 }, { opacity: 1, offset: .01 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
      1000, delay,
    );
    caption(v, [[v.aTerre ? "À TERRE" : "ÉLIMINÉ", "#ffb49a"]], delay + 360, "death");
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
