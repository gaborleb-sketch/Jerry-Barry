// The card reads the selected unit on each render. Only drawer visibility is UI state.
const fiche = (() => {
  let pinned = null;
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
    if (Equipment.has(item)) emblem.append(objetIcon(item));
    else emblem.append(symbol("M8 16h16M16 8v16"));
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
      Stick.create(v, false, { vivant: true }),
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
    if (v.armor) top.lastChild.firstChild.replaceWith(objetIcon(v.armor>1?"Lourde":"Légère"));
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
