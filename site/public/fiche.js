// The card reads the selected unit on each render. Only drawer visibility is UI state.
const fiche = (() => {
  let pinned = null;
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
    if (item && typeof OBJETS !== "undefined" && item in OBJETS) emblem.append(objetIcon(item));
    else emblem.append(symbol(paths[item] || "M8 16h16M16 8v16"));
    cell.append(
      el("small", "Équipement " + index),
      emblem,
      el("b", nomObjet(item) || "Vide"),
    );
    return cell;
  }
  function figure(v) {
    const figure = el("div", "", "rpgFigure");
    figure.append(
      Stick.create(v, false),
      el("b", v.dope ? "Poings" : v.dog ? "Morsure" : v.w === "Double" ? "Double pistolet" : v.w),
    );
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
      return;
    }
    const card = el("div", "", "rpgCard " + (v.t === "B" ? "rpgBarry" : ""));
    card.id = "unitLoadout";
    card.dataset.unitId = v.id;
    card.setAttribute("aria-label", "Équipement de " + v.id);
    const top = el("div", "", "rpgTop"),
      body = el("div", "", "rpgBody");
    top.append(
      el("strong", v.id),
      meter(
        v.dopeHp > 0 ? v.hp - v.dopeHp + " + " + v.dopeHp : v.hp,
        "PV",
        "M16 27 5 16C-3 5 11 1 16 10C21 1 35 5 27 16Z",
      ),
      meter(v.armor, "ARM", "M16 3 28 8V15Q27 24 16 29Q5 24 4 15V8Z M16 8V23"),
    );
    if (v.dog) {
      const dog = figure(v);
      dog.style.gridColumn = "span 2";

      const cargo = slot("A", v.inv[0]);
      cargo.firstChild.textContent = "Transport";
      if (W[v.inv[0]]) cargo.children[1].replaceChildren(svgIcon(v.inv[0]));
      body.append(dog, cargo);
    } else body.append(slot("A", v.inv[0]), figure(v), slot("B", v.inv[1]));
    const open = btn("Équipement", () => toggle(true), false, "rpgOpen");
    const close = btn("", () => toggle(false), false, "rpgClose");
    const pin = symbol("M11 4H21M13 4V13L7 19V21H25V19L19 13V4M16 21V29");
    close.append(pin);
    open.prepend(pin.cloneNode(true));
    close.title = "Désépingler la fiche pour toutes les unités";
    open.title = "Épingler la fiche pour toutes les unités";
    close.setAttribute("aria-label", "Désépingler et fermer la fiche");
    open.setAttribute("aria-controls", card.id);
    top.append(close);
    card.append(top, body);
    function toggle(show, userAction = true) {
      if (userAction) pinned = show;
      card.classList.toggle("expanded", show);
      open.setAttribute("aria-expanded", String(show));
      if (userAction) (show ? close : open).focus({ preventScroll: true });
    }
    toggle(pinned ?? inventoryDesktop.matches, false);
    panel.append(card);
    Stick.linkPortrait(
      document.querySelector(
        '.board .pawn[data-unit="' + CSS.escape(v.id) + '"] .actor',
      ),
      card.querySelector(".actor"),
    );
    panel.append(open);
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.querySelector(".rpgCard.expanded"))
      document.querySelector(".rpgClose")?.click();
  });
  return {
    render,
    reset() {
      pinned = null;
    },
  };
})();
