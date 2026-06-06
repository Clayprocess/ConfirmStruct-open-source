export interface PdfOperatorList {
  fnArray: number[];
  argsArray: unknown[];
}

export interface PdfOperatorIds {
  save: number;
  restore: number;
  transform: number;
  moveTo: number;
  lineTo: number;
  rectangle: number;
  stroke: number;
  closeStroke: number;
  fillStroke: number;
  constructPath: number;
}

export interface RawPdfLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

type Matrix = [number, number, number, number, number, number];

export function extractRawLinesFromPdfOperatorList(operatorList: PdfOperatorList, ops: PdfOperatorIds): RawPdfLine[] {
  const lines: RawPdfLine[] = [];
  let pendingLines: RawPdfLine[] = [];
  let currentTransform: Matrix = [1, 0, 0, 1, 0, 0];
  const transformStack: Matrix[] = [];

  for (let index = 0; index < operatorList.fnArray.length; index++) {
    const fn = operatorList.fnArray[index];
    const rawArgs = operatorList.argsArray[index];
    const args = Array.isArray(rawArgs) ? rawArgs : [];
    if (fn === ops.save) {
      transformStack.push(currentTransform.slice() as Matrix);
      continue;
    }
    if (fn === ops.restore) {
      currentTransform = transformStack.pop() || [1, 0, 0, 1, 0, 0];
      continue;
    }
    if (fn === ops.transform && args.length >= 6) {
      currentTransform = multiplyMatrix(currentTransform, args.slice(0, 6).map(Number) as Matrix);
      continue;
    }
    if (fn === ops.constructPath) {
      const pathLines = extractPathLines(args, ops, currentTransform);
      if (isStrokePaintOp(args[0], ops)) lines.push(...pathLines);
      else pendingLines.push(...pathLines);
      continue;
    }
    if (fn === ops.stroke || fn === ops.closeStroke || fn === ops.fillStroke) {
      lines.push(...pendingLines);
      pendingLines = [];
    }
  }

  return lines;
}

function extractPathLines(args: unknown[], ops: PdfOperatorIds, matrix: Matrix): RawPdfLine[] {
  const compactPathValues = getCompactPathValues(args[1]);
  if (typeof args[0] === "number" && compactPathValues) {
    return extractCompactPathLines(compactPathValues, matrix);
  }

  const pathOps = args[0] as number[] | undefined;
  const coords = args[1] as number[] | undefined;
  if (!Array.isArray(pathOps) || !Array.isArray(coords)) return [];

  const lines: RawPdfLine[] = [];
  let coordIndex = 0;
  let currentPoint: [number, number] | null = null;

  for (const pathOp of pathOps) {
    if (pathOp === ops.moveTo) {
      currentPoint = [Number(coords[coordIndex++]), Number(coords[coordIndex++])];
      continue;
    }
    if (pathOp === ops.lineTo) {
      const nextPoint: [number, number] = [Number(coords[coordIndex++]), Number(coords[coordIndex++])];
      if (currentPoint) lines.push(toLine(currentPoint, nextPoint, matrix));
      currentPoint = nextPoint;
      continue;
    }
    if (pathOp === ops.rectangle) {
      const x = Number(coords[coordIndex++]);
      const y = Number(coords[coordIndex++]);
      const width = Number(coords[coordIndex++]);
      const height = Number(coords[coordIndex++]);
      const p1: [number, number] = [x, y];
      const p2: [number, number] = [x + width, y];
      const p3: [number, number] = [x + width, y + height];
      const p4: [number, number] = [x, y + height];
      lines.push(toLine(p1, p2, matrix), toLine(p2, p3, matrix), toLine(p3, p4, matrix), toLine(p4, p1, matrix));
      currentPoint = p1;
    }
  }

  return lines;
}

function extractCompactPathLines(values: number[], matrix: Matrix): RawPdfLine[] {
  const lines: RawPdfLine[] = [];
  let index = 0;
  let currentPoint: [number, number] | null = null;

  while (index < values.length) {
    const pathOp = values[index++];
    if (pathOp === 0) {
      currentPoint = [Number(values[index++]), Number(values[index++])];
      continue;
    }
    if (pathOp === 1) {
      const nextPoint: [number, number] = [Number(values[index++]), Number(values[index++])];
      if (currentPoint) lines.push(toLine(currentPoint, nextPoint, matrix));
      currentPoint = nextPoint;
      continue;
    }
    break;
  }

  return lines;
}

function getCompactPathValues(value: unknown): number[] | null {
  if (Array.isArray(value) && value.length === 1 && isNumberList(value[0])) {
    return Array.from(value[0]);
  }
  if (isNumberList(value)) {
    const values = Array.from(value);
    return values.every((item) => typeof item === "number") ? values : null;
  }
  return null;
}

function toLine(start: [number, number], end: [number, number], matrix: Matrix): RawPdfLine {
  const [x1, y1] = applyMatrix(start, matrix);
  const [x2, y2] = applyMatrix(end, matrix);
  return { x1, y1, x2, y2 };
}

function isStrokePaintOp(value: unknown, ops: PdfOperatorIds): boolean {
  return value === ops.stroke || value === ops.closeStroke || value === ops.fillStroke;
}

function isNumberList(value: unknown): value is ArrayLike<number> {
  return Array.isArray(value) || ArrayBuffer.isView(value);
}

function applyMatrix(point: [number, number], matrix: Matrix): [number, number] {
  const [a, b, c, d, e, f] = matrix;
  const [x, y] = point;
  return [a * x + c * y + e, b * x + d * y + f];
}

function multiplyMatrix(left: Matrix, right: Matrix): Matrix {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5]
  ];
}
