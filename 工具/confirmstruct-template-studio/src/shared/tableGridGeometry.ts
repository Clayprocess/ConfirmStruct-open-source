import type { Region } from "./profile.js";
import type { StudioLine, StudioTextItem } from "./studioDocument.js";

export function detectRowBoundariesFromLines(lines: StudioLine[], region: Region): number[] {
  const minOverlap = Math.max(24, region.width * 0.45);
  const top = region.y;
  const bottom = region.y + region.height;
  const left = region.x;
  const right = region.x + region.width;

  const candidates = lines
    .filter((line) => line.orientation === "horizontal")
    .map((line) => ({
      y: (line.y1 + line.y2) / 2,
      overlap: Math.max(0, Math.min(Math.max(line.x1, line.x2), right) - Math.max(Math.min(line.x1, line.x2), left))
    }))
    .filter((line) => line.y >= top - 2 && line.y <= bottom + 2 && line.overlap >= minOverlap)
    .sort((a, b) => a.y - b.y)
    .map((line) => line.y);

  return mergeNearbyNumbers(candidates, 1.5);
}

export function groupItemsByRowBoundaries(
  items: StudioTextItem[],
  rowBoundaries: number[],
  headerRows = 0
): StudioTextItem[][] {
  if (rowBoundaries.length < 2) return [];
  const rows: StudioTextItem[][] = [];
  const sortedBoundaries = rowBoundaries.slice().sort((a, b) => a - b);
  const normalizedHeaderRows = normalizeHeaderRows(headerRows, sortedBoundaries);

  for (let index = normalizedHeaderRows; index < sortedBoundaries.length - 1; index++) {
    const top = sortedBoundaries[index];
    const bottom = sortedBoundaries[index + 1];
    const row = items
      .filter((item) => {
        const yMid = item.y + item.height / 2;
        return yMid >= top && yMid <= bottom;
      })
      .sort((a, b) => a.x - b.x);
    if (row.length) rows.push(row);
  }

  return rows;
}

export function normalizeHeaderRows(value: number, rowBoundaries: number[] = [], defaultMax = 5): number {
  const numeric = Number.isFinite(value) ? Math.floor(value) : 0;
  const lowerBound = Math.max(0, numeric);
  if (rowBoundaries.length >= 2) {
    return Math.min(lowerBound, Math.max(0, rowBoundaries.length - 2));
  }
  return Math.min(lowerBound, defaultMax);
}

export function moveRowBoundary(rowBoundaries: number[], boundaryIndex: number, nextY: number, minRowHeight = 8): number[] {
  if (boundaryIndex <= 0 || boundaryIndex >= rowBoundaries.length - 1) {
    return rowBoundaries.slice();
  }
  const boundaries = rowBoundaries.slice().sort((a, b) => a - b);
  const topLimit = boundaries[boundaryIndex - 1] + minRowHeight;
  const bottomLimit = boundaries[boundaryIndex + 1] - minRowHeight;
  boundaries[boundaryIndex] = clamp(nextY, topLimit, bottomLimit);
  return boundaries;
}

export function insertRowBoundary(rowBoundaries: number[], region: Region, minRowHeight = 8): number[] {
  const boundaries = normalizeBoundariesForRegion(rowBoundaries, region);
  let insertAfterIndex = -1;
  let largestHeight = 0;

  for (let index = 0; index < boundaries.length - 1; index++) {
    const height = boundaries[index + 1] - boundaries[index];
    if (height >= minRowHeight * 2 && height > largestHeight) {
      largestHeight = height;
      insertAfterIndex = index;
    }
  }

  if (insertAfterIndex < 0) return boundaries;
  const top = boundaries[insertAfterIndex];
  const bottom = boundaries[insertAfterIndex + 1];
  const inserted = top + (bottom - top) / 2;
  return [
    ...boundaries.slice(0, insertAfterIndex + 1),
    inserted,
    ...boundaries.slice(insertAfterIndex + 1)
  ];
}

export function insertRowBoundaryAt(rowBoundaries: number[], region: Region, y: number, minRowHeight = 8): number[] {
  if (!Number.isFinite(y)) return normalizeBoundariesForRegion(rowBoundaries, region);
  const boundaries = normalizeBoundariesForRegion(rowBoundaries, region);
  const insertAfterIndex = boundaries.findIndex((boundary, index) => {
    const next = boundaries[index + 1];
    return next !== undefined && y > boundary + minRowHeight && y < next - minRowHeight;
  });
  if (insertAfterIndex < 0) return boundaries;
  return [
    ...boundaries.slice(0, insertAfterIndex + 1),
    y,
    ...boundaries.slice(insertAfterIndex + 1)
  ];
}

export function removeRowBoundary(rowBoundaries: number[], boundaryIndex: number): number[] {
  const boundaries = rowBoundaries.slice().sort((a, b) => a - b);
  if (boundaryIndex <= 0 || boundaryIndex >= boundaries.length - 1) {
    return boundaries;
  }
  return boundaries.filter((_, index) => index !== boundaryIndex);
}

export function fitRowBoundariesToRegion(rowBoundaries: number[], fromRegion: Region, toRegion: Region): number[] {
  if (!fromRegion.height || !toRegion.height) return rowBoundaries.slice();
  return rowBoundaries.map((value) => {
    const ratio = (value - fromRegion.y) / fromRegion.height;
    return toRegion.y + ratio * toRegion.height;
  });
}

function normalizeBoundariesForRegion(rowBoundaries: number[], region: Region): number[] {
  const top = region.y;
  const bottom = region.y + region.height;
  const inner = rowBoundaries
    .filter((value) => Number.isFinite(value) && value > top && value < bottom)
    .sort((a, b) => a - b);
  return [top, ...inner, bottom];
}

function mergeNearbyNumbers(values: number[], tolerance: number): number[] {
  const merged: number[] = [];
  for (const value of values) {
    const last = merged[merged.length - 1];
    if (last != null && Math.abs(last - value) <= tolerance) {
      merged[merged.length - 1] = last;
    } else {
      merged.push(value);
    }
  }
  return merged;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}
