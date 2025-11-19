export class ChartAnalyzer {
  constructor() {
    this.calibration = {
      x: { p1: null, p2: null, type: 'log' },
      y: { p1: null, p2: null, type: 'linear' }
    };
    this.isCalibrated = false;
  }

  setAxisType(axis, type) {
    if (this.calibration[axis]) {
      this.calibration[axis].type = type;
    }
  }

  setCalibrationPoint(axis, pointIndex, pixelVal, realVal) {
    // pointIndex is 1 or 2
    const key = `p${pointIndex}`;
    this.calibration[axis][key] = { pixel: pixelVal, value: parseFloat(realVal) };
    
    this.checkCalibration();
  }

  checkCalibration() {
    const { x, y } = this.calibration;
    this.isCalibrated = x.p1 && x.p2 && y.p1 && y.p2;
  }

  getValue(pixelX, pixelY) {
    if (!this.isCalibrated) return { x: null, y: null };

    const xVal = this.interpolate(
      pixelX, 
      this.calibration.x.p1, 
      this.calibration.x.p2, 
      this.calibration.x.type
    );

    const yVal = this.interpolate(
      pixelY, 
      this.calibration.y.p1, 
      this.calibration.y.p2, 
      this.calibration.y.type
    );

    return { x: xVal, y: yVal };
  }

  interpolate(pixel, p1, p2, type) {
    // Prevent division by zero if pixels are same (unlikely if calibrated correctly)
    if (p2.pixel === p1.pixel) return p1.value;

    const t = (pixel - p1.pixel) / (p2.pixel - p1.pixel);

    if (type === 'log') {
      // Logarithmic interpolation
      // v = v1 * (v2/v1)^t
      // We use Math.log10 for calculations
      const logV1 = Math.log10(p1.value);
      const logV2 = Math.log10(p2.value);
      const logVal = logV1 + t * (logV2 - logV1);
      return Math.pow(10, logVal);
    } else {
      // Linear interpolation
      // v = v1 + t * (v2 - v1)
      return p1.value + t * (p2.value - p1.value);
    }
  }
}
