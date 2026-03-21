import { ChartAnalyzer } from './chart-analyzer.js';
import { translations, updateDOM } from './i18n.js';
import * as WMF from 'wmf';

const analyzer = new ChartAnalyzer();

// ── STATE ─────────────────────────────────────────────────
const state = {
    mode: 'IDLE', // IDLE | CALIBRATING | ANALYZING
    calibrationStep: 0,
    imageLoaded: false,
    calibrationMode: '2point',
    xAxisType: 'log',
    yAxisType: 'linear',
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

// Floating inputs container (rendered on top of chart during calibration)
const floatingInputsEl = document.createElement('div');
floatingInputsEl.id = 'floating-inputs';
chartContainer.appendChild(floatingInputsEl);

const els = {
    tooltipX:              document.getElementById('tooltip-x'),
    tooltipY:              document.getElementById('tooltip-y'),
    currentX:              document.getElementById('current-x'),
    currentY:              document.getElementById('current-y'),
    statusText:            document.getElementById('status-text'),
    stepUpload:            document.getElementById('step-upload'),
    stepCalibrate:         document.getElementById('step-calibrate'),
    stepAnalyze:           document.getElementById('step-analyze'),
    canvasInstruction:     document.getElementById('canvas-instruction'),
    canvasInstructionText: document.getElementById('canvas-instruction-text'),
    bottomPanel:           document.getElementById('bottom-panel'),
    bpCalibration:         document.getElementById('bp-calibration'),
    bpAnalysis:            document.getElementById('bp-analysis'),
    bpAxisToggles:         document.getElementById('bp-axis-toggles'),
    bpSepAxis:             document.getElementById('bp-sep-axis'),
    pointsSidebar:         document.getElementById('points-sidebar'),
    psEmpty:               document.getElementById('ps-empty'),
    psList:                document.getElementById('ps-list'),
    pointsTbody:           document.getElementById('points-tbody'),
    btnUndo:               document.getElementById('btn-undo'),
    btnReset:              document.getElementById('btn-reset-calibration'),
    btnFinish:             document.getElementById('btn-finish-calibration'),
    btnRecalibrate:        document.getElementById('btn-recalibrate'),
    btnCopyCSV:            document.getElementById('btn-copy-csv'),
    btnClearPoints:        document.getElementById('btn-clear-points'),
    langButtons:           document.querySelectorAll('.lang-btn'),
    // Hidden backing inputs (written by floating inputs, read in finishCalibration)
    inputs: {
        x1: document.getElementById('x1-val'),
        x2: document.getElementById('x2-val'),
        y1: document.getElementById('y1-val'),
        y2: document.getElementById('y2-val'),
    },
};

// ── DATA ──────────────────────────────────────────────────
const calibrationPoints = [];
const markedPoints      = []; // { id, canvasX, canvasY, valueX, valueY }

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
    if (file && (file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.wmf'))) processFile(file);
});

document.getElementById('calib-mode-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('.pill-btn');
    if (!btn || btn.dataset.mode === state.calibrationMode) return;
    document.querySelectorAll('#calib-mode-toggle .pill-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.calibrationMode = btn.dataset.mode;
    resetCalibration();
});

document.querySelectorAll('[data-axis]').forEach(btn => {
    btn.addEventListener('click', () => {
        const { axis, type } = btn.dataset;
        document.querySelectorAll(`[data-axis="${axis}"]`).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (axis === 'x') state.xAxisType = type;
        else               state.yAxisType = type;
        analyzer.setAxisType(axis, type);
        if (state.mode === 'ANALYZING') updateResolutionDisplay();
    });
});

document.getElementById('mag-zoom-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-zoom]');
    if (!btn) return;
    MAG_ZOOM = +btn.dataset.zoom;
    document.querySelectorAll('[data-zoom]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (MAG_ZOOM === 1) magnifier.classList.remove('visible');
});

els.btnReset.addEventListener('click', resetCalibration);
els.btnUndo.addEventListener('click', undoLastPoint);
els.btnFinish.addEventListener('click', finishCalibration);
els.btnRecalibrate.addEventListener('click', resetCalibration);
els.btnCopyCSV.addEventListener('click', exportCSV);
els.btnClearPoints.addEventListener('click', clearMarkedPoints);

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
    const isWMF = file.name.toLowerCase().endsWith('.wmf')
               || file.type === 'image/wmf'
               || file.type === 'image/x-wmf';

    if (isWMF) {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                let data = new Uint8Array(event.target.result);
                // Placeable WMF starts with magic 0x9AC6CDD7 (little-endian: D7 CD C6 9A).
                // The library only handles standard WMF — strip the 22-byte placeable header
                // and extract the bounding box dimensions from it.
                let pw, ph;
                if (data[0] === 0xD7 && data[1] === 0xCD && data[2] === 0xC6 && data[3] === 0x9A) {
                    const view = new DataView(data.buffer, data.byteOffset);
                    const left  = view.getInt16(6,  true);
                    const top   = view.getInt16(8,  true);
                    const right = view.getInt16(10, true);
                    const bot   = view.getInt16(12, true);
                    const dpi   = view.getUint16(14, true) || 96;
                    pw = Math.round((right - left) / dpi * 96);
                    ph = Math.round((bot   - top)  / dpi * 96);
                    data = data.slice(22);
                }
                const [lw, lh] = WMF.image_size(data);
                let rw = pw || lw || 800;
                let rh = ph || lh || 600;
                // Cap to max 1600px on longest side to keep the image manageable
                const MAX = 1600;
                if (rw > MAX || rh > MAX) {
                    const scale = MAX / Math.max(rw, rh);
                    rw = Math.round(rw * scale);
                    rh = Math.round(rh * scale);
                }
                const tmpCanvas = document.createElement('canvas');
                tmpCanvas.width  = rw;
                tmpCanvas.height = rh;
                WMF.draw_canvas(data, tmpCanvas);
                // Use blob URL — much lighter than a multi-MB base64 data URL
                tmpCanvas.toBlob((blob) => {
                    const blobUrl = URL.createObjectURL(blob);
                    loadImageFromDataURL(blobUrl);
                }, 'image/png');
            } catch(err) {
                console.error('WMF error:', err);
                showFileError();
            }
        };
        reader.readAsArrayBuffer(file);
    } else {
        const reader = new FileReader();
        reader.onload = (event) => {
            loadImageFromDataURL(event.target.result);
        };
        reader.readAsDataURL(file);
    }
}

let _currentBlobUrl = null;

function loadImageFromDataURL(dataURL) {
    // Release previous blob URL if any
    if (_currentBlobUrl) { URL.revokeObjectURL(_currentBlobUrl); _currentBlobUrl = null; }
    if (dataURL.startsWith('blob:')) _currentBlobUrl = dataURL;

    chartImage.src = dataURL;
    chartImage.style.display = 'block';
    document.querySelector('.placeholder-content').style.display = 'none';
    chartImage.onload = () => {
        // Prime GPU texture upload — avoids stutter on first mousemove
        magCtx.drawImage(chartImage, 0, 0, 1, 1, 0, 0, 1, 1);
        state.imageLoaded = true;
        els.pointsSidebar.classList.remove('hidden');
        startCalibration();
        updateStatus('step-calibrate');
    };
    chartImage.onerror = () => {
        chartImage.style.display = 'none';
        document.querySelector('.placeholder-content').style.display = '';
        showFileError();
        fileInput.value = '';
    };
}

function showFileError() {
    const t = translations[state.lang];
    els.statusText.textContent = t.alertUnsupportedFormat;
    els.statusText.style.color = 'var(--error, #f87171)';
    setTimeout(() => {
        els.statusText.innerHTML = t.statusInitial;
        els.statusText.style.color = '';
    }, 4000);
    fileInput.value = '';
}

function resizeCanvas() {
    overlayCanvas.width  = chartContainer.clientWidth;
    overlayCanvas.height = chartContainer.clientHeight;
    if (state.mode === 'ANALYZING') applyCalibrationToAnalyzer();
    redrawAll();
}

function applyCalibrationToAnalyzer() {
    if (calibrationPoints.length === 0) return;
    const w = chartContainer.clientWidth;
    const h = chartContainer.clientHeight;
    if (state.calibrationMode === '2point') {
        const [p1, p2] = calibrationPoints;
        analyzer.setCalibrationPoint('x', 1, p1.fracX * w, p1.valX);
        analyzer.setCalibrationPoint('x', 2, p2.fracX * w, p2.valX);
        analyzer.setCalibrationPoint('y', 1, p1.fracY * h, p1.valY);
        analyzer.setCalibrationPoint('y', 2, p2.fracY * h, p2.valY);
    } else {
        const [p0, p1, p2, p3] = calibrationPoints;
        analyzer.setCalibrationPoint('x', 1, p0.fracX * w, p0.valX);
        analyzer.setCalibrationPoint('x', 2, p1.fracX * w, p1.valX);
        analyzer.setCalibrationPoint('y', 1, p2.fracY * h, p2.valY);
        analyzer.setCalibrationPoint('y', 2, p3.fracY * h, p3.valY);
    }
}

// ── CALIBRATION ───────────────────────────────────────────
function startCalibration() {
    state.mode = 'CALIBRATING';
    state.calibrationStep = 0;
    calibrationPoints.length = 0;
    clearFloatingInputs();
    Object.values(els.inputs).forEach(inp => {
        inp.value = '';
        inp.classList.remove('input-error');
    });

    // Show bottom panel first so layout settles before canvas is sized
    els.bottomPanel.classList.remove('hidden');
    els.bpCalibration.classList.remove('hidden');
    els.bpAnalysis.classList.add('hidden');
    els.bpAxisToggles.classList.remove('hidden');
    els.bpSepAxis.classList.remove('hidden');

    // Reading clientWidth forces reflow — canvas now gets correct dimensions
    resizeCanvas();

    els.btnFinish.disabled = true;
    syncUndoButton();
    updateInstruction();
}

function updateInstruction() {
    const t = translations[state.lang];
    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;

    if (state.mode === 'CALIBRATING' && state.calibrationStep < steps.length) {
        const step = steps[state.calibrationStep];
        const text = t[step.key];
        els.canvasInstruction.classList.remove('hidden');
        els.canvasInstruction.style.borderColor    = step.color + '90';
        els.canvasInstructionText.textContent      = text;
        els.canvasInstructionText.style.color      = step.color;
        els.statusText.textContent = `${t.calibStatusPrefix}${text}`;

    } else if (state.mode === 'CALIBRATING' && state.calibrationStep >= steps.length) {
        const text = t.finishInstruction;
        els.canvasInstruction.classList.remove('hidden');
        els.canvasInstruction.style.borderColor    = 'rgba(253,186,116,0.55)';
        els.canvasInstructionText.textContent      = text;
        els.canvasInstructionText.style.color      = '#fdba74';
        els.statusText.textContent = text;

    } else if (state.mode === 'ANALYZING') {
        els.canvasInstruction.classList.add('hidden');
        els.statusText.textContent = t.analyzeStatus;
    }
}

function handleClick(e) {
    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // In analysis mode: mark a data point
    if (state.mode === 'ANALYZING') {
        addMarkedPoint(x, y);
        return;
    }

    // In calibration mode: place calibration point
    if (state.mode !== 'CALIBRATING') return;
    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;
    if (state.calibrationStep >= steps.length) return;

    const step       = steps[state.calibrationStep];
    const pointIndex = state.calibrationStep;
    calibrationPoints.push({
        x, y,
        fracX: x / chartContainer.clientWidth,
        fracY: y / chartContainer.clientHeight,
        color: step.color, index: pointIndex,
    });

    redrawAll();
    createFloatingInput(x, y, pointIndex);
    state.calibrationStep++;

    if (state.calibrationStep >= steps.length) els.btnFinish.disabled = false;
    syncUndoButton();
    updateInstruction();
}

function undoLastPoint() {
    if (calibrationPoints.length === 0) return;
    const removed = calibrationPoints.pop();
    removeFloatingInput(removed.index);
    const map = pointInputMap[state.calibrationMode][removed.index] || [];
    map.forEach(({ sid }) => { els.inputs[sid].value = ''; });

    state.calibrationStep = calibrationPoints.length;
    els.btnFinish.disabled = true;
    redrawAll();
    syncUndoButton();
    updateInstruction();
}

function syncUndoButton() {
    els.btnUndo.disabled = calibrationPoints.length === 0;
}

function finishCalibration() {
    const t = translations[state.lang];
    const v = {
        x1: els.inputs.x1.value,
        x2: els.inputs.x2.value,
        y1: els.inputs.y1.value,
        y2: els.inputs.y2.value,
    };

    let hasError = false;
    for (const [key] of Object.entries(els.inputs)) {
        const fi = floatingInputsEl.querySelector(`[data-sid="${key}"]`);
        if (!v[key]) { fi?.classList.add('input-error'); hasError = true; }
        else          { fi?.classList.remove('input-error'); }
    }

    if (hasError) { showInlineError(t.alertEnterValues); return; }

    // Set analyzer calibration — layout is fixed (sidebar already visible), p.x/p.y are correct
    if (state.calibrationMode === '2point') {
        const [p1, p2] = calibrationPoints;
        analyzer.setCalibrationPoint('x', 1, p1.x, +v.x1);
        analyzer.setCalibrationPoint('x', 2, p2.x, +v.x2);
        analyzer.setCalibrationPoint('y', 1, p1.y, +v.y1);
        analyzer.setCalibrationPoint('y', 2, p2.y, +v.y2);
    } else {
        analyzer.setCalibrationPoint('x', 1, calibrationPoints[0].x, +v.x1);
        analyzer.setCalibrationPoint('x', 2, calibrationPoints[1].x, +v.x2);
        analyzer.setCalibrationPoint('y', 1, calibrationPoints[2].y, +v.y1);
        analyzer.setCalibrationPoint('y', 2, calibrationPoints[3].y, +v.y2);
    }

    // Also store values on points so applyCalibrationToAnalyzer() can re-apply after window resize
    calibrationPoints[0].valX = +v.x1;
    calibrationPoints[1].valX = +v.x2;
    if (state.calibrationMode === '2point') {
        calibrationPoints[0].valY = +v.y1;
        calibrationPoints[1].valY = +v.y2;
    } else {
        calibrationPoints[2].valY = +v.y1;
        calibrationPoints[3].valY = +v.y2;
    }

    analyzer.setAxisType('x', state.xAxisType);
    analyzer.setAxisType('y', state.yAxisType);

    clearFloatingInputs();

    // Switch to analysis mode
    state.mode = 'ANALYZING';
    markedPoints.length = 0;
    renderPointsList();

    els.bpCalibration.classList.add('hidden');
    els.bpAnalysis.classList.remove('hidden');

    // Sidebar is already visible (shown on image load) — layout unchanged, canvas same size
    resizeCanvas();

    updateResolutionDisplay();
    updateStatus('step-analyze');
    updateInstruction();
}

function updateResolutionDisplay() {
    const res = analyzer.getResolution();
    if (!res) return;
    const fmtRes = (r) => {
        if (!r) return '--';
        const v = r.value;
        const s = v < 0.001 || v >= 10000 ? v.toExponential(2) : +v.toPrecision(3) + '';
        return `${s} ${r.unit}`;
    };
    document.getElementById('res-x').textContent = fmtRes(res.x);
    document.getElementById('res-y').textContent = fmtRes(res.y);
}

function resetCalibration() {
    if (!state.imageLoaded) return;
    markedPoints.length = 0;
    renderPointsList();
    // Sidebar stays visible — layout unchanged, no coordinate mismatch on recalibrate
    startCalibration();
}

// ── MARKED POINTS ─────────────────────────────────────────
let _ptIdCounter = 0;

function addMarkedPoint(canvasX, canvasY) {
    const val = analyzer.getValue(canvasX, canvasY);
    if (!val || val.x === null) return;

    const pt = { id: ++_ptIdCounter, canvasX, canvasY, valueX: val.x, valueY: val.y };
    markedPoints.push(pt);
    redrawAll();
    renderPointsList();
}

function removeMarkedPoint(id) {
    const idx = markedPoints.findIndex(p => p.id === id);
    if (idx === -1) return;
    markedPoints.splice(idx, 1);
    redrawAll();
    renderPointsList();
}

function clearMarkedPoints() {
    markedPoints.length = 0;
    redrawAll();
    renderPointsList();
}

function renderPointsList() {
    const t = translations[state.lang];
    const tbody = els.pointsTbody;
    tbody.innerHTML = '';

    const hasPoints = markedPoints.length > 0;
    els.psEmpty.classList.toggle('hidden', hasPoints);
    els.psList.classList.toggle('hidden', !hasPoints);
    els.btnCopyCSV.disabled    = !hasPoints;
    els.btnClearPoints.disabled = !hasPoints;

    markedPoints.forEach((pt, i) => {
        const tr = document.createElement('tr');
        tr.dataset.id = pt.id;

        const fmtVal = (n) => {
            if (n === null || isNaN(n)) return '--';
            if (Math.abs(n) < 0.001 || Math.abs(n) >= 100000) return n.toExponential(3);
            return +n.toFixed(4) + '';
        };

        tr.innerHTML = `
            <td class="pt-num">${i + 1}</td>
            <td class="pt-val">${fmtVal(pt.valueX)}</td>
            <td class="pt-val">${fmtVal(pt.valueY)}</td>
            <td><button class="pt-delete" data-id="${pt.id}" title="${t.btnClearPoints}">×</button></td>
        `;
        tr.querySelector('.pt-delete').addEventListener('click', () => removeMarkedPoint(pt.id));
        tbody.appendChild(tr);
    });

    // Scroll to bottom when new point added
    if (hasPoints) {
        requestAnimationFrame(() => {
            els.pointsListPanel.scrollTop = els.pointsListPanel.scrollHeight;
        });
    }
}

function exportCSV() {
    const rows = ['#,X,Y'];
    markedPoints.forEach((pt, i) => rows.push(`${i + 1},${pt.valueX},${pt.valueY}`));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), {
        href: url, download: 'punkty_wykresu.csv'
    });
    a.click();
    URL.revokeObjectURL(url);
}

// ── CANVAS DRAWING ────────────────────────────────────────

/** Redraws all points appropriate for the current mode */
function redrawAll() {
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    // Calibration dots — only during calibration
    if (state.mode !== 'ANALYZING') {
        calibrationPoints.forEach((p, i) => drawCalibrationPoint(p.x, p.y, p.color, i + 1));
    }
    // Marked data points — only during analysis
    if (state.mode === 'ANALYZING') {
        markedPoints.forEach((p, i) => drawMarkedPoint(p.canvasX, p.canvasY, i + 1));
    }
}

function drawCalibrationPoint(x, y, color, label) {
    // Glow
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, 2 * Math.PI);
    ctx.fillStyle = color + '28';
    ctx.fill();
    // Circle
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Number
    if (label !== undefined) {
        const lx = x + 12, ly = y - 12;
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(String(label), lx, ly);
        ctx.fillStyle = 'white';
        ctx.fillText(String(label), lx, ly);
    }
}

function drawMarkedPoint(x, y, label) {
    const color  = '#fbbf24'; // amber
    const arm    = 9;

    // Soft glow
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(251,191,36,0.15)';
    ctx.fill();

    // Crosshair arms
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
    ctx.stroke();

    // Center circle
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    // Number badge
    if (label !== undefined) {
        const lx = x + 11, ly = y - 11;
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText(String(label), lx, ly);
        ctx.fillStyle = color;
        ctx.fillText(String(label), lx, ly);
    }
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

        inp.addEventListener('input', () => {
            els.inputs[sid].value = inp.value;
            inp.classList.remove('input-error');
        });

        // Enter: move to next floating input, or finish calibration if all filled
        inp.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const all = [...floatingInputsEl.querySelectorAll('.floating-input-field')];
            const idx = all.indexOf(inp);
            if (idx < all.length - 1) {
                all[idx + 1].focus();
            } else if (!els.btnFinish.disabled) {
                finishCalibration();
            }
        });

        if (els.inputs[sid].value) inp.value = els.inputs[sid].value;

        row.appendChild(lbl);
        row.appendChild(inp);
        wrapper.appendChild(row);
    });

    positionFloatingInput(wrapper, px, py);
    floatingInputsEl.appendChild(wrapper);
    requestAnimationFrame(() => wrapper.querySelector('input')?.focus());
}

function positionFloatingInput(wrapper, px, py) {
    const cw = chartContainer.clientWidth;
    const ch = chartContainer.clientHeight;
    const OFFSET   = 16;
    const EST_W    = 148;
    const rowCount = wrapper.querySelectorAll('.floating-input-row').length || 1;
    const EST_H    = 36 + rowCount * 36;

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
    const errEl = document.getElementById('inline-error');
    errEl.textContent = msg;
    errEl.classList.add('visible');
    clearTimeout(errorTimeout);
    errorTimeout = setTimeout(() => errEl.classList.remove('visible'), 3500);
}

// ── MOUSE HANDLING ────────────────────────────────────────
let _rafPending = false;
let _lastMoveEvent = null;
function handleMouseMove(e) {
    _lastMoveEvent = e;
    if (_rafPending) return;
    _rafPending = true;
    requestAnimationFrame(() => {
        _rafPending = false;
        _handleMouseMove(_lastMoveEvent);
    });
}
const crosshairH = document.getElementById('crosshair-h');
const crosshairV = document.getElementById('crosshair-v');

function _handleMouseMove(e) {
    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    updateMagnifier(e, x, y);

    // CSS crosshair — no canvas redraw, GPU-composited
    crosshairH.style.transform = `translateY(${y}px)`;
    crosshairV.style.transform = `translateX(${x}px)`;
    crosshairH.classList.add('visible');
    crosshairV.classList.add('visible');

    if (state.mode === 'ANALYZING') {
        const val = analyzer.getValue(x, y);
        const fx = fmt(val.x);
        const fy = fmt(val.y);
        els.currentX.textContent = fx;
        els.currentY.textContent = fy;
        els.tooltipX.textContent = fx;
        els.tooltipY.textContent = fy;
        updateTooltip(x, y);
    }
}

function fmt(n) {
    if (n === null || isNaN(n)) return '--';
    if (Math.abs(n) < 0.001 || Math.abs(n) >= 100000) return n.toExponential(3);
    return +n.toFixed(4) + '';
}

function updateTooltip(x, y) {
    tooltip.classList.remove('hidden');
    const tw = tooltip.offsetWidth  || 130;
    const th = tooltip.offsetHeight || 60;
    const cw = chartContainer.clientWidth;
    const ch = chartContainer.clientHeight;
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

const magCanvas = document.getElementById('magnifier-canvas');
const magCtx    = magCanvas.getContext('2d');
const MAG_SIZE  = 140;
let   MAG_ZOOM  = 2;

function updateMagnifier(e, x, y) {
    if (!state.imageLoaded || MAG_ZOOM === 1) { magnifier.classList.remove('visible'); return; }
    const imgRect = chartImage.getBoundingClientRect();
    const imgX = e.clientX - imgRect.left;
    const imgY = e.clientY - imgRect.top;

    if (imgX < 0 || imgX > imgRect.width || imgY < 0 || imgY > imgRect.height) {
        magnifier.classList.remove('visible');
        return;
    }

    magnifier.classList.add('visible');
    magnifier.style.left = `${x - MAG_SIZE / 2}px`;
    magnifier.style.top  = `${y - MAG_SIZE / 2}px`;

    // Map from displayed image coords to natural image coords
    const scaleX = chartImage.naturalWidth  / imgRect.width;
    const scaleY = chartImage.naturalHeight / imgRect.height;
    // halfSrc = how many natural pixels cover (MAG_SIZE/2 / MAG_ZOOM) screen pixels
    // This keeps zoom consistent regardless of image resolution
    const halfSrcX = (MAG_SIZE / 2) / MAG_ZOOM * scaleX;
    const halfSrcY = (MAG_SIZE / 2) / MAG_ZOOM * scaleY;
    const sx = imgX * scaleX - halfSrcX;
    const sy = imgY * scaleY - halfSrcY;

    magCtx.clearRect(0, 0, MAG_SIZE, MAG_SIZE);
    magCtx.drawImage(
        chartImage,
        sx, sy, halfSrcX * 2, halfSrcY * 2,  // source rect in natural px
        0,  0,  MAG_SIZE,    MAG_SIZE        // dest rect
    );
}

function handleMouseLeave() {
    tooltip.classList.add('hidden');
    magnifier.classList.remove('visible');
    crosshairH.classList.remove('visible');
    crosshairV.classList.remove('visible');
    redrawAll();
}

function updateStatus(activeStepId) {
    [els.stepUpload, els.stepCalibrate, els.stepAnalyze].forEach(el => {
        el.dataset.active = (el.id === activeStepId);
    });
}
