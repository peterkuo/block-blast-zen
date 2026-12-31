'use strict';

const APP_SLUG = 'block-blast-zen';
const SCHEMA_VERSION = 1;
const STORE_LANG = APP_SLUG + '.language';
const STORE_PREFS = APP_SLUG + '.prefs';
const STORE_GAME_PREFIX = APP_SLUG + '.game.';
const COMBO_GRACE = 3;
const MAX_UNDO = 12;
const TOUCH_LIFT_PX = 72;

const COLORS = [
  'var(--tile-sage)',
  'var(--tile-ochre)',
  'var(--tile-terra)',
  'var(--tile-slate)',
  'var(--tile-walnut)',
  'var(--tile-moss)'
];

// Balanced polyomino catalog: [weight, cells[[r, c], ...]]
const SHAPES = [
  { w: 4, cells: [[0, 0]] },
  { w: 5, cells: [[0, 0], [0, 1]] },
  { w: 5, cells: [[0, 0], [1, 0]] },
  { w: 6, cells: [[0, 0], [0, 1], [0, 2]] },
  { w: 6, cells: [[0, 0], [1, 0], [2, 0]] },
  { w: 4, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { w: 4, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { w: 2, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  { w: 2, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { w: 7, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { w: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]] },
  { w: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]] },
  { w: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]] },
  { w: 4, cells: [[0, 0], [1, 0], [1, 1]] },
  { w: 4, cells: [[0, 1], [1, 0], [1, 1]] },
  { w: 4, cells: [[0, 0], [0, 1], [1, 0]] },
  { w: 4, cells: [[0, 0], [0, 1], [1, 1]] },
  { w: 3, cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { w: 3, cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]] },
  { w: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]] },
  { w: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
  { w: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { w: 3, cells: [[0, 1], [1, 0], [1, 1], [1, 2]] },
  { w: 2, cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  { w: 2, cells: [[0, 1], [0, 2], [1, 0], [1, 1]] }
];
const TOTAL_WEIGHT = SHAPES.reduce((acc, s) => acc + s.w, 0);

const el = id => document.getElementById(id);
const languageEl = el('language');
const dialog = el('helpDialog');
const toastEl = el('toast');
const toastTextEl = el('toastText');
const toastUndoBtn = el('toastUndo');
const boardEl = el('board');
const boardShellEl = el('boardShell');
const overCardEl = el('overCard');
const dragLayerEl = el('dragLayer');
const statusBannerEl = el('statusBanner');

const slotEls = [el('slot0'), el('slot1'), el('slot2')];

let toastTimer = 0;
let bannerTimer = 0;
let clearAnimTimer = 0;
let newConfirmTimer = 0;
let toastUndoAction = null;
let audioCtx = null;

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORE_LANG)); } catch {}

let prefs = { schemaVersion: SCHEMA_VERSION, size: 8, sound: true, theme: 'light', preview: true };
try {
  const raw = localStorage.getItem(STORE_PREFS);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (parsed.size === 8 || parsed.size === 10) prefs.size = parsed.size;
      if (typeof parsed.sound === 'boolean') prefs.sound = parsed.sound;
      if (parsed.theme === 'dark' || parsed.theme === 'light') prefs.theme = parsed.theme;
      if (typeof parsed.preview === 'boolean') prefs.preview = parsed.preview;
    }
  }
} catch {}

let state = null;
let cellEls = [];
let selectedSlot = -1;
let hoverAnchor = null;
let cursorAnchor = null;
let dragging = null;
let suppressSlotClick = false;
let confirmingNew = false;

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars) {
  const dict = messages[currentLang()] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) str = str.replaceAll('{' + k + '}', String(v));
  }
  return str;
}

function hasActiveGame() {
  return Boolean(state && state.moveCount > 0 && !state.gameOver);
}

function savePrefs() {
  try {
    localStorage.setItem(STORE_PREFS, JSON.stringify({ ...prefs, schemaVersion: SCHEMA_VERSION }));
  } catch {}
}

function saveGame() {
  if (!state) return;
  try {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      size: state.size,
      board: state.board,
      tray: state.tray,
      score: state.score,
      best: state.best,
      lines: state.lines,
      combo: state.combo,
      comboGrace: state.comboGrace,
      maxCombo: state.maxCombo,
      moveCount: state.moveCount,
      gameOver: state.gameOver,
      newBestHit: state.newBestHit,
      history: state.history.slice(-MAX_UNDO)
    };
    localStorage.setItem(STORE_GAME_PREFIX + state.size, JSON.stringify(payload));
  } catch {}
}

function emptyBoard(size) {
  return Array.from({ length: size }, () => Array(size).fill(-1));
}

function pieceBounds(cells) {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

function randomPiece() {
  let roll = Math.random() * TOTAL_WEIGHT;
  let chosen = SHAPES[0];
  for (const shape of SHAPES) {
    roll -= shape.w;
    if (roll <= 0) { chosen = shape; break; }
  }
  const color = Math.floor(Math.random() * COLORS.length);
  return { cells: chosen.cells.map(p => [p[0], p[1]]), color };
}

function canPlace(board, size, cells, ar, ac) {
  for (const [dr, dc] of cells) {
    const r = ar + dr;
    const c = ac + dc;
    if (r < 0 || c < 0 || r >= size || c >= size || board[r][c] !== -1) return false;
  }
  return true;
}

function pieceFitsAnywhere(board, size, piece) {
  if (!piece) return false;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (canPlace(board, size, piece.cells, r, c)) return true;
    }
  }
  return false;
}

function boardOccupancy(board, size) {
  let filled = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) if (board[r][c] !== -1) filled++;
  }
  return filled / (size * size);
}

function cloneBoard(board) {
  return board.map(row => row.slice());
}

function cloneTray(tray) {
  return tray.map(p => p ? { cells: p.cells.map(c => [c[0], c[1]]), color: p.color } : null);
}

function applyClearOnCopy(board, size, cells, ar, ac) {
  const copy = cloneBoard(board);
  for (const [dr, dc] of cells) copy[ar + dr][ac + dc] = 0;
  for (let r = 0; r < size; r++) {
    if (copy[r].every(v => v !== -1)) for (let c = 0; c < size; c++) copy[r][c] = -1;
  }
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) if (copy[r][c] === -1) { full = false; break; }
    if (full) for (let r = 0; r < size; r++) copy[r][c] = -1;
  }
  return copy;
}

function drawFairTray(board, size) {
  const crowded = boardOccupancy(board, size) >= 0.55;
  let fallback = null;
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = [randomPiece(), randomPiece(), randomPiece()];
    const fitCount = candidate.filter(p => pieceFitsAnywhere(board, size, p)).length;
    if (fitCount === 0) {
      if (!fallback) fallback = candidate;
      continue;
    }
    if (!crowded || fitCount >= 2 || attempt >= 16) return candidate;
  }
  // Guarantee at least one fitting 1x1 or 1x2 piece if board is nearly full
  const tray = fallback || [randomPiece(), randomPiece(), randomPiece()];
  if (!tray.some(p => pieceFitsAnywhere(board, size, p))) {
    const tiny = { cells: [[0, 0]], color: Math.floor(Math.random() * COLORS.length) };
    if (pieceFitsAnywhere(board, size, tiny)) tray[0] = tiny;
  }
  return tray;
}

function makeStarterState(size, best = 0) {
  const board = emptyBoard(size);
  if (size === 8) {
    // Ready-to-clear welcoming starter row (row 3 missing columns 2,3,4)
    const row = 3;
    for (const c of [0, 1, 5, 6, 7]) board[row][c] = 3;
    board[2][1] = 1;
    board[4][1] = 1;
    board[2][5] = 4;
    board[4][5] = 4;
    board[5][4] = 2;
    board[5][5] = 2;
    const tray = [
      { cells: [[0, 0], [0, 1], [0, 2]], color: 0 },
      { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: 1 },
      { cells: [[0, 0], [1, 0], [1, 1]], color: 2 }
    ];
    return {
      size, board, tray, score: 0, best, lines: 0, combo: 0, comboGrace: 0,
      maxCombo: 0, moveCount: 0, gameOver: false, newBestHit: false, history: []
    };
  }
  // 10x10 welcoming starter row (row 4 missing cols 3,4,5)
  for (const c of [0, 1, 2, 6, 7, 8, 9]) board[4][c] = 3;
  board[3][2] = 4;
  board[5][2] = 4;
  board[3][6] = 1;
  board[5][6] = 1;
  return {
    size,
    board,
    tray: [
      { cells: [[0, 0], [0, 1], [0, 2]], color: 0 },
      { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: 1 },
      { cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], color: 5 }
    ],
    score: 0, best, lines: 0, combo: 0, comboGrace: 0,
    maxCombo: 0, moveCount: 0, gameOver: false, newBestHit: false, history: []
  };
}

function makeFreshState(size, best = 0) {
  const board = emptyBoard(size);
  return {
    size,
    board,
    tray: drawFairTray(board, size),
    score: 0,
    best,
    lines: 0,
    combo: 0,
    comboGrace: 0,
    maxCombo: 0,
    moveCount: 0,
    gameOver: false,
    newBestHit: false,
    history: []
  };
}

function isValidBoard(board, size) {
  if (!Array.isArray(board) || board.length !== size) return false;
  for (const row of board) {
    if (!Array.isArray(row) || row.length !== size) return false;
    for (const v of row) {
      if (!Number.isInteger(v) || v < -1 || v >= COLORS.length) return false;
    }
  }
  return true;
}

function isValidPiece(piece) {
  if (piece === null) return true;
  if (!piece || !Array.isArray(piece.cells) || piece.cells.length === 0 || piece.cells.length > 9) return false;
  if (!Number.isInteger(piece.color) || piece.color < 0 || piece.color >= COLORS.length) return false;
  return piece.cells.every(pair => Array.isArray(pair) && pair.length === 2 &&
    Number.isInteger(pair[0]) && pair[0] >= 0 && pair[0] < 5 &&
    Number.isInteger(pair[1]) && pair[1] >= 0 && pair[1] < 5);
}

function loadState(size) {
  try {
    const raw = localStorage.getItem(STORE_GAME_PREFIX + size);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.size === size && isValidBoard(p.board, size) && Array.isArray(p.tray) && p.tray.length === 3 &&
          p.tray.every(isValidPiece) && Number.isFinite(p.score) && p.score >= 0 && Number.isFinite(p.best) && p.best >= 0) {
        const safeHistory = Array.isArray(p.history)
          ? p.history.filter(h => h && isValidBoard(h.board, size) && Array.isArray(h.tray) && h.tray.length === 3 && h.tray.every(isValidPiece)).slice(-MAX_UNDO)
          : [];
        const loaded = {
          size,
          board: p.board,
          tray: p.tray,
          score: Math.floor(p.score),
          best: Math.max(Math.floor(p.best), Math.floor(p.score)),
          lines: Number.isInteger(p.lines) && p.lines >= 0 ? p.lines : 0,
          combo: Number.isInteger(p.combo) && p.combo >= 0 ? p.combo : 0,
          comboGrace: Number.isInteger(p.comboGrace) && p.comboGrace >= 0 ? p.comboGrace : 0,
          maxCombo: Number.isInteger(p.maxCombo) && p.maxCombo >= 0 ? p.maxCombo : 0,
          moveCount: Number.isInteger(p.moveCount) && p.moveCount >= 0 ? p.moveCount : 0,
          gameOver: Boolean(p.gameOver),
          newBestHit: Boolean(p.newBestHit),
          history: safeHistory
        };
        if (loaded.tray.every(x => x === null)) loaded.tray = drawFairTray(loaded.board, size);
        return loaded;
      }
    }
  } catch {}
  return makeStarterState(size, 0);
}

function makeSnapshot(s) {
  return {
    board: cloneBoard(s.board),
    tray: cloneTray(s.tray),
    score: s.score,
    lines: s.lines,
    combo: s.combo,
    comboGrace: s.comboGrace,
    maxCombo: s.maxCombo,
    moveCount: s.moveCount,
    gameOver: s.gameOver,
    newBestHit: s.newBestHit
  };
}

function ensureAudio() {
  if (!prefs.sound) return null;
  if (audioCtx && audioCtx.state === 'closed') audioCtx = null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch { return null; }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, dur, vol, delay = 0, type = 'triangle') {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  } catch {}
}

function soundPlace() { playTone(260, 0.08, 0.07, 0, 'sine'); }
function soundInvalid() { playTone(150, 0.09, 0.05, 0, 'triangle'); }
function soundClear(linesCleared, combo) {
  const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const baseIdx = Math.min(combo, scale.length - 2);
  const notes = Math.min(linesCleared + 1, 4);
  for (let i = 0; i < notes; i++) {
    const freq = scale[Math.min(baseIdx + i, scale.length - 1)];
    playTone(freq, 0.24, 0.08, i * 0.045, 'triangle');
  }
}
function soundAllClear() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.35, 0.09, i * 0.06, 'sine'));
}
function soundGameOver() {
  playTone(311, 0.22, 0.06, 0, 'sine');
  playTone(233, 0.34, 0.05, 0.14, 'sine');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend().catch(() => {});
  }
});
window.addEventListener('pagehide', () => {
  if (audioCtx && audioCtx.state !== 'closed') {
    audioCtx.close().catch(() => {});
  }
});

function showToast(message, opts = {}) {
  if (!toastEl) return;
  clearTimeout(toastTimer);
  toastTextEl.textContent = String(message ?? '');
  if (typeof opts.onUndo === 'function') {
    toastUndoAction = opts.onUndo;
    toastUndoBtn.hidden = false;
  } else {
    toastUndoAction = null;
    toastUndoBtn.hidden = true;
  }
  if (typeof toastEl.showPopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
    try { toastEl.showPopover(); } catch {}
  }
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    toastUndoAction = null;
    toastUndoBtn.hidden = true;
    if (typeof toastEl.hidePopover === 'function') {
      try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
    }
  }, opts.durationMs || 1800);
}

toastUndoBtn.onclick = () => {
  const fn = toastUndoAction;
  toastUndoAction = null;
  toastUndoBtn.hidden = true;
  clearTimeout(toastTimer);
  toastEl.classList.remove('show');
  if (typeof toastEl.hidePopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
  }
  if (fn) fn();
};

function flashBanner(text) {
  clearTimeout(bannerTimer);
  statusBannerEl.textContent = text;
  bannerTimer = setTimeout(() => {
    if (statusBannerEl.textContent === text) statusBannerEl.textContent = '';
  }, 1900);
}

function buildBoardDom() {
  boardEl.style.setProperty('--n', String(state.size));
  boardEl.replaceChildren();
  cellEls = [];
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.setAttribute('role', 'gridcell');
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      boardEl.appendChild(cell);
      cellEls.push(cell);
    }
  }
}

function buildPieceGrid(piece, cellPx) {
  const { rows, cols } = pieceBounds(piece.cells);
  const grid = document.createElement('div');
  grid.className = 'piece-grid';
  grid.style.setProperty('--p-size', cellPx + 'px');
  grid.style.gridTemplateRows = `repeat(${rows}, ${cellPx}px)`;
  grid.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;
  const occupied = new Set(piece.cells.map(([r, c]) => r + ',' + c));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sq = document.createElement('div');
      sq.className = occupied.has(r + ',' + c) ? 'piece-cell solid' : 'piece-cell';
      if (occupied.has(r + ',' + c)) sq.style.setProperty('--tile-color', COLORS[piece.color]);
      grid.appendChild(sq);
    }
  }
  return grid;
}

function clearPreviewClasses() {
  for (const cell of cellEls) {
    cell.classList.remove('ghost-valid', 'ghost-invalid', 'will-clear', 'cursor-anchor');
  }
}

function computeClearLines(board, size, cells, ar, ac) {
  const occ = new Set();
  for (const [dr, dc] of cells) occ.add((ar + dr) + ',' + (ac + dc));
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (board[r][c] === -1 && !occ.has(r + ',' + c)) { full = false; break; }
    }
    if (full) fullRows.push(r);
  }
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (board[r][c] === -1 && !occ.has(r + ',' + c)) { full = false; break; }
    }
    if (full) fullCols.push(c);
  }
  return { fullRows, fullCols };
}

function renderPreview(slotIdx, anchor) {
  clearPreviewClasses();
  if (state.gameOver || slotIdx < 0 || !state.tray[slotIdx] || !anchor) return;
  const piece = state.tray[slotIdx];
  const valid = canPlace(state.board, state.size, piece.cells, anchor.r, anchor.c);
  for (const [dr, dc] of piece.cells) {
    const r = anchor.r + dr;
    const c = anchor.c + dc;
    if (r >= 0 && c >= 0 && r < state.size && c < state.size) {
      cellEls[r * state.size + c].classList.add(valid ? 'ghost-valid' : 'ghost-invalid');
    }
  }
  if (valid && prefs.preview) {
    const { fullRows, fullCols } = computeClearLines(state.board, state.size, piece.cells, anchor.r, anchor.c);
    for (const r of fullRows) {
      for (let c = 0; c < state.size; c++) cellEls[r * state.size + c].classList.add('will-clear');
    }
    for (const c of fullCols) {
      for (let r = 0; r < state.size; r++) cellEls[r * state.size + c].classList.add('will-clear');
    }
  }
  if (cursorAnchor && !dragging) {
    const idx = cursorAnchor.r * state.size + cursorAnchor.c;
    if (cellEls[idx]) cellEls[idx].classList.add('cursor-anchor');
  }
}

function renderBoard(justPlacedSet, clearingSet) {
  const n = state.size;
  if (cellEls.length !== n * n) buildBoardDom();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      const cell = cellEls[idx];
      const val = state.board[r][c];
      cell.classList.remove('filled', 'just-placed', 'clearing');
      if (val >= 0) {
        cell.classList.add('filled');
        cell.style.setProperty('--tile-color', COLORS[val]);
      } else {
        cell.style.removeProperty('--tile-color');
      }
      if (justPlacedSet && justPlacedSet.has(idx)) cell.classList.add('just-placed');
      if (clearingSet && clearingSet.has(idx)) cell.classList.add('clearing');
    }
  }
}

function renderTray() {
  const cellPx = window.innerWidth >= 860 ? 18 : state.size === 10 ? 12 : 14;
  for (let i = 0; i < 3; i++) {
    const slot = slotEls[i];
    const piece = state.tray[i];
    slot.replaceChildren();
    slot.classList.remove('selected', 'used', 'unplaceable', 'dragging-source');
    slot.setAttribute('aria-label', t('pieceLabel', { n: i + 1 }));
    if (!piece) {
      slot.classList.add('used');
      slot.disabled = true;
      slot.setAttribute('aria-pressed', 'false');
      continue;
    }
    slot.disabled = false;
    slot.appendChild(buildPieceGrid(piece, cellPx));
    const fits = pieceFitsAnywhere(state.board, state.size, piece);
    if (!fits) slot.classList.add('unplaceable');
    if (i === selectedSlot) slot.classList.add('selected');
    if (dragging && dragging.slot === i) slot.classList.add('dragging-source');
    slot.setAttribute('aria-pressed', i === selectedSlot ? 'true' : 'false');
  }
}

function renderStats() {
  el('scoreVal').textContent = state.score.toLocaleString();
  el('bestVal').textContent = state.best.toLocaleString();
  el('comboVal').textContent = state.combo > 0 ? '×' + state.combo : '—';
  const dots = el('comboDots').children;
  for (let i = 0; i < dots.length; i++) {
    dots[i].classList.toggle('on', state.combo > 0 && i < state.comboGrace);
  }
  el('undoBtn').disabled = state.history.length === 0;
  el('sizeBtn').textContent = state.size + '×' + state.size;
  el('sizeOpt8').classList.toggle('active', state.size === 8);
  el('sizeOpt10').classList.toggle('active', state.size === 10);
  el('sizeOpt8').setAttribute('aria-pressed', state.size === 8 ? 'true' : 'false');
  el('sizeOpt10').setAttribute('aria-pressed', state.size === 10 ? 'true' : 'false');

  overCardEl.hidden = !state.gameOver;
  if (state.gameOver) {
    el('overScore').textContent = state.score.toLocaleString();
    el('overBest').textContent = state.best.toLocaleString();
    el('overLines').textContent = state.lines.toLocaleString();
    el('overCombo').textContent = '×' + Math.max(1, state.maxCombo);
    el('overBadge').hidden = !state.newBestHit;
  }
}

function renderAll(justPlacedSet, clearingSet) {
  renderBoard(justPlacedSet, clearingSet);
  renderTray();
  renderStats();
  if (!dragging && selectedSlot >= 0) renderPreview(selectedSlot, hoverAnchor || cursorAnchor);
  else if (!dragging) clearPreviewClasses();
}

function checkGameOver() {
  if (state.tray.every(p => p === null)) return false;
  return !state.tray.some(p => pieceFitsAnywhere(state.board, state.size, p));
}

function placePiece(slotIdx, ar, ac) {
  if (state.gameOver) return false;
  const piece = state.tray[slotIdx];
  if (!piece) return false;
  if (!canPlace(state.board, state.size, piece.cells, ar, ac)) {
    soundInvalid();
    return false;
  }

  state.history.push(makeSnapshot(state));
  if (state.history.length > MAX_UNDO) state.history.shift();

  const placedSet = new Set();
  for (const [dr, dc] of piece.cells) {
    const r = ar + dr;
    const c = ac + dc;
    state.board[r][c] = piece.color;
    placedSet.add(r * state.size + c);
  }
  state.tray[slotIdx] = null;
  state.moveCount++;

  let gain = piece.cells.length;
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < state.size; r++) {
    if (state.board[r].every(v => v !== -1)) fullRows.push(r);
  }
  for (let c = 0; c < state.size; c++) {
    let full = true;
    for (let r = 0; r < state.size; r++) if (state.board[r][c] === -1) { full = false; break; }
    if (full) fullCols.push(c);
  }

  const linesCleared = fullRows.length + fullCols.length;
  const clearingSet = new Set();
  if (linesCleared > 0) {
    state.combo++;
    state.comboGrace = COMBO_GRACE;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    state.lines += linesCleared;

    const lineBase = (linesCleared * (linesCleared + 1) / 2) * 10;
    const linePts = lineBase * state.combo;
    gain += linePts;

    for (const r of fullRows) {
      for (let c = 0; c < state.size; c++) clearingSet.add(r * state.size + c);
    }
    for (const c of fullCols) {
      for (let r = 0; r < state.size; r++) clearingSet.add(r * state.size + c);
    }
    // Check if board will be completely empty after clearing
    let remaining = 0;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (state.board[r][c] !== -1 && !clearingSet.has(r * state.size + c)) remaining++;
      }
    }
    const allCleared = remaining === 0;
    if (allCleared) {
      gain += 300;
      soundAllClear();
      flashBanner(t('allClear', { pts: gain }));
    } else {
      soundClear(linesCleared, state.combo);
      flashBanner(state.combo > 1
        ? t('comboGain', { pts: gain, combo: state.combo })
        : t('lineGain', { pts: gain }));
    }
  } else {
    soundPlace();
    if (state.combo > 0) {
      state.comboGrace--;
      if (state.comboGrace <= 0) {
        state.combo = 0;
        state.comboGrace = 0;
      }
    }
  }

  state.score += gain;
  if (state.score > state.best) {
    state.best = state.score;
    state.newBestHit = true;
  }

  // Clear immediately in state so rapid placements never desync board state
  const animBoard = linesCleared > 0 ? cloneBoard(state.board) : null;
  for (const idx of clearingSet) {
    state.board[Math.floor(idx / state.size)][idx % state.size] = -1;
  }

  if (state.tray.every(p => p === null)) {
    state.tray = drawFairTray(state.board, state.size);
  }

  state.gameOver = checkGameOver();
  if (state.gameOver) soundGameOver();

  selectedSlot = -1;
  hoverAnchor = null;
  cursorAnchor = null;
  cancelNewConfirm();
  saveGame();

  if (linesCleared > 0 && animBoard && cellEls.length === state.size * state.size) {
    clearTimeout(clearAnimTimer);
    const n = state.size;
    for (const idx of clearingSet) {
      const r = Math.floor(idx / n);
      const c = idx % n;
      const cell = cellEls[idx];
      cell.classList.add('filled', 'clearing');
      cell.style.setProperty('--tile-color', COLORS[animBoard[r][c]]);
    }
    renderTray();
    renderStats();
    clearPreviewClasses();
    clearAnimTimer = setTimeout(() => {
      renderBoard(placedSet, null);
    }, 260);
  } else {
    renderAll(placedSet, null);
  }
  return true;
}

function undoMove() {
  if (!state.history.length) return;
  clearTimeout(clearAnimTimer);
  const prev = state.history.pop();
  state.board = prev.board;
  state.tray = prev.tray;
  state.score = prev.score;
  state.lines = prev.lines;
  state.combo = prev.combo;
  state.comboGrace = prev.comboGrace;
  state.maxCombo = prev.maxCombo;
  state.moveCount = prev.moveCount;
  state.gameOver = prev.gameOver;
  state.newBestHit = prev.newBestHit;
  selectedSlot = -1;
  hoverAnchor = null;
  cursorAnchor = null;
  cancelNewConfirm();
  saveGame();
  renderAll();
  showToast(t('undone'));
}

function cancelNewConfirm() {
  if (!confirmingNew) return;
  confirmingNew = false;
  clearTimeout(newConfirmTimer);
  const btn = el('newBtn');
  btn.classList.remove('confirming');
  btn.textContent = t('newGame');
}

function startNewGame(force = false) {
  if (!force && hasActiveGame() && !confirmingNew) {
    confirmingNew = true;
    const btn = el('newBtn');
    btn.classList.add('confirming');
    btn.textContent = t('confirmNew');
    clearTimeout(newConfirmTimer);
    newConfirmTimer = setTimeout(cancelNewConfirm, 3500);
    return;
  }
  cancelNewConfirm();
  clearTimeout(clearAnimTimer);
  const previous = makeSnapshot(state);
  const hadProgress = state.moveCount > 0;
  const best = state.best;
  state = makeFreshState(state.size, best);
  selectedSlot = -1;
  hoverAnchor = null;
  cursorAnchor = null;
  statusBannerEl.textContent = '';
  saveGame();
  renderAll();
  if (hadProgress) {
    showToast(t('newStarted'), {
      durationMs: 4200,
      onUndo: () => {
        Object.assign(state, previous, { best: Math.max(state.best, best) });
        saveGame();
        renderAll();
      }
    });
  } else {
    showToast(t('newStarted'));
  }
}

function switchBoardSize(nextSize) {
  if (nextSize !== 8 && nextSize !== 10) return;
  if (state.size === nextSize) return;
  cancelNewConfirm();
  clearTimeout(clearAnimTimer);
  saveGame();
  prefs.size = nextSize;
  savePrefs();
  state = loadState(nextSize);
  selectedSlot = -1;
  hoverAnchor = null;
  cursorAnchor = null;
  statusBannerEl.textContent = '';
  buildBoardDom();
  renderAll();
  showToast(t('switchedSize', { size: nextSize + '×' + nextSize }));
}

function anchorFromPointer(clientX, clientY, piece, pointerType) {
  const rect = boardEl.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const liftY = pointerType === 'touch' ? clientY - TOUCH_LIFT_PX : clientY;
  const cellW = rect.width / state.size;
  const cellH = rect.height / state.size;
  const { rows, cols } = pieceBounds(piece.cells);
  const colF = (clientX - rect.left) / cellW - cols / 2;
  const rowF = (liftY - rect.top) / cellH - rows / 2;
  const r = Math.round(rowF);
  const c = Math.round(colF);
  if (r < -2 || c < -2 || r >= state.size + 1 || c >= state.size + 1) return null;
  return { r, c };
}

function cellCoordFromEvent(e) {
  const target = e.target.closest('.cell');
  if (!target) return null;
  return { r: Number(target.dataset.r), c: Number(target.dataset.c) };
}

function startDrag(slotIdx, e) {
  if (state.gameOver || !state.tray[slotIdx] || e.button > 0) return;
  const piece = state.tray[slotIdx];
  dragging = {
    slot: slotIdx,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    moved: false,
    pointerType: e.pointerType || 'mouse',
    anchor: null
  };
  try { slotEls[slotIdx].setPointerCapture(e.pointerId); } catch {}
}

function moveDrag(e) {
  if (!dragging || e.pointerId !== dragging.pointerId) return;
  const dx = e.clientX - dragging.startX;
  const dy = e.clientY - dragging.startY;
  if (!dragging.moved && Math.hypot(dx, dy) > 8) {
    dragging.moved = true;
    const piece = state.tray[dragging.slot];
    const rect = boardEl.getBoundingClientRect();
    const cellSize = Math.max(18, Math.floor((rect.width - (state.size - 1) * 3) / state.size));
    dragLayerEl.replaceChildren(buildPieceGrid(piece, cellSize));
    dragLayerEl.hidden = false;
    slotEls[dragging.slot].classList.add('dragging-source');
  }
  if (!dragging.moved) return;
  const liftY = dragging.pointerType === 'touch' ? e.clientY - TOUCH_LIFT_PX : e.clientY;
  dragLayerEl.style.left = e.clientX + 'px';
  dragLayerEl.style.top = liftY + 'px';
  const piece = state.tray[dragging.slot];
  dragging.anchor = anchorFromPointer(e.clientX, e.clientY, piece, dragging.pointerType);
  renderPreview(dragging.slot, dragging.anchor);
}

function endDrag(e, cancelled = false) {
  if (!dragging || (e && e.pointerId !== dragging.pointerId)) return;
  const d = dragging;
  dragging = null;
  dragLayerEl.hidden = true;
  dragLayerEl.replaceChildren();
  slotEls[d.slot].classList.remove('dragging-source');
  clearPreviewClasses();

  if (d.moved) {
    suppressSlotClick = true;
    setTimeout(() => { suppressSlotClick = false; }, 120);
    if (!cancelled && d.anchor) {
      placePiece(d.slot, d.anchor.r, d.anchor.c);
    } else {
      renderTray();
    }
  }
}

for (let i = 0; i < 3; i++) {
  slotEls[i].addEventListener('pointerdown', e => startDrag(i, e));
  slotEls[i].addEventListener('pointermove', moveDrag);
  slotEls[i].addEventListener('pointerup', e => endDrag(e, false));
  slotEls[i].addEventListener('pointercancel', e => endDrag(e, true));
  slotEls[i].addEventListener('click', () => {
    if (suppressSlotClick) return;
    if (state.gameOver || !state.tray[i]) return;
    selectedSlot = selectedSlot === i ? -1 : i;
    hoverAnchor = null;
    cursorAnchor = selectedSlot >= 0 ? { r: Math.floor(state.size / 2) - 1, c: Math.floor(state.size / 2) - 1 } : null;
    renderTray();
    if (selectedSlot >= 0) renderPreview(selectedSlot, cursorAnchor);
    else clearPreviewClasses();
  });
}

boardEl.addEventListener('pointermove', e => {
  if (dragging || selectedSlot < 0 || e.pointerType === 'touch') return;
  const coord = cellCoordFromEvent(e);
  if (!coord) return;
  hoverAnchor = coord;
  cursorAnchor = null;
  renderPreview(selectedSlot, hoverAnchor);
});

boardEl.addEventListener('pointerleave', () => {
  if (dragging || selectedSlot < 0) return;
  hoverAnchor = null;
  if (cursorAnchor) renderPreview(selectedSlot, cursorAnchor);
  else clearPreviewClasses();
});

boardEl.addEventListener('click', e => {
  if (selectedSlot < 0 || state.gameOver) return;
  const coord = cellCoordFromEvent(e);
  if (!coord) return;
  placePiece(selectedSlot, coord.r, coord.c);
});

async function shareScore() {
  const modeLabel = state.size + '×' + state.size;
  const appName = t('appTitle');
  const lines = [
    `${appName} · ${modeLabel}`,
    `${t('score')}: ${state.score.toLocaleString()} · ${t('best')}: ${state.best.toLocaleString()}`,
    `${t('lines')}: ${state.lines} · ${t('maxCombo')}: ×${Math.max(1, state.maxCombo)}`
  ];
  const url = location.protocol === 'https:' ? location.origin + location.pathname : '';
  const fullText = url ? lines.join('\n') + '\n' + url : lines.join('\n');

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: appName, text: fullText });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(fullText);
      showToast(t('copied'));
      return;
    } catch {}
  }
  showToast(t('shareFailed'));
}

function applyTheme() {
  document.documentElement.dataset.theme = prefs.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', prefs.theme === 'dark' ? '#1e1d1a' : '#f5f2ea');
}

function renderPrefToggles() {
  const soundBtn = el('soundToggle');
  soundBtn.setAttribute('aria-pressed', prefs.sound ? 'true' : 'false');
  soundBtn.textContent = prefs.sound ? t('on') : t('off');

  const themeBtn = el('themeToggle');
  const isDark = prefs.theme === 'dark';
  themeBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  themeBtn.textContent = isDark ? t('dark') : t('light');

  const previewBtn = el('previewToggle');
  previewBtn.setAttribute('aria-pressed', prefs.preview ? 'true' : 'false');
  previewBtn.textContent = prefs.preview ? t('on') : t('off');
}

function translate() {
  const code = currentLang();
  const dict = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appTitle || 'Block Puzzle';
  el('appTitle').textContent = dict.appTitle || 'Block Puzzle';
  el('version').textContent = RELEASE + ' · Beta';
  languageEl.options[0].textContent = dict.auto;
  languageEl.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (dict[key]) node.textContent = dict[key];
  }
  if (confirmingNew) el('newBtn').textContent = dict.confirmNew;
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderPrefToggles();
  if (state) renderAll();
}

el('undoBtn').onclick = undoMove;
el('sizeBtn').onclick = () => switchBoardSize(state.size === 8 ? 10 : 8);
el('sizeOpt8').onclick = () => switchBoardSize(8);
el('sizeOpt10').onclick = () => switchBoardSize(10);
el('shareBtn').onclick = shareScore;
el('overShare').onclick = shareScore;
el('newBtn').onclick = () => startNewGame(false);
el('playAgain').onclick = () => startNewGame(true);

el('soundToggle').onclick = () => {
  prefs.sound = !prefs.sound;
  savePrefs();
  renderPrefToggles();
  if (prefs.sound) soundPlace();
};
el('themeToggle').onclick = () => {
  prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
  savePrefs();
  applyTheme();
  renderPrefToggles();
};
el('previewToggle').onclick = () => {
  prefs.preview = !prefs.preview;
  savePrefs();
  renderPrefToggles();
  if (selectedSlot >= 0) renderPreview(selectedSlot, hoverAnchor || cursorAnchor);
};

el('help').onclick = () => dialog.showModal();

languageEl.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) languageEl.add(new Option(text.name, code));
languageEl.onchange = () => {
  choice = matchLanguage(languageEl.value);
  try {
    if (choice) localStorage.setItem(STORE_LANG, choice);
    else localStorage.removeItem(STORE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
window.addEventListener('resize', () => { if (state) renderTray(); });

document.addEventListener('keydown', e => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === '?' && !dialog.open) {
    e.preventDefault();
    dialog.showModal();
    return;
  }
  if (dialog.open) return;
  if (e.key === 'Escape') {
    cancelNewConfirm();
    selectedSlot = -1;
    cursorAnchor = null;
    hoverAnchor = null;
    renderTray();
    clearPreviewClasses();
    return;
  }
  if ((e.key === 'z' || e.key === 'Z') && !e.altKey) {
    if (e.ctrlKey || e.metaKey || (!e.shiftKey && !e.ctrlKey && !e.metaKey)) {
      e.preventDefault();
      undoMove();
    }
    return;
  }
  if (e.key === '1' || e.key === '2' || e.key === '3') {
    const idx = Number(e.key) - 1;
    if (state.tray[idx] && !state.gameOver) {
      selectedSlot = idx;
      hoverAnchor = null;
      if (!cursorAnchor) cursorAnchor = { r: Math.floor(state.size / 2) - 1, c: Math.floor(state.size / 2) - 1 };
      renderTray();
      renderPreview(selectedSlot, cursorAnchor);
    }
    return;
  }
  if (selectedSlot >= 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    if (document.activeElement && document.activeElement.classList.contains('tray-slot')) {
      document.activeElement.blur();
    }
    const cur = cursorAnchor || hoverAnchor || { r: 0, c: 0 };
    const nr = cur.r + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0);
    const nc = cur.c + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
    cursorAnchor = {
      r: Math.max(0, Math.min(state.size - 1, nr)),
      c: Math.max(0, Math.min(state.size - 1, nc))
    };
    hoverAnchor = null;
    renderPreview(selectedSlot, cursorAnchor);
    return;
  }
  if (selectedSlot >= 0 && (e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON') {
    e.preventDefault();
    const target = cursorAnchor || hoverAnchor;
    if (target) placePiece(selectedSlot, target.r, target.c);
  }
});

window.addEventListener('error', () => {
  showToast(t('errorNotice'), { durationMs: 3200 });
});
window.addEventListener('unhandledrejection', () => {
  showToast(t('errorNotice'), { durationMs: 3200 });
});

applyTheme();
state = loadState(prefs.size);
buildBoardDom();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
