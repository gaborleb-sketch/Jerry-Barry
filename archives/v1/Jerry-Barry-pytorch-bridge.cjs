/*
 * Local Node bridge for the Jerry contre Barry game engine.
 * It evaluates the existing rule simulator (without its old CLI trainer) and
 * exposes reset / candidate / step operations over newline-delimited JSON.
 */
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const engineFile = path.join(__dirname, 'Jerry-Barry-moteur-v1.cjs');
if (!fs.existsSync(engineFile)) {
  throw new Error('Fichier manquant : Jerry-Barry-moteur-v1.cjs');
}
const fullSource = fs.readFileSync(engineFile, 'utf8');
const cliMarker = "\nconst fs = require('node:fs');\nconst rounds = Number(process.argv[2] ?? 1000);";
const cliAt = fullSource.lastIndexOf(cliMarker);
if (cliAt < 0) {
  throw new Error('Le moteur ne correspond pas à la version attendue : bloc CLI introuvable.');
}
const gameSource = fullSource.slice(0, cliAt);
const factory = new Function('document', 'setTimeout', 'clearTimeout', `${gameSource}
function bridgeInit(roundNumber, budget) {
  fresh(false);
  s.round = 1;
  s.score = {J:0, B:0};
  for (const u of s.units) u.inv = [];
  s.money = {J:Number(budget), B:Number(budget)};
  prepareRound(true);
  s.stage = 'shop';
  s.shopTeam = 'J';
  return aiCopy(s);
}
function bridgeNextRound(st) {
  return aiWith(st, () => {
    if (s.stage !== 'roundEnd') throw new Error('Impossible de continuer le match depuis ' + s.stage + '.');
    s.round++;
    prepareRound();
    s.stage = 'shop';
    s.shopTeam = 'J';
    return aiCopy(s);
  });
}
function bridgeCandidates(st, team, limit) {
  if (st.stage !== 'shop') return aiCandidates(st, limit);
  return aiWith(st, () => {
    s.shopTeam = team;
    const own = humans(team), out = [];
    const add = a => out.push(a);
    for (const u of own) {
      for (const [weapon, data] of Object.entries(W)) {
        if (weapon !== 'Chien' && weapon !== u.w && data.p <= s.money[team]) add({op:'buy',id:u.id,k:weapon,r:0});
      }
      if (u.armor < 1 && s.money[team] >= 100) add({op:'buy',id:u.id,k:'Légère',r:0});
      if (u.armor < 2 && s.money[team] >= 200) add({op:'buy',id:u.id,k:'Lourde',r:0});
      if (free(u) > 0) for (const [item, price] of Object.entries(accessories)) {
        if (price <= s.money[team] && !(item === SHOES && u.inv.includes(SHOES))) add({op:'buy',id:u.id,k:item,r:0});
      }
    }
    add({op:'finishShop',r:0});
    return out.slice(0, limit);
  });
}
function bridgeShopStep(st, action, team) {
  return aiWith(st, () => {
    if (s.stage !== 'shop' || s.shopTeam !== team) return null;
    if (action.op === 'buy') {
      const u = unit(action.id);
      if (!u) return null;
      const before = JSON.stringify([u.w, u.armor, u.inv]);
      shopBuy(u, action.k);
      if (JSON.stringify([u.w, u.armor, u.inv]) === before) return null;
    } else if (action.op === 'finishShop') {
      if (team === 'J') s.shopTeam = 'B';
      else {
        deployDefaults('J');
        deployDefaults('B');
        s.stage = 'play';
        s.ap = 2;
        s.turn = enemy(s.attack);
      }
    } else return null;
    return aiCopy(s);
  });
}
return {
  init: bridgeInit,
  nextRound: bridgeNextRound,
  candidates: (st, team, limit) => {
    if (st.stage === 'shop') return bridgeCandidates(st, team, limit);
    const proposals = aiCandidates(st, limit + 12);
    return proposals.filter(action => Boolean(aiTransition(st, action))).slice(0, limit);
  },
  transition: (st, action) => aiTransition(st, action),
  shopStep: bridgeShopStep,
  tick: (st, actor, seconds) => aiLabTick(st, actor, seconds),
  metrics: st => aiMetrics(st),
};`);

const api = factory(undefined, setTimeout, clearTimeout);
const rl = readline.createInterface({input: process.stdin, crlfDelay: Infinity});

function reply(value) {
  process.stdout.write(JSON.stringify(value) + '\n');
}

rl.on('line', line => {
  let request;
  try {
    request = JSON.parse(line);
    let result;
    switch (request.type) {
      case 'init':
        result = {state: api.init(request.round ?? 1, request.budget ?? 750)};
        break;
      case 'nextRound':
        result = {state: api.nextRound(request.state)};
        break;
      case 'candidates':
        result = {actions: api.candidates(request.state, request.actor ?? request.state.turn, request.limit ?? 48)};
        break;
      case 'step': {
        const next = request.state.stage === 'shop'
          ? api.shopStep(request.state, request.action, request.actor)
          : api.transition(request.state, request.action);
        if (!next) throw new Error(`Action refusée (${request.state.stage}, ${request.actor}) : ${JSON.stringify(request.action)}`);
        const state = request.state.stage === 'shop' ? next : api.tick(next, request.actor, request.seconds ?? 8);
        result = {state, metrics: api.metrics(state)};
        break;
      }
      default:
        throw new Error(`Type de commande inconnu : ${request.type}`);
    }
    reply({id: request.id, ok: true, ...result});
  } catch (error) {
    reply({id: request?.id, ok: false, error: String(error?.stack || error)});
  }
});
