import { ChartAnalyzer } from './chart-analyzer.js';
import { translations, updateDOM } from './i18n.js';

const analyzer = new ChartAnalyzer();

// ── STATE ─────────────────────────────────────────────────
const state = {
    mode: 'IDLE', // IDLE | CALIBRATING | ANALYZING
    calibrationStep: 0,
    imageLoaded: false,
    calibrationMode: '2point',
    lang: 'pl'
};

// ── DOM ───────────────────────────────────────────────────
const fileInput      = document.getElementById('file-upload');
const chartContainer = document.getElementById('chart-container');
const chartImage     = document.getElementById('chart-image');
const overlayCanvas  = document.getElementById('overlay-canvas');
const magnifier      = document.getElementById('magnifier');
const ctx            = overlayCanvas.getContext('2d');
const tooltip        = document.getElementById('hover-tooltip');

// Container for floating inputs rendered on the canvas
const floatingInputsEl = document.createElement('div');
floatingInputsEl.id = 'floating-inputs';
chartContainer.appendChild(floatingInputsEl);

const els = {
    tooltipX:       document.getElementById('tooltip-x'),
    tooltipY:       document.getElementById('tooltip-y'),
    currentX:       document.getElementById('current-x'),
    currentY:       document.getElementById('current-y'),
    statusText:     document.getElementById('status-text'),
    stepUpload:     document.getElementById('step-upload'),
    stepCalibrate:  document.getElementById('step-calibrate'),
    stepAnalyze:    document.getElementById('step-analyze'),
    instruction:    document.getElementById('calibration-instruction'),
    calibrationMode:document.getElementById('calibration-mode'),
    langButtons:    document.querySelectorAll('.lang-btn'),
    btnReset:       document.getElementById('btn-reset-calibration'),
    btnUndo:        document.getElementById('btn-undo'),
    btnFinish:      document.getElementById('btn-finish-calibration'),
    inputs: {
        x1:    document.getElementById('x1-val'),
        x2:    document.getElementById('x2-val'),
        y1:    document.getElementById('y1-val'),
        y2:    document.getElementById('y2-val'),
        xType: document.getElementById('x-axis-type'),
        yType: document.getElementById('y-axis-type'),
    },
};

// ── CALIBRATION CONFIG ────────────────────────────────────
const calibrationSteps2Point = [
    { key: 'calibStep2Point1', color: '#ef4444' },
    { key: 'calibStep2Point2', color: '#8b5cf6' },
];

const calibrationSteps4Point = [
    { key: 'calibStep4PointX1', color: '#ef4444' },
    { key: 'calibStep4PointX2', color: '#f97316' },
    { key: 'calibStep4PointY1', color: '#3b82f6' },
    { key: 'calibStep4PointY2', color: '#8b5cf6' },
];

// Maps calibration point index → which sidebar inputs it controls
const pointInputMap = {
    '2point': [
        [{ sid: 'x1', label: 'Min X' }, { sid: 'y1', label: 'Min Y' }],
        [{ sid: 'x2', label: 'Max X' }, { sid: 'y2', label: 'Max Y' }],
    ],
    '4point': [
        [{ sid: 'x1', label: 'X Min' }],
        [{ sid: 'x2', label: 'X Max' }],
        [{ sid: 'y1', label: 'Y Min' }],
        [{ sid: 'y2', label: 'Y Max' }],
    ],
};

const calibrationPoints = [];

// ── EVENT LISTENERS ───────────────────────────────────────
els.langButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        state.lang = btn.dataset.lang;
        els.langButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateDOM(state.lang);
        updateInstruction();
    });
});

fileInput.addEventListener('change', handleFileUpload);
chartContainer.addEventListener('mousemove', handleMouseMove);
chartContainer.addEventListener('click', handleClick);
chartContainer.addEventListener('mouseleave', handleMouseLeave);

chartContainer.addEventListener('dragover', (e) => {
    e.preventDefault();
    chartContainer.classList.add('drag-over');
});
chartContainer.addEventListener('dragleave', () => {
    chartContainer.classList.remove('drag-over');
});
chartContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    chartContainer.classList.remove('drag-over');
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith('image/')) processFile(file);
});

els.btnReset.addEventListener('click', resetCalibration);
els.btnUndo.addEventListener('click', undoLastPoint);
els.btnFinish.addEventListener('click', finishCalibration);
els.calibrationMode.addEventListener('change', (e) => {
    state.calibrationMode = e.target.value;
    resetCalibration();
});
els.inputs.xType.addEventListener('change', (e) => analyzer.setAxisType('x', e.target.value));
els.inputs.yType.addEventListener('change', (e) => analyzer.setAxisType('y', e.target.value));

// Ctrl+Z → undo last point
document.addEventListener('keydown', (e) => {
    if (state.mode !== 'CALIBRATING') return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undoLastPoint();
    }
});

window.addEventListener('resize', () => {
    resizeCanvas();
    updateFloatingInputPositions();
});

// ── INIT ──────────────────────────────────────────────────
updateDOM(state.lang);

// ── FILE HANDLING ─────────────────────────────────────────
function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    processFile(file);
}

function processFile(file) {
    const reader = new FileReader();
    reader.onload = (event) => {
        chartImage.src = event.target.result;
        chartImage.style.display = 'block';
        document.querySelector('.placeholder-content').style.display = 'none';
        chartImage.onload = () => {
            resizeCanvas();
            state.imageLoaded = true;
            startCalibration();
            updateStatus('step-calibrate');
        };
    };
    reader.readAsDataURL(file);
}

function resizeCanvas() {
    overlayCanvas.width  = chartContainer.clientWidth;
    overlayCanvas.height = chartContainer.clientHeight;
    redrawPoints();
}

// ── CALIBRATION ───────────────────────────────────────────
function startCalibration() {
    state.mode = 'CALIBRATING';
    state.calibrationStep = 0;
    calibrationPoints.length = 0;
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    clearFloatingInputs();
    els.btnFinish.disabled = true;
    syncUndoButton();
    updateInstruction();
}

function updateInstruction() {
    const t = translations[state.lang];
    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;

    if (state.mode === 'CALIBRATING' && state.calibrationStep < steps.length) {
        const step = steps[state.calibrationStep];
        els.instruction.textContent = t[step.key];
        els.instruction.style.color = step.color;
        els.statusText.textContent  = `${t.calibStatusPrefix}${t[step.key]}`;
    } else if (state.mode === 'ANALYZING') {
        els.instruction.textContent = t.analyzeInstruction;
        els.instruction.style.color = 'var(--text-2)';
        els.statusText.textContent  = t.analyzeStatus;
    } else if (state.mode === 'CALIBRATING' && state.calibrationStep >= steps.length) {
        els.instruction.textContent = t.finishInstruction;
        els.instruction.style.color = 'var(--accent-mid)';
        els.statusText.textContent  = t.finishInstruction;
    }
}

function handleClick(e) {
    if (state.mode !== 'CALIBRATING') return;
    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;
    if (state.calibrationStep >= steps.length) return;

    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const step       = steps[state.calibrationStep];
    const pointIndex = state.calibrationStep;
    calibrationPoints.push({ x, y, color: step.color, index: pointIndex });

    redrawPoints();
    createFloatingInput(x, y, pointIndex);
    state.calibrationStep++;

    if (state.calibrationStep >= steps.length) {
        els.btnFinish.disabled = false;
    }
    syncUndoButton();
    updateInstruction();
}

function undoLastPoint() {
    if (calibrationPoints.length === 0) return;
    const removed = calibrationPoints.pop();
    removeFloatingInput(removed.index);
    state.calibrationStep = calibrationPoints.length;
    els.btnFinish.disabled = true;
    redrawPoints();
    syncUndoButton();
    updateInstruction();
}

function syncUndoButton() {
    els.btnUndo.disabled = calibrationPoints.length === 0;
}

function redrawPoints() {
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    calibrationPoints.forEach((p, i) => drawPoint(p.x, p.y, p.color, i + 1));
}

function drawPoint(x, y, color, label) {
    // Soft glow
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, 2 * Math.PI);
    ctx.fillStyle = color + '28';
    ctx.fill();

    // Main circle
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Number label above/right the dot
    if (label !== undefined) {
        const lx = x + 12;
        const ly = y - 12;
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        // Shadow for readability on any background
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(String(label), lx, ly);
        ctx.fillStyle = 'white';
        ctx.fillText(String(label), lx, ly);
    }
}

function finishCalibration() {
    const t = translations[state.lang];
    const v = {
        x1: els.inputs.x1.value,
        x2: els.inputs.x2.value,
        y1: els.inputs.y1.value,
        y2: els.inputs.y2.value,
    };

    // Highlight empty fields instead of alert()
    const fieldMap = { x1: els.inputs.x1, x2: els.inputs.x2, y1: els.inputs.y1, y2: els.inputs.y2 };
    let hasError = false;
    for (const [key, el] of Object.entries(fieldMap)) {
        if (!v[key]) {
            el.classList.add('input-error');
            // Also highlight the corresponding floating input
            const fi = floatingInputsEl.querySelector(`[data-sid="${key}"]`);
            fi?.classList.add('input-error');
            hasError = true;
        } else {
            el.classList.remove('input-error');
            const fi = floatingInputsEl.querySelector(`[data-sid="${key}"]`);
            fi?.classList.remove('input-error');
        }
    }

    if (hasError) {
        showInlineError(t.alertEnterValues);
        return;
    }

    if (state.calibrationMode === '2point') {
        const p1 = calibrationPoints[0];
        const p2 = calibrationPoints[1];
        analyzer.setCalibrationPoint('x', 1, p1.x, v.x1);
        analyzer.setCalibrationPoint('x', 2, p2.x, v.x2);
        analyzer.setCalibrationPoint('y', 1, p1.y, v.y1);
        analyzer.setCalibrationPoint('y', 2, p2.y, v.y2);
    } else {
        analyzer.setCalibrationPoint('x', 1, calibrationPoints[0].x, v.x1);
        analyzer.setCalibrationPoint('x', 2, calibrationPoints[1].x, v.x2);
        analyzer.setCalibrationPoint('y', 1, calibrationPoints[2].y, v.y1);
        analyzer.setCalibrationPoint('y', 2, calibrationPoints[3].y, v.y2);
    }

    analyzer.setAxisType('x', els.inputs.xType.value);
    analyzer.setAxisType('y', els.inputs.yType.value);

    // Hide floating inputs during analysis — they'd cover the chart
    clearFloatingInputs();
    redrawPoints();

    state.mode = 'ANALYZING';
    updateStatus('step-analyze');
    updateInstruction();
}

function resetCalibration() {
    if (!state.imageLoaded) return;
    // Clear error states
    [els.inputs.x1, els.inputs.x2, els.inputs.y1, els.inputs.y2].forEach(el => el.classList.remove('input-error'));
    startCalibration();
}

// ── FLOATING INPUTS ───────────────────────────────────────
function createFloatingInput(px, py, pointIndex) {
    const map = pointInputMap[state.calibrationMode][pointIndex];
    if (!map) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'floating-input-wrapper';
    wrapper.dataset.pointIndex = pointIndex;

    map.forEach(({ sid, label }) => {
        const row = document.createElement('div');
        row.className = 'floating-input-row';

        const lbl = document.createElement('span');
        lbl.className = 'floating-input-label';
        lbl.textContent = label;

        const inp = document.createElement('input');
        inp.type = 'number';
        inp.step = 'any';
        inp.placeholder = '0';
        inp.className = 'floating-input-field';
        inp.dataset.sid = sid;

        // Sync floating → sidebar
        inp.addEventListener('input', () => {
            els.inputs[sid].value = inp.value;
            els.inputs[sid].classList.remove('input-error');
            inp.classList.remove('input-error');
        });

        // Sync sidebar → floating (if user typed in sidebar first)
        els.inputs[sid].addEventListener('input', function syncHandler() {
            if (document.activeElement !== inp) inp.value = els.inputs[sid].value;
            // Clean up when point removed
            if (!wrapper.isConnected) els.inputs[sid].removeEventListener('input', syncHandler);
        });

        // Pre-fill from sidebar
        if (els.inputs[sid].value) inp.value = els.inputs[sid].value;

        row.appendChild(lbl);
        row.appendChild(inp);
        wrapper.appendChild(row);
    });

    positionFloatingInput(wrapper, px, py);
    floatingInputsEl.appendChild(wrapper);

    // Focus first input after render
    requestAnimationFrame(() => wrapper.querySelector('input')?.focus());
}

function positionFloatingInput(wrapper, px, py) {
    const cw = chartContainer.clientWidth;
    const ch = chartContainer.clientHeight;
    const OFFSET   = 16;
    const EST_W    = 148;
    const rowCount = wrapper.querySelectorAll('.floating-input-row').length || 1;
    const EST_H    = 38 + rowCount * 36;

    let left = px + OFFSET;
    let top  = py + OFFSET;

    if (left + EST_W > cw - 8) left = px - EST_W - OFFSET;
    if (top  + EST_H > ch - 8) top  = py - EST_H - OFFSET;
    if (left < 8) left = 8;
    if (top  < 8) top  = 8;

    wrapper.style.left = `${left}px`;
    wrapper.style.top  = `${top}px`;
}

function updateFloatingInputPositions() {
    calibrationPoints.forEach((p, i) => {
        const wrapper = floatingInputsEl.querySelector(`[data-point-index="${i}"]`);
        if (wrapper) positionFloatingInput(wrapper, p.x, p.y);
    });
}

function removeFloatingInput(pointIndex) {
    floatingInputsEl.querySelector(`[data-point-index="${pointIndex}"]`)?.remove();
}

function clearFloatingInputs() {
    floatingInputsEl.innerHTML = '';
}

// ── INLINE ERROR ──────────────────────────────────────────
let errorTimeout;

function showInlineError(msg) {
    let errEl = document.getElementById('inline-error');
    if (!errEl) {
        errEl = document.createElement('div');
        errEl.id = 'inline-error';
        els.btnFinish.insertAdjacentElement('beforebegin', errEl);
    }
    errEl.textContent = msg;
    errEl.classList.add('visible');
    clearTimeout(errorTimeout);
    errorTimeout = setTimeout(() => errEl.classList.remove('visible'), 3500);
}

// ── MOUSE HANDLING ────────────────────────────────────────
function handleMouseMove(e) {
    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    updateMagnifier(e, x, y);

    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    calibrationPoints.forEach((p, i) => drawPoint(p.x, p.y, p.color, i + 1));

    // Dashed crosshair
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, overlayCanvas.height);
    ctx.moveTo(0, y);
    ctx.lineTo(overlayCanvas.width, y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (state.mode === 'ANALYZING') {
        const val = analyzer.getValue(x, y);
        updateTooltip(x, y, val);
    }
}

function updateTooltip(x, y, val) {
    const fmt = (n) => {
        if (n === null || isNaN(n)) return '--';
        if (Math.abs(n) < 0.001 || Math.abs(n) >= 100000) return n.toExponential(3);
        return +n.toFixed(4) + '';  // trim trailing zeros
    };

    els.tooltipX.textContent = fmt(val.x);
    els.tooltipY.textContent = fmt(val.y);
    els.currentX.textContent = fmt(val.x);
    els.currentY.textContent = fmt(val.y);

    // Smart positioning — keep tooltip inside the container
    tooltip.classList.remove('hidden');
    const tw  = tooltip.offsetWidth  || 130;
    const th  = tooltip.offsetHeight || 60;
    const cw  = chartContainer.clientWidth;
    const ch  = chartContainer.clientHeight;
    const off = 90;

    let tx = x + off;
    let ty = y + off;
    if (tx + tw > cw - 8) tx = x - off - tw;
    if (ty + th > ch - 8) ty = y - off - th;
    if (tx < 8) tx = 8;
    if (ty < 8) ty = 8;

    tooltip.style.left = `${tx}px`;
    tooltip.style.top  = `${ty}px`;
}

function updateMagnifier(e, x, y) {
    if (!state.imageLoaded) return;
    const imgRect = chartImage.getBoundingClientRect();
    const imgX = e.clientX - imgRect.left;
    const imgY = e.clientY - imgRect.top;

    if (imgX < 0 || imgX > imgRect.width || imgY < 0 || imgY > imgRect.height) {
        magnifier.classList.remove('visible');
        return;
    }

    magnifier.classList.add('visible');
    magnifier.style.left = `${x - 70}px`;
    magnifier.style.top  = `${y - 70}px`;

    const zoom    = 2;
    const bgW     = imgRect.width  * zoom;
    const bgH     = imgRect.height * zoom;
    const bgPosX  = -(imgX * zoom - magnifier.offsetWidth  / 2);
    const bgPosY  = -(imgY * zoom - magnifier.offsetHeight / 2);

    magnifier.style.backgroundImage    = `url(${chartImage.src})`;
    magnifier.style.backgroundSize     = `${bgW}px ${bgH}px`;
    magnifier.style.backgroundPosition = `${bgPosX}px ${bgPosY}px`;
}

function handleMouseLeave() {
    tooltip.classList.add('hidden');
    magnifier.classList.remove('visible');
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    calibrationPoints.forEach((p, i) => drawPoint(p.x, p.y, p.color, i + 1));
}

function updateStatus(activeStepId) {
    [els.stepUpload, els.stepCalibrate, els.stepAnalyze].forEach(el => {
        el.dataset.active = (el.id === activeStepId);
    });
}
