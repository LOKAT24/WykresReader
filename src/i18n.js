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
        btnReset: 'Resetuj',
        btnUndo: '↩ Cofnij',
        btnFinish: 'Zakończ Kalibrację',
        currentValueTitle: 'Aktualna Wartość',

        // Calibration steps — "Zaznacz" zamiast "Kliknij lewy/prawy"
        // żeby nie mylić z prawym przyciskiem myszy
        calibStep2Point1: '① Zaznacz lewy-dolny narożnik układu (Min X, Min Y)',
        calibStep2Point2: '② Zaznacz prawy-górny narożnik układu (Max X, Max Y)',
        calibStep4PointX1: '① Oś X — zaznacz punkt minimalny (lewy kraniec)',
        calibStep4PointX2: '② Oś X — zaznacz punkt maksymalny (prawy kraniec)',
        calibStep4PointY1: '③ Oś Y — zaznacz punkt minimalny (dolny kraniec)',
        calibStep4PointY2: '④ Oś Y — zaznacz punkt maksymalny (górny kraniec)',

        calibStatusPrefix: 'Kalibracja: ',
        analyzeInstruction: 'Najedź na wykres, aby odczytać wartości.',
        analyzeStatus: 'Gotowy do analizy',
        finishInstruction: 'Wpisz wartości przy punktach i kliknij Zakończ.',
        alertEnterValues: 'Uzupełnij wszystkie wartości dla zaznaczonych punktów.',
        undoHint: 'Ctrl+Z — cofnij ostatni punkt',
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
        btnReset: 'Reset',
        btnUndo: '↩ Undo',
        btnFinish: 'Finish Calibration',
        currentValueTitle: 'Current Value',

        calibStep2Point1: '① Mark the bottom-left corner (Min X, Min Y)',
        calibStep2Point2: '② Mark the top-right corner (Max X, Max Y)',
        calibStep4PointX1: '① X-Axis — mark the minimum point (leftmost)',
        calibStep4PointX2: '② X-Axis — mark the maximum point (rightmost)',
        calibStep4PointY1: '③ Y-Axis — mark the minimum point (bottom)',
        calibStep4PointY2: '④ Y-Axis — mark the maximum point (top)',

        calibStatusPrefix: 'Calibrating: ',
        analyzeInstruction: 'Hover over the chart to read values.',
        analyzeStatus: 'Ready to Analyze',
        finishInstruction: 'Enter values next to the points, then click Finish.',
        alertEnterValues: 'Please fill in all values for the marked points.',
        undoHint: 'Ctrl+Z — undo last point',
    }
};

export function updateDOM(lang) {
    const t = translations[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (!t[key]) return;
        if (el.tagName === 'OPTION' || el.tagName === 'BUTTON' || el.tagName === 'LABEL' || el.tagName === 'SPAN') {
            el.innerHTML = t[key];
        } else {
            el.innerHTML = t[key];
        }
    });
}
