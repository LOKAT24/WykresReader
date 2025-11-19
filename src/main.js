import { ChartAnalyzer } from './chart-analyzer.js';
import { translations, updateDOM } from './i18n.js';

const analyzer = new ChartAnalyzer();

// State
const state = {
    mode: 'IDLE', // IDLE, CALIBRATING, ANALYZING
    calibrationStep: 0,
    imageLoaded: false,
    calibrationMode: '2point', // '2point' or '4point'
    lang: 'pl'
};

// DOM Elements
const fileInput = document.getElementById('file-upload');
const chartContainer = document.getElementById('chart-container');
const chartImage = document.getElementById('chart-image');
const overlayCanvas = document.getElementById('overlay-canvas');
const magnifier = document.getElementById('magnifier');
const ctx = overlayCanvas.getContext('2d');
const tooltip = document.getElementById('hover-tooltip');
const els = {
    tooltipX: document.getElementById('tooltip-x'),
    tooltipY: document.getElementById('tooltip-y'),
    currentX: document.getElementById('current-x'),
    currentY: document.getElementById('current-y'),
    statusText: document.getElementById('status-text'),
    stepUpload: document.getElementById('step-upload'),
    stepCalibrate: document.getElementById('step-calibrate'),
    stepAnalyze: document.getElementById('step-analyze'),
    inputs: {
        x1: document.getElementById('x1-val'),
        x2: document.getElementById('x2-val'),
        y1: document.getElementById('y1-val'),
        y2: document.getElementById('y2-val'),
        xType: document.getElementById('x-axis-type'),
        yType: document.getElementById('y-axis-type')
    },
    btnReset: document.getElementById('btn-reset-calibration'),
    btnFinish: document.getElementById('btn-finish-calibration'),
    instruction: document.getElementById('calibration-instruction'),
    calibrationMode: document.getElementById('calibration-mode'),
    langButtons: document.querySelectorAll('.lang-btn')
};

// Calibration Steps Config
const calibrationSteps2Point = [
    { key: 'calibStep2Point1', color: '#ef4444' },
    { key: 'calibStep2Point2', color: '#8b5cf6' }
];

const calibrationSteps4Point = [
    { key: 'calibStep4PointX1', color: '#ef4444' },
    { key: 'calibStep4PointX2', color: '#f97316' },
    { key: 'calibStep4PointY1', color: '#3b82f6' },
    { key: 'calibStep4PointY2', color: '#8b5cf6' }
];

const calibrationPoints = [];
// Language Buttons
els.langButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        state.lang = lang;

        // Update UI
        els.langButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        updateDOM(state.lang);
        updateInstruction();
    });
});

// Event Listeners
fileInput.addEventListener('change', handleFileUpload);
chartContainer.addEventListener('mousemove', handleMouseMove);
chartContainer.addEventListener('click', handleClick);
chartContainer.addEventListener('mouseleave', handleMouseLeave);

// Drag and Drop
chartContainer.addEventListener('dragover', (e) => {
    e.preventDefault();
    chartContainer.style.borderColor = 'var(--primary-color)';
});

chartContainer.addEventListener('dragleave', (e) => {
    e.preventDefault();
    chartContainer.style.borderColor = 'transparent';
});

chartContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    chartContainer.style.borderColor = 'transparent';

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        const file = e.dataTransfer.files[0];
        if (file.type.startsWith('image/')) {
            processFile(file);
        }
    }
});

els.btnReset.addEventListener('click', resetCalibration);
els.btnFinish.addEventListener('click', finishCalibration);
els.calibrationMode.addEventListener('change', (e) => {
    state.calibrationMode = e.target.value;
    resetCalibration();
});

// Axis Type Listeners
els.inputs.xType.addEventListener('change', (e) => analyzer.setAxisType('x', e.target.value));
els.inputs.yType.addEventListener('change', (e) => analyzer.setAxisType('y', e.target.value));

// Initialize Language
updateDOM(state.lang);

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
    overlayCanvas.width = chartContainer.clientWidth;
    overlayCanvas.height = chartContainer.clientHeight;
}

window.addEventListener('resize', resizeCanvas);

function startCalibration() {
    state.mode = 'CALIBRATING';
    state.calibrationStep = 0;
    calibrationPoints.length = 0;
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    updateInstruction();
    els.btnFinish.disabled = true;
}

function updateInstruction() {
    const t = translations[state.lang];
    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;

    if (state.mode === 'CALIBRATING' && state.calibrationStep < steps.length) {
        const step = steps[state.calibrationStep];
        const label = t[step.key];
        els.instruction.textContent = label;
        els.instruction.style.color = step.color;
        els.statusText.textContent = `${t.calibStatusPrefix}${label}`;
    } else if (state.mode === 'ANALYZING') {
        els.instruction.textContent = t.analyzeInstruction;
        els.instruction.style.color = "var(--text-secondary)";
        els.statusText.textContent = t.analyzeStatus;
    } else if (state.mode === 'CALIBRATING' && state.calibrationStep >= steps.length) {
        els.instruction.textContent = t.finishInstruction;
        els.instruction.style.color = "var(--primary-color)";
    }
}

function handleClick(e) {
    if (state.mode !== 'CALIBRATING') return;

    const steps = state.calibrationMode === '2point' ? calibrationSteps2Point : calibrationSteps4Point;
    if (state.calibrationStep >= steps.length) return;

    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Save point
    const step = steps[state.calibrationStep];
    calibrationPoints.push({ x, y, color: step.color });

    // Draw point
    drawPoint(x, y, step.color);

    // Advance step
    state.calibrationStep++;

    if (state.calibrationStep >= steps.length) {
        els.btnFinish.disabled = false;
        updateInstruction();
    } else {
        updateInstruction();
    }
}

function drawPoint(x, y, color) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.stroke();
}

function finishCalibration() {
    const t = translations[state.lang];
    // Validate inputs
    const v = {
        x1: els.inputs.x1.value,
        x2: els.inputs.x2.value,
        y1: els.inputs.y1.value,
        y2: els.inputs.y2.value
    };

    if (!v.x1 || !v.x2 || !v.y1 || !v.y2) {
        alert(t.alertEnterValues);
        return;
    }

    if (state.calibrationMode === '2point') {
        // 2-Point Mode: P1 (MinX, MinY), P2 (MaxX, MaxY)
        const p1 = calibrationPoints[0];
        const p2 = calibrationPoints[1];

        analyzer.setCalibrationPoint('x', 1, p1.x, v.x1);
        analyzer.setCalibrationPoint('x', 2, p2.x, v.x2);

        analyzer.setCalibrationPoint('y', 1, p1.y, v.y1);
        analyzer.setCalibrationPoint('y', 2, p2.y, v.y2);

    } else {
        // 4-Point Mode
        analyzer.setCalibrationPoint('x', 1, calibrationPoints[0].x, v.x1);
        analyzer.setCalibrationPoint('x', 2, calibrationPoints[1].x, v.x2);
        analyzer.setCalibrationPoint('y', 1, calibrationPoints[2].y, v.y1);
        analyzer.setCalibrationPoint('y', 2, calibrationPoints[3].y, v.y2);
    }

    analyzer.setAxisType('x', els.inputs.xType.value);
    analyzer.setAxisType('y', els.inputs.yType.value);

    state.mode = 'ANALYZING';
    updateStatus('step-analyze');
    updateInstruction();
}

function resetCalibration() {
    if (!state.imageLoaded) return;
    startCalibration();
}

function handleMouseMove(e) {
    const rect = chartContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Update Magnifier
    updateMagnifier(e, x, y, rect);

    // Draw Crosshair (in both modes)
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    calibrationPoints.forEach(p => drawPoint(p.x, p.y, p.color));

    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, overlayCanvas.height);
    ctx.moveTo(0, y);
    ctx.lineTo(overlayCanvas.width, y);
    ctx.stroke();

    if (state.mode === 'ANALYZING') {
        const val = analyzer.getValue(x, y);

        // Update Tooltip Position - Move it away from the magnifier
        // Magnifier is at x+20, y+20 with size 140px.
        // So it occupies roughly x+20 to x+160, y+20 to y+160.
        // Let's put tooltip at x+100, y+100 or just below it.

        // Better strategy: Put tooltip to the right of the cursor, but if it's too close to the edge, flip it.
        // For now, let's just offset it enough to clear the magnifier.

        tooltip.style.left = `${x + 80}px`;
        tooltip.style.top = `${y + 80}px`;
        tooltip.classList.remove('hidden');

        const fmt = (n) => {
            if (n === null || isNaN(n)) return '--';
            if (Math.abs(n) < 0.01 || Math.abs(n) > 10000) return n.toExponential(2);
            return n.toFixed(2);
        };

        els.tooltipX.textContent = fmt(val.x);
        els.tooltipY.textContent = fmt(val.y);
        els.currentX.textContent = fmt(val.x);
        els.currentY.textContent = fmt(val.y);
    }
}

function updateMagnifier(e, x, y, rect) {
    if (!state.imageLoaded) return;

    const imgRect = chartImage.getBoundingClientRect();

    // Calculate cursor position relative to the image
    const imgX = e.clientX - imgRect.left;
    const imgY = e.clientY - imgRect.top;

    // Check if cursor is inside the image
    if (imgX < 0 || imgX > imgRect.width || imgY < 0 || imgY > imgRect.height) {
        magnifier.classList.remove('visible');
        return;
    }

    magnifier.classList.add('visible');
    // Center magnifier on cursor
    magnifier.style.left = `${x - 70}px`; // 140px / 2 = 70
    magnifier.style.top = `${y - 70}px`;

    const zoom = 2;
    // Use rendered image dimensions for background size
    const bgWidth = imgRect.width * zoom;
    const bgHeight = imgRect.height * zoom;

    // Calculate position based on image-relative coordinates
    const bgPosX = -(imgX * zoom - magnifier.offsetWidth / 2);
    const bgPosY = -(imgY * zoom - magnifier.offsetHeight / 2);

    magnifier.style.backgroundImage = `url(${chartImage.src})`;
    magnifier.style.backgroundSize = `${bgWidth}px ${bgHeight}px`;
    magnifier.style.backgroundPosition = `${bgPosX}px ${bgPosY}px`;
}

function handleMouseLeave() {
    tooltip.classList.add('hidden');
    magnifier.classList.remove('visible');

    // Clear crosshair if not needed, but keep points
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    calibrationPoints.forEach(p => drawPoint(p.x, p.y, p.color));
}

function updateStatus(activeStepId) {
    [els.stepUpload, els.stepCalibrate, els.stepAnalyze].forEach(el => {
        el.dataset.active = (el.id === activeStepId);
    });
}
