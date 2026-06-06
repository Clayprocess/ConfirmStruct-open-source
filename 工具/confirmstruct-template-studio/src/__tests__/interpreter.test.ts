import { describe, expect, test } from "vitest";
import { createDefaultProfile } from "../shared/profile";
import { interpretProfile } from "../shared/profileInterpreter";
import type { StudioDocument } from "../shared/studioDocument";

const documentFixture: StudioDocument = {
  fileName: "unknown-bank.pdf",
  pages: [
    {
      pageNumber: 1,
      width: 600,
      height: 800,
      textItems: [
        { text: "银行存款", x: 20, y: 40, width: 80, height: 12 },
        { text: "账户A", x: 80, y: 120, width: 48, height: 12 },
        { text: "62220001", x: 180, y: 120, width: 80, height: 12 },
        { text: "CNY", x: 320, y: 120, width: 32, height: 12 },
        { text: "其他说明内容", x: 80, y: 320, width: 120, height: 12 }
      ],
      lines: []
    }
  ]
};

describe("profile interpreter", () => {
  test("extracts fixed coordinate columns into standard section columns", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      extractionMode: "coordinate-columns",
      region: { page: 1, x: 40, y: 100, width: 360, height: 60 },
      columnRules: {
        columns: [
          { sourceName: "账户名称", targetName: "账户名称", xStart: 40, xEnd: 150 },
          { sourceName: "银行账号", targetName: "银行账号", xStart: 150, xEnd: 300 },
          { sourceName: "币种", targetName: "币种", xStart: 300, xEnd: 380 }
        ]
      }
    };

    const result = interpretProfile(documentFixture, profile);

    expect(result.sections.s1?.table.columns).toEqual(expect.arrayContaining(["账户名称", "银行账号", "币种"]));
    expect(result.sections.s1?.table.rows[0]).toEqual(expect.arrayContaining(["账户A", "62220001", "CNY"]));
  });

  test("extracts text blocks for narrative sections", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    const sectionIndex = profile.sections.findIndex((section) => section.sectionId === "s14");
    profile.sections[sectionIndex] = {
      ...profile.sections[sectionIndex],
      enabled: true,
      extractionMode: "text-block",
      region: { page: 1, x: 40, y: 300, width: 260, height: 60 }
    };

    const result = interpretProfile(documentFixture, profile);

    expect(result.sections.s14?.table.columns).toEqual(["内容"]);
    expect(result.sections.s14?.table.rows).toEqual([["其他说明内容"]]);
  });

  test("applies header and footer page filters before extracting section text", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    profile.pageFilters.headerCutoffYPt = 80;
    profile.pageFilters.footerCutoffYPt = 80;
    const documentWithHeaderFooter: StudioDocument = {
      fileName: "header-footer-bank.pdf",
      pages: [
        {
          pageNumber: 1,
          width: 600,
          height: 800,
          textItems: [
            { text: "银行页眉", x: 80, y: 30, width: 80, height: 12 },
            { text: "正文内容", x: 80, y: 320, width: 80, height: 12 },
            { text: "页脚编号", x: 80, y: 760, width: 80, height: 12 }
          ],
          lines: []
        }
      ]
    };
    const sectionIndex = profile.sections.findIndex((section) => section.sectionId === "s14");
    profile.sections[sectionIndex] = {
      ...profile.sections[sectionIndex],
      enabled: true,
      extractionMode: "text-block",
      region: { page: 1, x: 40, y: 0, width: 300, height: 800 }
    };

    const result = interpretProfile(documentWithHeaderFooter, profile);

    expect(result.firstPageText).toBe("正文内容");
    expect(result.sections.s14?.table.rows).toEqual([["正文内容"]]);
  });

  test("stops section extraction at configured page end markers", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    profile.pageFilters.endMarkers = ["以下无正文"];
    const documentWithEndMarker: StudioDocument = {
      fileName: "end-marker-bank.pdf",
      pages: [
        {
          pageNumber: 1,
          width: 600,
          height: 800,
          textItems: [
            { text: "有效说明", x: 80, y: 300, width: 80, height: 12 },
            { text: "以下无正文", x: 80, y: 330, width: 96, height: 12 },
            { text: "签章脚注", x: 80, y: 360, width: 80, height: 12 }
          ],
          lines: []
        }
      ]
    };
    const sectionIndex = profile.sections.findIndex((section) => section.sectionId === "s14");
    profile.sections[sectionIndex] = {
      ...profile.sections[sectionIndex],
      enabled: true,
      extractionMode: "text-block",
      region: { page: 1, x: 40, y: 260, width: 300, height: 140 }
    };

    const result = interpretProfile(documentWithEndMarker, profile);

    expect(result.documentText).toBe("有效说明");
    expect(result.sections.s14?.table.rows).toEqual([["有效说明"]]);
  });

  test("uses real horizontal table lines to determine row boundaries", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    const documentWithLines: StudioDocument = {
      fileName: "grid-bank.pdf",
      pages: [
        {
          pageNumber: 1,
          width: 600,
          height: 800,
          textItems: [
            { text: "表头", x: 80, y: 108, width: 40, height: 10 },
            { text: "账户A", x: 80, y: 138, width: 48, height: 10 },
            { text: "62220001", x: 180, y: 138, width: 80, height: 10 },
            { text: "账户B", x: 80, y: 168, width: 48, height: 10 },
            { text: "62220002", x: 180, y: 168, width: 80, height: 10 }
          ],
          lines: [
            { orientation: "horizontal", x1: 40, y1: 100, x2: 400, y2: 100 },
            { orientation: "horizontal", x1: 40, y1: 130, x2: 400, y2: 130 },
            { orientation: "horizontal", x1: 40, y1: 160, x2: 400, y2: 160 },
            { orientation: "horizontal", x1: 40, y1: 190, x2: 400, y2: 190 }
          ]
        }
      ]
    };
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      extractionMode: "grid-lines",
      region: { page: 1, x: 40, y: 100, width: 360, height: 90 },
      columnRules: {
        columns: [
          { sourceName: "账户名称", targetName: "账户名称", xStart: 40, xEnd: 150 },
          { sourceName: "银行账号", targetName: "银行账号", xStart: 150, xEnd: 300 }
        ]
      },
      rowRules: {
        ...profile.sections[0].rowRules,
        headerRows: 1
      }
    };

    const result = interpretProfile(documentWithLines, profile);

    expect(result.sections.s1?.debug).toContain("rows=grid-lines");
    expect(result.sections.s1?.table.rows.map((row) => [row[0], row[1]])).toEqual([
      ["账户A", "62220001"],
      ["账户B", "62220002"]
    ]);
  });

  test("uses detected row boundaries for coordinate column sections", () => {
    const profile = createDefaultProfile({ profileName: "未知银行模板", bankName: "未知银行" });
    const documentWithLines: StudioDocument = {
      fileName: "coordinate-bank.pdf",
      pages: [
        {
          pageNumber: 1,
          width: 600,
          height: 800,
          textItems: [
            { text: "表头", x: 80, y: 108, width: 40, height: 10 },
            { text: "账户A", x: 80, y: 138, width: 48, height: 10 },
            { text: "62220001", x: 180, y: 138, width: 80, height: 10 }
          ],
          lines: [
            { orientation: "horizontal", x1: 40, y1: 100, x2: 400, y2: 100 },
            { orientation: "horizontal", x1: 40, y1: 130, x2: 400, y2: 130 },
            { orientation: "horizontal", x1: 40, y1: 160, x2: 400, y2: 160 }
          ]
        }
      ]
    };
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      extractionMode: "coordinate-columns",
      region: { page: 1, x: 40, y: 100, width: 360, height: 60 },
      outputColumns: ["账户名称", "银行账号"],
      columnRules: {
        columns: [
          { sourceName: "账户名称", targetName: "账户名称", xStart: 40, xEnd: 150 },
          { sourceName: "银行账号", targetName: "银行账号", xStart: 150, xEnd: 300 }
        ]
      },
      rowRules: {
        ...profile.sections[0].rowRules,
        headerRows: 1
      }
    };

    const result = interpretProfile(documentWithLines, profile);

    expect(result.sections.s1?.debug).toContain("rows=grid-lines");
    expect(result.sections.s1?.table.rows).toEqual([
      ["账户A", "62220001"]
    ]);
  });
});
