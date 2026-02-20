import { deriveTargetDimensions, findAllConfigurations, findConfigsForCabinet, fromMM, toMM, convertUnit } from './src/calculator.js';

let pass = 0, fail = 0;

function assert(condition, msg) {
  if (condition) { pass++; }
  else { fail++; console.log('  FAIL: ' + msg); }
}

function approxEq(a, b, tol = 0.1) { return Math.abs(a - b) < tol; }

// =============================================
// TEST 1: AR + Height (reference scenario)
// =============================================
console.log('TEST 1: AR=16:9, H=100in');
{
  const d = deriveTargetDimensions({ aspectRatio: 16/9, height: 2540 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  const r11 = r.find(x => x.cabinetKey === '1:1');

  assert(r169.lower.cols === 7 && r169.lower.rows === 7, '16:9 lower should be 7x7, got '+r169.lower.cols+'x'+r169.lower.rows);
  assert(r169.upper.cols === 8 && r169.upper.rows === 8, '16:9 upper should be 8x8, got '+r169.upper.cols+'x'+r169.upper.rows);
  assert(approxEq(fromMM(r169.lower.height, 'inches'), 93.01), '16:9 lower height ~93.01');
  assert(approxEq(fromMM(r169.upper.height, 'inches'), 106.30), '16:9 upper height ~106.30');
  assert(r11.lower.cols === 9 && r11.lower.rows === 5, '1:1 lower should be 9x5, got '+r11.lower.cols+'x'+r11.lower.rows);
  assert(r11.upper.cols === 11 && r11.upper.rows === 6, '1:1 upper should be 11x6, got '+r11.upper.cols+'x'+r11.upper.rows);
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'U:', r169.upper.cols+'x'+r169.upper.rows);
  console.log('  1:1  L:', r11.lower.cols+'x'+r11.lower.rows, 'U:', r11.upper.cols+'x'+r11.upper.rows);
}

// =============================================
// TEST 2: AR + Width
// =============================================
console.log('TEST 2: AR=16:9, W=200in');
{
  const wMM = 200 * 25.4;
  const d = deriveTargetDimensions({ aspectRatio: 16/9, width: wMM });
  assert(d.primaryDim === 'width', 'primaryDim should be width');
  assert(approxEq(d.targetHeight, wMM / (16/9), 0.01), 'derived height correct');

  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  // 5080/600 = 8.47 -> lower=8, upper=9
  assert(r169.lower.cols === 8, '16:9 lower cols=8, got ' + r169.lower.cols);
  assert(r169.upper.cols === 9, '16:9 upper cols=9, got ' + r169.upper.cols);
  assert(approxEq(r169.lower.aspectRatio, 16/9, 0.01), 'lower AR ~1.78');
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'W='+fromMM(r169.lower.width,'inches').toFixed(2), 'AR='+r169.lower.aspectRatio.toFixed(3));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'W='+fromMM(r169.upper.width,'inches').toFixed(2), 'AR='+r169.upper.aspectRatio.toFixed(3));
}

// =============================================
// TEST 3: AR + Diagonal
// =============================================
console.log('TEST 3: AR=16:9, D=150in');
{
  const dMM = 150 * 25.4;
  const d = deriveTargetDimensions({ aspectRatio: 16/9, diagonal: dMM });
  assert(d.primaryDim === 'diagonal', 'primaryDim should be diagonal');
  const expectedH = dMM / Math.sqrt((16/9)**2 + 1);
  assert(approxEq(d.targetHeight, expectedH, 0.01), 'derived height correct');

  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.height <= d.targetHeight + 1, 'lower h <= target');
  assert(r169.upper.height > d.targetHeight - 1, 'upper h >= target');
  console.log('  Target H:', fromMM(d.targetHeight,'inches').toFixed(2), 'W:', fromMM(d.targetWidth,'inches').toFixed(2));
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'D='+fromMM(r169.lower.diagonal,'inches').toFixed(2));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'D='+fromMM(r169.upper.diagonal,'inches').toFixed(2));
}

// =============================================
// TEST 4: Height + Width (no AR)
// =============================================
console.log('TEST 4: H=80in, W=120in');
{
  const hMM = 80*25.4, wMM = 120*25.4;
  const d = deriveTargetDimensions({ height: hMM, width: wMM });
  assert(d.primaryDim === 'both', 'primaryDim should be both');
  assert(d.inputAR === null, 'no inputAR');

  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  // 3048/600 = 5.08 cols -> floor=5, ceil=6
  // 2032/337.5 = 6.02 rows -> floor=6, ceil=7
  assert(r169.lower.cols === 5, '16:9 lower cols=5, got '+r169.lower.cols);
  assert(r169.lower.rows === 6, '16:9 lower rows=6, got '+r169.lower.rows);
  assert(r169.upper.cols === 6, '16:9 upper cols=6, got '+r169.upper.cols);
  assert(r169.upper.rows === 7, '16:9 upper rows=7, got '+r169.upper.rows);
  assert(r169.lower.width <= wMM + 1, 'lower width <= target');
  assert(r169.lower.height <= hMM + 1, 'lower height <= target');
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'W='+fromMM(r169.lower.width,'inches').toFixed(2), 'H='+fromMM(r169.lower.height,'inches').toFixed(2));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'W='+fromMM(r169.upper.width,'inches').toFixed(2), 'H='+fromMM(r169.upper.height,'inches').toFixed(2));
}

// =============================================
// TEST 5: Height + Diagonal
// =============================================
console.log('TEST 5: H=60in, D=100in');
{
  const hMM = 60*25.4, dMM = 100*25.4;
  const d = deriveTargetDimensions({ height: hMM, diagonal: dMM });
  assert(d.primaryDim === 'height', 'primaryDim should be height');
  const expectedW = Math.sqrt(dMM**2 - hMM**2);
  assert(approxEq(d.targetWidth, expectedW, 0.01), 'derived width correct');

  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  // 1524/337.5 = 4.51 rows -> floor=4, ceil=5
  assert(r169.lower.rows === 4, '16:9 lower rows=4, got '+r169.lower.rows);
  assert(r169.upper.rows === 5, '16:9 upper rows=5, got '+r169.upper.rows);
  console.log('  Derived W:', fromMM(d.targetWidth,'inches').toFixed(2));
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'H='+fromMM(r169.lower.height,'inches').toFixed(2));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'H='+fromMM(r169.upper.height,'inches').toFixed(2));
}

// =============================================
// TEST 6: Width + Diagonal (reference scenario)
// =============================================
console.log('TEST 6: W=100in, D=200in');
{
  const wMM = 100*25.4, dMM = 200*25.4;
  const d = deriveTargetDimensions({ width: wMM, diagonal: dMM });
  assert(d.primaryDim === 'width', 'primaryDim should be width');

  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.cols === 4, '16:9 lower cols=4, got '+r169.lower.cols);
  assert(r169.upper.cols === 5, '16:9 upper cols=5, got '+r169.upper.cols);
  assert(approxEq(fromMM(r169.lower.width, 'inches'), 94.49, 0.1), 'lower W=94.49');
  assert(approxEq(fromMM(r169.lower.diagonal, 'inches'), 196.89, 0.2), 'lower D~196.89');
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'W='+fromMM(r169.lower.width,'inches').toFixed(2), 'D='+fromMM(r169.lower.diagonal,'inches').toFixed(2));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'W='+fromMM(r169.upper.width,'inches').toFixed(2), 'D='+fromMM(r169.upper.diagonal,'inches').toFixed(2));
}

// =============================================
// EDGE CASES
// =============================================
console.log('\n=== EDGE CASES ===');

// Edge 1: Very small size
console.log('EDGE 1: Very small (AR=1:1, H=5in)');
{
  const d = deriveTargetDimensions({ aspectRatio: 1, height: 5*25.4 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  r.forEach(({ cabinetKey, lower, upper }) => {
    assert(lower.cols >= 1 && lower.rows >= 1, cabinetKey+' lower min 1x1');
    assert(upper.cols >= 1 && upper.rows >= 1, cabinetKey+' upper min 1x1');
    assert(lower.rows === 1, cabinetKey+' lower rows=1 for tiny input, got '+lower.rows);
    console.log('  '+cabinetKey+' L:', lower.cols+'x'+lower.rows, 'U:', upper.cols+'x'+upper.rows);
  });
}

// Edge 2: Very large size
console.log('EDGE 2: Very large (AR=16:9, H=1000in)');
{
  const d = deriveTargetDimensions({ aspectRatio: 16/9, height: 1000*25.4 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.rows === 75, 'large: lower rows=75, got '+r169.lower.rows);
  assert(r169.upper.rows === 76, 'large: upper rows=76, got '+r169.upper.rows);
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'H='+fromMM(r169.lower.height,'inches').toFixed(2));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'H='+fromMM(r169.upper.height,'inches').toFixed(2));
}

// Edge 3: Exact match
console.log('EDGE 3: Exact match (AR=16:9, H exactly 8 rows of 16:9 cab)');
{
  const exactH = 8 * 337.5; // 2700mm = exactly 8 rows
  const d = deriveTargetDimensions({ aspectRatio: 16/9, height: exactH });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.rows === 8, 'exact: lower=8 (exact becomes lower), got '+r169.lower.rows);
  assert(r169.upper.rows === 9, 'exact: upper=9 (next up), got '+r169.upper.rows);
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, '(exact)');
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, '(next up)');
}

// Edge 4: Portrait orientation
console.log('EDGE 4: Portrait AR=9:16, H=100in');
{
  const d = deriveTargetDimensions({ aspectRatio: 9/16, height: 100*25.4 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.aspectRatio < 1, 'portrait: AR < 1, got '+r169.lower.aspectRatio.toFixed(2));
  assert(r169.lower.rows > r169.lower.cols, 'portrait: rows > cols');
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'AR='+r169.lower.aspectRatio.toFixed(3));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'AR='+r169.upper.aspectRatio.toFixed(3));
}

// Edge 5: Diagonal < Height (invalid)
console.log('EDGE 5: Diagonal < Height (invalid)');
{
  try {
    deriveTargetDimensions({ height: 200*25.4, diagonal: 100*25.4 });
    assert(false, 'should have thrown error');
  } catch(e) {
    assert(e.message.includes('Diagonal must be larger'), 'correct error: '+e.message);
    console.log('  Correctly threw: ' + e.message);
  }
}

// Edge 6: Diagonal < Width (invalid)
console.log('EDGE 6: Diagonal < Width (invalid)');
{
  try {
    deriveTargetDimensions({ width: 200*25.4, diagonal: 100*25.4 });
    assert(false, 'should have thrown error');
  } catch(e) {
    assert(e.message.includes('Diagonal must be larger'), 'correct error: '+e.message);
    console.log('  Correctly threw: ' + e.message);
  }
}

// Edge 7: Unit conversion round-trips
console.log('EDGE 7: Unit conversion round-trips');
{
  const v = 123.456;
  const mm = convertUnit(v, 'inches', 'mm');
  const back = convertUnit(mm, 'mm', 'inches');
  assert(approxEq(back, v, 0.001), 'inches->mm->inches');

  const ft = convertUnit(v, 'inches', 'feet');
  const back2 = convertUnit(ft, 'feet', 'inches');
  assert(approxEq(back2, v, 0.001), 'inches->feet->inches');

  const m = convertUnit(v, 'inches', 'meters');
  const back3 = convertUnit(m, 'meters', 'inches');
  assert(approxEq(back3, v, 0.001), 'inches->meters->inches');

  // Cross conversions
  const feetVal = convertUnit(12, 'inches', 'feet');
  assert(approxEq(feetVal, 1.0, 0.001), '12 inches = 1 foot, got '+feetVal);

  const meterVal = convertUnit(1000, 'mm', 'meters');
  assert(approxEq(meterVal, 1.0, 0.001), '1000mm = 1 meter, got '+meterVal);

  console.log('  All round-trips passed');
}

// Edge 8: Three params (invalid)
console.log('EDGE 8: Three params (invalid)');
{
  try {
    deriveTargetDimensions({ aspectRatio: 16/9, height: 2540, width: 4000 });
    assert(false, 'should throw for 3 params');
  } catch(e) {
    assert(e.message.includes('Exactly two'), 'correct error for 3 params');
    console.log('  Correctly threw: ' + e.message);
  }
}

// Edge 9: Lower and upper always different
console.log('EDGE 9: Lower != Upper for all combos');
{
  const combos = [
    { aspectRatio: 16/9, height: 2540 },
    { aspectRatio: 16/9, width: 5080 },
    { aspectRatio: 4/3, height: 3000 },
    { aspectRatio: 21/9, height: 1270 },
    { aspectRatio: 1, height: 5000 },
    { height: 2000, width: 3000 },
    { width: 2540, diagonal: 5080 },
    { height: 1500, diagonal: 3000 },
  ];
  let allDistinct = true;
  combos.forEach((params, i) => {
    const d = deriveTargetDimensions(params);
    const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
    r.forEach(({ cabinetKey, lower, upper }) => {
      const same = lower.cols === upper.cols && lower.rows === upper.rows;
      if (same) allDistinct = false;
      assert(!same, 'combo '+i+' '+cabinetKey+': lower('+lower.cols+'x'+lower.rows+') should != upper('+upper.cols+'x'+upper.rows+')');
    });
  });
  console.log('  All lower/upper pairs are distinct:', allDistinct);
}

// Edge 10: Ultrawide 21:9
console.log('EDGE 10: Ultrawide AR=21:9, H=50in');
{
  const d = deriveTargetDimensions({ aspectRatio: 21/9, height: 50*25.4 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r169 = r.find(x => x.cabinetKey === '16:9');
  assert(r169.lower.cols > r169.lower.rows, 'ultrawide: cols > rows, got '+r169.lower.cols+'x'+r169.lower.rows);
  console.log('  16:9 L:', r169.lower.cols+'x'+r169.lower.rows, 'AR='+r169.lower.aspectRatio.toFixed(3));
  console.log('  16:9 U:', r169.upper.cols+'x'+r169.upper.rows, 'AR='+r169.upper.aspectRatio.toFixed(3));
}

// Edge 11: 1:1 AR with 1:1 cabinets (perfect match)
console.log('EDGE 11: AR=1:1, H=100in with 1:1 cabinets');
{
  const d = deriveTargetDimensions({ aspectRatio: 1, height: 100*25.4 });
  const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
  const r11 = r.find(x => x.cabinetKey === '1:1');
  // For 1:1 cabinets with 1:1 AR, cols should always equal rows
  assert(r11.lower.cols === r11.lower.rows, '1:1 cab + 1:1 AR: cols === rows for lower, got '+r11.lower.cols+'x'+r11.lower.rows);
  assert(r11.upper.cols === r11.upper.rows, '1:1 cab + 1:1 AR: cols === rows for upper, got '+r11.upper.cols+'x'+r11.upper.rows);
  assert(approxEq(r11.lower.aspectRatio, 1.0, 0.001), 'lower AR = 1.0');
  assert(approxEq(r11.upper.aspectRatio, 1.0, 0.001), 'upper AR = 1.0');
  console.log('  1:1 L:', r11.lower.cols+'x'+r11.lower.rows, 'AR='+r11.lower.aspectRatio.toFixed(3));
  console.log('  1:1 U:', r11.upper.cols+'x'+r11.upper.rows, 'AR='+r11.upper.aspectRatio.toFixed(3));
}

// Edge 12: Diagonal consistency check
console.log('EDGE 12: Diagonal consistency (Pythagoras)');
{
  const combos = [
    { aspectRatio: 16/9, height: 2540 },
    { height: 2000, width: 3000 },
    { width: 2540, diagonal: 5080 },
  ];
  combos.forEach((params, i) => {
    const d = deriveTargetDimensions(params);
    const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
    r.forEach(({ cabinetKey, lower, upper }) => {
      [lower, upper].forEach(cfg => {
        const expectedDiag = Math.sqrt(cfg.width**2 + cfg.height**2);
        assert(approxEq(cfg.diagonal, expectedDiag, 0.01), 
          'combo'+i+' '+cabinetKey+' '+cfg.cols+'x'+cfg.rows+' diagonal matches Pythagoras');
      });
    });
  });
  console.log('  All diagonals match Pythagoras theorem');
}

// Edge 13: Width/height always positive multiples of cabinet dimensions
console.log('EDGE 13: Dimensions are exact multiples of cabinet size');
{
  const combos = [
    { aspectRatio: 16/9, height: 2540 },
    { aspectRatio: 4/3, width: 5000 },
    { height: 3000, width: 4000 },
  ];
  combos.forEach((params, i) => {
    const d = deriveTargetDimensions(params);
    const r = findAllConfigurations(d.targetWidth, d.targetHeight, d.inputAR, d.primaryDim);
    r.forEach(({ cabinetKey, lower, upper }) => {
      [lower, upper].forEach(cfg => {
        const cab = cabinetKey === '16:9' ? { w: 600, h: 337.5 } : { w: 500, h: 500 };
        const expectedW = cfg.cols * cab.w;
        const expectedH = cfg.rows * cab.h;
        assert(approxEq(cfg.width, expectedW, 0.01), 'width = cols * cabW');
        assert(approxEq(cfg.height, expectedH, 0.01), 'height = rows * cabH');
      });
    });
  });
  console.log('  All dimensions are exact cabinet multiples');
}

console.log('\n=============================');
console.log('RESULTS: ' + pass + ' passed, ' + fail + ' failed');
console.log('=============================');
if (fail > 0) process.exit(1);
