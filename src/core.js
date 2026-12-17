/* ===== 問題生成ロジック(DOMに依存しない) ===== */
const Core = (() => {
'use strict';

/* ---------- 乱数・数値の整形 ---------- */
let R = Math.random;
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = a => a[ri(0, a.length - 1)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (x, d) => { const p = 10 ** d; return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-7) / p; };
const sum = a => a.reduce((s, x) => s + x, 0);
const f = (x, d = 4) => { let v = rnd(x, d); if (Object.is(v, -0)) v = 0; return String(v).replace('-', '−'); };
const fx = (x, d) => rnd(x, d).toFixed(d).replace('-', '−');
const sg = x => (rnd(x, 4) > 0 ? '+' : '') + f(x);
const par = x => x < 0 ? `(${f(x)})` : f(x);
/* 割り切れる値は = 、丸めた値は ≒ */
const eq = (x, d = 2) => Math.abs(rnd(x, d) - x) < 1e-9 ? `= <b>${f(x, d)}</b>` : `≒ <b>${fx(x, d)}</b>`;

/* ---------- 数式の部品 ---------- */
const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const root = x => `<span class="root">√<span>${x}</span></span>`;
const v = s => `<i class="var">${s}</i>`;
const xbar = '<i class="var bar">x</i>';
const math = h => `<div class="math">${h}</div>`;

/* ---------- 標準正規分布 ---------- */
function erf(x) {
  const ax = Math.abs(x);
  let r;
  if (ax < 2.5) {
    let term = ax, s = ax;
    for (let n = 1; n < 80; n++) { term *= -ax * ax / n; s += term / (2 * n + 1); }
    r = s * 2 / Math.sqrt(Math.PI);
  } else {
    let t = ax;
    for (let n = 80; n >= 1; n--) t = ax + (n / 2) / t;
    r = 1 - Math.exp(-ax * ax) / Math.sqrt(Math.PI) / t;
  }
  return x < 0 ? -r : r;
}
/* 表の値(小数第4位まで)。手計算と同じ値になるよう、答えもこの値から作る */
const area = z => rnd(erf(z / Math.SQRT2) / 2, 4);   // P(0≤Z≤z)
const upper = z => rnd(0.5 - area(z), 4);            // P(Z≥z)

/* ---------- 図(SVG) ---------- */
function curve({ mu, sd, shade = [], marks = [], caption = '' }) {
  const W = 380, H = 190, base = 140, top = 22;
  const xs = marks.map(m => m.x);
  const lo = Math.min(mu - 3.8 * sd, ...xs.map(x => x - .4 * sd));
  const hi = Math.max(mu + 3.8 * sd, ...xs.map(x => x + .4 * sd));
  const X = x => 14 + (x - lo) / (hi - lo) * (W - 28);
  const Y = x => base - Math.exp(-(((x - mu) / sd) ** 2) / 2) * (base - top);
  const path = (a, b, close) => {
    const n = 90; let d = '';
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; d += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(x).toFixed(1); }
    if (close) d += `L${X(b).toFixed(1)} ${base}L${X(a).toFixed(1)} ${base}Z`;
    return d;
  };
  let s = `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${caption || '正規分布の図'}">`;
  for (const [a, b] of shade) {
    const A = Math.max(a, lo), B = Math.min(b, hi);
    if (B > A) s += `<path class="shade" d="${path(A, B, true)}"/>`;
  }
  s += `<path class="bell" d="${path(lo, hi)}"/><line class="axis" x1="8" x2="${W - 8}" y1="${base}" y2="${base}"/>`;
  const sorted = marks.slice().sort((a, b) => a.x - b.x);
  const lastX = [-999, -999];
  sorted.forEach(m => {
    const px = X(m.x);
    const row = px - lastX[0] >= 74 ? 0 : (px - lastX[1] >= 74 ? 1 : 0);
    lastX[row] = px;
    const tx = Math.min(Math.max(px, 36), W - 36);
    s += `<line class="mark ${m.cls || ''}" x1="${px}" x2="${px}" y1="${m.cls === 'spec' ? 14 : Y(m.x)}" y2="${base}"/>`;
    s += `<text x="${tx}" y="${base + 18 + row * 18}" text-anchor="middle" class="${m.cls || ''}">${m.label}</text>`;
  });
  s += '</svg>' + (caption ? `<figcaption>${caption}</figcaption>` : '') + '</figure>';
  return s;
}

/* 偏差の図:平均の線から各値までの距離 */
function devPlot(data, mean, caption = '平均(縦線)から各値までの長さが偏差') {
  const W = 380, rowH = 26, H = data.length * rowH + 34;
  const maxD = Math.max(...data.map(x => Math.abs(x - mean)), 1);
  const X = x => W / 2 + (x - mean) / maxD * (W / 2 - 90);
  let s = `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="偏差の図">`;
  s += `<line class="mark mean" x1="${W / 2}" x2="${W / 2}" y1="4" y2="${H - 24}"/>`;
  data.forEach((x, i) => {
    const y = 16 + i * rowH, d = x - mean, px = X(x);
    s += `<line class="devline ${d < 0 ? 'neg' : 'pos'}" x1="${W / 2}" x2="${px}" y1="${y}" y2="${y}"/>`;
    s += `<circle class="dot" cx="${px}" cy="${y}" r="5"/>`;
    s += `<text x="${d < 0 ? px - 12 : px + 12}" y="${y + 4}" text-anchor="${d < 0 ? 'end' : 'start'}">${f(x)}(${sg(d)})</text>`;
  });
  s += `<text x="${W / 2}" y="${H - 6}" text-anchor="middle" class="mean">平均 ${f(mean)}</text></svg><figcaption>${caption}</figcaption></figure>`;
  return s;
}

/* ---------- 解答欄の定義 ---------- */
const num = (label, ans, o = {}) => ({ type: 'num', label, ans, dec: o.dec ?? 2, unit: o.unit || '', alts: o.alts || [], signed: !!o.signed });
const choice = (label, choices, ans) => ({ type: 'choice', label, choices, ans });

/* 入力の判定 */
function parseNum(str) {
  const t = String(str).normalize('NFKC').replace(/[−–—―ー‐]/g, '-').replace(/[,\s%]/g, '');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return NaN;
  return Number(t);
}
function judge(field, raw) {
  if (field.type === 'choice') return raw === field.ans;
  const u = parseNum(raw);
  if (Number.isNaN(u)) return false;
  return [field.ans, ...field.alts].some(a => {
    const exact = Math.abs(rnd(a, field.dec) - a) < 1e-9;
    return Math.abs(u - a) <= (exact ? 1e-7 : 0.5 * 10 ** -field.dec + 1e-9);
  });
}
const answerText = field => field.type === 'choice' ? field.ans
  : (Math.abs(rnd(field.ans, field.dec) - field.ans) < 1e-9 ? f(field.ans, field.dec) : fx(field.ans, field.dec)) + field.unit;

/* ---------- 共通 ---------- */
const stat = divisor => divisor === 'n1'
  ? { k: 1, V: v('V'), s: v('σ'), Vn: '分散(不偏分散)', den: '(<i class="var">n</i>−1)', note: '分散は平方和を n−1 で割ること。' }
  : { k: 0, V: `${v('σ')}²`, s: v('σ'), Vn: '分散', den: v('n'), note: '分散は平方和を n で割ること。' };
const ROUND2 = '割り切れないときは小数第3位を四捨五入し、第2位まで答えること。';

const dataHtml = arr => `<div class="data">${arr.map(x => `<span>${typeof x === 'number' ? f(x) : x}</span>`).join('')}</div>`;

/* 整数5つで平均も整数になるデータ */
function fiveInts(mMin = 8, mMax = 25, spread = 4) {
  for (;;) {
    const d = [0, 1, 2, 3].map(() => ri(-spread, spread));
    d.push(-sum(d));
    if (Math.abs(d[4]) > spread + 2) continue;
    const S = sum(d.map(x => x * x));
    if (S < 6) continue;
    const m = ri(mMin, mMax), devs = shuffle(d);
    return { m, devs, data: devs.map(x => m + x), S };
  }
}

const stepMean = (data, mean) => ({ t: '平均を求める', h: math(`${xbar} = ${frac(data.map(par).join(' + '), data.length)} = ${frac(f(sum(data)), data.length)} = <b>${f(mean)}</b>`) });
const stepDev = (data, mean) => ({ t: '偏差を求める(各値 − 平均)', h: math(data.map(x => `${f(x)} − ${par(mean)} = ${sg(x - mean)}`).join('<br>')) + '<p>偏差の合計は必ず 0。検算に使えます。</p>' });
const stepSS = (data, mean, S) => ({ t: '偏差を2乗して足す(平方和 S)', h: math(`${v('S')} = ${data.map(x => `${par(rnd(x - mean, 4))}²`).join(' + ')}<br>= ${data.map(x => f((x - mean) ** 2)).join(' + ')} = <b>${f(S)}</b>`) });
const stepVS = (st, S, n) => {
  const V = S / (n - st.k), s = Math.sqrt(V);
  return [
    { t: '分散を求める', h: math(`${st.V} = ${frac(v('S'), st.den)} = ${frac(f(S), n - st.k)} ${eq(V, 4)}`) },
    { t: '標準偏差を求める', h: math(`${st.s} = ${root(st.V)} = ${root(f(V))} ${eq(s)}`) }
  ];
};

/* ===================================================================
   出題パターン
   =================================================================== */
const P = [];
const add = (id, cat, name, gen) => P.push({ id, cat, name, gen });

/* ---------- 基礎 ---------- */
add('b_mean', 'basic', '平均', () => {
  const data = [0, 1, 2, 3, 4].map(() => ri(3, 20));
  const mean = sum(data) / 5;
  return {
    text: `次の5つの整数の平均を求めなさい。${dataHtml(data)}`,
    fields: [num('平均', mean)],
    idea: '平均は「合計 ÷ 個数」。データ全体の中心を表します。',
    steps: [stepMean(data, mean)],
    trap: '仮の平均(例えば 30)を決めて、差だけを足すと暗算が楽になります。'
  };
});

add('b_dev', 'basic', '偏差', () => {
  const { m, data, devs } = fiveInts();
  return {
    text: `次の5つの整数について、平均と、それぞれの偏差を求めなさい。${dataHtml(data)}`,
    fields: [num('平均', m), ...data.map((x, i) => num(`${x} の偏差`, devs[i], { signed: true }))],
    idea: '偏差は「その値が平均からどれだけ離れているか」。向き(+・−)も含みます。',
    steps: [stepMean(data, m), stepDev(data, m)],
    figure: devPlot(data, m),
    trap: '引く順番は「値 − 平均」。逆にすると符号が反対になります。'
  };
});

add('b_ss', 'basic', '平方和', () => {
  const { m, data, S } = fiveInts();
  return {
    text: `次の5つの整数の平方和 S を求めなさい。${dataHtml(data)}`,
    fields: [num('平方和 S', S)],
    idea: '偏差はそのまま足すと 0 になるので、2乗してから足します。',
    steps: [stepMean(data, m), stepDev(data, m), stepSS(data, m, S),
      { t: '別解:2乗の合計から求める', h: math(`${v('S')} = Σ${v('x')}² − ${frac(`(Σ${v('x')})²`, v('n'))} = ${f(sum(data.map(x => x * x)))} − ${frac(`${sum(data)}²`, 5)} = <b>${f(S)}</b>`) }],
    figure: devPlot(data, m),
    trap: '(−3)² は +9。2乗した値がマイナスになることはありません。'
  };
});

add('b_sd', 'basic', '分散と標準偏差', d => {
  const st = stat(d), { m, data, S } = fiveInts();
  const V = S / (5 - st.k);
  return {
    text: `次の5つの整数の分散と標準偏差を求めなさい。${dataHtml(data)}`,
    note: st.note + ROUND2,
    fields: [num('分散', V), num('標準偏差', Math.sqrt(V))],
    idea: '平均 → 偏差 → 平方和 → 分散 → 標準偏差 の順に進めます。',
    steps: [stepMean(data, m), stepDev(data, m), stepSS(data, m, S), ...stepVS(st, S, 5)],
    figure: devPlot(data, m),
    trap: '分散は単位が「元の単位の2乗」。ルートを取った標準偏差で元の単位に戻ります。'
  };
});

add('b_full', 'basic', '通し計算', d => {
  const st = stat(d), { m, data, S } = fiveInts(10, 30, 5);
  const V = S / (5 - st.k);
  return {
    text: `次の5つの整数について、平均・平方和・分散・標準偏差を順に求めなさい。${dataHtml(data)}`,
    note: st.note + ROUND2,
    fields: [num('平均', m), num('平方和 S', S), num('分散', V), num('標準偏差', Math.sqrt(V))],
    idea: '表を作るつもりで「値・偏差・偏差の2乗」を並べると間違いが減ります。',
    steps: [stepMean(data, m), stepDev(data, m), stepSS(data, m, S), ...stepVS(st, S, 5)],
    figure: devPlot(data, m),
    trap: '途中で丸めず、最後の答えだけを丸めます。'
  };
});

/* ---------- 標準偏差の応用 ---------- */
add('s_xmean', 'sd', '値が1つ x(平均が既知)', d => {
  const st = stat(d), { m, data, S } = fiveInts();
  const h = ri(0, 4), x = data[h], others = data.filter((_, i) => i !== h);
  const shown = data.map((y, i) => i === h ? '<em>x</em>' : y);
  const V = S / (5 - st.k);
  return {
    text: `次の5つの整数の平均は <b>${m}</b> である。x の値と標準偏差を求めなさい。${dataHtml(shown)}`,
    note: st.note + ROUND2,
    fields: [num('x', x), num('標準偏差', Math.sqrt(V))],
    idea: '平均が分かれば合計が分かります(合計 = 平均 × 個数)。そこから残りを引けば x です。',
    steps: [
      { t: '合計から x を逆算する', h: math(`Σ${v('x')} = ${m} × 5 = ${5 * m}<br>${v('x')} = ${5 * m} − (${others.join(' + ')}) = <b>${x}</b>`) },
      stepDev(data, m), stepSS(data, m, S), ...stepVS(st, S, 5)],
    figure: devPlot(data, m),
    trap: 'x を求めたあと、x の偏差を平方和に入れ忘れないように。'
  };
});

add('s_dev', 'sd', '偏差が1つ伏せ字', d => {
  const st = stat(d), { m, data, devs, S } = fiveInts();
  const h = ri(0, 4), known = devs.filter((_, i) => i !== h);
  const shown = devs.map((y, i) => i === h ? '<em>d</em>' : sg(y));
  const V = S / (5 - st.k);
  return {
    text: `5つの整数があり、平均は <b>${m}</b>、それぞれの偏差は次のとおりである。伏せられた偏差 d、d に対応する元の値、標準偏差を求めなさい。${dataHtml(shown)}`,
    note: st.note + ROUND2,
    fields: [num('偏差 d', devs[h], { signed: true }), num('元の値', data[h]), num('標準偏差', Math.sqrt(V))],
    idea: '偏差の合計は必ず 0 になる、という性質を使います。',
    steps: [
      { t: '偏差の合計 = 0 から d を求める', h: math(`${v('d')} + (${known.map(sg).join(') + (')}) = 0<br>${v('d')} = <b>${sg(devs[h])}</b>`) },
      { t: '元の値に戻す(平均 + 偏差)', h: math(`${m} + ${par(devs[h])} = <b>${data[h]}</b>`) },
      { t: '平方和を求める', h: math(`${v('S')} = ${devs.map(x => `${par(x)}²`).join(' + ')} = <b>${S}</b>`) },
      ...stepVS(st, S, 5)],
    figure: devPlot(data, m),
    trap: '標準偏差の計算に平均の値は不要です。偏差だけで求まります。'
  };
});

add('s_ssonly', 'sd', '平方和だけが分かる', d => {
  const st = stat(d), n = 5;
  const { S } = fiveInts(10, 30, 6);
  const V = S / (n - st.k);
  return {
    text: `5つの整数がある。値は分からないが、平方和が <b>S = ${S}</b> であることは分かっている。分散と標準偏差を求めなさい。`,
    note: st.note + ROUND2,
    fields: [num('分散', V), num('標準偏差', Math.sqrt(V))],
    idea: '平方和は「分散の計算の途中結果」。個々の値が分からなくても先へ進めます。',
    steps: stepVS(st, S, n),
    trap: '平方和をそのままルートに入れないこと。必ず先に割ります。'
  };
});

add('s_sums', 'sd', '合計と2乗和が分かる', d => {
  const st = stat(d), { m, data, S } = fiveInts(8, 20);
  const T = sum(data), Q = sum(data.map(x => x * x));
  const V = S / (5 - st.k);
  return {
    text: `5つの整数について、合計は <b>Σx = ${T}</b>、2乗の合計は <b>Σx² = ${Q}</b> である。平均・平方和・標準偏差を求めなさい。`,
    note: st.note + ROUND2,
    fields: [num('平均', m), num('平方和 S', S), num('標準偏差', Math.sqrt(V))],
    idea: '平方和には、偏差を作らずに求める公式があります。',
    steps: [
      { t: '平均を求める', h: math(`${xbar} = ${frac(T, 5)} = <b>${m}</b>`) },
      { t: '公式で平方和を求める', h: math(`${v('S')} = Σ${v('x')}² − ${frac(`(Σ${v('x')})²`, v('n'))} = ${Q} − ${frac(`${T}²`, 5)} = ${Q} − ${f(T * T / 5)} = <b>${S}</b>`) },
      ...stepVS(st, S, 5)],
    trap: 'Σx²(2乗してから足す)と (Σx)²(足してから2乗する)は別物です。'
  };
});

add('s_xss', 'sd', '値が1つ x(平方和が既知)', () => {
  for (;;) {
    const m4 = ri(11, 25), e = [ri(-5, 5), ri(-5, 5), ri(-5, 5)];
    e.push(-sum(e));
    if (Math.abs(e[3]) > 7) continue;
    const dd = pick([5, 10]), x = m4 + dd, four = e.map(a => m4 + a);
    const S4 = sum(e.map(a => a * a)), S = S4 + 4 * dd * dd / 5;
    const T4 = sum(four), Q4 = sum(four.map(a => a * a));
    const pos = ri(0, 4), shown = four.slice(); shown.splice(pos, 0, '<em>x</em>');
    const all = four.slice(); all.splice(pos, 0, x);
    const mean = (T4 + x) / 5;
    const C = 5 * Q4 - T4 * T4 - 5 * S;
    return {
      text: `次の5つの整数の平方和は <b>S = ${S}</b> である。x が残り4つの値の平均より大きいとき、x と5つ全体の平均を求めなさい。${dataHtml(shown)}`,
      fields: [num('x', x), num('平均', mean)],
      idea: '平方和の公式に x を入れると、x の2次方程式になります。解は2つ出るので、条件に合う方を選びます。',
      steps: [
        { t: '分かっている4つをまとめる', h: math(`Σ = ${T4}、 Σ(2乗) = ${Q4}`) },
        { t: '平方和の公式に当てはめる', h: math(`${S} = (${Q4} + ${v('x')}²) − ${frac(`(${T4} + ${v('x')})²`, 5)}`) },
        { t: '両辺を5倍して整理する', h: math(`4${v('x')}² − ${2 * T4}${v('x')} ${C < 0 ? '−' : '+'} ${Math.abs(C)} = 0<br>${v('x')} = <b>${x}</b> または ${m4 - dd}`) },
        { t: '条件に合う解を選ぶ', h: `<p>4つの平均は ${m4}。それより大きいので ${v('x')} = <b>${x}</b>。</p>` + math(`${xbar} = ${frac(`${T4} + ${x}`, 5)} = <b>${f(mean)}</b>`) },
        { t: '別解:近道', h: `<p>4個のデータに x を加えると、平方和は次のように増えます(4個の平方和は ${S4})。</p>` + math(`${v('S')} = ${S4} + ${frac(4, 5)}(${v('x')} − ${m4})²<br>(${v('x')} − ${m4})² = ${dd * dd} → ${v('x')} = ${m4} ± ${dd}`) }
      ],
      figure: devPlot(all, mean),
      trap: '2つの解は「4つの平均」をはさんで対称です。片方だけで満足しないこと。'
    };
  }
});

add('s_back', 'sd', '分散から2乗和を逆算', d => {
  const st = stat(d), { m, S } = fiveInts();
  const V = S / (5 - st.k), Q = S + 5 * m * m;
  return {
    text: `5つの整数の平均は <b>${m}</b>、分散は <b>${f(V)}</b> である。平方和 S と、2乗の合計 Σx² を求めなさい。`,
    note: st.note,
    fields: [num('平方和 S', S), num('2乗の合計 Σx²', Q)],
    idea: 'いつもの計算を逆にたどります。分散 → 平方和 → 2乗の合計。',
    steps: [
      { t: '分散から平方和へ', h: math(`${v('S')} = ${st.V} × ${st.den} = ${f(V)} × ${5 - st.k} = <b>${S}</b>`) },
      { t: '平方和の公式を変形する', h: math(`${v('S')} = Σ${v('x')}² − ${v('n')}${xbar}²<br>Σ${v('x')}² = ${v('S')} + ${v('n')}${xbar}² = ${S} + 5 × ${m}² = <b>${Q}</b>`) }
    ],
    trap: '(Σx)² ÷ n は n × 平均² と同じです。'
  };
});

add('s_fix', 'sd', '記録ミスの訂正', d => {
  const st = stat(d);
  for (;;) {
    const { m, data, S } = fiveInts(15, 35);
    const i = ri(0, 4), wrong = data[i], right = wrong + pick([-10, -5, 5, 10]);
    const fixed = data.slice(); fixed[i] = right;
    const m2 = sum(fixed) / 5, S2 = sum(fixed.map(a => (a - m2) ** 2));
    if (S2 < 1) continue;
    const Q = S + 5 * m * m, Q2 = Q - wrong * wrong + right * right, V2 = S2 / (5 - st.k);
    return {
      text: `5つの整数の平均を <b>${m}</b>、平方和を <b>S = ${S}</b> と計算した。ところが、<b>${wrong}</b> と記録した値は、正しくは <b>${right}</b> だった。正しい平均・平方和・標準偏差を求めなさい。`,
      note: st.note + ROUND2,
      fields: [num('正しい平均', m2), num('正しい平方和', S2), num('正しい標準偏差', Math.sqrt(V2))],
      idea: '残りの値が分からなくても、合計と2乗の合計は差し替えで直せます。',
      steps: [
        { t: '元の合計と2乗の合計を復元する', h: math(`Σ${v('x')} = ${m} × 5 = ${5 * m}<br>Σ${v('x')}² = ${S} + 5 × ${m}² = ${Q}`) },
        { t: '誤った値を引き、正しい値を足す', h: math(`Σ${v('x')} = ${5 * m} − ${wrong} + ${right} = ${sum(fixed)}<br>Σ${v('x')}² = ${Q} − ${wrong}² + ${right}² = ${Q2}`) },
        { t: '平均と平方和を計算し直す', h: math(`${xbar} = ${frac(sum(fixed), 5)} = <b>${f(m2)}</b><br>${v('S')} = ${Q2} − 5 × ${f(m2)}² = <b>${f(S2)}</b>`) },
        ...stepVS(st, S2, 5)],
      trap: '平均が変わると全部の偏差が変わるので、平方和は単純な差し替えでは直せません。'
    };
  }
});

add('s_linear', 'sd', '全部の値を変換する', () => {
  const m = ri(10, 50), s = ri(2, 9), a = pick([2, 3, 5, 10, -2, -3]), b = pick([-1, 1]) * ri(1, 20);
  const m2 = a * m + b, s2 = Math.abs(a) * s;
  return {
    text: `あるデータの平均は <b>${m}</b>、標準偏差は <b>${s}</b> である。すべての値 x を <b>y = ${f(a)}x ${b > 0 ? '+' : '−'} ${Math.abs(b)}</b> に変換した。y の平均・標準偏差・分散を求めなさい。`,
    fields: [num('平均', m2, { signed: true }), num('標準偏差', s2), num('分散', s2 * s2)],
    idea: '足し算は全体を平行移動するだけ、掛け算は中心もばらつきも引き伸ばします。',
    steps: [
      { t: '平均は同じ式で変換される', h: math(`ȳ = ${f(a)} × ${m} ${b > 0 ? '+' : '−'} ${Math.abs(b)} = <b>${f(m2)}</b>`) },
      { t: '標準偏差は掛けた数の絶対値倍', h: math(`${v('σ')}<sub>y</sub> = |${f(a)}| × ${s} = <b>${s2}</b>`) },
      { t: '分散は2乗倍', h: math(`${v('V')}<sub>y</sub> = ${par(a)}² × ${s}² = <b>${s2 * s2}</b>`) }
    ],
    trap: '足した数はばらつきに影響しません。掛ける数が負でも、標準偏差は負になりません。'
  };
});

add('s_compare', 'sd', '2組のばらつきを比較', d => {
  const st = stat(d);
  for (;;) {
    const A = fiveInts(10, 30, 5), B = fiveInts(10, 30, 5);
    if (A.S === B.S) continue;
    const m = A.m, bData = B.devs.map(x => m + x);
    const sa = Math.sqrt(A.S / (5 - st.k)), sb = Math.sqrt(B.S / (5 - st.k));
    return {
      text: `A組とB組の標準偏差をそれぞれ求め、ばらつきが大きい方を答えなさい。<p class="lbl">A組</p>${dataHtml(A.data)}<p class="lbl">B組</p>${dataHtml(bData)}`,
      note: st.note + ROUND2,
      fields: [num('A組の標準偏差', sa), num('B組の標準偏差', sb), choice('ばらつきが大きいのは', ['A組', 'B組'], sa > sb ? 'A組' : 'B組')],
      idea: '平均が同じでも、散らばり方は違います。標準偏差が大きいほどばらつきが大きいと言えます。',
      steps: [
        { t: 'A組', h: math(`${xbar} = ${m}、 ${v('S')} = ${A.devs.map(x => `${par(x)}²`).join(' + ')} = ${A.S}<br>${st.s} = ${root(frac(A.S, 5 - st.k))} ${eq(sa)}`) },
        { t: 'B組', h: math(`${xbar} = ${m}、 ${v('S')} = ${B.devs.map(x => `${par(x)}²`).join(' + ')} = ${B.S}<br>${st.s} = ${root(frac(B.S, 5 - st.k))} ${eq(sb)}`) },
        { t: '比べる', h: `<p>平方和が大きい ${sa > sb ? 'A組' : 'B組'} の方が、ばらつきが大きい。</p>` }],
      figure: devPlot(A.data, m, 'A組の偏差') + devPlot(bData, m, 'B組の偏差'),
      trap: '個数が同じなら、平方和の大小だけで比較できます。'
    };
  }
});

/* ---------- 正規分布 ---------- */
const hSet = () => ({ mu: pick([170, 170.5, 171, 171.5, 172]), sd: pick([5, 6]) });
/* 身長が小数第1位で表せる z を選ぶ */
const zList = sd => sd === 5
  ? Array.from({ length: 111 }, (_, i) => rnd(0.30 + i * 0.02, 2))
  : Array.from({ length: 45 }, (_, i) => rnd(0.30 + i * 0.05, 2));
const intro = (mu, sd) => `日本人男性の身長が、平均 <b>${f(mu)} cm</b>、標準偏差 <b>${f(sd)} cm</b> の正規分布に従うとする。`;
const NT = '正規分布表を使い、％で小数第2位まで答えること。';
const pct = p => fx(p * 100, 2);
const stepZ = (x, mu, sd, z, name = 'z') => ({ t: `標準化する(${name})`, h: math(`${v(name)} = ${frac(`${v('x')} − ${v('μ')}`, v('σ'))} = ${frac(`${f(x)} − ${f(mu)}`, f(sd))} = <b>${f(z, 2)}</b>`) });
const zlink = z => `<button type="button" class="zlink" data-z="${Math.abs(z).toFixed(2)}">表で z = ${Math.abs(z).toFixed(2)} を見る</button>`;
const readUpper = z => `${v('P')}(${v('Z')} ≥ ${f(z, 2)}) = ${fx(upper(z), 4)}`;
const zm = (x, text, cls) => ({ x, label: text, cls });
/* 標準正規分布の上で、z1〜z2 の範囲を塗る */
const zFig = (z1, z2, caption) => curve({ mu: 0, sd: 1, shade: [[z1, z2]], caption,
  marks: [zm(0, '0', 'mean'), zm(z1, f(z1, 2)), ...(z2 < 9 ? [zm(z2, f(z2, 2))] : [])] });
/* 大きい範囲 − 小さい範囲 で絞る、の3段 */
const narrow = (lo, hi, big, small) => [
  { t: '大きい範囲から小さい範囲を引いて絞る', h: math(`${v('P')}(${f(lo, 2)} ≤ ${v('Z')} ≤ ${f(hi, 2)}) = ${v('P')}(${v('Z')} ≥ ${f(lo, 2)}) − ${v('P')}(${v('Z')} ≥ ${f(hi, 2)})`)
    + zFig(lo, 9, `大きい範囲:z が ${f(lo, 2)} 以上 = ${fx(big, 4)}`)
    + zFig(hi, 9, `小さい範囲:z が ${f(hi, 2)} 以上 = ${fx(small, 4)}(これを取り除く)`)
    + zFig(lo, hi, '残った部分が求める範囲') },
  { t: '引き算して％にする', h: math(`${fx(big, 4)} − ${fx(small, 4)} = ${fx(big - small, 4)} → <b>${pct(rnd(big - small, 4))} %</b>`) }
];
/* マイナスの z は表にないので、プラスにして読み、1 から引く */
const readNeg = z => `${v('P')}(${v('Z')} ≥ −${f(z, 2)}) = 1 − ${v('P')}(${v('Z')} ≥ ${f(z, 2)})<br>= 1 − ${fx(upper(z), 4)} = ${fx(1 - upper(z), 4)}`;

add('n_z', 'normal', '標準化と偏差値', () => {
  const { mu, sd } = hSet(), z = pick([-1, 1]) * pick(zList(sd)), x = rnd(mu + z * sd, 2);
  return {
    text: `${intro(mu, sd)}身長 <b>${f(x)} cm</b> の人の z 値と偏差値を求めなさい。${math(`偏差値 = 50 + 10${v('z')}`)}`,
    fields: [num('z 値', z, { signed: true }), num('偏差値', 50 + 10 * z)],
    idea: 'z は「平均から標準偏差の何個分離れているか」です。',
    steps: [stepZ(x, mu, sd, z), { t: '偏差値に直す', h: math(`偏差値 = 50 + 10${v('z')} = 50 + 10 × ${par(z)} = <b>${f(50 + 10 * z)}</b>`) }],
    figure: curve({ mu, sd, marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(x, `${f(x)}`)] }),
    trap: '平均より低いと z はマイナス、偏差値は50未満になります。'
  };
});

add('n_upper', 'normal', 'a cm 以上の割合', () => {
  const { mu, sd } = hSet(), z = pick(zList(sd)), x = rnd(mu + z * sd, 2), p = upper(z);
  return {
    text: `${intro(mu, sd)}身長が <b>${f(x)} cm 以上</b> の人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '標準化して、右端の面積を表から読みます。',
    steps: [stepZ(x, mu, sd, z), { t: '表を読む', h: math(readUpper(z)) + zlink(z) }, { t: '％にする', h: math(`${fx(p, 4)} × 100 = <b>${pct(p)} %</b>`) }],
    figure: curve({ mu, sd, shade: [[x, 1e9]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(x, f(x))], caption: '色の部分の面積が求める割合' }),
    trap: '図を描いて、求める面積が半分(50%)より大きいか小さいかを先に確認しましょう。'
  };
});

add('n_lower', 'normal', 'a cm 以下の割合', () => {
  const { mu, sd } = hSet(), z = pick(zList(sd)), sign = pick([-1, -1, 1]), x = rnd(mu + sign * z * sd, 2);
  const p = sign < 0 ? upper(z) : rnd(1 - upper(z), 4);
  const steps = [stepZ(x, mu, sd, sign * z)];
  if (sign < 0) steps.push({ t: '左右対称を使って表を読む', h: math(`${v('P')}(${v('Z')} ≤ −${f(z, 2)}) = ${v('P')}(${v('Z')} ≥ ${f(z, 2)})<br>${readUpper(z)}`) + zlink(z) });
  else steps.push({ t: '全体(1)から右側を引く', h: math(`${readUpper(z)}<br>${v('P')}(${v('Z')} ≤ ${f(z, 2)}) = 1 − ${fx(upper(z), 4)} = ${fx(p, 4)}`) + zlink(z) });
  steps.push({ t: '％にする', h: math(`${fx(p, 4)} × 100 = <b>${pct(p)} %</b>`) });
  return {
    text: `${intro(mu, sd)}身長が <b>${f(x)} cm 以下</b> の人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '正規分布は左右対称なので、マイナスの z はプラス側の表で読めます。',
    steps,
    figure: curve({ mu, sd, shade: [[-1e9, x]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(x, f(x))], caption: '色の部分の面積が求める割合' }),
    trap: '「以下」は左側の面積。右側と取り違えないように。'
  };
});

add('n_between', 'normal', '平均をまたぐ範囲', () => {
  const { mu, sd } = hSet(), z1 = pick(zList(sd)); let z2;
  do { z2 = pick(zList(sd)); } while (z2 === z1);   // 同じなら左右対称の型になる
  const a = rnd(mu - z1 * sd, 2), b = rnd(mu + z2 * sd, 2);
  const big = rnd(1 - upper(z1), 4), small = upper(z2), p = rnd(big - small, 4);
  return {
    text: `${intro(mu, sd)}身長が <b>${f(a)} cm 以上 ${f(b)} cm 以下</b> の人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '「左端以上」の大きい範囲から「右端以上」の小さい範囲を引きます。左端の z はマイナスなので、プラマイを逆にして表を読みます。',
    steps: [stepZ(a, mu, sd, -z1, 'z₁'), stepZ(b, mu, sd, z2, 'z₂'),
      { t: '大きい範囲(z₁ 以上):プラマイを逆にする', h: math(readNeg(z1)) + zlink(z1) },
      { t: '小さい範囲(z₂ 以上):表をそのまま読む', h: math(readUpper(z2)) + zlink(z2) },
      ...narrow(-z1, z2, big, small)],
    figure: curve({ mu, sd, shade: [[a, b]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(a, f(a)), zm(b, f(b))], caption: '求める範囲' }),
    trap: 'マイナス側は、表の値そのものではなく「1 − 表の値」です。'
  };
});

add('n_same', 'normal', '片側だけの範囲', () => {
  const { mu, sd } = hSet();
  const list = zList(sd).filter(z => z <= 2.2);
  let z1, z2;
  do { z1 = pick(list); z2 = pick(list); } while (z2 - z1 < 0.4);
  const side = pick([1, -1]);
  const e1 = rnd(mu + side * z1 * sd, 2), e2 = rnd(mu + side * z2 * sd, 2);
  const a = Math.min(e1, e2), b = Math.max(e1, e2), big = upper(z1), small = upper(z2), p = rnd(big - small, 4);
  const za = side > 0 ? z1 : -z2, zb = side > 0 ? z2 : -z1;
  const flip = side > 0 ? [] : [{ t: 'プラマイを逆にして右側へ移す', h: `<p>正規分布は左右対称なので、面積は変わりません。</p>` + math(`${v('P')}(${f(za, 2)} ≤ ${v('Z')} ≤ ${f(zb, 2)}) = ${v('P')}(${f(z1, 2)} ≤ ${v('Z')} ≤ ${f(z2, 2)})`) }];
  return {
    text: `${intro(mu, sd)}身長が <b>${f(a)} cm 以上 ${f(b)} cm 以下</b> の人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '大きい範囲から小さい範囲を引いて、目的の範囲に絞ります。',
    steps: [stepZ(a, mu, sd, za, 'z₁'), stepZ(b, mu, sd, zb, 'z₂'), ...flip,
      { t: '表を読む', h: math(`${readUpper(z1)}<br>${readUpper(z2)}`) + zlink(z1) + zlink(z2) },
      ...narrow(z1, z2, big, small)],
    figure: curve({ mu, sd, shade: [[a, b]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(a, f(a)), zm(b, f(b))], caption: '求める範囲' }),
    trap: 'z の値どうしを引いてから表を読むのは誤りです。面積を読んでから引きます。'
  };
});

add('n_sym', 'normal', '左右対称の範囲', () => {
  const { mu, sd } = hSet(), z = pick(zList(sd)), k = rnd(z * sd, 2);
  const a = rnd(mu - k, 2), b = rnd(mu + k, 2), q = upper(z), big = rnd(1 - q, 4), p = rnd(1 - 2 * q, 4);
  const asK = R() < 0.5;
  return {
    text: `${intro(mu, sd)}身長が <b>${asK ? `${f(mu)} ± ${f(k)} cm の範囲` : `${f(a)} cm 以上 ${f(b)} cm 以下`}</b> の人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '平均から左右に同じ幅の範囲です。表を読むのは1回で済みます。',
    steps: [stepZ(a, mu, sd, -z, 'z₁'), stepZ(b, mu, sd, z, 'z₂'),
      { t: '表を読む(z は符号違いの同じ値)', h: math(`${readUpper(z)}<br>${readNeg(z)}`) + zlink(z) },
      ...narrow(-z, z, big, q),
      { t: '別解:両端を2回分引く', h: `<p>左右の外側は同じ面積なので、全体の1から2つ分を引いても同じです。</p>` + math(`1 − 2 × ${fx(q, 4)} = ${fx(p, 4)} → <b>${pct(p)} %</b>`) }],
    figure: curve({ mu, sd, shade: [[a, b]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(a, f(a)), zm(b, f(b))], caption: '平均をはさんで左右同じ幅' }),
    trap: '片側の面積(0.5 − 表の値)だけで止めると、答えが半分になります。'
  };
});

add('n_outside', 'normal', '平均から k cm 以上離れる', () => {
  const { mu, sd } = hSet(), z = pick(zList(sd)), k = rnd(z * sd, 2), p = rnd(2 * upper(z), 4);
  return {
    text: `${intro(mu, sd)}身長が平均から <b>${f(k)} cm 以上</b> 離れている人の割合は何％か。`, note: NT,
    fields: [num('割合', p * 100, { unit: '%' })],
    idea: '「離れている」は高い側と低い側の両方を指します。',
    steps: [{ t: '離れ具合を標準化する', h: math(`${v('z')} = ${frac(f(k), f(sd))} = <b>${f(z, 2)}</b>`) },
      { t: '片側の面積を読む', h: math(readUpper(z)) + zlink(z) },
      { t: '両側なので2倍', h: math(`${fx(upper(z), 4)} × 2 = ${fx(p, 4)} → <b>${pct(p)} %</b>`) }],
    figure: curve({ mu, sd, shade: [[-1e9, mu - k], [mu + k, 1e9]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(rnd(mu - k, 2), f(mu - k)), zm(rnd(mu + k, 2), f(mu + k))], caption: '両端の面積' }),
    trap: '片側だけで答えを止めないこと。'
  };
});

add('n_count', 'normal', '人数を求める', () => {
  for (;;) {
    const { mu, sd } = hSet(), z = pick(zList(sd).filter(a => a <= 2)), N = pick([200, 400, 500, 800, 1000, 2000]);
    const side = pick([1, -1]), x = rnd(mu + side * z * sd, 2), p = upper(z), c = N * p;
    if (Math.abs(c - Math.floor(c) - 0.5) < 0.02) continue;
    const word = side > 0 ? '以上' : '以下';
    return {
      text: `${intro(mu, sd)}男性 <b>${N} 人</b> の集団では、身長が <b>${f(x)} cm ${word}</b> の人は約何人か。`,
      note: '正規分布表を使い、小数第1位を四捨五入して整数で答えること。',
      fields: [num('人数', Math.round(c), { dec: 0, unit: '人' })],
      idea: '割合を求めてから、全体の人数を掛けます。',
      steps: [stepZ(x, mu, sd, side * z),
        { t: side < 0 ? '左右対称なのでプラス側で表を読む' : '表を読む', h: math(readUpper(z)) + zlink(z) },
        { t: '人数を掛ける', h: math(`${N} × ${fx(p, 4)} = ${f(c, 2)} → <b>約 ${Math.round(c)} 人</b>`) }],
      figure: curve({ mu, sd, shade: side > 0 ? [[x, 1e9]] : [[-1e9, x]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(x, f(x))] }),
      trap: '％のまま人数を掛けると100倍になります。小数で掛けましょう。'
    };
  }
});

add('n_inv', 'normal', '上位・下位 p% の境界', () => {
  const { mu, sd } = hSet(), z = pick(zList(sd).filter(a => a <= 2.3)), side = pick([1, -1]);
  const p = upper(z), x = rnd(mu + side * z * sd, 2), word = side > 0 ? '高い' : '低い';
  return {
    text: `${intro(mu, sd)}身長が${word}方から <b>${pct(p)} %</b> に入るのは、何 cm ${side > 0 ? '以上' : '以下'}の人か。`,
    note: '正規分布表を逆に引くこと。',
    fields: [num('身長', x, { unit: 'cm' })],
    idea: '今度は面積が先に分かっているので、表の中身から z を探します。',
    steps: [
      { t: '面積から z を逆引き', h: math(`${v('P')}(${v('Z')} ≥ ${v('z')}) = ${fx(p, 4)}`) + invLook(p, z) + zlink(z) },
      { t: '標準化の式を逆に使う', h: math(`${v('x')} = ${v('μ')} ${side > 0 ? '+' : '−'} ${v('zσ')} = ${f(mu)} ${side > 0 ? '+' : '−'} ${f(z, 2)} × ${sd} = <b>${f(x)} cm</b>`) }],
    figure: curve({ mu, sd, shade: side > 0 ? [[x, 1e9]] : [[-1e9, x]], marks: [zm(mu, `μ=${f(mu)}`, 'mean'), zm(x, '?')], caption: `色の部分が ${pct(p)} %` }),
    trap: '「低い方から」のときは平均から引きます。'
  };
});

const invLook = (p, z) => `<p>表の中の <b>${fx(p, 4)}</b> は z = ${z.toFixed(2)}。</p>`;

add('n_sigma', 'normal', '標準偏差が未知', () => {
  const mu = pick([170, 171, 172]), sd = pick([5, 5.5, 6, 6.5, 7]), z = pick([0.5, 0.8, 1, 1.2, 1.4, 1.5, 1.6, 2]);
  const x = rnd(mu + z * sd, 2), p = upper(z);
  return {
    text: `日本人男性の身長が平均 <b>${mu} cm</b> の正規分布に従うとする。身長 <b>${f(x)} cm 以上</b> の人が <b>${pct(p)} %</b> いるとき、標準偏差は何 cm か。`,
    note: '正規分布表を逆に引くこと。',
    fields: [num('標準偏差', sd, { unit: 'cm' })],
    idea: '割合から z が分かれば、z = (x − μ) ÷ σ の未知数は σ だけです。',
    steps: [{ t: '割合から z を逆引き', h: invLook(p, z) + zlink(z) },
      { t: 'σ について解く', h: math(`${v('σ')} = ${frac(`${v('x')} − ${v('μ')}`, v('z'))} = ${frac(`${f(x)} − ${mu}`, f(z, 2))} = <b>${f(sd)} cm</b>`) }],
    figure: curve({ mu, sd, shade: [[x, 1e9]], marks: [zm(mu, `μ=${mu}`, 'mean'), zm(x, f(x))], caption: `色の部分が ${pct(p)} %` }),
    trap: '％は小数に直してから表を探します。'
  };
});

add('n_mu', 'normal', '平均が未知', () => {
  const mu = pick([168, 169, 170, 171, 172, 173]), sd = pick([5, 6]), z = pick([0.5, 0.8, 1, 1.2, 1.4, 1.5, 1.6, 2]);
  const side = pick([1, -1]), x = rnd(mu + side * z * sd, 2), p = upper(z);
  return {
    text: `ある集団の男性の身長は、標準偏差 <b>${sd} cm</b> の正規分布に従う。身長 <b>${f(x)} cm ${side > 0 ? '以上' : '以下'}</b> の人が <b>${pct(p)} %</b> いるとき、平均身長は何 cm か。`,
    note: '正規分布表を逆に引くこと。',
    fields: [num('平均身長', mu, { unit: 'cm' })],
    idea: '割合が50%未満なら、その境界は平均より外側にあります。そこから z の符号が決まります。',
    steps: [{ t: '割合から z を逆引き', h: invLook(p, z) + zlink(z) + `<p>${side > 0 ? '「以上」が50%未満なので境界は平均より上。z はプラス。' : '「以下」が50%未満なので境界は平均より下。z はマイナス。'}</p>` },
      { t: 'μ について解く', h: math(`${v('μ')} = ${v('x')} ${side > 0 ? '−' : '+'} ${f(z, 2)} × ${v('σ')} = ${f(x)} ${side > 0 ? '−' : '+'} ${f(z, 2)} × ${sd} = <b>${mu} cm</b>`) }],
    figure: curve({ mu, sd, shade: side > 0 ? [[x, 1e9]] : [[-1e9, x]], marks: [zm(mu, 'μ=?', 'mean'), zm(x, f(x))] }),
    trap: '符号を逆にすると、平均が境界の反対側に出てしまいます。図で確認を。'
  };
});

add('n_two', 'normal', '平均も標準偏差も未知', () => {
  const mu = pick([169, 170, 171, 172]), sd = pick([5, 6, 7]);
  const zs = [0.5, 0.8, 1, 1.2, 1.5, 2];
  const z1 = pick(zs), z2 = pick(zs);
  const a = rnd(mu + z1 * sd, 2), b = rnd(mu - z2 * sd, 2), p1 = upper(z1), p2 = upper(z2);
  return {
    text: `ある集団の男性の身長は正規分布に従う。<b>${f(a)} cm 以上</b> の人が <b>${pct(p1)} %</b>、<b>${f(b)} cm 以下</b> の人が <b>${pct(p2)} %</b> である。平均と標準偏差を求めなさい。`,
    note: '正規分布表を逆に引くこと。',
    fields: [num('平均', mu, { unit: 'cm' }), num('標準偏差', sd, { unit: 'cm' })],
    idea: '条件が2つあるので、式を2本立てて連立します。',
    steps: [
      { t: '上側の条件', h: invLook(p1, z1) + zlink(z1) + math(`${f(a)} = ${v('μ')} + ${f(z1)}${v('σ')} …①`) },
      { t: '下側の条件', h: invLook(p2, z2) + zlink(z2) + math(`${f(b)} = ${v('μ')} − ${f(z2)}${v('σ')} …②`) },
      { t: '① − ② で μ を消す', h: math(`${f(a)} − ${f(b)} = ${f(z1 + z2)}${v('σ')}<br>${v('σ')} = <b>${sd} cm</b>`) },
      { t: '① に代入する', h: math(`${v('μ')} = ${f(a)} − ${f(z1)} × ${sd} = <b>${mu} cm</b>`) }],
    figure: curve({ mu, sd, shade: [[a, 1e9], [-1e9, b]], marks: [zm(mu, 'μ=?', 'mean'), zm(a, f(a)), zm(b, f(b))] }),
    trap: '下側の z はマイナスになります。'
  };
});

/* ---------- 工程能力 ---------- */
const GRADES = ['1.67以上(十分すぎる)', '1.33以上1.67未満(十分)', '1.00以上1.33未満(まずまず)', '0.67以上1.00未満(不足)', '0.67未満(非常に不足)'];
const grade = c => GRADES[c >= 1.67 ? 0 : c >= 1.33 ? 1 : c >= 1 ? 2 : c >= 0.67 ? 3 : 4];
const clearOfBorder = c => [0.67, 1, 1.33, 1.67].every(b => Math.abs(c - b) >= 0.008);
const ACTION = ['ばらつきに大きな余裕がある。管理の簡素化やコスト低減も検討できる。', '理想的な状態。この状態を維持する。', '規格は満たせるが余裕が少ない。工程管理を強める。', '不良品が出ている状態。選別と工程改善が必要。', '規格を満たせない。緊急の対策や規格の再検討が必要。'];
const gradeStep = (c, name) => ({ t: '判定する', h: `<table class="grade"><tbody>${GRADES.map(g => `<tr class="${g === grade(c) ? 'on' : ''}"><td>${g}</td></tr>`).join('')}</tbody></table><p>${name} ${eq(c)} なので「${grade(c)}」。${ACTION[GRADES.indexOf(grade(c))]}</p>` });
const R2c = '指数は小数第3位を四捨五入して第2位まで答えること。';

const item = () => pick([
  { n: '軸の直径', u: 'mm', M: ri(20, 60) },
  { n: '部品の長さ', u: 'mm', M: ri(40, 90) },
  { n: '製品の質量', u: 'g', M: pick([100, 150, 200, 250]) },
  { n: '抵抗器の抵抗値', u: 'Ω', M: pick([100, 120, 220, 330]) }
]);
/* 規格・平均・標準偏差の組 */
function spec() {
  for (;;) {
    const it = item(), hw = ri(3, 10), s = ri(6, 28) / 10;
    const sh = pick([-1, 1]) * ri(2, Math.min(25, hw * 6)) / 10;
    const SU = it.M + hw, SL = it.M - hw, x = rnd(it.M + sh, 2);
    const cp = (SU - SL) / (6 * s), cpk = Math.min(SU - x, x - SL) / (3 * s);
    if (cp < 0.5 || cp > 2.2 || cpk < 0.2 || !clearOfBorder(cp) || !clearOfBorder(cpk)) continue;
    return { it, hw, s, sh, SU, SL, x, cp, cpk };
  }
}
const specText = (it, SL, SU) => `<b>${it.n}</b> の規格は、下限 <b>${f(SL)} ${it.u}</b>、上限 <b>${f(SU)} ${it.u}</b> である。`;
const stepCp = (SU, SL, s, cp) => ({ t: 'Cp を求める(規格の幅 ÷ 6σ)', h: math(`${v('Cp')} = ${frac(`${v('S')}<sub>U</sub> − ${v('S')}<sub>L</sub>`, `6${v('σ')}`)} = ${frac(`${f(SU)} − ${f(SL)}`, `6 × ${f(s)}`)} ${eq(cp)}`) });
const stepCpk = (SU, SL, x, s) => {
  const u = (SU - x) / (3 * s), l = (x - SL) / (3 * s);
  return { t: 'Cpk を求める(平均に近い側の規格で評価)', h: math(`${v('CpU')}(上限側) = ${frac(`${v('S')}<sub>U</sub> − ${xbar}`, `3${v('σ')}`)} = ${frac(`${f(SU)} − ${f(x)}`, `3 × ${f(s)}`)} ${eq(u)}<br>${v('CpL')}(下限側) = ${frac(`${xbar} − ${v('S')}<sub>L</sub>`, `3${v('σ')}`)} = ${frac(`${f(x)} − ${f(SL)}`, `3 × ${f(s)}`)} ${eq(l)}<br>${v('Cpk')} = 小さい方 ${eq(Math.min(u, l))}`) };
};
const specFig = (SL, SU, x, s, caption = '赤い線が規格。はみ出た部分が不良') => curve({ mu: x, sd: s, shade: [[-1e9, SL], [SU, 1e9]], marks: [zm(SL, `下限${f(SL)}`, 'spec'), zm(x, `平均${f(x)}`, 'mean'), zm(SU, `上限${f(SU)}`, 'spec')], caption });

add('c_cp', 'cp', 'Cp と判定', () => {
  const { it, SU, SL, s, cp } = spec();
  return {
    text: `${specText(it, SL, SU)}工程の標準偏差は <b>σ = ${f(s)}</b> である。Cp を求め、工程能力を判定しなさい。`, note: R2c,
    fields: [num('Cp', cp), choice('判定', GRADES, grade(cp))],
    idea: 'Cp は「規格の幅が、工程のばらつき(6σ)の何倍あるか」です。',
    steps: [stepCp(SU, SL, s, cp), gradeStep(cp, 'Cp')],
    figure: specFig(SL, SU, (SU + SL) / 2, s, 'Cp は平均が規格の中心にある場合の能力'),
    trap: '分母は 6σ。3σ ではありません。'
  };
});

add('c_cpk', 'cp', 'Cp と Cpk', () => {
  const { it, SU, SL, s, x, cp, cpk } = spec();
  return {
    text: `${specText(it, SL, SU)}工程の平均は <b>${f(x)}</b>、標準偏差は <b>${f(s)}</b> である。Cp と Cpk を求め、Cpk で工程能力を判定しなさい。`, note: R2c,
    fields: [num('Cp', cp), num('Cpk', cpk), choice('Cpk の判定', GRADES, grade(cpk))],
    idea: 'Cp は幅だけ、Cpk は平均のずれ(かたより)も考えた指数です。',
    steps: [stepCp(SU, SL, s, cp), stepCpk(SU, SL, x, s), gradeStep(cpk, 'Cpk')],
    figure: specFig(SL, SU, x, s),
    trap: 'Cpk は必ず Cp 以下になります。大きくなったら計算ミスです。'
  };
});

const oneSideIndex = up => () => {
  const { it, SU, SL, s, x } = spec();
  const name = up ? 'CpU' : 'CpL', side = up ? '上限' : '下限';
  const c = up ? (SU - x) / (3 * s) : (x - SL) / (3 * s);
  const top = up ? `${v('S')}<sub>U</sub> − ${xbar}` : `${xbar} − ${v('S')}<sub>L</sub>`;
  const val = up ? `${f(SU)} − ${f(x)}` : `${f(x)} − ${f(SL)}`;
  return {
    text: `${specText(it, SL, SU)}工程の平均は <b>${f(x)}</b>、標準偏差は <b>${f(s)}</b> である。${side}側の工程能力指数 ${name} を求めなさい。`, note: R2c,
    fields: [num(name, c)],
    idea: `${name} は、平均から${side}規格までの距離を 3σ と比べた指数です。`,
    steps: [{ t: `${side}規格と平均の距離を 3σ で割る`, h: math(`${v(name)} = ${frac(top, `3${v('σ')}`)} = ${frac(val, `3 × ${f(s)}`)} ${eq(c)}`) }],
    figure: specFig(SL, SU, x, s),
    trap: up ? '上限側は「上限 − 平均」。引く順番に注意します。' : '下限側は「平均 − 下限」。引く順番に注意します。'
  };
};
add('c_cpu', 'cp', 'CpU(上限側)', oneSideIndex(true));
add('c_cpl', 'cp', 'CpL(下限側)', oneSideIndex(false));

add('c_one', 'cp', '片側規格', () => {
  for (;;) {
    const up = R() < 0.5, s = ri(5, 30) / 10;
    const it = up ? pick([{ n: '不純物の含有量', u: 'mg', L: ri(20, 50) }, { n: '加工時間', u: '秒', L: ri(40, 90) }])
      : pick([{ n: '引張強さ', u: 'MPa', L: pick([400, 450, 500]) }, { n: '接着強度', u: 'N', L: ri(30, 80) }]);
    const gap = ri(15, 100) / 10, x = rnd(up ? it.L - gap : it.L + gap, 2), c = gap / (3 * s);
    if (c < 0.4 || c > 2.2 || !clearOfBorder(c)) continue;
    return {
      text: `<b>${it.n}</b> には${up ? '上限' : '下限'}規格のみがあり、<b>${it.L} ${it.u}</b> ${up ? '以下' : '以上'}でなければならない。工程の平均は <b>${f(x)}</b>、標準偏差は <b>${f(s)}</b> である。工程能力指数を求め、判定しなさい。`, note: R2c,
      fields: [num('工程能力指数', c), choice('判定', GRADES, grade(c))],
      idea: '片側だけなら、平均からその規格までの距離を 3σ と比べます。',
      steps: [{ t: '片側の式を使う', h: math(up ? `${v('Cp')} = ${frac(`${v('S')}<sub>U</sub> − ${xbar}`, `3${v('σ')}`)} = ${frac(`${it.L} − ${f(x)}`, `3 × ${f(s)}`)} ${eq(c)}` : `${v('Cp')} = ${frac(`${xbar} − ${v('S')}<sub>L</sub>`, `3${v('σ')}`)} = ${frac(`${f(x)} − ${it.L}`, `3 × ${f(s)}`)} ${eq(c)}`) }, gradeStep(c, '指数')],
      figure: curve({ mu: x, sd: s, shade: up ? [[it.L, 1e9]] : [[-1e9, it.L]], marks: [zm(x, `平均${f(x)}`, 'mean'), zm(it.L, `規格${it.L}`, 'spec')] }),
      trap: '片側規格では分母が 3σ になります。'
    };
  }
});

add('c_data', 'cp', '測定値5個から', d => {
  const st = stat(d);
  for (;;) {
    const M = ri(30, 80), hw = ri(5, 12), off = pick([-3, -2, -1, 1, 2, 3]);
    const { data, S } = fiveInts(M + off, M + off, 4);
    const x = M + off, V = S / (5 - st.k), s = Math.sqrt(V), SU = M + hw, SL = M - hw;
    const cpf = q => 2 * hw / (6 * q), cpkf = q => Math.min(SU - x, x - SL) / (3 * q);
    const cp = cpf(s), cpk = cpkf(s);
    if (cp < 0.5 || cp > 2.2 || cpk < 0.2) continue;
    const alts = fn => [fn(rnd(s, 2)), fn(rnd(s, 3))].map(a => rnd(a, 2));
    return {
      text: `規格が <b>${M} ± ${hw} mm</b> の部品を5個測定した。平均、標準偏差、Cp、Cpk を求めなさい。${dataHtml(data)}`,
      note: st.note + ROUND2,
      fields: [num('平均', x), num('標準偏差', s), num('Cp', cp, { alts: alts(cpf) }), num('Cpk', cpk, { alts: alts(cpkf) })],
      idea: 'まずデータから平均と標準偏差を出し、そのあと規格と比べます。',
      steps: [{ t: '規格を読み取る', h: math(`${v('S')}<sub>U</sub> = ${M} + ${hw} = ${SU}、 ${v('S')}<sub>L</sub> = ${M} − ${hw} = ${SL}`) },
        stepMean(data, x), stepSS(data, x, S), ...stepVS(st, S, 5), stepCp(SU, SL, s, cp), stepCpk(SU, SL, x, s)],
      figure: specFig(SL, SU, x, s),
      trap: '標準偏差を丸めてから割ると、指数が 0.01 ほどずれることがあります(その程度の差は正解扱いにしています)。'
    };
  }
});

add('c_ss', 'cp', '平方和と個数から', d => {
  const st = stat(d);
  for (;;) {
    const { it, SU, SL, x, s, cp, cpk } = spec();
    const n = st.k ? pick([11, 21, 26, 51, 101]) : pick([10, 20, 25, 50, 100]);
    const S = rnd(s * s * (n - st.k), 4);
    return {
      text: `${specText(it, SL, SU)}<b>${n} 個</b> を測定したところ、平均は <b>${f(x)}</b>、平方和は <b>S = ${f(S)}</b> だった。標準偏差、Cp、Cpk を求めなさい。`,
      note: st.note + R2c,
      fields: [num('標準偏差', s), num('Cp', cp), num('Cpk', cpk)],
      idea: '標準偏差が直接与えられていないので、平方和から作ります。',
      steps: [...stepVS(st, S, n), stepCp(SU, SL, s, cp), stepCpk(SU, SL, x, s)],
      figure: specFig(SL, SU, x, s),
      trap: '割る数は測定した個数をもとに決めます。5ではありません。'
    };
  }
});

add('c_need', 'cp', '必要な標準偏差', () => {
  const it = item(), hw = ri(3, 12), target = pick([1.00, 1.33, 1.67]);
  const SU = it.M + hw, SL = it.M - hw, s = 2 * hw / (6 * target);
  return {
    text: `${specText(it, SL, SU)}Cp を <b>${fx(target, 2)}</b> 以上にしたい。標準偏差はいくら以下にする必要があるか。`,
    note: '境界の値を、小数第4位を四捨五入して第3位まで答えること。',
    fields: [num('標準偏差の上限', s, { dec: 3, alts: [Math.floor(s * 1000 + 1e-9) / 1000] })],
    idea: 'Cp の式を σ について解きます。',
    steps: [{ t: '不等式を立てる', h: math(`${frac(`${SU} − ${SL}`, `6${v('σ')}`)} ≥ ${fx(target, 2)}`) },
      { t: 'σ について解く', h: math(`${v('σ')} ≤ ${frac(2 * hw, `6 × ${fx(target, 2)}`)} ${eq(s, 3)}`) }],
    figure: specFig(SL, SU, it.M, s, 'この幅までばらつきを抑える'),
    trap: '指数を大きくするには、標準偏差を小さくします。'
  };
});

add('c_usl', 'cp', '規格の上限を逆算', () => {
  const it = item(), s = pick([0.5, 0.8, 1, 1.2, 1.5, 2]), cp = pick([1.0, 1.2, 1.4, 1.5, 1.6]);
  const width = rnd(6 * s * cp, 4), SL = rnd(it.M - Math.round(width / 2), 2), SU = rnd(SL + width, 4), M = rnd(SL + width / 2, 4);
  return {
    text: `<b>${it.n}</b> の工程は標準偏差が <b>${f(s)} ${it.u}</b>、規格の下限は <b>${f(SL)} ${it.u}</b> である。Cp が <b>${fx(cp, 2)}</b> であるとき、規格の上限と中心を求めなさい。`,
    fields: [num('規格の上限', SU), num('規格の中心', M)],
    idea: 'Cp と σ が分かれば、規格の幅が決まります。',
    steps: [{ t: '規格の幅を求める', h: math(`${v('S')}<sub>U</sub> − ${v('S')}<sub>L</sub> = ${v('Cp')} × 6${v('σ')} = ${fx(cp, 2)} × 6 × ${f(s)} = ${f(width)}`) },
      { t: '下限に足す', h: math(`${v('S')}<sub>U</sub> = ${f(SL)} + ${f(width)} = <b>${f(SU)}</b><br>中心 = ${f(SL)} + ${frac(f(width), 2)} = <b>${f(M)}</b>`) }],
    figure: specFig(SL, SU, M, s, '幅 = Cp × 6σ'),
    trap: '中心は上限と下限のちょうど真ん中です。'
  };
});

add('c_rev', 'cp', 'Cp・Cpk から平均を逆算', () => {
  const it = item(), s = pick([1, 1.5, 2]), cp = pick([1.2, 1.4, 1.5, 1.6]), drop = pick([0.2, 0.3, 0.4, 0.5]);
  const hw = rnd(3 * s * cp, 4), cpk = rnd(cp - drop, 2), sh = rnd(drop * 3 * s, 4), dir = pick([1, -1]);
  const SU = rnd(it.M + hw, 4), SL = rnd(it.M - hw, 4), x = rnd(it.M + dir * sh, 4);
  return {
    text: `${specText(it, SL, SU)}工程の <b>Cp = ${fx(cp, 2)}</b>、<b>Cpk = ${fx(cpk, 2)}</b> で、平均は規格の中心より<b>${dir > 0 ? '大きい' : '小さい'}</b>側にある。標準偏差と平均を求めなさい。`,
    fields: [num('標準偏差', s), num('平均', x)],
    idea: 'Cp から σ、次に Cpk の式(近い側の規格)から平均、の順に解きます。',
    steps: [{ t: 'Cp から σ', h: math(`${v('σ')} = ${frac(`${f(SU)} − ${f(SL)}`, `6 × ${fx(cp, 2)}`)} = <b>${f(s)}</b>`) },
      { t: `近いのは${dir > 0 ? '上限' : '下限'}側`, h: math(dir > 0 ? `${fx(cpk, 2)} = ${frac(`${f(SU)} − ${xbar}`, `3 × ${f(s)}`)}<br>${xbar} = ${f(SU)} − ${fx(cpk, 2)} × ${f(3 * s)} = <b>${f(x)}</b>` : `${fx(cpk, 2)} = ${frac(`${xbar} − ${f(SL)}`, `3 × ${f(s)}`)}<br>${xbar} = ${f(SL)} + ${fx(cpk, 2)} × ${f(3 * s)} = <b>${f(x)}</b>`) }],
    figure: specFig(SL, SU, x, s),
    trap: '平均がどちら側かで、使う規格が変わります。'
  };
});

add('c_center', 'cp', '平均を調整して改善', () => {
  const { it, SU, SL, s, x, sh, cp, cpk } = spec();
  const dir = sh > 0 ? '下げる' : '上げる';
  return {
    text: `${specText(it, SL, SU)}現在の平均は <b>${f(x)}</b>、標準偏差は <b>${f(s)}</b> である。ばらつきは変えず、平均を規格の中心に合わせる。現在の Cpk、調整の向きと量、調整後の Cpk を求めなさい。`, note: R2c,
    fields: [num('現在の Cpk', cpk), choice('平均を', ['上げる', '下げる'], dir), num('調整量', Math.abs(sh), { unit: it.u }), num('調整後の Cpk', cp)],
    idea: '平均が規格の中心に一致すると、Cpk は Cp と等しくなります。',
    steps: [stepCpk(SU, SL, x, s), { t: '中心との差', h: math(`${v('M')} = ${frac(`${SU} + ${SL}`, 2)} = ${it.M}<br>${v('M')} − ${xbar} = ${it.M} − ${f(x)} = ${sg(-sh)} → ${f(Math.abs(sh))} だけ<b>${dir}</b>`) },
      { t: '調整後は Cpk = Cp', h: math(`${v('Cpk')} = ${v('Cp')} = ${frac(`${SU} − ${SL}`, `6 × ${f(s)}`)} ${eq(cp)}`) }],
    figure: specFig(SL, SU, x, s, '調整前の状態'),
    trap: '一般に、かたより(平均)の修正は、ばらつきを減らすより簡単です。'
  };
});

add('c_defect', 'cp', '不良率(正規分布と融合)', () => {
  const it = item(), s = pick([1, 2, 0.8, 1.2]), zs = [1.5, 1.75, 2, 2.25, 2.5, 2.75, 3];
  const zu = pick(zs), zl = pick(zs);
  const x = it.M, SU = rnd(x + zu * s, 4), SL = rnd(x - zl * s, 4);
  const pu = upper(zu), pl = upper(zl), total = rnd(pu + pl, 4);
  const cpk = Math.min(zu, zl) / 3;
  return {
    text: `${specText(it, SL, SU)}特性値は平均 <b>${f(x)}</b>、標準偏差 <b>${f(s)}</b> の正規分布に従う。上限を超える割合、下限を下回る割合、不良率の合計を求めなさい。`, note: NT,
    fields: [num('上限超え', pu * 100, { unit: '%' }), num('下限割れ', pl * 100, { unit: '%' }), num('不良率の合計', total * 100, { unit: '%' })],
    idea: '規格値を標準化すれば、はみ出す面積が表から読めます。',
    steps: [stepZ(SU, x, s, zu, 'z<sub>U</sub>'), stepZ(SL, x, s, -zl, 'z<sub>L</sub>'),
      { t: '両側の面積を読む', h: math(`${readUpper(zu)}<br>${readUpper(zl)}`) + zlink(zu) + zlink(zl) },
      { t: '合計する', h: math(`${pct(pu)} % + ${pct(pl)} % = <b>${pct(total)} %</b>`) },
      { t: '参考:Cpk との関係', h: `<p>近い側の |z| を3で割ったものが Cpk です。この工程は Cpk = ${f(Math.min(zu, zl))} ÷ 3 ${eq(cpk)}。</p>` }],
    figure: specFig(SL, SU, x, s),
    trap: '上限側と下限側は別々に計算します。左右で距離が違うことがあります。'
  };
});

const CATS = [
  { id: 'basic', name: '基礎(5つの整数)' },
  { id: 'sd', name: '標準偏差の応用' },
  { id: 'normal', name: '正規分布' },
  { id: 'cp', name: '工程能力 Cp・Cpk' }
];

/* 同じ seed なら同じ問題になる */
const make = (id, divisor, seed) => {
  R = seeded(seed);
  try { return P.find(p => p.id === id).gen(divisor); } finally { R = Math.random; }
};

return { make, PATTERNS: P, CATS, GRADES, judge, parseNum, answerText, erf, area, upper, rnd };
})();
if (typeof module !== 'undefined') module.exports = Core;
