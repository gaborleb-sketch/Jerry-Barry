// The card reads the selected unit on each render. Only drawer visibility is UI state.
const fiche = (() => {
  let openedFor = null;
  const paths = {
    Kit: "M4 9h24v18H4z M11 9V5h10v4 M4 15h24 M10 14v4m12-4v4 M13 22h6",
    Bombe:
      "M4 8h24v20H4z M9 8V5q0-4 5-2l6 5 M8 12h16v7H8z M11 15h1m4 0h1m4 0h1 M10 23h3m5 0h4",
    Explosive:
      "M12 9V5h8v4 M18 5h6l4 7 M11 10Q5 16 8 24Q16 32 24 24Q27 16 21 10Z M9 16h14M8 22h16 M16 11v16",
    Flashbang:
      "M10 10h12v18H10z M13 10V5h8l6 6 M16 13l-3 6h6l-3 6 M4 7l2 2M5 16H2M26 17h4",
    Molotov:
      "M13 11h6v5l4 5v8H9v-8l4-5z M10 23h12 M16 11q-5-3 1-9q0 4 4 4q2 4-5 5",
    Fumigène:
      "M10 13h12v15H10z M10 18h12M10 24h12 M16 10c-8-4 8-4 0-8 M23 10c-4-3 4-3 2-6",
    "Chaussures rapides":
      "M4 24h24v-5l-8-2-6-7-5 3v6H4z M4 28h24 M2 9h6M3 14h3",
  };
  function svg(view, content) {
    const image = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    image.setAttribute("viewBox", view);
    image.setAttribute("aria-hidden", "true");
    image.innerHTML = content;
    return image;
  }
  function symbol(d) {
    return svg(
      "0 0 32 32",
      '<path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none" d="' +
        d +
        '"/>',
    );
  }
  function slot(index, item) {
    const cell = el("div", "", "rpgSlot");
    if (item === "Kit" || item === "Bombe") cell.classList.add("rpgGoal");
    if (!item) cell.classList.add("rpgEmpty");
    const emblem = el("span");
    emblem.append(symbol(paths[item] || "M8 16h16M16 8v16"));
    cell.append(
      el("small", "Équipement " + index),
      emblem,
      el("b", item || "Vide"),
    );
    return cell;
  }
  function figure(v) {
    const figure = el("div", "", "rpgFigure");
    const man = svg(
      "0 0 100 118",
      `
    <ellipse cx="50" cy="111" rx="33" ry="5" fill="#06131e"/>
    <g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M50 33V73L34 88 27 107H19M50 73L65 86 73 107H81" stroke-width="10"/>
      <path d="M49 40L28 50 38 69 M51 40L72 45 68 58" stroke-width="9"/>
      <circle cx="50" cy="20" r="15" fill="currentColor"/>
      <path d="M44 19h19" stroke="#142838" stroke-width="8"/>
      <path d="M54 18h7" stroke="white" stroke-width="2"/>
    </g>`,
    );
    const weapon = svgIcon(v.w);
    weapon.setAttribute("x", v.w === "Pistolet" ? 29 : 13);
    weapon.setAttribute("y", 34);
    weapon.setAttribute("width", 79);
    weapon.setAttribute("height", 53);
    weapon.setAttribute("transform", "rotate(-13 50 59)");
    weapon.setAttribute("class", "held");
    man.append(weapon);
    for (const [x, y] of [[38, 68], v.w === "Pistolet" ? [53, 60] : [68, 54]]) {
      const hand = document.createElementNS(man.namespaceURI, "circle");
      for (const [k, val] of Object.entries({
        cx: x,
        cy: y,
        r: 5,
        fill: "currentColor",
        stroke: "#0b1722",
        "stroke-width": 2,
      }))
        hand.setAttribute(k, val);
      man.append(hand);
    }
    figure.append(man, el("b", v.w));
    return figure;
  }
  function meter(value, label, path) {
    const pill = el("span", value + " " + label);
    pill.prepend(symbol(path));
    return pill;
  }
  function render(panel) {
    const v = current();
    if (
      s.stage !== "play" ||
      !alive(v) ||
      v.t !== (net?.team || s.turn) ||
      replayData
    ) {
      openedFor = null;
      return;
    }
    if (openedFor !== v.id) openedFor = null;
    const card = el("div", "", "rpgCard " + (v.t === "B" ? "rpgBarry" : ""));
    card.id = "unitLoadout";
    card.setAttribute("aria-label", "Équipement de " + v.id);
    const top = el("div", "", "rpgTop"),
      body = el("div", "", "rpgBody");
    top.append(
      el("strong", v.id),
      meter(v.hp, "PV", "M16 27 5 16C-3 5 11 1 16 10C21 1 35 5 27 16Z"),
      meter(v.armor, "ARM", "M16 3 28 8V15Q27 24 16 29Q5 24 4 15V8Z M16 8V23"),
    );
    if (v.dog) {
      const dog = el("div", "", "rpgFigure");
      dog.style.gridColumn = "span 2";
      dog.append(Stick.create(v, false), el("b", "Morsure"));
      const cargo = slot("A", v.inv[0]);
      cargo.firstChild.textContent = "Transport";
      if (W[v.inv[0]]) cargo.children[1].replaceChildren(svgIcon(v.inv[0]));
      body.append(dog, cargo);
    } else body.append(slot("A", v.inv[0]), figure(v), slot("B", v.inv[1]));
    const open = btn("Équipement", () => toggle(true), false, "rpgOpen");
    const close = btn("×", () => toggle(false), false, "rpgClose");
    close.setAttribute("aria-label", "Fermer la fiche");
    open.setAttribute("aria-controls", card.id);
    top.append(close);
    card.append(top, body);
    function toggle(show, focus = true) {
      openedFor = show ? v.id : null;
      card.classList.toggle("expanded", show);
      open.setAttribute("aria-expanded", String(show));
      if (focus) (show ? close : open).focus({ preventScroll: true });
    }
    toggle(!!openedFor, false);
    panel.append(card);
    $("app").append(open);
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openedFor)
      document.querySelector(".rpgClose")?.click();
  });
  return {
    render,
    reset() {
      openedFor = null;
    },
  };
})();
