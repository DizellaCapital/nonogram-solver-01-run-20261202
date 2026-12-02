import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const I = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const O = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
let WORK = 0;
const GLOBAL = 250000;
const _F = new Int32Array(71 * 71), _G = new Int32Array(72 * 71);
const _pF = new Int32Array(72), _pE = new Int32Array(72);
// Exact line DP: forced cells (0 unknown,1 filled,2 empty) or null if impossible.
function lineForce(c, cl) {
  WORK++;
  const n = c.length, k = cl.length, W = k + 1;
  const pF = _pF, pE = _pE;
  for (let i = 0; i < n; i++) { pF[i + 1] = pF[i] + (c[i] === 2 ? 1 : 0); pE[i + 1] = pE[i] + (c[i] === 1 ? 1 : 0); }
  const F = _F, G = _G;
  F[0] = 1;
  for (let j = 1; j <= k; j++) F[j] = 0;
  for (let i = 1; i <= n; i++) {
    F[i * W] = c[i - 1] !== 1 ? F[(i - 1) * W] : 0;
    for (let j = 1; j <= k; j++) {
      let v = c[i - 1] !== 1 ? F[(i - 1) * W + j] : 0;
      const L = cl[j - 1], s = i - L;
      if (s >= 0 && pF[i] - pF[s] === 0) v += s === 0 ? (j === 1 ? 1 : 0) : c[s - 1] !== 1 ? F[(s - 1) * W + j - 1] : 0;
      F[i * W + j] = v > 2 ? 2 : v;
    }
  }
  if (!F[n * W + k]) return null;
  for (let j = 0; j < k; j++) G[n * W + j] = 0;
  G[n * W + k] = 1;
  for (let i = n - 1; i >= 0; i--) {
    G[i * W + k] = c[i] !== 1 ? G[(i + 1) * W + k] : 0;
    for (let j = k - 1; j >= 0; j--) {
      let v = c[i] !== 1 ? G[(i + 1) * W + j] : 0;
      const L = cl[j], e = i + L;
      if (e <= n && pF[e] - pF[i] === 0) v += e === n ? (j + 1 === k ? 1 : 0) : c[e] !== 1 ? G[(e + 1) * W + j + 1] : 0;
      G[i * W + j] = v > 2 ? 2 : v;
    }
  }
  const fillable = new Uint8Array(n);
  for (let j = 0; j < k; j++) {
    const L = cl[j];
    for (let s = 0; s + L <= n; s++) {
      if (pF[s + L] - pF[s]) continue;
      const pre = s === 0 ? (j === 0 ? 1 : 0) : c[s - 1] !== 1 ? F[(s - 1) * W + j] : 0;
      if (!pre) continue;
      const e = s + L;
      const suf = e === n ? (j + 1 === k ? 1 : 0) : c[e] !== 1 ? G[(e + 1) * W + j + 1] : 0;
      if (!suf) continue;
      for (let p = s; p < e; p++) fillable[p] = 1;
    }
  }
  const out = new Array(n).fill(0);
  for (let p = 0; p < n; p++) {
    let emp = 0;
    if (c[p] !== 1) for (let j = 0; j <= k; j++) if (F[p * W + j] && G[(p + 1) * W + j]) { emp = 1; break; }
    const fil = fillable[p];
    if (!emp && !fil) return null;
    out[p] = fil && !emp ? 1 : emp && !fil ? 2 : 0;
  }
  return out;
}
// Propagate to a fixed point. seedR/seedC: only these lines queued (null = all lines).
// Returns false on contradiction.
function propagate(g, w, h, rows, cols, seedR, seedC) {
  const rq = seedR ? seedR.slice() : [...Array(h).keys()];
  const cq = seedC ? seedC.slice() : [...Array(w).keys()];
  const inR = new Uint8Array(h), inC = new Uint8Array(w);
  for (const r of rq) inR[r] = 1;
  for (const c of cq) inC[c] = 1;
  const colScratch = new Int8Array(Math.max(w, h));
  while (rq.length || cq.length) {
    while (rq.length) {
      const r = rq.pop(); inR[r] = 0;
      const base = r * w;
      let unk = 0;
      for (let x = 0; x < w; x++) if (!g[base + x]) unk++;
      if (!unk) continue;
      const f = lineForce(g.subarray(base, base + w), rows[r]);
      if (!f) return false;
      for (let x = 0; x < w; x++) if (f[x] && !g[base + x]) { g[base + x] = f[x]; if (!inC[x]) { inC[x] = 1; cq.push(x); } }
    }
    while (cq.length) {
      const x = cq.pop(); inC[x] = 0;
      let unk = 0;
      for (let y = 0; y < h; y++) { colScratch[y] = g[y * w + x]; if (!colScratch[y]) unk++; }
      if (!unk) continue;
      const f = lineForce(colScratch.subarray(0, h), cols[x]);
      if (!f) return false;
      for (let y = 0; y < h; y++) if (f[y] && !g[y * w + x]) { g[y * w + x] = f[y]; if (!inR[y]) { inR[y] = 1; rq.push(y); } }
    }
  }
  return true;
}
function firstUnknown(g) { for (let i = 0; i < g.length; i++) if (!g[i]) return i; return -1; }
// Trial: copy grid, set cell to v, propagate from that cell's row/col.
// Returns {ok, g} — ok false on contradiction.
function trial(g, cell, v, w, h, rows, cols) {
  const t = g.slice();
  t[cell] = v;
  const ok = propagate(t, w, h, rows, cols, [(cell / w) | 0], [cell % w]);
  return { ok, g: t };
}
// Probing: for each unknown cell, try both values. A value that contradicts
// proves the other (adopt that trial's grid). If both survive, fix every cell
// both trials agree on (sound: any solution agrees with one trial, hence with
// both on those cells). Returns 1 solved, 0 stuck, -1 contradiction.
function probe(g, w, h, rows, cols, lim) {
  if (!propagate(g, w, h, rows, cols, null, null)) return -1;
  if (firstUnknown(g) < 0) return 1;
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let cell = 0; cell < g.length; cell++) {
      if (g[cell]) continue;
      if (WORK > lim) return 0;
      const a = trial(g, cell, 1, w, h, rows, cols);
      const b = trial(g, cell, 2, w, h, rows, cols);
      if (!a.ok && !b.ok) return -1;
      if (a.ok && !b.ok) { g.set(a.g); moved = true; }
      else if (!a.ok && b.ok) { g.set(b.g); moved = true; }
      else {
        if (firstUnknown(a.g) < 0) { g.set(a.g); return 1; }
        if (firstUnknown(b.g) < 0) { g.set(b.g); return 1; }
        let ch = false;
        for (let i = 0; i < g.length; i++) if (!g[i] && a.g[i] && a.g[i] === b.g[i]) { g[i] = a.g[i]; ch = true; }
        if (ch) {
          moved = true;
          if (!propagate(g, w, h, rows, cols, null, null)) return -1;
          if (firstUnknown(g) < 0) return 1;
        }
      }
      if (firstUnknown(g) < 0) return 1;
    }
    if (!moved) return 0;
    if (!propagate(g, w, h, rows, cols, null, null)) return -1;
    if (firstUnknown(g) < 0) return 1;
  }
  return 0;
}
// Branch on the first unknown cell of the line (row or column) with the
// fewest unknown cells — the most constrained line.
function branchCell(g, w, h) {
  let best = -1, bestN = 1e9;
  for (let y = 0; y < h; y++) {
    let n = 0, f = -1;
    for (let x = 0; x < w; x++) if (!g[y * w + x]) { n++; if (f < 0) f = y * w + x; }
    if (n > 0 && n < bestN) { bestN = n; best = f; }
  }
  for (let x = 0; x < w; x++) {
    let n = 0, f = -1;
    for (let y = 0; y < h; y++) if (!g[y * w + x]) { n++; if (f < 0) f = y * w + x; }
    if (n > 0 && n < bestN) { bestN = n; best = f; }
  }
  return best;
}
// Depth-first search: probe at every node, branch on the most constrained
// line. Work budget `lim` is deterministic (counts line DP calls), so the
// output does not depend on wall-clock time.
function dfs(g, w, h, rows, cols, lim) {
  const st = probe(g, w, h, rows, cols, lim);
  if (st === 1) return g;
  if (st < 0) return null;
  if (WORK > lim) return null;
  const cell = branchCell(g, w, h);
  if (cell < 0) return null;
  for (const v of [1, 2]) {
    const t = g.slice();
    t[cell] = v;
    const r = dfs(t, w, h, rows, cols, lim);
    if (r) return r;
    if (WORK > lim) return null;
  }
  return null;
}
function solvePuzzle(txt, lim) {
  const L = txt.trim().split("\n");
  const [w, h] = L[0].split(" ").map(Number);
  const rows = [], cols = [];
  for (let i = 0; i < h; i++) rows.push(L[1 + i] === "0" ? [] : L[1 + i].split(" ").map(Number));
  for (let j = 0; j < w; j++) cols.push(L[1 + h + j] === "0" ? [] : L[1 + h + j].split(" ").map(Number));
  const g = new Int8Array(w * h);
  const r = dfs(g, w, h, rows, cols, lim);
  const out = r || g;
  const lines = [];
  for (let y = 0; y < h; y++) {
    let s = "";
    for (let x = 0; x < w; x++) s += out[y * w + x] === 1 ? "#" : ".";
    lines.push(s);
  }
  return lines.join("\n") + "\n";
}
for (const id of readdirSync(I).sort()) {
  const txt = readFileSync(join(I, id, "puzzle.txt"), "utf8");
  const [w, h] = txt.trim().split("\n")[0].split(" ").map(Number);
  const cells = w * h;
  const cap = cells <= 600 ? 15000 : cells <= 2500 ? 110000 : 30000;
  const lim = Math.min(WORK + cap, GLOBAL);
  const sol = solvePuzzle(txt, lim);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, "solution.txt"), sol);
}
