/* ===== 画面まわり ===== */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const { PATTERNS, CATS } = Core;
const byId = Object.fromEntries(PATTERNS.map(p => [p.id, p]));
const KEY = 'stats-drill-v1';

const cfg = { mode: 'random', divisor: 'n1', theme: 'auto', selected: PATTERNS.map(p => p.id), known: PATTERNS.map(p => p.id) };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const k of ['mode', 'divisor', 'theme']) if (typeof saved[k] === 'string') cfg[k] = saved[k];
  if (Array.isArray(saved.selected)) {
    // 後から増えた型は、最初はチェックを入れた状態にする
    const known = Array.isArray(saved.known) ? saved.known : PATTERNS.map(p => p.id).filter(id => !['n_sym', 'c_cpu', 'c_cpl'].includes(id));
    cfg.selected = PATTERNS.map(p => p.id).filter(id => saved.selected.includes(id) || !known.includes(id));
  }
} catch (e) { /* 保存できない環境でもそのまま使える */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

let cur = null;   // { id, seed, q, solved }
let bag = [];     // ランダム出題の残り(一巡するまで同じ型を出さない)
const pool = () => PATTERNS.filter(p => cfg.selected.includes(p.id)).map(p => p.id);
const newSeed = () => (Math.random() * 2 ** 31) | 0;

/* ---------- 出題範囲 ---------- */
function buildRange() {
  $('#cats').innerHTML = CATS.map(c => `<div class="cat">
    <label><input type="checkbox" data-cat="${c.id}">${c.name}</label>
    <ul>${PATTERNS.filter(p => p.cat === c.id).map(p => `<li><input type="checkbox" data-id="${p.id}" aria-label="${p.name}を出題する"><button type="button" data-go="${p.id}">${p.name}</button></li>`).join('')}</ul>
  </div>`).join('');
}
function syncRange() {
  $$('input[data-id]').forEach(i => i.checked = cfg.selected.includes(i.dataset.id));
  $$('input[data-cat]').forEach(i => {
    const ids = PATTERNS.filter(p => p.cat === i.dataset.cat).map(p => p.id);
    const n = ids.filter(id => cfg.selected.includes(id)).length;
    i.checked = n === ids.length; i.indeterminate = n > 0 && n < ids.length;
  });
  $$('button[data-go]').forEach(b => b.setAttribute('aria-current', String(!!cur && cur.id === b.dataset.go)));
  $$('[data-setting] button').forEach(b => b.setAttribute('aria-pressed', String(cfg[b.parentElement.dataset.setting] === b.dataset.v)));
  const open = $('#aside').classList.contains('open');
  $('#rangeToggle').textContent = `出題範囲と設定(${cfg.selected.length} / ${PATTERNS.length} 型)${open ? ' を閉じる' : ' を開く'}`;
  $('#rangeToggle').setAttribute('aria-expanded', String(open));
}

/* ---------- 出題 ---------- */
function load(id, seed = newSeed()) {
  cur = { id, seed, solved: false, q: Core.make(id, cfg.divisor, seed) };
  render();
}
function nextId(step = 1) {
  const ids = pool();
  if (!ids.length) return null;
  if (cfg.mode === 'order') {
    const all = PATTERNS.map(p => p.id);
    const from = cur ? all.indexOf(cur.id) : -1;
    for (let k = 1; k <= all.length; k++) {
      const id = all[((from + step * k) % all.length + all.length) % all.length];
      if (ids.includes(id)) return id;
    }
  }
  bag = bag.filter(id => ids.includes(id));
  if (!bag.length) bag = ids.slice();
  const cand = bag.length > 1 ? bag.filter(id => !cur || id !== cur.id) : bag;
  const id = cand[Math.floor(Math.random() * cand.length)];
  bag.splice(bag.indexOf(id), 1);
  return id;
}
function go(step) {
  const id = nextId(step);
  if (id) load(id); else showEmpty();
  scrollToQuestion();
}
function scrollToQuestion() {
  const el = $('main');
  if (el.getBoundingClientRect().top < headHeight()) el.scrollIntoView();
}
function showEmpty() {
  cur = null; $('#work').hidden = true; $('#empty').hidden = false; syncRange();
}

function render() {
  const p = byId[cur.id], q = cur.q;
  $('#work').hidden = false; $('#empty').hidden = true;
  $('#catName').textContent = CATS.find(c => c.id === p.cat).name;
  const ids = pool(), at = ids.indexOf(cur.id);
  $('#position').textContent = cfg.mode === 'order' ? (at >= 0 ? `${at + 1} / ${ids.length}` : '範囲外の型') : 'ランダム出題';
  $('#title').textContent = p.name;
  $('#question').innerHTML = q.text;
  $('#note').textContent = q.note || '';
  $('#fields').innerHTML = q.fields.map((fl, i) => fl.type === 'choice'
    ? `<fieldset class="field" data-i="${i}"><legend>${fl.label} <span class="mark-res"></span></legend><div class="choices">${fl.choices.map(c => `<label><input type="radio" name="f${i}" value="${c}">${c}</label>`).join('')}</div></fieldset>`
    : `<div class="field" data-i="${i}"><label for="f${i}">${fl.label}</label><div class="inp">${fl.signed ? '<button type="button" class="pm" aria-label="プラスとマイナスを切り替え">±</button>' : ''}<input id="f${i}" type="text" inputmode="decimal">${fl.unit ? `<span class="unit">${fl.unit}</span>` : ''}<span class="mark-res"></span></div></div>`
  ).join('');
  setResult('', '');
  $('#prev').hidden = cfg.mode !== 'order';
  $('#next').textContent = cfg.mode === 'order' ? '次の型へ' : '次の問題';
  renderPanels();
  setPanel('#answers', '#showAns', false, '答えを見る', '答えを隠す');
  setPanel('#explain', '#showExp', false, '解説を読む', '解説を閉じる');
  syncRange();
}
function renderPanels() {
  const q = cur.q;
  $('#answers dl').innerHTML = q.fields.map(fl => `<dt>${fl.label}</dt><dd>${Core.answerText(fl)}</dd>`).join('');
  $('#explain').innerHTML = `<h3>解説</h3><p class="idea">${q.idea}</p>${q.figure || ''}
    <ol class="steps">${q.steps.map(s => `<li><h4>${s.t}</h4>${s.h}</li>`).join('')}</ol>
    <p class="trap">注意:${q.trap}</p>`;
}
function setPanel(panel, btn, open, openText, closeText) {
  $(panel).hidden = !open;
  $(btn).textContent = open ? closeText : openText;
  $(btn).setAttribute('aria-expanded', String(open));
}
function setResult(text, cls) { const r = $('#result'); r.textContent = text; r.className = cls; }

/* ---------- 答え合わせ ---------- */
const valueOf = i => cur.q.fields[i].type === 'choice' ? ($(`input[name="f${i}"]:checked`)?.value ?? '') : $(`#f${i}`).value.trim();
function check() {
  let ok = 0, blank = 0, bad = 0;
  cur.q.fields.forEach((fl, i) => {
    const box = $(`.field[data-i="${i}"]`), raw = valueOf(i), m = box.querySelector('.mark-res');
    box.classList.remove('ok', 'ng'); m.textContent = '';
    if (raw === '') { blank++; return; }
    if (fl.type === 'num' && Number.isNaN(Core.parseNum(raw))) { bad++; box.classList.add('ng'); m.textContent = '?'; return; }
    const good = Core.judge(fl, raw);
    box.classList.add(good ? 'ok' : 'ng'); m.textContent = good ? '○' : '×';
    if (good) ok++;
  });
  const n = cur.q.fields.length;
  cur.solved = ok === n;
  if (cur.solved) setResult('全部正解です。', 'ok');
  else if (blank === n) setResult('答えを入力してから、答え合わせを押してください。', 'ng');
  else if (bad) setResult('?の欄は数値として読めません。√や分数は使わず、小数で入力してください。', 'ng');
  else setResult(`${n}個中 ${ok}個が正解です。${blank ? '空欄があります。' : '×の欄を見直してください。'}`, 'ng');
}

/* ---------- 正規分布表 ---------- */
function buildTable() {
  const fn = Core.upper;
  let h = '<thead><tr><th>z</th>' + [...Array(10).keys()].map(j => `<th data-c="${j}">.0${j}</th>`).join('') + '</tr></thead><tbody>';
  for (let r = 0; r < 35; r++) {
    h += `<tr><th data-r="${r}">${(r / 10).toFixed(1)}</th>` + [...Array(10).keys()].map(j => `<td data-r="${r}" data-c="${j}">${fn((r * 10 + j) / 100).toFixed(4).replace(/^0/, '')}</td>`).join('') + '</tr>';
  }
  $('#ztable').innerHTML = h + '</tbody>';
  highlight($('#zfind').value, false);
}
function highlight(z, scroll = true) {
  $$('#ztable .hit, #ztable .cross').forEach(e => e.classList.remove('hit', 'cross'));
  const val = Math.abs(Core.parseNum(z));
  if (String(z).trim() === '' || !(val < 3.4949)) return;
  const k = Math.round(val * 100), r = Math.floor(k / 10), c = k % 10;
  const cell = $(`#ztable td[data-r="${r}"][data-c="${c}"]`);
  $$(`#ztable td[data-r="${r}"], #ztable td[data-c="${c}"], #ztable th[data-r="${r}"], #ztable th[data-c="${c}"]`).forEach(e => e.classList.add('cross'));
  cell.classList.remove('cross'); cell.classList.add('hit');
  if (scroll) {
    const w = $('.tablewrap');
    w.scrollTop = cell.offsetTop - w.clientHeight / 2;
    w.scrollLeft = cell.offsetLeft - w.clientWidth / 2;
  }
}
function openTable(open) {
  $('#drawer').hidden = !open;
  $('#tableBtn').setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('table-open', open);
}

/* ---------- 設定の変更 ---------- */
function changeSetting(name, value) {
  if (cfg[name] === value) return;
  cfg[name] = value; save();
  if (name === 'divisor') {
    if (cur) load(cur.id, cur.seed); else syncRange();
  } else {
    bag = [];
    if (cur && value === 'order' && !pool().includes(cur.id)) go(1);
    else if (cur) {
      const ids = pool();
      $('#position').textContent = value === 'order' ? `${ids.indexOf(cur.id) + 1} / ${ids.length}` : 'ランダム出題';
      $('#prev').hidden = value !== 'order';
      $('#next').textContent = value === 'order' ? '次の型へ' : '次の問題';
      syncRange();
    } else syncRange();
  }
}
function changeSelection(ids) {
  cfg.selected = PATTERNS.map(p => p.id).filter(id => ids.includes(id));
  bag = []; save();
  if (!cfg.selected.length) showEmpty();
  else if (!cur || !cfg.selected.includes(cur.id)) { const id = nextId(1); load(id); }
  else {
    if (cfg.mode === 'order') $('#position').textContent = `${pool().indexOf(cur.id) + 1} / ${cfg.selected.length}`;
    syncRange();
  }
}

/* ---------- イベント ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.v) changeSetting(t.parentElement.dataset.setting, t.dataset.v);
  else if (t.dataset.go) {
    $('#aside').classList.remove('open'); load(t.dataset.go);
    $('main').scrollIntoView();
  } else if (t.classList.contains('zlink')) {
    openTable(true); $('#zfind').value = t.dataset.z; highlight(t.dataset.z);
  } else if (t.classList.contains('pm')) {
    const i = t.parentElement.querySelector('input');
    i.value = /^[-−]/.test(i.value) ? i.value.slice(1) : '-' + i.value.replace(/^\+/, '');
    i.focus();
  }
});
$('#cats').addEventListener('change', e => {
  const i = e.target;
  const ids = i.dataset.id ? [i.dataset.id] : PATTERNS.filter(p => p.cat === i.dataset.cat).map(p => p.id);
  changeSelection(i.checked ? [...cfg.selected, ...ids] : cfg.selected.filter(id => !ids.includes(id)));
});
$('#selAll').onclick = () => changeSelection(PATTERNS.map(p => p.id));
$('#selNone').onclick = () => changeSelection([]);
$('#rangeToggle').onclick = () => { $('#aside').classList.toggle('open'); syncRange(); };
$('#form').addEventListener('submit', e => e.preventDefault());
$('#form button[type="submit"]').onclick = check;
$('#form').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.isComposing) return;
  e.preventDefault();
  if (cur.solved) { go(1); $('#fields input')?.focus(); } else check();
});
$('#form').addEventListener('input', () => { cur.solved = false; });
$('#showAns').onclick = () => setPanel('#answers', '#showAns', $('#answers').hidden, '答えを見る', '答えを隠す');
$('#showExp').onclick = () => setPanel('#explain', '#showExp', $('#explain').hidden, '解説を読む', '解説を閉じる');
$('#next').onclick = () => go(1);
$('#prev').onclick = () => go(-1);
$('#again').onclick = () => { load(cur.id); scrollToQuestion(); };
$('#tableBtn').onclick = () => openTable($('#drawer').hidden);
$('#closeTable').onclick = () => openTable(false);
$('#zfind').addEventListener('input', e => highlight(e.target.value));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#settings').open) openTable(false); });

/* ---------- 設定(テーマ・クレジット) ---------- */
const applyTheme = () => {
  if (!$(`input[name="theme"][value="${cfg.theme}"]`)) cfg.theme = 'auto';
  document.documentElement.dataset.theme = cfg.theme;
  $(`input[name="theme"][value="${cfg.theme}"]`).checked = true;
};
$('#settingsBtn').onclick = () => { $('#settings').showModal(); $('#settings').scrollTop = 0; };
$('#closeSettings').onclick = () => $('#settings').close();
$('#settings').addEventListener('click', e => { if (e.target === e.currentTarget) {
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.currentTarget.close();
} });
$$('input[name="theme"]').forEach(i => i.onchange = () => { cfg.theme = i.value; applyTheme(); save(); });

/* ---------- 開始 ---------- */
applyTheme();
// 固定ヘッダーの高さ分、スクロール位置をずらす
const headHeight = () => $('header').offsetHeight + Math.min(0, parseFloat(getComputedStyle($('header')).top) || 0);
const setHead = () => document.documentElement.style.setProperty('--head', headHeight() + 'px');
addEventListener('resize', setHead);
setHead();
buildRange();
buildTable();
const first = nextId(1);
if (first) load(first); else showEmpty();
})();
