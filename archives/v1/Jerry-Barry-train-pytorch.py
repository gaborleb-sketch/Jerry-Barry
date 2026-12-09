"""Self-play policy training for Jerry contre Barry using PyTorch PPO.

Put this beside Jerry-Barry-pytorch-bridge.cjs and the existing
Jerry-Barry-entrainement.cjs rule engine, then run with the project's venv.
"""
from __future__ import annotations

import argparse
import copy
import csv
import json
import math
import os
import random
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import torch
from torch import nn
from torch.distributions import Categorical


ROOT = Path(__file__).resolve().parent
BRIDGE = ROOT / "Jerry-Barry-pytorch-bridge.cjs"
ENGINE = ROOT / "Jerry-Barry-moteur-v1.cjs"
CHECKPOINTS = ROOT / "checkpoints"
ARCHIVE = CHECKPOINTS / "archive"
REPLAYS = ROOT / "replays"
CURRENT = CHECKPOINTS / "current.pt"  # ancien modèle partagé, conservé pour migration
CURRENT_A = CHECKPOINTS / "current-IA1.pt"
CURRENT_B = CHECKPOINTS / "current-IA2.pt"
CSV_PATH = ROOT / "progression-bo5.csv"

BOARD = 17
CELLS = BOARD * BOARD
GLOBAL_N = 20
GRID_CHANNELS = 10
WALL_CHANNELS = 4
UNIT_SLOTS = 30
UNIT_CHANNELS = 24
STATE_N = GLOBAL_N + CELLS * (GRID_CHANNELS + WALL_CHANNELS) + UNIT_SLOTS * UNIT_CHANNELS
OPS = ["buy", "finishShop", "move", "attack", "grenade", "watch", "reload", "rotate", "cash", "pickup", "plant", "defuse", "end"]
WEAPONS = ["Pistolet", "Pompe", "Assaut", "Nonos", "Roquettes", "AWP", "Double", "Flammes", "Bouclier", "Minigun", "Chien", "?"]
ITEMS = ["shoot", "knife", "burst", "Explosive", "Fumigène", "Flashbang", "Molotov", "Kit", "Bombe", *WEAPONS[:-1], "Légère", "Lourde", "Chaussures rapides", "?"]
ACTION_N = len(OPS) + UNIT_SLOTS + 7 + 8 + len(ITEMS)
MAX_CANDIDATES = 128
GAMMA = 0.995
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


class Engine:
    def __init__(self) -> None:
        if not BRIDGE.exists() or not ENGINE.exists():
            raise FileNotFoundError("Il faut les fichiers bridge et moteur dans le même dossier que ce script.")
        self.proc = subprocess.Popen(
            ["node", str(BRIDGE)], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=sys.stderr, text=True, encoding="utf-8", bufsize=1,
        )
        self.seq = 0

    def call(self, kind: str, **payload: Any) -> dict[str, Any]:
        if self.proc.poll() is not None:
            raise RuntimeError("Le moteur Node s'est arrêté.")
        self.seq += 1
        assert self.proc.stdin is not None and self.proc.stdout is not None
        self.proc.stdin.write(json.dumps({"id": self.seq, "type": kind, **payload}, ensure_ascii=False) + "\n")
        self.proc.stdin.flush()
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("Le moteur Node n'a pas répondu.")
        response = json.loads(line)
        if not response.get("ok"):
            raise RuntimeError(response.get("error", "Erreur inconnue du moteur."))
        return response

    def close(self) -> None:
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.proc.kill()


def unit_slot(unit_id: str, perspective: str) -> int:
    team = unit_id[0] if unit_id else perspective
    rest = unit_id[1:]
    digits = "".join(c for c in rest.split("c", 1)[0] if c.isdigit())
    owner = max(1, min(5, int(digits or 1))) - 1
    if "c" in rest:
        child_text = rest.split("c", 1)[1]
        child = max(1, min(2, int("".join(c for c in child_text if c.isdigit()) or 1))) - 1
        local = 5 + owner * 2 + child
    else:
        local = owner
    if team != perspective:
        local += 15
    return min(UNIT_SLOTS - 1, local)


def state_features(state: dict[str, Any], team: str) -> np.ndarray:
    out = np.zeros(STATE_N, dtype=np.float32)
    other = "B" if team == "J" else "J"
    is_attacker = state.get("attack") == team
    clocks = state.get("clock") or {}
    bomb = state.get("bomb")
    own_units = [u for u in state.get("units", []) if u.get("t") == team]
    foe_units = [u for u in state.get("units", []) if u.get("t") == other]
    own_alive = [u for u in own_units if u.get("hp", 0) > 0 and not u.get("dog")]
    foe_alive = [u for u in foe_units if u.get("hp", 0) > 0 and not u.get("dog")]
    globals_ = [
        float(is_attacker), float(not is_attacker), float(state.get("turn") == team),
        float(state.get("ap", 0)) / 2.0,
        min(1.0, float((state.get("money") or {}).get(team, 0)) / 2000.0),
        min(1.0, float((state.get("money") or {}).get(other, 0)) / 2000.0),
        float(clocks.get("attack", 0)) / 360.0, float(clocks.get("defuse", 0)) / 180.0,
        float(bool(bomb)), (float(bomb.get("x", 0)) / 16.0 if bomb else 0.0),
        (float(bomb.get("y", 0)) / 16.0 if bomb else 0.0), float(state.get("brief", False)),
        min(1.0, float(state.get("round", 1)) / 20.0), len(own_alive) / 5.0,
        len(foe_alive) / 5.0, sum(max(0, u.get("hp", 0)) for u in own_units) / 30.0,
        sum(max(0, u.get("hp", 0)) for u in foe_units) / 30.0,
        float((state.get("score") or {}).get(team, 0)) / 3.0,
        float((state.get("score") or {}).get(other, 0)) / 3.0, float(state.get("stage") == "shop"),
    ]
    out[:GLOBAL_N] = np.asarray(globals_, dtype=np.float32)

    grid_start = GLOBAL_N
    # Channels: friendly/enemy human and dog health, crates, the two sites,
    # fire, smoke, and ground objectives/items.
    for u in state.get("units", []):
        x, y = int(u.get("x", -1)), int(u.get("y", -1))
        if not (0 <= x < BOARD and 0 <= y < BOARD):
            continue
        cell = y * BOARD + x
        channel = (0 if u.get("t") == team else 1) if not u.get("dog") else (2 if u.get("t") == team else 3)
        at = grid_start + cell * GRID_CHANNELS + channel
        out[at] += max(0.0, float(u.get("hp", 0))) / 2.0
    for cell_key in state.get("crates", []):
        x, y = parse_cell(cell_key)
        if 0 <= x < BOARD and 0 <= y < BOARD:
            out[grid_start + (y * BOARD + x) * GRID_CHANNELS + 4] = 1.0
    for y in range(3, 6):
        for x in range(13, 16):
            out[grid_start + (y * BOARD + x) * GRID_CHANNELS + 5] = 1.0
    for y in range(12, 15):
        for x in range(1, 4):
            out[grid_start + (y * BOARD + x) * GRID_CHANNELS + 6] = 1.0
    for effect in state.get("effects", []):
        channel = 7 if effect.get("type") == "fire" else 8 if effect.get("type") == "smoke" else None
        if channel is None:
            continue
        for cell_key in effect.get("cells", []):
            x, y = parse_cell(cell_key)
            if 0 <= x < BOARD and 0 <= y < BOARD:
                out[grid_start + (y * BOARD + x) * GRID_CHANNELS + channel] = 1.0
    for item in state.get("drops", []):
        x, y = int(item.get("x", -1)), int(item.get("y", -1))
        if 0 <= x < BOARD and 0 <= y < BOARD:
            out[grid_start + (y * BOARD + x) * GRID_CHANNELS + 9] = 1.0
    if state.get("brief"):
        out[grid_start + (7 * BOARD + 9) * GRID_CHANNELS + 9] = 1.0

    wall_start = grid_start + CELLS * GRID_CHANNELS
    # A wall edge is recorded for both cells on either side of the edge.
    for edge in state.get("walls", []):
        try:
            left, right = edge.split("|")
            x1, y1 = parse_cell(left)
            x2, y2 = parse_cell(right)
        except (ValueError, AttributeError):
            continue
        if x1 == x2 and abs(y1 - y2) == 1:
            upper_y = min(y1, y2)
            if 0 <= x1 < BOARD and 0 <= upper_y < BOARD - 1:
                out[wall_start + (upper_y * BOARD + x1) * WALL_CHANNELS + 2] = 1.0
                out[wall_start + ((upper_y + 1) * BOARD + x1) * WALL_CHANNELS + 0] = 1.0
        elif y1 == y2 and abs(x1 - x2) == 1:
            left_x = min(x1, x2)
            if 0 <= y1 < BOARD and 0 <= left_x < BOARD - 1:
                out[wall_start + (y1 * BOARD + left_x) * WALL_CHANNELS + 1] = 1.0
                out[wall_start + (y1 * BOARD + left_x + 1) * WALL_CHANNELS + 3] = 1.0
            elif 0 <= y1 < BOARD and left_x == -1:
                out[wall_start + (y1 * BOARD) * WALL_CHANNELS + 3] = 1.0
            elif 0 <= y1 < BOARD and left_x == BOARD - 1:
                out[wall_start + (y1 * BOARD + BOARD - 1) * WALL_CHANNELS + 1] = 1.0

    unit_start = wall_start + CELLS * WALL_CHANNELS
    for u in state.get("units", []):
        slot = unit_slot(str(u.get("id", "")), team)
        at = unit_start + slot * UNIT_CHANNELS
        x, y = int(u.get("x", -1)), int(u.get("y", -1))
        numeric = [
            max(0, x) / 16.0, max(0, y) / 16.0, max(0, float(u.get("hp", 0))) / 2.0,
            float(u.get("armor", 0)) / 2.0, float(u.get("hp", 0) > 0), float(bool(u.get("loaded"))),
            float(bool(u.get("blind"))), float(bool(u.get("dog"))),
            float("Bombe" in u.get("inv", [])), float("Kit" in u.get("inv", [])),
            float(u.get("shield", 0)) / 7.0, (float(u["watch"]) + 1) / 8.0 if u.get("watch") is not None else 0.0,
        ]
        out[at:at + 12] = np.asarray(numeric, dtype=np.float32)
        weapon = u.get("w", "?")
        wi = WEAPONS.index(weapon) if weapon in WEAPONS else len(WEAPONS) - 1
        out[at + 12 + wi] = 1.0
    return out


def parse_cell(value: Any) -> tuple[int, int]:
    x, y = str(value).split(",", 1)
    return int(x), int(y)


def action_features(action: dict[str, Any], state: dict[str, Any], team: str) -> np.ndarray:
    out = np.zeros(ACTION_N, dtype=np.float32)
    cursor = 0
    op = action.get("op", "end")
    if op in OPS:
        out[cursor + OPS.index(op)] = 1.0
    cursor += len(OPS)
    aid = str(action.get("id", ""))
    if aid:
        out[cursor + unit_slot(aid, team)] = 1.0
    cursor += UNIT_SLOTS
    actor = next((u for u in state.get("units", []) if u.get("id") == aid), None)
    target = action.get("path", [])[-1] if action.get("path") else action.get("p", {})
    nums = [
        float(target.get("x", -1)) / 16.0 if target else 0.0,
        float(target.get("y", -1)) / 16.0 if target else 0.0,
        max(0, int(actor.get("x", -1))) / 16.0 if actor else 0.0,
        max(0, int(actor.get("y", -1))) / 16.0 if actor else 0.0,
        min(1.0, len(action.get("path", [])) / 17.0),
        max(-1.0, min(1.0, float(action.get("r", 0.0)) / 20.0)),
        float(action.get("op") == "end"),
    ]
    out[cursor:cursor + 7] = np.asarray(nums, dtype=np.float32)
    cursor += 7
    direction = action.get("d")
    if direction is not None and 0 <= int(direction) < 8:
        out[cursor + int(direction)] = 1.0
    cursor += 8
    item = str(action.get("k", "?"))
    out[cursor + (ITEMS.index(item) if item in ITEMS else len(ITEMS) - 1)] = 1.0
    return out


class Policy(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(STATE_N, 512), nn.LayerNorm(512), nn.ReLU(),
            nn.Linear(512, 256), nn.ReLU(),
        )
        self.action_encoder = nn.Sequential(nn.Linear(ACTION_N, 96), nn.ReLU(), nn.Linear(96, 64), nn.ReLU())
        self.scorer = nn.Sequential(nn.Linear(320, 128), nn.ReLU(), nn.Linear(128, 1))
        self.value = nn.Sequential(nn.Linear(256, 128), nn.ReLU(), nn.Linear(128, 1))

    def forward(self, states: torch.Tensor, candidates: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        encoded = self.encoder(states)
        batch, count, _ = candidates.shape
        action_emb = self.action_encoder(candidates.reshape(batch * count, ACTION_N)).reshape(batch, count, 64)
        expanded = encoded.unsqueeze(1).expand(-1, count, -1)
        logits = self.scorer(torch.cat((expanded, action_emb), dim=-1)).squeeze(-1)
        values = self.value(encoded).squeeze(-1)
        return logits, values


@dataclass
class Sample:
    state: np.ndarray
    actions: np.ndarray
    selected: int
    old_logp: float
    value: float
    target: float = 0.0
    advantage: float = 0.0


def encode_candidates(actions: list[dict[str, Any]], state: dict[str, Any], team: str) -> np.ndarray:
    items = actions[:MAX_CANDIDATES]
    if not items:
        items = [{"op": "end"}]
    features = np.zeros((MAX_CANDIDATES, ACTION_N), dtype=np.float32)
    for i, action in enumerate(items):
        features[i] = action_features(action, state, team)
    return features[:len(items)]


def choose(model: Policy, state: dict[str, Any], actions: list[dict[str, Any]], team: str, learn: bool) -> tuple[dict[str, Any], Sample | None]:
    if not actions:
        actions = [{"op": "end", "r": -1}]
    actions = actions[:MAX_CANDIDATES]
    candidates = encode_candidates(actions, state, team)
    state_vec = state_features(state, team)
    x = torch.from_numpy(state_vec).to(DEVICE).unsqueeze(0)
    a = torch.from_numpy(candidates).to(DEVICE).unsqueeze(0)
    with torch.no_grad():
        logits, value = model(x, a)
        distribution = Categorical(logits=logits[0, :len(actions)])
        selected = int(distribution.sample().item())
        logp = float(distribution.log_prob(torch.tensor(selected, device=DEVICE)).item())
        v = float(value.item())
    sample = Sample(state_vec, candidates, selected, logp, v) if learn else None
    return actions[selected], sample


def make_batch(samples: list[Sample]) -> tuple[torch.Tensor, ...]:
    states = np.stack([s.state for s in samples])
    cand = np.zeros((len(samples), MAX_CANDIDATES, ACTION_N), dtype=np.float32)
    lengths = np.zeros(len(samples), dtype=np.int64)
    for i, sample in enumerate(samples):
        n = min(len(sample.actions), MAX_CANDIDATES)
        cand[i, :n] = sample.actions[:n]
        lengths[i] = n
    idx = np.asarray([s.selected for s in samples], dtype=np.int64)
    old_lp = np.asarray([s.old_logp for s in samples], dtype=np.float32)
    target = np.asarray([s.target for s in samples], dtype=np.float32)
    advantage = np.asarray([s.advantage for s in samples], dtype=np.float32)
    return tuple(torch.from_numpy(x).to(DEVICE) for x in (states, cand, lengths, idx, old_lp, target, advantage))


def update_policy(model: Policy, optimizer: torch.optim.Optimizer, samples: list[Sample]) -> float:
    if len(samples) < 8:
        return 0.0
    adv = np.asarray([s.advantage for s in samples], dtype=np.float32)
    adv = (adv - adv.mean()) / (adv.std() + 1e-6)
    for sample, value in zip(samples, adv):
        sample.advantage = float(value)
    order = np.arange(len(samples))
    losses: list[float] = []
    model.train()
    for _ in range(4):
        np.random.shuffle(order)
        for start in range(0, len(order), 128):
            batch = [samples[i] for i in order[start:start + 128]]
            states, cand, lengths, selected, old_lp, targets, advantages = make_batch(batch)
            logits, values = model(states, cand)
            mask = torch.arange(MAX_CANDIDATES, device=DEVICE).unsqueeze(0) < lengths.unsqueeze(1)
            logits = logits.masked_fill(~mask, -1e9)
            dist = Categorical(logits=logits)
            new_lp = dist.log_prob(selected)
            entropy = dist.entropy().mean()
            ratio = torch.exp(new_lp - old_lp)
            unclipped = ratio * advantages
            clipped = torch.clamp(ratio, 0.8, 1.2) * advantages
            policy_loss = -torch.minimum(unclipped, clipped).mean()
            value_loss = torch.square(values - targets).mean()
            loss = policy_loss + 0.5 * value_loss - 0.015 * entropy
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            losses.append(float(loss.detach().item()))
    model.eval()
    return float(np.mean(losses)) if losses else 0.0


def save_checkpoint(model: Policy, optimizer: torch.optim.Optimizer, games: int, average: float) -> None:
    CHECKPOINTS.mkdir(parents=True, exist_ok=True)
    temp = CURRENT.with_suffix(".tmp")
    torch.save({"model": model.state_dict(), "optimizer": optimizer.state_dict(), "games": games, "recent_win_rate": average}, temp)
    os.replace(temp, CURRENT)


def load_snapshots() -> list[Policy]:
    snapshots: list[Policy] = []
    paths = sorted(ARCHIVE.glob("policy-*.pt"))[-8:]
    for p in paths:
        try:
            saved = torch.load(p, map_location=DEVICE, weights_only=False)
            clone = Policy().to(DEVICE)
            clone.load_state_dict(saved["model"])
            clone.eval()
            snapshots.append(clone)
        except Exception as exc:
            print(f"Snapshot ignoré ({p.name}) : {exc}", file=sys.stderr)
    return snapshots


def write_replay(game_num: int, budget: int, attack: str, winner: str | None, score: dict[str, int], rounds_played: int, frames: list[dict[str, Any]], steps: int, reason: str) -> None:
    REPLAYS.mkdir(parents=True, exist_ok=True)
    summary = {"match": game_num, "round": game_num, "format": "BO5", "rounds": rounds_played, "score": score,
               "budget": budget, "attack": attack, "winner": winner,
               "actions": steps, "reason": reason, "frames": frames}
    temp = REPLAYS / "dernier.tmp"
    temp.write_text(json.dumps(summary, ensure_ascii=False), encoding="utf-8")
    os.replace(temp, REPLAYS / "dernier.json")
    if game_num % 10 == 0:
        (REPLAYS / f"match-{game_num}.json").write_text(json.dumps(summary, ensure_ascii=False), encoding="utf-8")


def train(args: argparse.Namespace) -> None:
    CHECKPOINTS.mkdir(exist_ok=True)
    ARCHIVE.mkdir(exist_ok=True)
    REPLAYS.mkdir(exist_ok=True)
    model = Policy().to(DEVICE)
    optimizer = torch.optim.Adam(model.parameters(), lr=3e-4)
    games_done = 0
    if CURRENT.exists() and not args.fresh:
        saved = torch.load(CURRENT, map_location=DEVICE, weights_only=False)
        model.load_state_dict(saved["model"])
        if saved.get("optimizer"):
            optimizer.load_state_dict(saved["optimizer"])
        games_done = int(saved.get("games", 0))
        print(f"Reprise du modèle après {games_done} matchs d'entraînement.")
    model.eval()
    snapshots = [] if args.fresh else load_snapshots()
    engine = Engine()
    batch: list[Sample] = []
    recent: list[float] = []
    if not CSV_PATH.exists() or args.fresh:
        CSV_PATH.write_text("round,budget,attacker,winner,actions,win_rate_100,ppo_loss\n", encoding="utf-8")

    try:
        print(f"PyTorch {torch.__version__} · appareil : {torch.cuda.get_device_name(0) if DEVICE.type == 'cuda' else 'CPU'}")
        print("Le moteur applique les règles; le réseau choisit les achats et les actions pendant des matchs BO5.")
        for offset in range(args.games):
            game_num = games_done + 1
            budget = [500, 750, 1000][(game_num - 1) % 3]
            old_team: str | None = None
            old_model: Policy | None = None
            if snapshots and game_num % 5 == 0:
                old_team = "J" if (game_num // 5) % 2 else "B"
                old_model = random.choice(snapshots)
            first = engine.call("init", round=game_num, budget=budget)["state"]
            state = first
            frames: list[dict[str, Any]] = [{"state": first}]
            traces: dict[str, list[Sample]] = {"J": [], "B": []}
            steps = 0
            while steps < 2500:
                if state.get("stage") == "roundEnd":
                    state = engine.call("nextRound", state=state)["state"]
                    frames.append({"state": state})
                    continue
                if state.get("stage") not in ("shop", "play"):
                    break
                team = state["shopTeam"] if state.get("stage") == "shop" else state["turn"]
                limit = 128 if state.get("stage") == "shop" else 48
                actions = engine.call("candidates", state=state, actor=team, limit=limit).get("actions", [])
                acting_model = old_model if old_team == team and old_model is not None else model
                action, sample = choose(acting_model, state, actions, team, learn=(old_team != team))
                if sample is not None:
                    traces[team].append(sample)
                response = engine.call("step", state=state, action=action, actor=team, seconds=8)
                state = response["state"]
                frames.append({"team": team, "action": action, "state": state})
                steps += 1
            winner = state.get("winner") if state.get("stage") == "matchEnd" else None
            for team in ("J", "B"):
                trace = traces[team]
                reward = 1.0 if winner == team else -1.0 if winner else 0.0
                running = reward
                for sample in reversed(trace):
                    sample.target = running
                    sample.advantage = running - sample.value
                    running *= GAMMA
                batch.extend(trace)
            loss = 0.0
            if len(batch) >= args.batch_actions:
                loss = update_policy(model, optimizer, batch)
                batch.clear()
                snapshots = load_snapshots()
            games_done = game_num
            won = 1.0 if winner == "J" else 0.0 if winner == "B" else 0.5
            recent.append(won)
            recent = recent[-100:]
            win_rate = float(np.mean(recent))
            attack = first.get("attack", "J")
            reason = (state.get("logs") or [""])[0]
            rounds_played = int(state.get("round", 1))
            score = state.get("score", {"J": 0, "B": 0})
            write_replay(game_num, budget, attack, winner, score, rounds_played, frames, steps, reason)
            with CSV_PATH.open("a", newline="", encoding="utf-8") as f:
                csv.writer(f).writerow([game_num, budget, attack, winner or "nul", steps, f"{win_rate:.3f}", f"{loss:.5f}"])
            if game_num % args.save_every == 0 or offset == args.games - 1:
                save_checkpoint(model, optimizer, games_done, win_rate)
            if game_num % args.snapshot_every == 0:
                snapshot_path = ARCHIVE / f"policy-{game_num:06d}.pt"
                torch.save({"model": model.state_dict(), "games": game_num}, snapshot_path)
                snapshots = load_snapshots()
            print(f"Match BO5 {game_num:06d} | budget {budget:4d} | score J {score['J']}-{score['B']} B | vainqueur {winner or 'inachevé'} | {rounds_played} rounds · {steps} actions | win J {win_rate:.0%} | loss {loss:.4f}", flush=True)
        if batch:
            loss = update_policy(model, optimizer, batch)
            save_checkpoint(model, optimizer, games_done, float(np.mean(recent)) if recent else 0.0)
            print(f"Dernière mise à jour PPO : loss {loss:.4f}")
    finally:
        engine.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Entraîne une politique PyTorch en auto-affrontement BO5 Jerry contre Barry.")
    parser.add_argument("--games", type=int, default=100, help="Nombre de nouveaux matchs BO5 à jouer (défaut : 100).")
    parser.add_argument("--batch-actions", type=int, default=1024, help="Actions avant une mise à jour PPO.")
    parser.add_argument("--save-every", type=int, default=10, help="Sauvegarder le modèle tous les N rounds.")
    parser.add_argument("--snapshot-every", type=int, default=50, help="Archiver une version tous les N rounds.")
    parser.add_argument("--fresh", action="store_true", help="Repartir avec un modèle neuf.")
    args = parser.parse_args()
    if args.games < 1:
        parser.error("--games doit être supérieur à zéro.")
    train(args)


if __name__ == "__main__":
    main()
