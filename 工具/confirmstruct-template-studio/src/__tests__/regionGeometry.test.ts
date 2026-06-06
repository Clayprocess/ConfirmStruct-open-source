import { describe, expect, test } from "vitest";
import type { Region } from "../shared/profile";
import { moveRegion, resizeRegion } from "../shared/regionGeometry";

const region: Region = {
  page: 1,
  x: 100,
  y: 120,
  width: 200,
  height: 100
};

const pageSize = {
  width: 500,
  height: 400
};

describe("region geometry", () => {
  test("moves a region and keeps it inside the page", () => {
    expect(moveRegion(region, { x: 50, y: -40 }, pageSize)).toEqual({
      ...region,
      x: 150,
      y: 80
    });

    expect(moveRegion(region, { x: 400, y: 400 }, pageSize)).toEqual({
      ...region,
      x: 300,
      y: 300
    });
  });

  test("resizes from a side handle", () => {
    expect(resizeRegion(region, "e", { x: 360, y: 0 }, pageSize)).toEqual({
      ...region,
      width: 260
    });
  });

  test("resizes from a corner handle", () => {
    expect(resizeRegion(region, "nw", { x: 80, y: 100 }, pageSize)).toEqual({
      ...region,
      x: 80,
      y: 100,
      width: 220,
      height: 120
    });
  });

  test("clamps resize handles to a minimum usable size", () => {
    expect(resizeRegion(region, "w", { x: 295, y: 0 }, pageSize, 30)).toEqual({
      ...region,
      x: 270,
      width: 30
    });
  });
});
