import type { Region } from "./profile.js";

export type ResizeHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

export interface PageSize {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export function moveRegion(region: Region, delta: Point, pageSize: PageSize): Region {
  return {
    ...region,
    x: clamp(region.x + delta.x, 0, Math.max(0, pageSize.width - region.width)),
    y: clamp(region.y + delta.y, 0, Math.max(0, pageSize.height - region.height))
  };
}

export function resizeRegion(
  region: Region,
  handle: ResizeHandle,
  point: Point,
  pageSize: PageSize,
  minSize = 16
): Region {
  let left = region.x;
  let top = region.y;
  let right = region.x + region.width;
  let bottom = region.y + region.height;

  if (handle.includes("w")) left = clamp(point.x, 0, right - minSize);
  if (handle.includes("e")) right = clamp(point.x, left + minSize, pageSize.width);
  if (handle.includes("n")) top = clamp(point.y, 0, bottom - minSize);
  if (handle.includes("s")) bottom = clamp(point.y, top + minSize, pageSize.height);

  return {
    ...region,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top
  };
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}
