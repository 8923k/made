const MadeKeys = [];
const MadeKeyInfo = {};
const SymbolColorClass = { '+': 'track-red', '-': 'track-blue' };
const MadeFirstDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const MadeSecondDigits = ['1', '2', '3', '4', '5'];
for (let i = 0; i < MadeFirstDigits.length; i++) {
  const d1 = MadeFirstDigits[i];
  const maxPath = d1 === '0' ? 10 : Number(d1);
  for (let j = 0; j < MadeSecondDigits.length; j++) {
    const d2 = MadeSecondDigits[j];
    const base = d1 + d2;
    MadeKeys.push(base);
    MadeKeyInfo[base] = { leftDigit: d1, rightDigit: d2, value: Number(d2), maxPath, isEnhanced: false };
    const key = `[${base}]`;
    MadeKeys.push(key);
    MadeKeyInfo[key] = {
      leftDigit: `[${d1}`,
      rightDigit: `${d2}]`,
      value: Number(d2),
      maxPath,
      isEnhanced: true,
    };
  }
}
export { MadeKeys, MadeKeyInfo, SymbolColorClass };
export function handleResult(consts, index1, index2) {
  try {
    const compareNumberList = consts.compareNumberList;
    const constList = consts.constList;
    if (
      index1 == null ||
      index2 == null ||
      typeof index1 !== 'number' ||
      typeof index2 !== 'number' ||
      index1 < 0 ||
      index1 >= compareNumberList.length ||
      index2 >= compareNumberList.length
    ) {
      return [];
    }
    const val1 = compareNumberList[index1];
    const val2 = compareNumberList[index2];
    if (val1 == null || val2 == null) {
      return [];
    }
    const arr1 = String(val1).split('');
    const arr2 = String(val2).split('');
    const strNumberSet = new Set((arr1.join('') + arr2.join('')).split(''));
    return constList.filter((item) => !strNumberSet.has(item));
  } catch {
    return [];
  }
}
export function compareSign(consts, compareCache, digitIndex, selectedDigitIndex, isEnhanced = false) {
  const key = (isEnhanced ? 1 : 0) * 10000 + digitIndex * 100 + selectedDigitIndex;
  if (compareCache[key] == null) {
    const result = handleResult(consts, digitIndex, selectedDigitIndex);
    const diffLength = result.length;
    const mode = isEnhanced ? consts.compareModes.enhanced : consts.compareModes.normal;
    const inPositive = mode.positive.includes(diffLength);
    const inNegative = mode.negative.includes(diffLength);
    if (inPositive && !inNegative) {
      compareCache[key] = '-';
    } else if (inNegative && !inPositive) {
      compareCache[key] = '+';
    } else {
      compareCache[key] = '?';
    }
  }
  return compareCache[key];
}
const PATTERN_LENGTH = 2;
const CODE_Q = 0;
const CODE_PLUS = 1;
const CODE_MINUS = 2;
const SIGN_CHAR = ['?', '+', '-'];
const SIGN_CODE = { '?': CODE_Q, '+': CODE_PLUS, '-': CODE_MINUS };
const CODE_EMPTY = -1;
export function formatColumnTrack(stageCols, symbolSeq, colLabelFn) {
  if (!Array.isArray(stageCols) || stageCols.length === 0) return [];
  const total = stageCols.length;
  const formattedResult = [];
  let currentLine = [];
  let count = 0;
  for (let i = 0; i < total; i++) {
    const colIdx = stageCols[i];
    const digit = colLabelFn(colIdx);
    let colorClass = '';
    if (i === total - 1) {
      colorClass = 'track-black';
    } else if (i < symbolSeq.length) {
      const sym = symbolSeq[i];
      if (sym === '+') colorClass = 'track-red';
      else if (sym === '?') colorClass = 'track-gray';
      else if (sym === '-') colorClass = 'track-blue';
    }
    currentLine.push({ text: String(digit), colorClass });
    count++;
    const needNewline = count % 5 === 0;
    if (needNewline || i === total - 1) {
      if (currentLine.length > 0) {
        formattedResult.push(currentLine);
      }
      currentLine = [];
      if (i !== total - 1) {
        count = 0;
      }
    }
  }
  return formattedResult;
}
const columnLabel = (idx) => (idx + 1) % 10;
const EMPTY = 255;
function computeColBases(stride) {
  const cb = new Array(10);
  for (let c = 0; c < 10; c++) cb[c] = c * stride;
  return cb;
}
function buildColorGrid(flat, stride, totalRows, table) {
  const grid = new Int8Array(10 * totalRows);
  for (let c = 0; c < 10; c++) {
    const base = c * stride;
    for (let r = 0; r < totalRows; r++) {
      const v = flat[base + r];
      grid[base + r] = v === EMPTY ? CODE_EMPTY : table[v];
    }
  }
  return grid;
}
function buildFlatRows(arrList, totalRows) {
  const flat = new Uint8Array(10 * totalRows);
  for (let c = 0; c < 10; c++) {
    const col = arrList[c];
    const base = c * totalRows;
    if (!col) {
      flat.fill(EMPTY, base, base + totalRows);
      continue;
    }
    for (let i = 0; i < totalRows; i++) {
      const value = col[i];
      flat[base + i] = value == null ? EMPTY : value;
    }
  }
  return flat;
}
export function findBestPath(env, startCol, startRow, flat, stride, tabValue, isEnhanced, maxPath, rows, colorTable, ring, colBases, colColor) {
  const cb = colBases || computeColBases(stride);
  let table = colorTable;
  if (table == null) {
    table = [];
    for (let v = 0; v <= 9; v++) {
      table[v] = SIGN_CODE[compareSign(env.consts, env.compareCache, v, tabValue, isEnhanced)];
    }
  }
  const grid = colColor || buildColorGrid(flat, stride, Math.floor(flat.length / 10), table);
  const firstColor = grid[cb[startCol] + startRow];
  if (firstColor < 0) return null;
  const path = [startCol];
  let usedMask = 1 << startCol;
  const patternBuf = new Array(maxPath);
  let pcLen = firstColor === CODE_Q ? 0 : 1;
  if (pcLen) patternBuf[0] = firstColor;
  let bestPath = [startCol];
  let bestFullSymbolsLen = 1;
  const ringSize = PATTERN_LENGTH + 1;
  const buf = ring || new Array(ringSize);
  let lastFilteredCount = 0;
  const checkFullPath = (p) => {
    const plen = p.length;
    let filteredCount = 0;
    let count = 0;
    for (let r = 0; r < rows; r++) {
      const c = p[r % plen];
      const color = grid[cb[c] + startRow + r];
      if (color < 0) continue;
      filteredCount++;
      if (color === CODE_Q) continue;
      if (count >= PATTERN_LENGTH && color !== buf[(count - PATTERN_LENGTH) % ringSize]) {
        return false;
      }
      buf[count % ringSize] = color;
      count++;
    }
    if (count < PATTERN_LENGTH) return false;
    lastFilteredCount = filteredCount;
    return true;
  };
  const dfs = (r, depth, lastCol) => {
    if (depth >= maxPath) {
      if (checkFullPath(path) && lastFilteredCount > bestFullSymbolsLen) {
        bestPath = path.slice();
        bestFullSymbolsLen = lastFilteredCount;
        if (lastFilteredCount === rows) return true;
      }
      return false;
    }
    if (r >= rows) return false;
    if (bestFullSymbolsLen >= rows) return false;
    if (bestFullSymbolsLen >= maxPath && depth + (rows - r) < maxPath) return false;
    const nextRow = startRow + r;
    for (let step = 1; step <= 10; step++) {
      const c = (lastCol + step) % 10;
      const bit = 1 << c;
      if (usedMask & bit) continue;
      const color = grid[cb[c] + nextRow];
      if (color < 0) continue;
      if (color !== CODE_Q) {
        if (pcLen >= PATTERN_LENGTH && color !== patternBuf[pcLen % PATTERN_LENGTH]) continue;
      }
      path.push(c);
      usedMask |= bit;
      if (color !== CODE_Q) patternBuf[pcLen++] = color;
      if (depth + 1 > bestPath.length) {
        bestPath = path.slice();
      }
      const saturated = dfs(r + 1, depth + 1, c);
      path.pop();
      usedMask &= ~bit;
      if (color !== CODE_Q) pcLen--;
      if (saturated) return true;
    }
    return false;
  };
  dfs(1, 1, startCol);
  let bestMask = 0;
  for (let i = 0; i < bestPath.length; i++) bestMask |= 1 << bestPath[i];
  return { path: bestPath, fullSymbolsLen: bestFullSymbolsLen, usedMask: bestMask };
}
export function computeRowForMade(env, madeKey, startRow, flat, stride, totalRows, skipCols, colorTable, ring, colBases, colColor) {
  try {
    const info = MadeKeyInfo[madeKey];
    if (!info) return [];
    const rows = totalRows - startRow;
    if (rows < 2) return Array(10).fill('-');
    const tabValue = info.value;
    const isEnhanced = info.isEnhanced;
    const maxPath = info.maxPath;
    const cb = colBases || computeColBases(stride);
    let table = colorTable;
    if (table == null) {
      table = [];
      for (let v = 0; v <= 9; v++) {
        table[v] = SIGN_CODE[compareSign(env.consts, env.compareCache, v, tabValue, isEnhanced)];
      }
    }
    const grid = colColor || buildColorGrid(flat, stride, totalRows, table);
    const row = [];
    for (let startCol = 0; startCol < 10; startCol++) {
      if (skipCols && skipCols[startCol]) {
        row[startCol] = '-';
        continue;
      }
      const best = findBestPath(env, startCol, startRow, flat, stride, tabValue, isEnhanced, maxPath, rows, table, ring, cb, grid);
      if (!best) {
        row[startCol] = '-';
        continue;
      }
      const path = best.path;
      const pathMask = best.usedMask;
      const isFullPath = path.length === maxPath;
      const cols = [];
      const colorSeq = [];
      let pmCount = 0;
      let qCount = 0;
      let fullSymbolsLen = 0;
      let periodicOk = true;
      let rbLen = 0;
      let rbEven = null;
      let rbOdd = null;
      let lastNonQ = null;
      let prevNonQ = null;
      const steps = isFullPath ? rows : path.length;
      for (let r = 0; r < steps; r++) {
        const c = isFullPath ? path[r % path.length] : path[r];
        cols.push(c);
        const code = grid[cb[c] + startRow + r];
        const sym = code < 0 ? '0' : SIGN_CHAR[code];
        colorSeq.push(sym);
        if (sym !== '0') {
          fullSymbolsLen++;
          if (sym === '?') {
            qCount++;
          } else {
            pmCount++;
            if (periodicOk) {
              if (rbLen === 0) {
                rbEven = sym;
              } else if (rbLen === 1) {
                rbOdd = sym;
              } else if ((rbLen % 2 === 0 && sym !== rbEven) || (rbLen % 2 === 1 && sym !== rbOdd)) {
                periodicOk = false;
              }
              rbLen++;
            }
            prevNonQ = lastNonQ;
            lastNonQ = sym;
          }
        }
      }
      if (!periodicOk || rbLen < PATTERN_LENGTH) {
        row[startCol] = '-';
        continue;
      }
      const symbols = [];
      if (prevNonQ != null) symbols.push(prevNonQ);
      if (lastNonQ != null) symbols.push(lastNonQ);
      while (symbols.length < 2) {
        symbols.push('*');
      }
      const badgePm = pmCount + 1;
      const badgeCountVal = badgePm + qCount;
      const leftCount = String(badgeCountVal);
      const rightCount = badgePm;
      let nextCol;
      if (isFullPath) {
        nextCol = path[rows % path.length];
      } else {
        const lastPathCol = path[path.length - 1];
        nextCol = lastPathCol;
        for (let step = 1; step <= 10; step++) {
          const candidate = (lastPathCol + step) % 10;
          if (!(pathMask & (1 << candidate))) {
            nextCol = candidate;
            break;
          }
        }
      }
      const nextColDigit = columnLabel(nextCol);
      const merged = String(nextColDigit) + String(tabValue);
      const maybeBracketed = isEnhanced ? `[${merged}]` : merged;
      const s0 = symbols[0];
      const s1 = symbols[1];
      const trackCols = cols.concat([nextCol]);
      row[startCol] = {
        displaySegments: {
          leftCount: leftCount,
          sym0: s0,
          sym0Class: SymbolColorClass[s0] || '',
          middle: maybeBracketed,
          sym1: s1,
          sym1Class: SymbolColorClass[s1] || '',
          rightCount: rightCount,
        },
        fullSymbolsLen: fullSymbolsLen,
        isEffective: true,
        leftVal: badgeCountVal,
        rightVal: rightCount,
        _trackCols: trackCols,
        _colorSeq: colorSeq,
      };
    }
    return row;
  } catch {
    return [];
  }
}
export function buildFlatFromShowNumberList(showNumberList) {
  if (!Array.isArray(showNumberList) || showNumberList.length === 0) {
    return { flat: new Uint8Array(0), totalRows: 0 };
  }
  const totalRows = showNumberList.length;
  const flat = new Uint8Array(10 * totalRows);
  for (let c = 0; c < 10; c++) {
    const base = c * totalRows;
    for (let i = 0; i < totalRows; i++) {
      const sourceRow = totalRows - 1 - i;
      const rowArr = showNumberList[sourceRow];
      const val = rowArr != null && rowArr[c] !== undefined ? rowArr[c] : null;
      flat[base + i] = val == null ? EMPTY : val;
    }
  }
  return { flat, totalRows };
}
export function computeBestResult(env, madeKey, flatInput) {
  try {
    const info = MadeKeyInfo[madeKey];
    if (!info) {
      return Array(10).fill('-');
    }
    let flat, totalRows;
    if (Array.isArray(flatInput)) {
      totalRows = flatInput.length ? flatInput[0].length : 0;
      if (totalRows < 2) return Array(10).fill('-');
      flat = buildFlatRows(flatInput, totalRows);
    } else {
      flat = flatInput.flat;
      totalRows = flatInput.totalRows;
      if (totalRows < 2) return Array(10).fill('-');
    }
    const colBases = computeColBases(totalRows);
    const colorTable = [];
    for (let v = 0; v <= 9; v++) {
      colorTable[v] = SIGN_CODE[compareSign(env.consts, env.compareCache, v, info.value, info.isEnhanced)];
    }
    const colColor = buildColorGrid(flat, totalRows, totalRows, colorTable);
    const ring = new Array(PATTERN_LENGTH + 1);
    const bestResults = Array(10).fill(null);
    const bestCounts = Array(10).fill(0);
    const saturated = Array(10).fill(false);
    let remaining = 10;
    for (let startRow = 0; startRow <= totalRows - 2; startRow++) {
      if (remaining === 0) break;
      const rows = totalRows - startRow;
      const currentResult = computeRowForMade(
        env, madeKey, startRow, flat, totalRows, totalRows, saturated, colorTable, ring, colBases, colColor
      );
      for (let col = 0; col < 10; col++) {
        if (saturated[col]) continue;
        const currentValue = currentResult[col];
        if (
          currentValue &&
          currentValue !== '-' &&
          typeof currentValue === 'object' &&
          currentValue.isEffective
        ) {
          const currentCount = currentValue.fullSymbolsLen;
          if (currentCount > bestCounts[col]) {
            bestResults[col] = currentValue;
            bestCounts[col] = currentCount;
          }
          if (currentCount === rows) {
            saturated[col] = true;
            remaining--;
          }
        }
      }
    }
    return bestResults.map((result) => {
      if (!result) return '-';
      return {
        displaySegments: result.displaySegments,
        fullSymbolsLen: result.fullSymbolsLen,
        formattedColumnTrack: formatColumnTrack(result._trackCols, result._colorSeq, columnLabel),
        isEffective: result.isEffective,
        leftVal: result.leftVal,
        rightVal: result.rightVal,
      };
    });
  } catch {
    return Array(10).fill('-');
  }
}
