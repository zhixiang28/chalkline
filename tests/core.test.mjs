// Run with: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { solvePose } from "../stickman.js";
import { tracksToMoves } from "../videotrack.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("stick figure limbs never stretch past their length", () => {
  const u = 10;
  const P = solvePose({ LH: { x: 10, y: 0 }, RH: { x: 90, y: 0 }, LF: { x: 30, y: 90 }, RF: { x: 70, y: 90 } }, u, {});
  const arm = (0.55 + 0.52) * u, leg = (0.62 + 0.6) * u;
  assert.ok(dist(P.LS, P.LH) <= arm + 1e-6);
  assert.ok(dist(P.RS, P.RH) <= arm + 1e-6);
  assert.ok(dist(P.LP, P.LF) <= leg + 1e-6);
  assert.ok(dist(P.RP, P.RF) <= leg + 1e-6);
});

test("free limbs hang from the body", () => {
  const P = solvePose({ LH: { x: 45, y: 20 }, RH: { x: 55, y: 20 } }, 10, {});
  assert.ok(P.free.LF && P.free.RF);
  assert.ok(P.LF.y > P.hip.y);
});

function synthetic() {
  const pose = (o) => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    lm[11] = { x: 0.45, y: 0.35, visibility: 1 }; lm[12] = { x: 0.55, y: 0.35, visibility: 1 };
    lm[23] = { x: 0.46, y: 0.55, visibility: 1 }; lm[24] = { x: 0.54, y: 0.55, visibility: 1 };
    const set = (ids, p) => ids.forEach((i) => { lm[i] = { x: p[0], y: p[1], visibility: 0.9 }; });
    set([15, 19], o.LH); set([16, 20], o.RH); set([31, 27], o.LF); set([32, 28], o.RF);
    return lm;
  };
  const base = { LH: [0.4, 0.3], RH: [0.6, 0.3], LF: [0.42, 0.75], RF: [0.58, 0.75] };
  const keys = [[0, base], [2, base], [2.6, { ...base, LH: [0.38, 0.15] }], [5, { ...base, LH: [0.38, 0.15] }]];
  const frames = [];
  for (let t = 0; t <= 5; t += 1 / 6) {
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
    const [ta, a] = keys[i], [tb, b] = keys[i + 1], k = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
    const o = {};
    for (const l of ["LH", "RH", "LF", "RF"]) o[l] = [a[l][0] + (b[l][0] - a[l][0]) * k, a[l][1] + (b[l][1] - a[l][1]) * k];
    frames.push({ t, lm: pose(o) });
  }
  return frames;
}

test("video tracks become moves in the order they happen", () => {
  const { moves } = tracksToMoves(synthetic(), 1.78);
  assert.deepEqual(moves.map((m) => m.limb), ["LH", "RH", "LF", "RF", "LH"]);
  const last = moves[moves.length - 1];
  assert.ok(Math.abs(last.x - 38) < 1 && Math.abs(last.y - 15) < 1);
});

test("no climber in the video gives no moves", () => {
  const { moves } = tracksToMoves([{ t: 0, lm: null }, { t: 1, lm: null }, { t: 2, lm: null }], 1.78);
  assert.equal(moves.length, 0);
});
