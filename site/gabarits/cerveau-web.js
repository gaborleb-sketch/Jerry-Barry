// Cerveau Rust dans le navigateur : Barry joue au niveau normal ou difficile, avec la même réflexion que sur le PC.
// Une copie du cerveau (WebAssembly) par cœur du processeur, chacune dans un worker ; chaque tour est partagé entre elles
// (cerveau/js/partage.cjs) et donne exactement le tour que choisirait `cerveau serve` sur le PC.
// Inséré dans la page par construire.cjs (avec le codec, l'adaptateur et le partage du dossier cerveau/js).
{
  const require = () => { throw new Error('require indisponible') };
  const module_ = f => { const m = { exports: {} }; f(m); return m.exports };
  const codec = module_(function (module) {
/*@@CODEC@@*/
  });
  const adaptateur = module_(function (module) {
/*@@ADAPTATEUR@@*/
  });
  const partage = module_(function (module) {
/*@@PARTAGE@@*/
  });

  // Réflexion par niveau : la même que JOUER.bat (normal) et JOUER-DIFFICILE.bat (difficile).
  const NIVEAUX = {
    normal: { nom: 'Cerveau (normal)', budget: '60 32 30 1' },
    difficile: { nom: 'Cerveau (difficile)', budget: '120 64 60 1' }
  };
  const goods = [...Object.keys(W), ...Object.keys(accessories), 'Bombe', ...Object.keys(ARMURES), 'Armure restante', ...Object.keys(OBJETS)];
  const isRustGame = () => !net && !replayData && s?.ai && s.adversaire === 'cerveau';
  const niveauPartie = () => NIVEAUX[s?.cerveauNiveau] ? s.cerveauNiveau : 'normal';
  let workers = [], ready, readyNiveau, handlers, sequence = 0, shopping, turn, queued = [];
  let purchases, placement;

  function disconnect() {
    for (const w of workers) {
      w.terminate();
      for (const p of w.pending.values()) p.reject(new Error('Calcul interrompu'));
    }
    workers = [];
    ready = readyNiveau = handlers = null;
    turn = shopping = null;
    queued = [];
  }

  function send(w, op, body) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      w.pending.set(id, { resolve, reject });
      w.postMessage({ id, op, body });
    });
  }

  function connect(niveau = niveauPartie()) {
    if (ready && readyNiveau === niveau) return ready;
    disconnect();
    const n = Math.max(1, Math.min(16, navigator.hardwareConcurrency || 4));
    workers = Array.from({ length: n }, () => {
      const w = new Worker('/cerveau-worker.js');
      w.pending = new Map();
      w.onmessage = ({ data }) => {
        const p = w.pending.get(data.id);
        if (!p) return;
        w.pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error));
        else p.resolve(data.result);
      };
      w.onerror = event => {
        for (const p of w.pending.values()) p.reject(new Error(event.message || 'worker arrêté'));
        w.pending.clear();
      };
      return w;
    });
    readyNiveau = niveau;
    const current = ready = (async () => {
      await Promise.all(workers.map(w => send(w, 'init', { niveau })));
      const ask = partage(workers.map(w => line => send(w, 'cmd', line)));
      await ask('BUDGET ' + NIVEAUX[niveau].budget);
      await ask('SEED ' + Date.now() % 100000);
      handlers = adaptateur(ask, codec({ goods, CARTES, carteDe }), goods);
    })();
    current.catch(() => { if (ready === current) disconnect() });
    return current;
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
    for (const [value, name] of [['difficile', NIVEAUX.difficile.nom], ['normal', NIVEAUX.normal.nom], ['omega', 'Oméga (facile)']]) {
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
      // drapeaux, buttes, trous et boue (en test) : seul le niveau difficile sait y jouer
      const enTest = optionsPartie?.drapeau || optionsPartie?.armure || carteSpeciale(carteDe(optionsPartie?.carte)), niveau = enTest ? 'difficile' : picker.value;
      if (niveau === 'omega') return fresh(true);
      const serial = epoch;
      play.disabled = picker.disabled = true;
      status.textContent = 'Chargement du Cerveau…';
      try {
        await connect(niveau);
        if (serial !== epoch) return;
        await handlers.new();
        fresh(true);
        s.adversaire = 'cerveau';
        s.cerveauNiveau = niveau;
        observeRoundStart();
        save();
        render();
      } catch (error) {
        disconnect();
        status.textContent = 'Cerveau indisponible. Réessaie ou choisis Oméga. ' + error.message;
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
      let x = cell % N, y = Math.floor(cell / N);
      // le cerveau ne connaît que le grand plateau : ses cases de départ retirées passent de l'autre côté de la zone
      // (sur les cartes de CARTES, il connaît les vraies zones)
      if (s.bord && y < s.bord) y += 2;
      if (s.bord && x >= N - s.bord) x -= 4;
      Object.assign(s.units[index], { x, y, shield: direction });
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
      const { buys } = await handlers.shop({ state: s, team: 'B', known });
      if (!current()) return;
      const state = aiWith(s, () => {
        s.shopTeam = 'B';
        for (const [index, item] of buys) shopBuy(s.units[index], item);
        om410DeployBase('J');
        om410DeployBase('B');
        return s;
      });
      const { place } = await handlers.deploy({ state, team: 'B', known });
      if (!current()) return;
      purchases = buys;
      placement = place;
      advanceShop();
    } catch (error) {
      if (serial === epoch) alert('Le Cerveau ne peut pas terminer les achats. Réessaie. ' + error.message);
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
      if (current()) result = await handlers.play({ state: s });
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
    // petit plateau : si le cerveau vise une case retirée, Oméga joue ce coup à sa place
    if (!failure && bord()) return omegaStep();
    paused = true;
    render();
    alert('Tour du Cerveau interrompu. Clique sur Reprendre pour réessayer. ' +
      (failure?.message || 'Le moteur du jeu a refusé le coup proposé.'));
  };

  const draw = render;
  render = function () {
    draw();
    if (aiSimulating || !isRustGame() || s.stage !== 'play') return;
    const panel = $('app').querySelector('.turnPanel');
    if (panel) label(panel, turn ? 'Barry réfléchit…' : NIVEAUX[niveauPartie()].nom);
  };
}
