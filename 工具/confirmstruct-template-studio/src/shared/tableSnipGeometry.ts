import type { ProfileColumnRule, Region } from "./profile.js";
import type { StudioLine } from "./studioDocument.js";

export function getColumnBoundaries(rules: ProfileColumnRule[], region: Region): number[] {
  const left = region.x;
  const right = region.x + region.width;
  if (!rules.length) return [left, right];

  const boundaries = [left];
  for (let index = 0; index < rules.length - 1; index++) {
    const candidate = finiteOr(rules[index].xEnd, rules[index + 1].xStart, left);
    boundaries.push(clamp(candidate, left, right));
  }
  boundaries.push(right);
  return ensureAscending(boundaries, left, right);
}

export function moveColumnBoundary(
  rules: ProfileColumnRule[],
  region: Region,
  boundaryIndex: number,
  nextX: number,
  minColumnWidth = 12
): ProfileColumnRule[] {
  if (boundaryIndex <= 0 || boundaryIndex >= rules.length) {
    return rules.map((rule) => ({ ...rule }));
  }

  const boundaries = getColumnBoundaries(rules, region);
  const leftLimit = boundaries[boundaryIndex - 1] + minColumnWidth;
  const rightLimit = boundaries[boundaryIndex + 1] - minColumnWidth;
  const clamped = clamp(nextX, leftLimit, rightLimit);
  const nextBoundaries = boundaries.slice();
  nextBoundaries[boundaryIndex] = clamped;

  return rules.map((rule, index) => ({
    ...rule,
    xStart: nextBoundaries[index],
    xEnd: nextBoundaries[index + 1]
  }));
}

export function insertColumnRule(
  rules: ProfileColumnRule[],
  region: Region,
  minColumnWidth = 12
): ProfileColumnRule[] {
  const left = region.x;
  const right = region.x + region.width;
  if (!rules.length) {
    return [{
      sourceName: "源列 1",
      targetName: "",
      xStart: left,
      xEnd: right
    }];
  }

  const boundaries = getColumnBoundaries(rules, region);
  let widestIndex = 0;
  let widestWidth = boundaries[1] - boundaries[0];
  for (let index = 1; index < rules.length; index++) {
    const width = boundaries[index + 1] - boundaries[index];
    if (width > widestWidth) {
      widestIndex = index;
      widestWidth = width;
    }
  }

  if (widestWidth < minColumnWidth * 2) {
    return rules.map((rule) => ({ ...rule }));
  }

  const splitX = boundaries[widestIndex] + widestWidth / 2;
  const nextRules = rules.map((rule) => ({ ...rule }));
  nextRules[widestIndex] = {
    ...nextRules[widestIndex],
    xStart: boundaries[widestIndex],
    xEnd: splitX
  };
  nextRules.splice(widestIndex + 1, 0, {
    sourceName: `源列 ${rules.length + 1}`,
    targetName: "",
    xStart: splitX,
    xEnd: boundaries[widestIndex + 1]
  });

  return nextRules;
}

export function insertColumnRuleAt(
  rules: ProfileColumnRule[],
  region: Region,
  x: number,
  minColumnWidth = 12
): ProfileColumnRule[] {
  if (!rules.length) return insertColumnRule(rules, region, minColumnWidth);
  if (!Number.isFinite(x)) return rules.map((rule) => ({ ...rule }));

  const boundaries = getColumnBoundaries(rules, region);
  const splitIndex = rules.findIndex((_, index) => {
    const left = boundaries[index];
    const right = boundaries[index + 1];
    return x > left + minColumnWidth && x < right - minColumnWidth;
  });
  if (splitIndex < 0) return rules.map((rule) => ({ ...rule }));

  const nextRules = rules.map((rule) => ({ ...rule }));
  nextRules[splitIndex] = {
    ...nextRules[splitIndex],
    xStart: boundaries[splitIndex],
    xEnd: x
  };
  nextRules.splice(splitIndex + 1, 0, {
    sourceName: `源列 ${rules.length + 1}`,
    targetName: "",
    xStart: x,
    xEnd: boundaries[splitIndex + 1]
  });
  return nextRules;
}

export function detectColumnRulesFromLines(
  lines: StudioLine[],
  region: Region,
  targetNames: string[] = [],
  minColumnWidth = 8
): ProfileColumnRule[] {
  const left = region.x;
  const right = region.x + region.width;
  const top = region.y;
  const bottom = region.y + region.height;
  const minOverlap = Math.max(24, region.height * 0.45);
  const candidates = lines
    .filter((line) => line.orientation === "vertical")
    .map((line) => {
      const x = (line.x1 + line.x2) / 2;
      const overlap = Math.max(0, Math.min(Math.max(line.y1, line.y2), bottom) - Math.max(Math.min(line.y1, line.y2), top));
      return { x: clamp(x, left, right), overlap };
    })
    .filter((line) => line.x >= left - 2 && line.x <= right + 2 && line.overlap >= minOverlap)
    .sort((a, b) => a.x - b.x)
    .map((line) => line.x);
  const boundaries = normalizeDetectedBoundaries([left, ...mergeNearbyNumbers(candidates, 1.5), right], left, right, minColumnWidth);

  if (boundaries.length < 2) return [];
  return boundaries.slice(0, -1).map((boundary, index) => {
    const targetName = targetNames[index] || "";
    return {
      sourceName: targetName || `源列 ${index + 1}`,
      targetName,
      xStart: boundary,
      xEnd: boundaries[index + 1]
    };
  });
}

export function removeColumnRule(
  rules: ProfileColumnRule[],
  region: Region,
  removeIndex: number
): ProfileColumnRule[] {
  if (rules.length <= 1 || removeIndex < 0 || removeIndex >= rules.length) {
    return rules.map((rule) => ({ ...rule }));
  }

  const boundaries = getColumnBoundaries(rules, region);
  const boundaryToRemove = removeIndex === 0 ? 1 : removeIndex;
  const nextBoundaries = boundaries.filter((_, index) => index !== boundaryToRemove);
  const remainingRules = rules
    .filter((_, index) => index !== removeIndex)
    .map((rule) => ({ ...rule }));

  return remainingRules.map((rule, index) => ({
    ...rule,
    xStart: nextBoundaries[index],
    xEnd: nextBoundaries[index + 1]
  }));
}

export function fitColumnRulesToRegion(
  rules: ProfileColumnRule[],
  fromRegion: Region,
  toRegion: Region
): ProfileColumnRule[] {
  if (!rules.length) return [];
  if (!fromRegion.width || !toRegion.width) {
    return rules.map((rule) => ({ ...rule }));
  }

  return rules.map((rule) => ({
    ...rule,
    xStart: mapX(rule.xStart, fromRegion, toRegion),
    xEnd: mapX(rule.xEnd, fromRegion, toRegion)
  }));
}

function finiteOr(primary: number, fallback: number, defaultValue: number): number {
  if (Number.isFinite(primary)) return primary;
  if (Number.isFinite(fallback)) return fallback;
  return defaultValue;
}

function ensureAscending(boundaries: number[], left: number, right: number): number[] {
  const ordered = boundaries.slice();
  ordered[0] = left;
  ordered[ordered.length - 1] = right;
  for (let index = 1; index < ordered.length - 1; index++) {
    const min = ordered[index - 1];
    ordered[index] = clamp(ordered[index], min, right);
  }
  return ordered;
}

function normalizeDetectedBoundaries(values: number[], left: number, right: number, minColumnWidth: number): number[] {
  const ordered = mergeNearbyNumbers(
    values
      .filter((value) => Number.isFinite(value))
      .map((value) => clamp(value, left, right))
      .sort((a, b) => a - b),
    1.5
  );
  const boundaries = [left];
  for (const value of ordered) {
    const previous = boundaries[boundaries.length - 1];
    if (value - previous >= minColumnWidth && right - value >= minColumnWidth) {
      boundaries.push(value);
    }
  }
  const last = boundaries[boundaries.length - 1];
  if (right - last >= minColumnWidth) {
    boundaries.push(right);
  } else {
    boundaries[boundaries.length - 1] = right;
  }
  return boundaries;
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

function mapX(value: number, fromRegion: Region, toRegion: Region): number {
  const ratio = (value - fromRegion.x) / fromRegion.width;
  return toRegion.x + ratio * toRegion.width;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}
