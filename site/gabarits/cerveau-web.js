{
  const goods = [...Object.keys(W), ...Object.keys(accessories), 'Bombe', ...Object.keys(ARMURES)];
  const isRustGame = () => !net && !replayData && s?.ai && s.adversaire === 'cerveau';
  let worker, ready, pending, sequence = 0, shopping, turn, queued = [];
  let purchases, placement;

  function disconnect() {
    worker?.terminate();
    worker = ready = null;
    pending?.reject(new Error('Calcul interrompu'));
    pending = null;
    turn = shopping = null;
    queued = [];
  }

  function request(op, body) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      pending = { id, resolve, reject };
      worker.postMessage({ id, op, body });
    });
  }

  function connect() {
    if (ready) return ready;
    worker = new Worker('/cerveau-worker.js');
    worker.onmessage = ({ data }) => {
      if (data.id !== pending?.id) return;
      const reply = pending;
      pending = null;
      if (data.error) reply.reject(new Error(data.error));
      else reply.resolve(data.result);
    };
    worker.onerror = disconnect;
    ready = request('init', { goods, seed: Date.now() % 100000 });
    return ready;
  }

  function observeRoundStart() {
    s.cerveauKnown = {
      money: { ...s.money },
      units: s.units.filter(u => !u.dog).map(({ id, w, armor, inv }) => ({
        id, w, armor, inv: inv.slice()
      }))
    };
  }

  const prepareRoundBase = prepareRound;
  prepareRound = function (first) {
    prepareRoundBase(first);
    if (!aiSimulating && isRustGame()) {
      queued = [];
      observeRoundStart();
      save();
    }
  };

  const showMenu = menu;
  menu = function () {
    disconnect();
    showMenu();
    const cover = $('app').querySelector('.cover');
    const play = [...cover.querySelectorAll('button')].find(button => button.textContent === 'Jouer contre OMEGA');
    if (!play) return;
    cover.querySelector('h2').textContent = 'Hangar 17';
    const picker = el('select');
    picker.setAttribute('aria-label', 'Adversaire');
    for (const [value, name] of [['omega', 'Oméga (facile)'], ['cerveau', 'Cerveau Rust (normal)']]) {
      const option = el('option', name);
      option.value = value;
      picker.append(option);
    }
    const field = el('label', '', 'aiDifficulty');
    field.append(el('strong', 'Adversaire'), picker);
    cover.insertBefore(field, play);
    const status = el('p', '', 'muted');
    status.setAttribute('role', 'status');
    cover.insertBefore(status, play.nextSibling);
    play.textContent = 'Jouer contre Barry';
    play.onclick = async () => {
      if (picker.value === 'omega') return fresh(true);
      const serial = epoch;
      play.disabled = picker.disabled = true;
      status.textContent = 'Chargement du Cerveau Rust…';
      try {
        await connect();
        if (serial !== epoch) return;
        fresh(true);
        s.adversaire = 'cerveau';
        observeRoundStart();
        render();
      } catch (error) {
        disconnect();
        status.textContent = 'Cerveau Rust indisponible. Réessaie ou choisis Oméga. ' + error.message;
      } finally {
        play.disabled = picker.disabled = false;
      }
    };
  };

  const shop = aiShop;
  aiShop = function (team) {
    if (!purchases || team !== 'B') return shop(team);
    for (const [index, item] of purchases) shopBuy(s.units[index], item);
  };

  const deploy = deployDefaults;
  deployDefaults = function (team) {
    if (!placement || team !== 'B') return deploy(team);
    om410DeployBase(team);
    for (const [index, cell, direction] of placement) {
      Object.assign(s.units[index], { x: cell % N, y: Math.floor(cell / N), shield: direction });
    }
  };

  const advanceShop = nextShop;
  nextShop = async function () {
    if (!isRustGame() || s.stage !== 'shop' || s.shopTeam !== 'J') return advanceShop();
    if (shopping) return;
    const token = shopping = {};
    const serial = epoch;
    const app = $('app');
    const status = el('p', 'Barry prépare ses achats et son placement…', 'muted');
    status.setAttribute('role', 'status');
    app.after(status);
    app.inert = true;
    const current = () => shopping === token && serial === epoch && isRustGame() && s.stage === 'shop';
    try {
      await connect();
      if (!current()) return;
      const known = s.cerveauKnown;
      const { buys } = await request('shop', { state: s, team: 'B', known });
      if (!current()) return;
      const state = aiWith(s, () => {
        s.shopTeam = 'B';
        for (const [index, item] of buys) shopBuy(s.units[index], item);
        om410DeployBase('J');
        om410DeployBase('B');
        return s;
      });
      const { place } = await request('deploy', { state, team: 'B', known });
      if (!current()) return;
      purchases = buys;
      placement = place;
      advanceShop();
    } catch (error) {
      if (serial === epoch) alert('Le Cerveau Rust ne peut pas terminer les achats. Réessaie. ' + error.message);
    } finally {
      if (shopping === token) shopping = null;
      purchases = placement = null;
      app.inert = false;
      status.remove();
    }
  };

  const turnEnd = endTurn;
  endTurn = function () {
    if (!aiSimulating) queued = [];
    return turnEnd.apply(this, arguments);
  };

  function play(action) {
    if (!action) return false;
    if (action.op === 'hand') {
      const from = unit(action.id), to = unit(action.to);
      return alive(from) && alive(to) && from.t === s.turn && hand(from, to, action.k);
    }
    if (!aiTransition(s, action)) return false;
    aiApplyLive(action);
    return true;
  }

  const omegaStep = aiStep;
  aiStep = async function () {
    if (!isRustGame()) return omegaStep();
    if (paused || moving || turn || s.stage !== 'play' || s.turn !== 'B') return;
    if (queued.length && play(queued.shift())) return;
    queued = [];
    const token = turn = {};
    const serial = epoch;
    const signature = aiBoardKey(s);
    const current = () => serial === epoch && isRustGame() && s.stage === 'play' &&
      s.turn === 'B' && aiBoardKey(s) === signature;
    render();
    let result, failure;
    try {
      await connect();
      if (current()) result = await request('play', { state: s });
    } catch (error) {
      failure = error;
    } finally {
      if (turn === token) turn = null;
    }
    if (!current() || paused) {
      if (serial === epoch && !paused) schedule();
      return;
    }
    queued = result?.actions ?? [];
    if (!failure && play(queued.shift())) return;
    queued = [];
    paused = true;
    render();
    alert('Tour du Cerveau Rust interrompu. Clique sur Reprendre pour réessayer. ' +
      (failure?.message || 'Le moteur du jeu a refusé le coup proposé.'));
  };

  const draw = render;
  render = function () {
    draw();
    if (aiSimulating || !isRustGame() || s.stage !== 'play') return;
    const panel = $('app').querySelector('.turnPanel');
    if (panel) label(panel, turn ? 'Le Cerveau Rust réfléchit…' : 'Cerveau Rust (normal)');
  };
}
