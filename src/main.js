import './style.css';
import {
  CABINETS,
  ASPECT_RATIOS,
  UNITS,
  convertUnit,
  toMM,
  fromMM,
  deriveTargetDimensions,
  findConfigsForCabinet,
  formatAspectRatio,
} from './calculator.js';

// ===== STATE =====
const state = {
  unit: 'inches',
  lockedParams: [],   // max 2: 'aspectRatio', 'height', 'width', 'diagonal'
  values: {
    aspectRatio: null,
    height: null,
    width: null,
    diagonal: null,
  },
  results: null,
  selectedConfig: null,
};

// ===== DOM REFS =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const unitSelect = $('#unitSelect');
const aspectRatioSelect = $('#aspectRatioSelect');
const heightInput = $('#heightInput');
const widthInput = $('#widthInput');
const diagonalInput = $('#diagonalInput');
const applyBtn = $('#applyBtn');
const resetBtn = $('#resetBtn');
const resultsSection = $('#resultsSection');
const resultsGrid = $('#resultsGrid');
const entrySummary = $('#entrySummary');
const cancelBtn = $('#cancelBtn');
const selectedSection = $('#selectedSection');
const selectedDetails = $('#selectedDetails');
const gridViz = $('#gridViz');
const backBtn = $('#backBtn');
const startOverBtn = $('#startOverBtn');

const paramCards = $$('.param-card');
const lockBtns = $$('.lock-btn');
const cabinetBtns = $$('.cabinet-btn');

// ===== INIT =====
function init() {
  populateAspectRatios();
  bindEvents();
  updateUI();
}

function populateAspectRatios() {
  ASPECT_RATIOS.forEach(ar => {
    const opt = document.createElement('option');
    opt.value = ar.value;
    opt.textContent = ar.label;
    aspectRatioSelect.appendChild(opt);
  });
}

// ===== EVENT BINDING =====
function bindEvents() {
  unitSelect.addEventListener('change', handleUnitChange);

  lockBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleLockToggle(btn.dataset.param);
    });
  });

  // Clicking on the param card itself also toggles
  paramCards.forEach(card => {
    card.addEventListener('click', (e) => {
      // Don't toggle if clicking on an input/select inside
      if (e.target.closest('input, select')) return;
      if (e.target.closest('.lock-btn')) return;
      handleLockToggle(card.dataset.param);
    });
  });

  cabinetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      cabinetBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  aspectRatioSelect.addEventListener('change', () => {
    const val = aspectRatioSelect.value;
    state.values.aspectRatio = val ? parseFloat(val) : null;
    checkApplyReady();
  });

  heightInput.addEventListener('input', () => {
    state.values.height = heightInput.value ? parseFloat(heightInput.value) : null;
    checkApplyReady();
  });

  widthInput.addEventListener('input', () => {
    state.values.width = widthInput.value ? parseFloat(widthInput.value) : null;
    checkApplyReady();
  });

  diagonalInput.addEventListener('input', () => {
    state.values.diagonal = diagonalInput.value ? parseFloat(diagonalInput.value) : null;
    checkApplyReady();
  });

  applyBtn.addEventListener('click', handleApply);
  resetBtn.addEventListener('click', handleReset);
  cancelBtn.addEventListener('click', handleReset);

  backBtn.addEventListener('click', () => {
    selectedSection.classList.add('hidden');
    resultsSection.classList.remove('hidden');
    state.selectedConfig = null;
  });

  startOverBtn.addEventListener('click', handleReset);
}

// ===== LOCK TOGGLE =====
function handleLockToggle(param) {
  const card = $(`.param-card[data-param="${param}"]`);
  // Don't allow toggling if disabled
  if (card.classList.contains('disabled')) return;

  const idx = state.lockedParams.indexOf(param);
  if (idx >= 0) {
    // Unlock
    state.lockedParams.splice(idx, 1);
    state.values[param] = null;
    clearInputForParam(param);
  } else {
    if (state.lockedParams.length >= 2) return;
    state.lockedParams.push(param);
  }
  updateUI();
  checkApplyReady();
}

function clearInputForParam(param) {
  switch (param) {
    case 'aspectRatio': aspectRatioSelect.value = ''; break;
    case 'height': heightInput.value = ''; break;
    case 'width': widthInput.value = ''; break;
    case 'diagonal': diagonalInput.value = ''; break;
  }
}

// ===== UNIT CHANGE =====
function handleUnitChange() {
  const newUnit = unitSelect.value;
  const oldUnit = state.unit;
  if (newUnit === oldUnit) return;

  ['height', 'width', 'diagonal'].forEach(param => {
    if (state.values[param] != null) {
      state.values[param] = convertUnit(state.values[param], oldUnit, newUnit);
    }
  });

  state.unit = newUnit;

  if (state.values.height != null) heightInput.value = roundForDisplay(state.values.height);
  if (state.values.width != null) widthInput.value = roundForDisplay(state.values.width);
  if (state.values.diagonal != null) diagonalInput.value = roundForDisplay(state.values.diagonal);

  updateUnitLabels();

  if (state.results) renderResults();
  if (state.selectedConfig) renderSelected(state.selectedConfig);
}

function updateUnitLabels() {
  const unitName = capitalizeFirst(state.unit);
  $$('.unit-label').forEach(el => { el.textContent = `(${unitName})`; });
}

// ===== UPDATE UI =====
function updateUI() {
  const allParams = ['aspectRatio', 'height', 'width', 'diagonal'];
  const locked = state.lockedParams;
  const atMax = locked.length >= 2;

  allParams.forEach(param => {
    const card = $(`.param-card[data-param="${param}"]`);
    const isLocked = locked.includes(param);

    card.classList.toggle('locked', isLocked);
    card.classList.toggle('disabled', !isLocked && atMax);

    const input = getInputForParam(param);
    if (input) {
      input.disabled = !isLocked;
    }
  });

  // Focus the first locked param's input that's empty
  if (locked.length > 0 && locked.length < 3) {
    const firstEmpty = locked.find(p => state.values[p] == null);
    if (firstEmpty) {
      const input = getInputForParam(firstEmpty);
      if (input && !input.disabled) {
        setTimeout(() => input.focus(), 50);
      }
    }
  }

  updateUnitLabels();
}

function getInputForParam(param) {
  switch (param) {
    case 'aspectRatio': return aspectRatioSelect;
    case 'height': return heightInput;
    case 'width': return widthInput;
    case 'diagonal': return diagonalInput;
    default: return null;
  }
}

// ===== CHECK APPLY READY =====
function checkApplyReady() {
  if (state.lockedParams.length !== 2) {
    applyBtn.disabled = true;
    return;
  }
  const ready = state.lockedParams.every(p => {
    const v = state.values[p];
    return v != null && v > 0;
  });
  applyBtn.disabled = !ready;
}

// ===== APPLY =====
function handleApply() {
  const locked = state.lockedParams;
  if (locked.length !== 2) return;

  const params = {};
  locked.forEach(p => {
    if (p === 'aspectRatio') {
      params.aspectRatio = state.values.aspectRatio;
    } else {
      params[p] = toMM(state.values[p], state.unit);
    }
  });

  try {
    const activeCabBtn = document.querySelector('.cabinet-btn.active');
    const cabinetKey = activeCabBtn?.dataset.cabinet ?? '16:9';

    const { targetWidth, targetHeight, inputAR, primaryDim } = deriveTargetDimensions(params);
    const { lower, upper } = findConfigsForCabinet(cabinetKey, targetWidth, targetHeight, inputAR, primaryDim);
    state.results = [{ cabinetKey, lower, upper }];
    state.selectedConfig = null;

    renderResults();
    resultsSection.classList.remove('hidden');
    selectedSection.classList.add('hidden');
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    alert('Calculation error: ' + err.message);
  }
}

// ===== RENDER RESULTS =====
function renderResults() {
  renderEntrySummary();
  resultsGrid.innerHTML = '';

  state.results.forEach(({ cabinetKey, lower, upper }) => {
    if (lower) resultsGrid.appendChild(createResultCard(lower, 'lower'));
    if (upper) resultsGrid.appendChild(createResultCard(upper, 'upper'));
  });
}

function renderEntrySummary() {
  entrySummary.innerHTML = '';
  const unitName = capitalizeFirst(state.unit);

  state.lockedParams.forEach(p => {
    const item = document.createElement('div');
    item.className = 'entry-item';

    let label, value;
    if (p === 'aspectRatio') {
      label = 'Aspect Ratio';
      const preset = ASPECT_RATIOS.find(
        ar => Math.abs(ar.value - state.values.aspectRatio) < 0.001
      );
      value = preset ? preset.label : state.values.aspectRatio.toFixed(2);
    } else {
      label = `Your ${capitalizeFirst(p)} Entry`;
      value = `${roundForDisplay(state.values[p])} ${unitName}`;
    }

    item.innerHTML = `
      <span class="label">${label}</span>
      <span class="value">${value}</span>
    `;
    entrySummary.appendChild(item);
  });
}

function createResultCard(config, type) {
  const card = document.createElement('div');
  card.className = 'result-card';
  card.dataset.type = type;

  const unit = state.unit;
  const unitName = capitalizeFirst(unit);
  const w = fromMM(config.width, unit);
  const h = fromMM(config.height, unit);
  const d = fromMM(config.diagonal, unit);
  const entryInfo = buildEntryInfo(unit, unitName);

  card.innerHTML = `
    <span class="result-badge ${type === 'lower' ? 'badge-lower' : 'badge-upper'}">
      Size ${type === 'lower' ? 'Lower' : 'Upper'}
    </span>
    <div class="result-config">
      <div class="config-size">${config.cols}×${config.rows}</div>
      <div class="config-cabinet-label">${config.cabinetLabel}</div>
    </div>
    <div class="dim-rows">
      <div class="dim-row">
        <span class="dim-label">Width</span>
        <div>
          <span class="dim-value">${roundForDisplay(w)} ${unitName}</span>
          ${entryInfo.width ? `<span class="dim-entry">${entryInfo.width}</span>` : ''}
        </div>
      </div>
      <div class="dim-row">
        <span class="dim-label">Height</span>
        <div>
          <span class="dim-value">${roundForDisplay(h)} ${unitName}</span>
          ${entryInfo.height ? `<span class="dim-entry">${entryInfo.height}</span>` : ''}
        </div>
      </div>
      <div class="dim-row">
        <span class="dim-label">Diagonal</span>
        <div>
          <span class="dim-value">${roundForDisplay(d)} ${unitName}</span>
          ${entryInfo.diagonal ? `<span class="dim-entry">${entryInfo.diagonal}</span>` : ''}
        </div>
      </div>
      <div class="dim-row">
        <span class="dim-label">Aspect Ratio</span>
        <div>
          <span class="dim-value">${config.aspectRatioLabel}</span>
          ${entryInfo.aspectRatio ? `<span class="dim-entry">${entryInfo.aspectRatio}</span>` : ''}
        </div>
      </div>
      <div class="dim-row">
        <span class="dim-label">Total Cabinets</span>
        <span class="dim-value">${config.totalCabinets}</span>
      </div>
    </div>
    <div class="select-row">
      <button class="select-btn">Select</button>
    </div>
  `;

  card.querySelector('.select-btn').addEventListener('click', () => {
    $$('.result-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    state.selectedConfig = config;
    renderSelected(config);
    selectedSection.classList.remove('hidden');
    selectedSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  return card;
}

function buildEntryInfo(unit, unitName) {
  const info = {};
  state.lockedParams.forEach(p => {
    if (p === 'aspectRatio') {
      const preset = ASPECT_RATIOS.find(
        ar => Math.abs(ar.value - state.values.aspectRatio) < 0.001
      );
      info.aspectRatio = preset ? preset.label : state.values.aspectRatio.toFixed(2);
    } else {
      info[p] = `${roundForDisplay(state.values[p])} ${unitName}`;
    }
  });
  return info;
}

// ===== RENDER SELECTED =====
function renderSelected(config) {
  const unit = state.unit;
  const unitName = capitalizeFirst(unit);
  const w = fromMM(config.width, unit);
  const h = fromMM(config.height, unit);
  const d = fromMM(config.diagonal, unit);

  selectedDetails.innerHTML = `
    <div class="selected-header">
      <div>
        <div class="selected-size">${config.cols} × ${config.rows}</div>
        <div class="selected-cabinet-type">${config.cabinetLabel} • ${config.totalCabinets} total cabinets</div>
      </div>
    </div>
    <div class="selected-dims">
      <div class="selected-dim">
        <span class="label">Width</span>
        <span class="value">${roundForDisplay(w)} ${unitName}</span>
      </div>
      <div class="selected-dim">
        <span class="label">Height</span>
        <span class="value">${roundForDisplay(h)} ${unitName}</span>
      </div>
      <div class="selected-dim">
        <span class="label">Diagonal</span>
        <span class="value">${roundForDisplay(d)} ${unitName}</span>
      </div>
      <div class="selected-dim">
        <span class="label">Aspect Ratio</span>
        <span class="value">${config.aspectRatioLabel}</span>
      </div>
      <div class="selected-dim">
        <span class="label">Columns</span>
        <span class="value">${config.cols}</span>
      </div>
      <div class="selected-dim">
        <span class="label">Rows</span>
        <span class="value">${config.rows}</span>
      </div>
    </div>
  `;

  renderGrid(config.cols, config.rows);
}

// ===== GRID VISUALIZATION =====
function renderGrid(cols, rows) {
  let cellW = 40;
  let cellH = 28;

  if (cols > 20 || rows > 20) {
    cellW = Math.max(12, Math.floor(600 / cols));
    cellH = Math.max(8, Math.floor(400 / rows));
  }

  gridViz.innerHTML = `
    <div class="grid-viz-title">Cabinet Layout</div>
    <div class="grid-container" style="grid-template-columns: repeat(${cols}, ${cellW}px); grid-template-rows: repeat(${rows}, ${cellH}px);">
      ${Array(cols * rows).fill('').map(() => `<div class="grid-cell"></div>`).join('')}
    </div>
    <div class="grid-labels">
      <span><strong>${cols}</strong> columns</span>
      <span><strong>${rows}</strong> rows</span>
      <span><strong>${cols * rows}</strong> cabinets</span>
    </div>
  `;
}

// ===== RESET =====
function handleReset() {
  state.lockedParams = [];
  state.values = { aspectRatio: null, height: null, width: null, diagonal: null };
  state.results = null;
  state.selectedConfig = null;

  aspectRatioSelect.value = '';
  heightInput.value = '';
  widthInput.value = '';
  diagonalInput.value = '';

  resultsSection.classList.add('hidden');
  selectedSection.classList.add('hidden');
  applyBtn.disabled = true;

  updateUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== HELPERS =====
function roundForDisplay(n) {
  return parseFloat(n.toFixed(2));
}

function capitalizeFirst(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ===== START =====
init();
