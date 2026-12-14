// 6+ short-deck (36 cards, 6..A) odds data (article: https://xpoker.com.tw/news/short-deck-equity/).
// Rules follow the site: straight flush > quads > flush > full house > straight > trips > two pair > pair > high card;
// A-6-7-8-9 is the lowest straight. Run: node scripts/short-deck-sim.mjs  → data/short-deck-equity.json
// Exact counts (5-card / 7-card categories, head-to-head matchups) are full enumerations;
// starting-hand equity vs random hands is Monte Carlo (sample size written to the JSON).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFileSync, mkdirSync } from 'node:fs'
import { cpus } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const R = '6789TJQKA' // rank index 0..8
const CAT = ['高牌', '一對', '兩對', '三條', '順子', '葫蘆', '同花', '四條', '同花順'] // index = category value

// straights as 9-bit rank masks, value = top rank index (A-6-7-8-9 → 3, i.e. 9-high)
const STRAIGHTS = []
for (let top = 8; top >= 4; top--) STRAIGHTS.push([0b11111 << (top - 4), top])
STRAIGHTS.push([(1 << 8) | 0b1111, 3])
const straightTop = (m) => { for (const [s, t] of STRAIGHTS) if ((m & s) === s) return t; return -1 }
const topBits = (m, n) => { const out = []; for (let r = 8; r >= 0 && out.length < n; r--) if (m & (1 << r)) out.push(r); return out }
const pack = (cat, ks) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 16 + (ks[i] ?? 0); return v }

/** best 5 of n (5..7) cards; card = rank*4 + suit */
export function evalHand(cards) {
  const cnt = new Int8Array(9); const suitMask = [0, 0, 0, 0]; const suitCnt = [0, 0, 0, 0]; let all = 0
  for (const c of cards) { const r = c >> 2, s = c & 3; cnt[r]++; suitMask[s] |= 1 << r; suitCnt[s]++; all |= 1 << r }
  let flushSuit = -1; for (let s = 0; s < 4; s++) if (suitCnt[s] >= 5) flushSuit = s
  if (flushSuit >= 0) { const t = straightTop(suitMask[flushSuit]); if (t >= 0) return pack(8, [t]) }
  const quads = [], trips = [], pairs = [], singles = []
  for (let r = 8; r >= 0; r--) { const n = cnt[r]; if (n === 4) quads.push(r); else if (n === 3) trips.push(r); else if (n === 2) pairs.push(r); else if (n === 1) singles.push(r) }
  if (quads.length) { const q = quads[0]; const k = topBits(all & ~(1 << q), 1); return pack(7, [q, ...k]) }
  if (flushSuit >= 0) return pack(6, topBits(suitMask[flushSuit], 5))
  if (trips.length && (trips.length > 1 || pairs.length)) { const t = trips[0]; const p = Math.max(trips[1] ?? -1, pairs[0] ?? -1); return pack(5, [t, p]) }
  const st = straightTop(all); if (st >= 0) return pack(4, [st])
  if (trips.length) { const t = trips[0]; return pack(3, [t, ...topBits(all & ~(1 << t), 2)]) }
  if (pairs.length >= 2) { const [a, b] = pairs; return pack(2, [a, b, ...topBits(all & ~(1 << a) & ~(1 << b), 1)]) }
  if (pairs.length) { const p = pairs[0]; return pack(1, [p, ...topBits(all & ~(1 << p), 3)]) }
  return pack(0, topBits(all, 5))
}
const catOf = (v) => Math.floor(v / 16 ** 5)

// 81 starting-hand classes
function handClasses() {
  const out = []
  for (let a = 8; a >= 0; a--) for (let b = a; b >= 0; b--) {
    if (a === b) out.push({ name: R[a] + R[b], kind: 'pair', cards: [a * 4, b * 4 + 1], combos: 6 })
    else { out.push({ name: R[a] + R[b] + 's', kind: 'suited', cards: [a * 4, b * 4], combos: 4 }); out.push({ name: R[a] + R[b] + 'o', kind: 'offsuit', cards: [a * 4, b * 4 + 1], combos: 12 }) }
  }
  return out
}

// xorshift RNG so runs are reproducible per worker seed
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 } }

function simulate(hero, opps, trials, seed) {
  const rand = rng(seed); const deck = []; for (let c = 0; c < 36; c++) if (!hero.includes(c)) deck.push(c)
  const need = opps * 2 + 5; let eq = 0, wins = 0, ties = 0
  const board = new Array(5)
  for (let t = 0; t < trials; t++) {
    for (let i = 0; i < need; i++) { const j = i + Math.floor(rand() * (deck.length - i)); const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp }
    for (let i = 0; i < 5; i++) board[i] = deck[opps * 2 + i]
    const h = evalHand([hero[0], hero[1], ...board]); let best = -1, nBest = 0
    for (let o = 0; o < opps; o++) { const v = evalHand([deck[o * 2], deck[o * 2 + 1], ...board]); if (v > best) { best = v; nBest = 1 } else if (v === best) nBest++ }
    if (h > best) { eq += 1; wins++ } else if (h === best) { eq += 1 / (nBest + 1); ties++ }
  }
  return { eq, wins, ties }
}

function* combos(arr, k, start = 0, cur = []) {
  if (cur.length === k) { yield cur; return }
  for (let i = start; i <= arr.length - (k - cur.length); i++) { cur.push(arr[i]); yield* combos(arr, k, i + 1, cur); cur.pop() }
}

function matchup(a, b) {
  const used = new Set([...a, ...b]); const rest = []; for (let c = 0; c < 36; c++) if (!used.has(c)) rest.push(c)
  let wa = 0, wb = 0, tie = 0, n = 0
  for (const bd of combos(rest, 5)) { const va = evalHand([...a, ...bd]), vb = evalHand([...b, ...bd]); n++; if (va > vb) wa++; else if (vb > va) wb++; else tie++ }
  return { winA: wa / n, winB: wb / n, tie: tie / n, boards: n }
}

const TRIALS = { 1: 2_000_000, 2: 1_000_000, 3: 1_000_000, 5: 1_000_000 }

if (!isMainThread) {
  const { idx, opps } = workerData; const hc = handClasses()[idx]
  const r = simulate(hc.cards, opps, TRIALS[opps], 0x9e3779b9 ^ (idx * 7919 + opps * 104729))
  parentPort.postMessage({ idx, opps, ...r })
} else {
  const t0 = Date.now()
  // 1) exact 5-card counts (sanity check against /news/odds/: flush 480, full house 1728, straight flush 24)
  const five = new Array(9).fill(0); const all36 = [...Array(36).keys()]
  for (const h of combos(all36, 5)) five[catOf(evalHand(h))]++
  // 2) exact 7-card counts: best five of seven (hole cards + board, no folding)
  const seven = new Array(9).fill(0); let n7 = 0
  for (const h of combos(all36, 7)) { seven[catOf(evalHand(h))]++; n7++ }
  console.log('5/7-card counts done', (Date.now() - t0) / 1000, 's')

  // 3) starting-hand equity vs 1/2/3/5 random hands (Monte Carlo, all cores)
  const hc = handClasses(); const jobs = []
  for (const opps of [1, 2, 3, 5]) for (let idx = 0; idx < hc.length; idx++) jobs.push({ idx, opps })
  const res = {}; let next = 0, done = 0
  await new Promise((resolve) => {
    const start = () => {
      if (next >= jobs.length) return
      const job = jobs[next++]; const w = new Worker(fileURLToPath(import.meta.url), { workerData: job })
      w.on('message', (m) => { (res[m.idx] ??= {})[m.opps] = m; done++; if (done % 40 === 0) console.log(done, '/', jobs.length); if (done === jobs.length) resolve(); else start() })
      w.on('error', (e) => { console.error(e); process.exit(1) })
    }
    for (let i = 0; i < Math.max(1, cpus().length - 2); i++) start()
  })
  console.log('equity done', (Date.now() - t0) / 1000, 's')

  // 4) exact classic matchups (all C(32,5) boards; suits chosen as noted)
  const C = (s) => { const r = R.indexOf(s[0]); const suit = 'shdc'.indexOf(s[1]); return r * 4 + suit }
  const MATCHUPS = [
    ['AsAh', 'KsKh', '高對子對決：A-A 對 K-K（同花色互相擋住）'],
    ['AsAh', 'KdKc', 'A-A 對 K-K（花色不重疊）'],
    ['AsKs', 'QhQd', 'A-K 同花 對 Q-Q'],
    ['AsKd', 'QhQc', 'A-K 不同花 對 Q-Q'],
    ['AsKd', '6h6c', 'A-K 不同花 對 6-6'],
    ['AsKs', '9h8h', 'A-K 同花 對 9-8 同花'],
    ['AsAh', '9d8d', 'A-A 對 9-8 同花'],
    ['AsAh', 'JdTd', 'A-A 對 J-10 同花'],
    ['KsKh', 'AdQc', 'K-K 對 A-Q 不同花'],
    ['JsJh', 'AdKc', 'J-J 對 A-K 不同花'],
    ['7s7h', 'AdKc', '7-7 對 A-K 不同花'],
    ['TsTh', '9d9c', '10-10 對 9-9'],
    ['AsJd', 'KhQc', 'A-J 不同花 對 K-Q 不同花'],
    ['As6d', 'KhQc', 'A-6 不同花 對 K-Q 不同花'],
  ]
  const matchups = MATCHUPS.map(([a, b, label]) => {
    const ca = [C(a.slice(0, 2)), C(a.slice(2))], cb = [C(b.slice(0, 2)), C(b.slice(2))]
    return { a, b, label, ...matchup(ca, cb) }
  })
  console.log('matchups done', (Date.now() - t0) / 1000, 's')

  const hands = hc.map((h, idx) => ({
    name: h.name, kind: h.kind, combos: h.combos,
    eq: Object.fromEntries([1, 2, 3, 5].map((o) => [o, res[idx][o].eq / TRIALS[o]])),
    tie1: res[idx][1].ties / TRIALS[1],
  }))
  const out = {
    generated: new Date().toISOString().slice(0, 10),
    rules: 'X-Poker 6+：同花順 > 四條 > 同花 > 葫蘆 > 順子 > 三條 > 兩對 > 一對 > 高牌；A-6-7-8-9 是最小的順子',
    categories: CAT,
    five: { total: 376992, counts: five },
    seven: { total: n7, counts: seven },
    trials: TRIALS,
    hands,
    matchups,
  }
  const here = dirname(fileURLToPath(import.meta.url))
  mkdirSync(join(here, '../data'), { recursive: true })
  writeFileSync(join(here, '../data/short-deck-equity.json'), JSON.stringify(out, null, 1))
  console.log('wrote src/data/short-deck-equity.json in', (Date.now() - t0) / 1000, 's')
}
