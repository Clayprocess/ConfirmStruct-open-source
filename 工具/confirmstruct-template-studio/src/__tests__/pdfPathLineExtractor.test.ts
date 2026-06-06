import { describe, expect, test } from "vitest";
import { extractRawLinesFromPdfOperatorList } from "../shared/pdfPathLineExtractor";

const ops = {
  save: 10,
  restore: 11,
  transform: 12,
  moveTo: 13,
  lineTo: 14,
  rectangle: 19,
  stroke: 20,
  closeStroke: 21,
  fillStroke: 24,
  constructPath: 91
};

describe("pdf path line extractor", () => {
  test("extracts stroked horizontal and vertical path segments", () => {
    const lines = extractRawLinesFromPdfOperatorList({
      fnArray: [ops.constructPath, ops.stroke],
      argsArray: [
        [[ops.moveTo, ops.lineTo, ops.moveTo, ops.lineTo], [10, 20, 110, 20, 10, 20, 10, 80]],
        []
      ]
    }, ops);

    expect(lines).toEqual([
      { x1: 10, y1: 20, x2: 110, y2: 20 },
      { x1: 10, y1: 20, x2: 10, y2: 80 }
    ]);
  });

  test("expands stroked rectangles into four line segments", () => {
    const lines = extractRawLinesFromPdfOperatorList({
      fnArray: [ops.constructPath, ops.stroke],
      argsArray: [
        [[ops.rectangle], [10, 20, 100, 60]],
        []
      ]
    }, ops);

    expect(lines).toEqual([
      { x1: 10, y1: 20, x2: 110, y2: 20 },
      { x1: 110, y1: 20, x2: 110, y2: 80 },
      { x1: 110, y1: 80, x2: 10, y2: 80 },
      { x1: 10, y1: 80, x2: 10, y2: 20 }
    ]);
  });

  test("applies transform operators before converting path segments", () => {
    const lines = extractRawLinesFromPdfOperatorList({
      fnArray: [ops.save, ops.transform, ops.constructPath, ops.stroke, ops.restore],
      argsArray: [
        [],
        [1, 0, 0, 1, 30, 40],
        [[ops.moveTo, ops.lineTo], [10, 20, 110, 20]],
        [],
        []
      ]
    }, ops);

    expect(lines).toEqual([
      { x1: 40, y1: 60, x2: 140, y2: 60 }
    ]);
  });

  test("supports compact constructPath arrays emitted by PDF.js", () => {
    const lines = extractRawLinesFromPdfOperatorList({
      fnArray: [ops.constructPath],
      argsArray: [
        [ops.stroke, new Float32Array([0, 72, 620, 1, 472, 620]), new Float32Array([72, 620, 472, 620])]
      ]
    }, ops);

    expect(lines).toEqual([
      { x1: 72, y1: 620, x2: 472, y2: 620 }
    ]);
  });

  test("supports nested compact constructPath arrays emitted by generated PDFs", () => {
    const lines = extractRawLinesFromPdfOperatorList({
      fnArray: [ops.constructPath],
      argsArray: [
        [ops.stroke, [new Float32Array([0, 72, 620, 1, 472, 620])], new Float32Array([72, 620, 472, 620])]
      ]
    }, ops);

    expect(lines).toEqual([
      { x1: 72, y1: 620, x2: 472, y2: 620 }
    ]);
  });
});
