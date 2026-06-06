import { describe, expect, test } from "vitest";
import type { ProfileColumnRule, Region } from "../shared/profile";
import type { StudioLine } from "../shared/studioDocument";
import {
  detectColumnRulesFromLines,
  fitColumnRulesToRegion,
  getColumnBoundaries,
  insertColumnRule,
  insertColumnRuleAt,
  moveColumnBoundary,
  removeColumnRule
} from "../shared/tableSnipGeometry";

const region: Region = {
  page: 1,
  x: 40,
  y: 80,
  width: 300,
  height: 120
};

const rules: ProfileColumnRule[] = [
  { sourceName: "A", targetName: "A", xStart: 40, xEnd: 140 },
  { sourceName: "B", targetName: "B", xStart: 140, xEnd: 240 },
  { sourceName: "C", targetName: "C", xStart: 240, xEnd: 340 }
];

describe("table snip geometry", () => {
  test("reports ordered boundaries for contiguous column rules", () => {
    expect(getColumnBoundaries(rules, region)).toEqual([40, 140, 240, 340]);
  });

  test("moves an internal boundary and only changes adjacent rules", () => {
    const moved = moveColumnBoundary(rules, region, 1, 180);

    expect(moved[0]).toMatchObject({ xStart: 40, xEnd: 180 });
    expect(moved[1]).toMatchObject({ xStart: 180, xEnd: 240 });
    expect(moved[2]).toEqual(rules[2]);
  });

  test("clamps a moved boundary to keep adjacent columns usable", () => {
    const moved = moveColumnBoundary(rules, region, 1, 235, 24);

    expect(moved[0].xEnd).toBe(216);
    expect(moved[1].xStart).toBe(216);
    expect(moved[1].xEnd).toBe(240);
  });

  test("does not move fixed outer boundaries", () => {
    expect(moveColumnBoundary(rules, region, 0, 70)).toEqual(rules);
    expect(moveColumnBoundary(rules, region, 3, 300)).toEqual(rules);
  });

  test("rescales column rules when the selected table region is resized", () => {
    const resized = fitColumnRulesToRegion(rules, region, {
      ...region,
      x: 70,
      width: 150
    });

    expect(resized.map((rule) => [rule.xStart, rule.xEnd])).toEqual([
      [70, 120],
      [120, 170],
      [170, 220]
    ]);
  });

  test("inserts an unmapped source column by splitting the widest column", () => {
    const unevenRules: ProfileColumnRule[] = [
      { sourceName: "A", targetName: "账户名称", xStart: 40, xEnd: 220 },
      { sourceName: "B", targetName: "银行账号", xStart: 220, xEnd: 280 },
      { sourceName: "C", targetName: "币种", xStart: 280, xEnd: 340 }
    ];

    const inserted = insertColumnRule(unevenRules, region);

    expect(inserted).toHaveLength(4);
    expect(inserted.map((rule) => [rule.xStart, rule.xEnd])).toEqual([
      [40, 130],
      [130, 220],
      [220, 280],
      [280, 340]
    ]);
    expect(inserted[0]).toMatchObject({ sourceName: "A", targetName: "账户名称" });
    expect(inserted[1]).toMatchObject({ sourceName: "源列 4", targetName: "" });
  });

  test("inserts the first source column across the selected region", () => {
    const inserted = insertColumnRule([], region);

    expect(inserted).toEqual([
      { sourceName: "源列 1", targetName: "", xStart: 40, xEnd: 340 }
    ]);
  });

  test("inserts an unmapped source column at the clicked x position", () => {
    const inserted = insertColumnRuleAt(rules, region, 190, 12);

    expect(inserted).toHaveLength(4);
    expect(inserted.map((rule) => [rule.sourceName, rule.targetName, rule.xStart, rule.xEnd])).toEqual([
      ["A", "A", 40, 140],
      ["B", "B", 140, 190],
      ["源列 4", "", 190, 240],
      ["C", "C", 240, 340]
    ]);
    expect(insertColumnRuleAt(rules, region, 145, 12)).toEqual(rules);
    expect(insertColumnRuleAt(rules, region, 20, 12)).toEqual(rules);
  });

  test("detects source columns from real vertical PDF table lines", () => {
    const lines: StudioLine[] = [
      { orientation: "vertical", x1: 40, y1: 80, x2: 40, y2: 200 },
      { orientation: "vertical", x1: 140, y1: 80, x2: 140, y2: 200 },
      { orientation: "vertical", x1: 240, y1: 80, x2: 240, y2: 200 },
      { orientation: "vertical", x1: 340, y1: 80, x2: 340, y2: 200 },
      { orientation: "horizontal", x1: 40, y1: 80, x2: 340, y2: 80 },
      { orientation: "vertical", x1: 370, y1: 80, x2: 370, y2: 120 }
    ];

    const detected = detectColumnRulesFromLines(lines, region, ["账户名称", "银行账号", "币种"]);

    expect(detected.map((rule) => [rule.sourceName, rule.targetName, rule.xStart, rule.xEnd])).toEqual([
      ["账户名称", "账户名称", 40, 140],
      ["银行账号", "银行账号", 140, 240],
      ["币种", "币种", 240, 340]
    ]);
  });

  test("keeps extra detected source columns unmapped", () => {
    const lines: StudioLine[] = [
      { orientation: "vertical", x1: 40, y1: 80, x2: 40, y2: 200 },
      { orientation: "vertical", x1: 100, y1: 80, x2: 100, y2: 200 },
      { orientation: "vertical", x1: 180, y1: 80, x2: 180, y2: 200 },
      { orientation: "vertical", x1: 260, y1: 80, x2: 260, y2: 200 },
      { orientation: "vertical", x1: 340, y1: 80, x2: 340, y2: 200 }
    ];

    const detected = detectColumnRulesFromLines(lines, region, ["账户名称", "银行账号"]);

    expect(detected.map((rule) => [rule.sourceName, rule.targetName, rule.xStart, rule.xEnd])).toEqual([
      ["账户名称", "账户名称", 40, 100],
      ["银行账号", "银行账号", 100, 180],
      ["源列 3", "", 180, 260],
      ["源列 4", "", 260, 340]
    ]);
  });

  test("removes a source column and keeps the remaining columns contiguous", () => {
    const removed = removeColumnRule(rules, region, 1);

    expect(removed).toHaveLength(2);
    expect(removed.map((rule) => [rule.sourceName, rule.xStart, rule.xEnd])).toEqual([
      ["A", 40, 240],
      ["C", 240, 340]
    ]);
  });

  test("does not remove the final source column", () => {
    const singleColumn: ProfileColumnRule[] = [
      { sourceName: "A", targetName: "账户名称", xStart: 40, xEnd: 340 }
    ];

    expect(removeColumnRule(singleColumn, region, 0)).toEqual(singleColumn);
  });
});
