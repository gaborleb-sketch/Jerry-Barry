// End-of-round presentation. The winner and the score always come from the game.
const victory = (() => {
  let last = "";
  function show(panel, state, sequential) {
    const winner = state.roundWinner,
      match = state.stage === "matchEnd";
    const bomb = state.bomb,
      blast = !!bomb && winner === state.attack && state.clock.defuse === 0;
    const disarmed = !!bomb && winner !== state.attack;
    const surrender = state.logs.slice(0, 3).some((l) => /abandonnent/.test(l));
    const drapeau = state.logs.slice(0, 3).some((l) => /drapeau rapporté/.test(l));
    const reason = drapeau
      ? "Le drapeau " + (winner === "J" ? "rouge" : "bleu") + " est rapporté"
      : surrender
      ? names[winner === "J" ? "B" : "J"] + " s’est rendu"
      : blast
      ? "La bombe a explosé"
      : disarmed
        ? "La bombe est désamorcée"
        : !bomb && state.clock.attack === 0
          ? state.mode === "tours"
            ? "Plus un seul tour pour poser la bombe"
            : "Plus de temps pour poser la bombe"
          : bomb &&
              state.units.some((u) => u.t !== winner && !u.dog && u.hp > 0)
            ? "Plus aucun kit pour désamorcer"
            : "Tout le camp adverse est éliminé";
    const stamp = [
      state.round,
      winner,
      state.score.J,
      state.score.B,
      reason,
    ].join("/");
    const play =
      sequential &&
      stamp !== last &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    last = stamp;
    panel.classList.add("resultCard");
    const relief = Reliefs.actif(); // en relief : une vraie scène (relief/scenes/victoire.js), avec ses propres effets
    const hero = el("div", "", "ceremony" + (winner === "B" ? " barry" : "") + (relief ? " enScene" : ""));
    const canvas = document.createElement("canvas"),
      copy = el("div", "", "winCopy");
    const heading = el("h1", names[winner]);
    heading.append(el("span", match ? "gagne le match" : "gagne la manche " + state.round));
    copy.append(
      heading,
      el("div", reason, "reason"),
    );
    hero.append(relief ? "" : canvas, copy);
    const score = el("div", "", "winScore");
    function side(t) {
      const label = el("span", names[t]);
      label.append(el("small", state.money[t] + " €"));
      return label;
    }
    score.append(
      side("J"),
      el("b", state.score.J + " – " + state.score.B),
      side("B"),
    );
    panel.append(hero, score);
    const rate =
      Number(replayData ? $("replaySpeed").value : $("fxRate").value) || 1;
    if (relief) {
      const equipe = (gagne) => state.units.filter((v) => !v.dog && (v.t === winner) === gagne && (!gagne || v.hp > 0)).map((v) => ({ ...v, watch: null, inv: v.inv || [] }));
      let gagnants = equipe(true);
      const poseur = disarmed && gagnants.findIndex((v) => v.x === bomb.x && v.y === bomb.y);
      if (poseur > 0) gagnants.unshift(...gagnants.splice(poseur, 1));
      if (!gagnants.length) gagnants = state.units.filter((v) => !v.dog && v.t === winner).slice(0, 1);
      hero.append(Reliefs.scene("victoire", { gagnants, perdants: equipe(false), camp: winner, match, joue: play, vitesse: rate,
        cause: drapeau ? "drapeau" : surrender ? "abandon" : blast ? "explosion" : disarmed ? "desamorce" : /éliminé/.test(reason) ? "elimine" : "temps" }));
    } else Stick.victoryCast(hero, state, disarmed, play, rate);
    if (!play) return;
    const delay = blast ? 830 : disarmed ? 1120 : 220;
    copy.animate(
      [
        { opacity: 0, transform: "scale(1.23)", filter: "blur(8px)" },
        {
          opacity: 1,
          transform: "scale(.98)",
          filter: "blur(0px)",
          offset: 0.75,
        },
        { opacity: 1, transform: "scale(1)" },
      ],
      {
        duration: 480 / rate,
        delay: delay / rate,
        fill: "backwards",
        easing: "ease-out",
      },
    );
    if (blast)
      hero.animate(
        [
          { transform: "translate(0)" },
          { transform: "translate(-4px,3px)" },
          { transform: "translate(4px,-3px)" },
          { transform: "translate(-2px,2px)" },
          { transform: "translate(0)" },
        ],
        { delay: 160 / rate, duration: 280 / rate },
      );
    if (relief) return;
    const c = canvas.getContext("2d");
    const start = performance.now();
    function frame(now) {
      if (!canvas.isConnected) return;
      const t = (now - start) * rate;
      if (t > 3700) {
        canvas.remove();
        return;
      }
      const w = hero.clientWidth,
        h = hero.clientHeight;
      if (canvas.width !== 2 * w || canvas.height !== 2 * h) {
        canvas.width = w * 2;
        canvas.height = h * 2;
      }
      c.setTransform(2, 0, 0, 2, w, h);
      c.clearRect(-w / 2, -h / 2, w, h);
      c.scale(Math.min(w / 680, h / 360), Math.min(w / 680, h / 360));
      if (blast) explosion(c, t);
      if (disarmed) secure(c, t);
      if (t > delay) celebrate(c, t - delay, winner);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function glow(c, x, y, r, colors) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function ring(c, r, color, width, end = 2 * Math.PI) {
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, end - Math.PI / 2);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function explosion(c, t) {
    if (t < 160) {
      c.fillStyle = "#ffae82";
      c.font = "bold 54px monospace";
      c.textAlign = "center";
      c.fillText("00:00", 0, 17);
      return;
    }
    const a = (t - 160) / 1000;
    c.save();
    c.globalAlpha = clamp(1 - a / 1.8);
    for (let i = 0; i < 38; i++) {
      const angle = i * 2.4,
        r = (1 - Math.exp(-a * 3)) * (90 + (i % 11) * 18);
      glow(
        c,
        Math.cos(angle) * r,
        Math.sin(angle) * r * 0.69 - a * 48,
        42 + a * 60,
        ["#291f1dee", "#493325cc", "#211b1800"],
      );
    }
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = clamp(1 - a / 1.1);
    ring(c, 520 * (1 - Math.exp(-a * 4)), "#ffb665", 8 / (1 + 20 * a));
    for (let i = 0; i < 25; i++) {
      const angle = i * 2.4,
        r = (1 - Math.exp(-a * 6)) * (55 + (i % 8) * 21);
      glow(
        c,
        Math.cos(angle) * r,
        Math.sin(angle) * r * 0.73 - a * 25,
        60 + (i % 5) * 11,
        ["#fff788", "#ff7214aa", "#ff370000"],
      );
    }
    glow(c, 0, 0, Math.max(15, 420 - a * 470), [
      "#ffffef",
      "#ffac34",
      "#f63c0000",
    ]);
    c.restore();
    c.save();
    for (let i = 0; i < 150; i++) {
      const angle = i * 2.4,
        r = (((i % 19) * 43 + 90) * Math.log1p(a * 3)) / 3;
      c.globalAlpha = clamp(1 - a / (0.45 + (i % 12) * 0.15));
      c.strokeStyle = i % 3 ? "#ffab3f" : "#fffaca";
      c.lineWidth = 1 + (i % 3);
      c.beginPath();
      c.moveTo(Math.cos(angle) * r, Math.sin(angle) * r + 85 * a * a);
      c.lineTo(
        Math.cos(angle) * (r + 14),
        Math.sin(angle) * (r + 14) + 85 * a * a,
      );
      c.stroke();
    }
    c.restore();
  }
  function secure(c, t) {
    const p = clamp(t / 680),
      q = clamp((t - 680) / 290);
    c.save();
    c.globalAlpha = clamp((1300 - t) / 225);
    c.lineCap = "round";
    ring(c, 79, "#123b40", 8);
    ring(c, 79, "#65fcd1", 8, Math.PI * 2 * p);
    glow(c, 0, 0, 137, ["#16b89280", "#02695100"]);
    if (p < 1) {
      c.font = "bold 26px monospace";
      c.fillStyle = "#d5fff2";
      c.textAlign = "center";
      c.fillText(Math.floor(100 * p) + " %", 0, 9);
    } else {
      c.lineJoin = "round";
      c.lineWidth = 12;
      c.strokeStyle = "#c2ffea";
      c.setLineDash([115 * q, 130]);
      c.beginPath();
      c.moveTo(-34, 1);
      c.lineTo(-9, 26);
      c.lineTo(39, -24);
      c.stroke();
    }
    c.restore();
  }
  function celebrate(c, t, winner) {
    const a = t / 1000;
    c.save();
    c.globalAlpha = clamp(1 - a / 2.5);
    for (let i = 0; i < 110; i++) {
      const dir = i % 2 ? 1 : -1;
      c.save();
      c.translate(
        dir * (60 + (i % 29) * 9 + 135 * a),
        185 - (170 + (i % 17) * 29) * a + 175 * a * a,
      );
      c.rotate(i + 3 * a);
      c.fillStyle =
        i % 4 === 0 ? "#ffe6a4" : winner === "J" ? "#74caff" : "#ff7169";
      c.fillRect(0, 0, 3 + (i % 3), 6 + (i % 7));
      c.restore();
    }
    c.restore();
  }
  return {
    show,
    clear() {
      last = "";
    },
  };
})();
