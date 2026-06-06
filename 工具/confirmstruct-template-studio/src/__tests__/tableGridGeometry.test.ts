import { describe, expect, test } from "vitest";
import type { Region } from "../shared/profile";
import type { StudioLine, StudioTextItem } from "../shared/studioDocument";
import {
  detectRowBoundariesFromLines,
  fitRowBoundariesToRegion,
  groupItemsByRowBoundaries,
  insertRowBoundary,
  insertRowBoundaryAt,
  moveRowBoundary,
  normalizeHeaderRows,
  removeRowBoundary
} from "../shared/tableGridGeometry";

const region: Region = {
  page: 1,
  x: 40,
  y: 100,
  width: 360,
  height: 90
};

describe("table grid geometry", () => {
  test("detects horizontal row boundaries from real table lines inside a region", () => {
    const lines: StudioLine[] = [
      { orientation: "horizontal", x1: 42, y1: 100.2, x2: 398, y2: 100.2 },
      { orientation: "horizontal", x1: 42, y1: 130, x2: 398, y2: 130 },
      { orientation: "horizontal", x1: 42, y1: 130.4, x2: 398, y2: 130.4 },
      { orientation: "horizontal", x1: 42, y1: 160, x2: 398, y2: 160 },
      { orientation: "horizontal", x1: 42, y1: 190, x2: 398, y2: 190 },
      { orientation: "horizontal", x1: 450, y1: 145, x2: 520, y2: 145 },
      { orientation: "vertical", x1: 40, y1: 100, x2: 40, y2: 190 }
    ];

    expect(detectRowBoundariesFromLines(lines, region)).toEqual([100.2, 130, 160, 190]);
  });

  test("groups text items by physical row intervals", () => {
    const items: StudioTextItem[] = [
      { text: "表头", x: 80, y: 108, width: 40, height: 10 },
      { text: "账户A", x: 80, y: 138, width: 40, height: 10 },
      { text: "CNY", x: 240, y: 138, width: 30, height: 10 },
      { text: "账户B", x: 80, y: 168, width: 40, height: 10 },
      { text: "USD", x: 240, y: 168, width: 30, height: 10 }
    ];

    const rows = groupItemsByRowBoundaries(items, [100, 130, 160, 190], 1);

    expect(rows.map((row) => row.map((item) => item.text))).toEqual([
      ["账户A", "CNY"],
      ["账户B", "USD"]
    ]);
  });

  test("moves an internal row boundary and keeps adjacent rows usable", () => {
    expect(moveRowBoundary([100, 130, 160, 190], 2, 145, 12)).toEqual([100, 130, 145, 190]);
    expect(moveRowBoundary([100, 130, 160, 190], 2, 135, 12)).toEqual([100, 130, 142, 190]);
  });

  test("inserts a manual row boundary into the largest usable interval", () => {
    expect(insertRowBoundary([], region, 12)).toEqual([100, 145, 190]);
    expect(insertRowBoundary([100, 145, 190], region, 12)).toEqual([100, 122.5, 145, 190]);
    expect(insertRowBoundary([100, 110, 190], region, 12)).toEqual([100, 110, 150, 190]);
  });

  test("inserts a manual row boundary at the clicked y position", () => {
    expect(insertRowBoundaryAt([], region, 132, 12)).toEqual([100, 132, 190]);
    expect(insertRowBoundaryAt([100, 132, 190], region, 160, 12)).toEqual([100, 132, 160, 190]);
    expect(insertRowBoundaryAt([100, 132, 190], region, 138, 12)).toEqual([100, 132, 190]);
    expect(insertRowBoundaryAt([], region, 106, 12)).toEqual([100, 190]);
  });

  test("removes only internal manual row boundaries", () => {
    expect(removeRowBoundary([100, 122.5, 145, 190], 2)).toEqual([100, 122.5, 190]);
    expect(removeRowBoundary([100, 122.5, 145, 190], 0)).toEqual([100, 122.5, 145, 190]);
    expect(removeRowBoundary([100, 190], 1)).toEqual([100, 190]);
  });

  test("rescales persisted row boundaries when region height changes", () => {
    expect(fitRowBoundariesToRegion([100, 130, 160, 190], region, {
      ...region,
      y: 120,
      height: 180
    })).toEqual([120, 180, 240, 300]);
  });

  test("normalizes header row count for production row extraction", () => {
    expect(normalizeHeaderRows(-2, [100, 130, 160])).toBe(0);
    expect(normalizeHeaderRows(1.8, [100, 130, 160])).toBe(1);
    expect(normalizeHeaderRows(8, [100, 130, 160])).toBe(1);
    expect(normalizeHeaderRows(7, [])).toBe(5);
  });
});
