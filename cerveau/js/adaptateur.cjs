// Adaptateur commun au serveur local et au worker du navigateur.
module.exports = function adaptateur(ask, codec, goods, seconds = 8, record = () => {}) {
  let phase;

  function view(state, team, known, stage) {
    const copy = JSON.parse(JSON.stringify(state));
    const indices = [];
    copy.units = copy.units.filter((unit, index) => {
      if (unit.t !== team && unit.dog) return false;
      indices.push(index);
      return true;
    });
    const opponent = team === 'J' ? 'B' : 'J';
    for (const unit of copy.units.filter(unit => unit.t === opponent)) {
      const previous = known?.units.find(candidate => candidate.id === unit.id);
      if (previous) Object.assign(unit, { w: previous.w, armor: previous.armor, inv: previous.inv.slice() });
      if (stage === 'deploy') unit.x = unit.y = -1;
    }
    if (known) copy.money[opponent] = known.money[opponent];
    copy.stage = stage;
    return { copy, indices };
  }

  return {
    async new() {
      phase = null;
      await ask('NEW');
      return { ok: true };
    },
    async shop({ state, team, known }) {
      const { copy, indices } = view(state, team, known, 'shop');
      const [list, why] = (await ask(`SHOP ${team === 'J' ? 0 : 1} ${codec.ser(copy)}`)).split('#');
      const buys = list.split(';').filter(Boolean).map(entry => {
        const [unit, item] = entry.split(' ').map(Number);
        return [indices[unit], goods[item]];
      });
      const out = { buys, why };
      record({ t: 'shop', state, out });
      return out;
    },
    async deploy({ state, team, known }) {
      const { copy, indices } = view(state, team, known, 'deploy');
      const reply = await ask(`DEPLOY ${team === 'J' ? 0 : 1} ${codec.ser(copy)}`);
      const place = reply.split(';').filter(Boolean).map(entry => {
        const [unit, cell, direction] = entry.split(' ').map(Number);
        return [indices[unit], cell, direction];
      });
      const out = { place };
      record({ t: 'deploy', state, out });
      return out;
    },
    async play({ state }) {
      const copy = JSON.parse(JSON.stringify(state));
      copy.stage = 'play';
      // petit plateau : le moteur Rust est compilé en 17 × 17, les rangées retirées lui sont montrées comme des caisses
      const b = copy.mission ? 0 : copy.bord | 0;
      if (b) for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++)
        if ((x < b || y < b || x >= 17 - b || y >= 17 - b) && !copy.crates.includes(`${x},${y}`)) copy.crates.push(`${x},${y}`);
      for (const effect of copy.effects) effect.molotov = effect.type === 'fire' && !effect.flame;

      // Preserve the local version's virtual clock for tactical urgency.
      const key = copy.round + ':' + Number(Boolean(copy.bomb));
      if (phase?.key !== key) phase = { key, turns: 0 };
      const clock = copy.bomb ? 'defuse' : 'attack';
      copy.clock[clock] = Math.min(copy.clock[clock], 600 - seconds * 2 * phase.turns++);

      const [list, why] = (await ask('PLAY ' + codec.ser(copy))).split('#');
      const actions = list.split(';').filter(Boolean).map(entry => codec.parseAct(copy, entry));
      const out = { actions, why };
      record({ t: 'play', state, virtualClock: copy.clock, out });
      return out;
    }
  };
};
