// ===== CABINET DEFINITIONS =====
export const CABINETS = {
  '16:9': { width: 600, height: 337.5, label: '16:9 Cabinet System' },
  '1:1':  { width: 500, height: 500,   label: '1:1 Cabinet System' },
};

// ===== ASPECT RATIO PRESETS =====
export const ASPECT_RATIOS = [
  { label: '16:9',  value: 16 / 9 },
  { label: '16:10', value: 16 / 10 },
  { label: '4:3',   value: 4 / 3 },
  { label: '1:1',   value: 1 },
  { label: '9:16',  value: 9 / 16 },
  { label: '3:2',   value: 3 / 2 },
  { label: '21:9',  value: 21 / 9 },
];

// ===== UNIT CONVERSION =====
const MM_PER_INCH = 25.4;
const MM_PER_FOOT = 304.8;
const MM_PER_METER = 1000;

export const UNITS = {
  mm:     { label: 'Millimeters', factor: 1 },
  meters: { label: 'Meters',      factor: MM_PER_METER },
  feet:   { label: 'Feet',        factor: MM_PER_FOOT },
  inches: { label: 'Inches',      factor: MM_PER_INCH },
};

export function convertUnit(value, fromUnit, toUnit) {
  if (fromUnit === toUnit) return value;
  const mm = value * UNITS[fromUnit].factor;
  return mm / UNITS[toUnit].factor;
}

export function toMM(value, unit) {
  return value * UNITS[unit].factor;
}

export function fromMM(value, unit) {
  return value / UNITS[unit].factor;
}

// ===== DERIVE TARGET DIMENSIONS FROM TWO INPUTS =====
// All dimension values expected in mm. aspectRatio is unitless.
// Returns { targetWidth, targetHeight, inputAR }

export function deriveTargetDimensions(params) {
  const { aspectRatio, height, width, diagonal } = params;

  const defined = [aspectRatio, height, width, diagonal].filter(
    v => v !== undefined && v !== null
  );
  if (defined.length !== 2) {
    throw new Error('Exactly two parameters must be provided');
  }

  if (aspectRatio != null && height != null) {
    return {
      targetWidth: height * aspectRatio,
      targetHeight: height,
      inputAR: aspectRatio,
      primaryDim: 'height',
    };
  }

  if (aspectRatio != null && width != null) {
    return {
      targetWidth: width,
      targetHeight: width / aspectRatio,
      inputAR: aspectRatio,
      primaryDim: 'width',
    };
  }

  if (aspectRatio != null && diagonal != null) {
    const h = diagonal / Math.sqrt(aspectRatio * aspectRatio + 1);
    const w = h * aspectRatio;
    return {
      targetWidth: w,
      targetHeight: h,
      inputAR: aspectRatio,
      primaryDim: 'diagonal',
    };
  }

  if (height != null && width != null) {
    return {
      targetWidth: width,
      targetHeight: height,
      inputAR: null,
      primaryDim: 'both',
    };
  }

  if (height != null && diagonal != null) {
    const wSq = diagonal * diagonal - height * height;
    if (wSq < 0) throw new Error('Diagonal must be larger than height');
    return {
      targetWidth: Math.sqrt(wSq),
      targetHeight: height,
      inputAR: null,
      primaryDim: 'height',
    };
  }

  if (width != null && diagonal != null) {
    const hSq = diagonal * diagonal - width * width;
    if (hSq < 0) throw new Error('Diagonal must be larger than width');
    return {
      targetWidth: width,
      targetHeight: Math.sqrt(hSq),
      inputAR: null,
      primaryDim: 'width',
    };
  }

  throw new Error('Invalid parameter combination');
}

// ===== CONFIGURATION FINDER =====

/**
 * Build a config result object from cols/rows for a given cabinet type.
 */
function buildConfig(cabinetKey, cols, rows) {
  const cab = CABINETS[cabinetKey];
  const totalWidth = cols * cab.width;
  const totalHeight = rows * cab.height;
  const diagonal = Math.sqrt(totalWidth * totalWidth + totalHeight * totalHeight);
  const ratio = totalWidth / totalHeight;

  return {
    cabinetKey,
    cabinetLabel: cab.label,
    cols,
    rows,
    totalCabinets: cols * rows,
    width: totalWidth,
    height: totalHeight,
    diagonal,
    aspectRatio: ratio,
    aspectRatioLabel: formatAspectRatio(ratio),
  };
}

/**
 * For a single cabinet type, find the closest LOWER and UPPER configurations.
 *
 * The algorithm:
 *   - When AR is provided: use the height-entered dimension as primary,
 *     find floor/ceil rows, then compute cols to best match the AR.
 *   - When AR is NOT provided: use floor/ceil on BOTH rows and cols,
 *     pick floor-floor as lower, ceil-ceil as upper.
 *
 * "Lower" = the largest config whose primary dimension ≤ target
 * "Upper" = the smallest config whose primary dimension > target
 */
export function findConfigsForCabinet(cabinetKey, targetWidth, targetHeight, inputAR, primaryDim) {
  const cab = CABINETS[cabinetKey];

  const idealRows = targetHeight / cab.height;
  const idealCols = targetWidth / cab.width;

  if (inputAR != null) {
    // --- AR-aware mode ---
    // Primary axis is determined by what the user entered alongside AR
    // Lower/upper split is on the primary dimension axis (rows if height/diagonal, cols if width)

    if (primaryDim === 'width') {
      // Primary = cols
      let colsLower = Math.max(1, Math.floor(idealCols));
      let colsUpper = Math.ceil(idealCols);
      if (colsUpper <= colsLower) colsUpper = colsLower + 1;

      // For each col count, find best rows to match AR
      const rowsForLower = Math.max(1, Math.round((colsLower * cab.width) / (inputAR * cab.height)));
      const rowsForUpper = Math.max(1, Math.round((colsUpper * cab.width) / (inputAR * cab.height)));

      return {
        lower: buildConfig(cabinetKey, colsLower, rowsForLower),
        upper: buildConfig(cabinetKey, colsUpper, rowsForUpper),
      };
    } else {
      // Primary = rows (height or diagonal entry)
      let rowsLower = Math.max(1, Math.floor(idealRows));
      let rowsUpper = Math.ceil(idealRows);
      if (rowsUpper <= rowsLower) rowsUpper = rowsLower + 1;

      // For each row count, find best cols to match AR
      const colsForLower = Math.max(1, Math.round((rowsLower * cab.height * inputAR) / cab.width));
      const colsForUpper = Math.max(1, Math.round((rowsUpper * cab.height * inputAR) / cab.width));

      return {
        lower: buildConfig(cabinetKey, colsForLower, rowsLower),
        upper: buildConfig(cabinetKey, colsForUpper, rowsUpper),
      };
    }
  }

  // --- No AR mode (both dimensions explicit) ---
  let rowsLower = Math.max(1, Math.floor(idealRows));
  let rowsUpper = Math.ceil(idealRows);
  if (rowsUpper <= rowsLower) rowsUpper = rowsLower + 1;

  let colsLower = Math.max(1, Math.floor(idealCols));
  let colsUpper = Math.ceil(idealCols);
  if (colsUpper <= colsLower) colsUpper = colsLower + 1;

  // If primaryDim is height, split on rows; if width, split on cols; if both, split on the one with biggest fractional part
  if (primaryDim === 'height') {
    // Lower/upper on rows, cols from width
    const bestCols = Math.max(1, Math.round(idealCols));
    return {
      lower: buildConfig(cabinetKey, bestCols, rowsLower),
      upper: buildConfig(cabinetKey, bestCols, rowsUpper),
    };
  } else if (primaryDim === 'width') {
    const bestRows = Math.max(1, Math.round(idealRows));
    return {
      lower: buildConfig(cabinetKey, colsLower, bestRows),
      upper: buildConfig(cabinetKey, colsUpper, bestRows),
    };
  } else {
    // 'both' - use floor-floor and ceil-ceil
    return {
      lower: buildConfig(cabinetKey, colsLower, rowsLower),
      upper: buildConfig(cabinetKey, colsUpper, rowsUpper),
    };
  }
}

/**
 * Main entry: find configs for ALL cabinet types.
 * Returns array of { cabinetKey, lower, upper }
 */
export function findAllConfigurations(targetWidth, targetHeight, inputAR, primaryDim) {
  const results = [];

  for (const cabinetKey of Object.keys(CABINETS)) {
    const { lower, upper } = findConfigsForCabinet(
      cabinetKey, targetWidth, targetHeight, inputAR, primaryDim
    );
    results.push({ cabinetKey, lower, upper });
  }

  return results;
}

// ===== HELPERS =====

export function formatAspectRatio(ratio) {
  for (const preset of ASPECT_RATIOS) {
    if (Math.abs(preset.value - ratio) < 0.01) {
      return `${preset.label} (${ratio.toFixed(2)})`;
    }
  }
  const rounded = ratio.toFixed(2);
  const label = findSimpleFraction(ratio);
  if (label) return `${label} (${rounded})`;
  return rounded;
}

function findSimpleFraction(ratio) {
  for (let b = 1; b <= 21; b++) {
    const a = Math.round(ratio * b);
    if (a >= 1 && a <= 50) {
      const check = a / b;
      if (Math.abs(check - ratio) < 0.005) {
        return `${a}:${b}`;
      }
    }
  }
  return null;
}
