export const translations = {
    pl: {
        appTitle: 'Analizator <span class="highlight">Wykresów</span>',
        subtitle: 'Wyciągaj precyzyjne dane z wykresów logarytmicznych i liniowych',
        uploadLabel: 'Wgraj Wykres',
        statusInitial: 'Wgraj obraz, aby rozpocząć',
        stepUpload: '1. Wgraj',
        stepCalibrate: '2. Kalibruj',
        stepAnalyze: '3. Analizuj',
        placeholderText: 'Przeciągnij i upuść lub kliknij, aby wgrać',
        calibrationPanelTitle: 'Kalibracja',
        calibrationModeLabel: 'Tryb Kalibracji',
        mode2Point: '2-Punktowa (Przekątna)',
        mode4Point: '4-Punktowa (Osie)',
        instructionInitial: 'Ustaw punkty, aby zdefiniować osie.',
        xAxisTitle: 'Oś X',
        yAxisTitle: 'Oś Y',
        typeLabel: 'Typ',
        linear: 'Liniowa',
        log: 'Logarytmiczna',
        x1Label: 'X1 (Min)',
        x2Label: 'X2 (Max)',
        y1Label: 'Y1 (Min)',
        y2Label: 'Y2 (Max)',
        btnReset: 'Resetuj Punkty',
        btnFinish: 'Zakończ Kalibrację',
        currentValueTitle: 'Aktualna Wartość',

        // Dynamic
        calibStep2Point1: 'Kliknij Lewy-Dół (Min X, Min Y)',
        calibStep2Point2: 'Kliknij Prawy-Góra (Max X, Max Y)',
        calibStep4PointX1: 'Kliknij Minimum Osi X (Lewo)',
        calibStep4PointX2: 'Kliknij Maksimum Osi X (Prawo)',
        calibStep4PointY1: 'Kliknij Minimum Osi Y (Dół)',
        calibStep4PointY2: 'Kliknij Maksimum Osi Y (Góra)',

        calibStatusPrefix: 'Kalibracja: ',
        analyzeInstruction: 'Najedź na wykres, aby odczytać wartości.',
        analyzeStatus: 'Gotowy do analizy',
        finishInstruction: 'Wpisz wartości punktów i kliknij Zakończ.',
        alertEnterValues: 'Proszę wpisać wszystkie wartości dla osi.'
    },
    en: {
        appTitle: 'Chart Analyzer <span class="highlight">Pro</span>',
        subtitle: 'Extract precise data from logarithmic and linear charts',
        uploadLabel: 'Upload Chart',
        statusInitial: 'Upload an image to begin',
        stepUpload: '1. Upload',
        stepCalibrate: '2. Calibrate',
        stepAnalyze: '3. Analyze',
        placeholderText: 'Drag & drop or click upload',
        calibrationPanelTitle: 'Calibration',
        calibrationModeLabel: 'Calibration Mode',
        mode2Point: '2-Point (Diagonal)',
        mode4Point: '4-Point (Axes)',
        instructionInitial: 'Set points to define axes.',
        xAxisTitle: 'X Axis',
        yAxisTitle: 'Y Axis',
        typeLabel: 'Type',
        linear: 'Linear',
        log: 'Logarithmic',
        x1Label: 'X1 (Min)',
        x2Label: 'X2 (Max)',
        y1Label: 'Y1 (Min)',
        y2Label: 'Y2 (Max)',
        btnReset: 'Reset Points',
        btnFinish: 'Finish Calibration',
        currentValueTitle: 'Current Value',

        // Dynamic
        calibStep2Point1: 'Click Bottom-Left (Min X, Min Y)',
        calibStep2Point2: 'Click Top-Right (Max X, Max Y)',
        calibStep4PointX1: 'Click on X-Axis Minimum Point (Left)',
        calibStep4PointX2: 'Click on X-Axis Maximum Point (Right)',
        calibStep4PointY1: 'Click on Y-Axis Minimum Point (Bottom)',
        calibStep4PointY2: 'Click on Y-Axis Maximum Point (Top)',

        calibStatusPrefix: 'Calibrating: ',
        analyzeInstruction: 'Hover over the chart to see values.',
        analyzeStatus: 'Ready to Analyze',
        finishInstruction: 'Enter values for the points and click Finish.',
        alertEnterValues: 'Please enter all value fields for the axes.'
    }
};

export function updateDOM(lang) {
    const t = translations[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) {
            if (el.tagName === 'INPUT' && el.getAttribute('placeholder')) {
                // If it's an input with placeholder, we might want to translate placeholder?
                // For now, the inputs are numbers, so placeholders are "e.g. 0.009". 
                // Let's assume we don't translate those specific examples or handle them separately if needed.
                // But wait, the task list has labels like "X1 (Min)" which are labels, not placeholders.
            } else {
                el.innerHTML = t[key];
            }
        }
    });
}
