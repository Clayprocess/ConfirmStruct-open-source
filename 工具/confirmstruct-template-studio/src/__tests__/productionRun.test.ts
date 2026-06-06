import { describe, expect, test } from "vitest";
import { createDefaultProfile } from "../shared/profile";
import { buildProductionExportSummary, createProductionRunProfile } from "../shared/productionRun";
import type { InterpretationResult } from "../shared/profileInterpreter";

describe("production run summary", () => {
  test("creates a clean one-off production run profile", () => {
    const profile = createProductionRunProfile();

    expect(profile.profileName).toBe("当前整理");
    expect(profile.bankName).toBe("未知银行");
    expect(profile.sections.every((section) => !section.enabled)).toBe(true);
    expect(profile.sections.every((section) => section.region.width === 0 && section.region.height === 0)).toBe(true);
    expect(profile.sections.every((section) => section.rowRules.rowBoundaries?.length === 0)).toBe(true);
  });

  test("marks only non-empty interpreted sections for export", () => {
    const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      region: { page: 1, x: 10, y: 20, width: 300, height: 100 },
      columnRules: {
        columns: [
          { sourceName: "账户名称", targetName: "账户名称", xStart: 10, xEnd: 200 }
        ]
      }
    };
    profile.sections[1] = {
      ...profile.sections[1],
      enabled: true,
      region: { page: 1, x: 10, y: 140, width: 300, height: 100 },
      columnRules: {
        columns: [
          { sourceName: "借款人名称", targetName: "借款人名称", xStart: 10, xEnd: 200 }
        ]
      }
    };
    profile.sections[2] = {
      ...profile.sections[2],
      enabled: true,
      region: { page: 1, x: 0, y: 0, width: 0, height: 0 }
    };

    const interpretation: InterpretationResult = {
      profileId: profile.profileId,
      profileName: profile.profileName,
      bankName: profile.bankName,
      pdfName: "sample.pdf",
      sections: {
        s1: {
          sectionId: "s1",
          label: "1. 银行存款",
          enabled: true,
          hidden: false,
          debug: [],
          table: {
            columns: ["账户名称"],
            rows: [["账户A"]]
          }
        },
        s2: {
          sectionId: "s2",
          label: "2. 银行借款",
          enabled: true,
          hidden: false,
          debug: [],
          table: {
            columns: ["借款人名称"],
            rows: []
          }
        }
      }
    };

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.exportCount).toBe(1);
    expect(summary.rowsToExport).toBe(1);
    expect(summary.sections[0]).toMatchObject({ sectionId: "s1", status: "ready", willExport: true });
    expect(summary.sections[1]).toMatchObject({ sectionId: "s2", status: "empty", willExport: false });
    expect(summary.sections[2]).toMatchObject({ sectionId: "s3", status: "missing-region", willExport: false });
    expect(summary.sections[3]).toMatchObject({ sectionId: "s4", status: "not-configured", willExport: false });
    expect(summary.blockingCount).toBe(1);
    expect(summary.canExport).toBe(false);
  });

  test("does not block export for empty enabled sections with a valid region", () => {
    const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      extractionMode: "text-block",
      region: { page: 1, x: 10, y: 20, width: 300, height: 100 }
    };
    profile.sections[1] = {
      ...profile.sections[1],
      enabled: true,
      region: { page: 1, x: 10, y: 140, width: 300, height: 100 },
      columnRules: {
        columns: [
          { sourceName: "借款人名称", targetName: "借款人名称", xStart: 10, xEnd: 200 }
        ]
      }
    };

    const interpretation: InterpretationResult = {
      profileId: profile.profileId,
      profileName: profile.profileName,
      bankName: profile.bankName,
      pdfName: "sample.pdf",
      sections: {
        s1: {
          sectionId: "s1",
          label: "1. 银行存款",
          enabled: true,
          hidden: false,
          debug: [],
          table: { columns: ["账户名称"], rows: [] }
        },
        s2: {
          sectionId: "s2",
          label: "2. 银行借款",
          enabled: true,
          hidden: false,
          debug: [],
          table: { columns: ["借款人名称"], rows: [["借款人A"]] }
        }
      }
    };

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.sections[0]).toMatchObject({ sectionId: "s1", status: "empty", blocksExport: false });
    expect(summary.sections[1]).toMatchObject({ sectionId: "s2", status: "ready", willExport: true });
    expect(summary.blockingCount).toBe(0);
    expect(summary.canExport).toBe(true);
  });

  test("allows unmapped source columns when at least one source column maps to output", () => {
    const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      outputColumns: ["账户名称", "银行账号"],
      region: { page: 1, x: 10, y: 20, width: 300, height: 100 },
      columnRules: {
        columns: [
          { sourceName: "账户名称", targetName: "账户名称", xStart: 10, xEnd: 120 },
          { sourceName: "银行内部备注", targetName: "", xStart: 120, xEnd: 220 }
        ]
      }
    };

    const interpretation: InterpretationResult = {
      profileId: profile.profileId,
      profileName: profile.profileName,
      bankName: profile.bankName,
      pdfName: "sample.pdf",
      sections: {
        s1: {
          sectionId: "s1",
          label: "1. 银行存款",
          enabled: true,
          hidden: false,
          debug: [],
          table: {
            columns: ["账户名称", "银行账号"],
            rows: [["账户A", ""]]
          }
        }
      }
    };

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.sections[0]).toMatchObject({ sectionId: "s1", status: "ready", willExport: true });
    expect(summary.blockingCount).toBe(0);
    expect(summary.canExport).toBe(true);
  });

  test("blocks export when every source column is unmapped", () => {
    const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      region: { page: 1, x: 10, y: 20, width: 300, height: 100 },
      columnRules: {
        columns: [
          { sourceName: "银行内部备注", targetName: "", xStart: 10, xEnd: 200 }
        ]
      }
    };

    const summary = buildProductionExportSummary(profile, null);

    expect(summary.sections[0]).toMatchObject({
      sectionId: "s1",
      status: "invalid-columns",
      blocksExport: true
    });
  });

  test("blocks export when enabled table sections have invalid column rules", () => {
    const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      enabled: true,
      region: { page: 1, x: 10, y: 20, width: 300, height: 100 },
      columnRules: { columns: [] }
    };

    const interpretation: InterpretationResult = {
      profileId: profile.profileId,
      profileName: profile.profileName,
      bankName: profile.bankName,
      pdfName: "sample.pdf",
      sections: {
        s1: {
          sectionId: "s1",
          label: "1. 银行存款",
          enabled: true,
          hidden: false,
          debug: [],
          table: {
            columns: ["账户名称"],
            rows: [["账户A"]]
          }
        }
      }
    };

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.sections[0]).toMatchObject({
      sectionId: "s1",
      status: "invalid-columns",
      willExport: false,
      blocksExport: true
    });
    expect(summary.exportCount).toBe(0);
    expect(summary.blockingCount).toBe(1);
    expect(summary.canExport).toBe(false);
  });

  test("blocks export when required profile keywords are missing from the loaded PDF", () => {
    const profile = createReadyProfile();
    profile.detectors.requiredKeywords = ["目标银行函证"];
    const interpretation = createReadyInterpretation(profile, {
      documentText: "这是一份其他银行的询证函。"
    });

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.documentBlockers).toEqual(["缺少必需关键词：目标银行函证"]);
    expect(summary.sections[0]).toMatchObject({ sectionId: "s1", status: "ready", willExport: true });
    expect(summary.blockingCount).toBe(1);
    expect(summary.canExport).toBe(false);
  });

  test("blocks export when first-page profile keywords are missing from the loaded PDF first page", () => {
    const profile = createReadyProfile();
    profile.detectors.firstPageKeywords = ["银行询证函首页"];
    const interpretation = createReadyInterpretation(profile, {
      firstPageText: "账户明细续页",
      documentText: "银行询证函首页在后续页不应通过首页识别"
    });

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.documentBlockers).toEqual(["首页缺少识别关键词：银行询证函首页"]);
    expect(summary.blockingCount).toBe(1);
    expect(summary.canExport).toBe(false);
  });

  test("warns without blocking when exported table rows are inferred from unconfirmed grid lines", () => {
    const profile = createReadyProfile();
    profile.sections[0].rowRules.rowBoundaries = [];
    profile.sections[0].rowRules.rowBoundarySource = "text-rows";
    const interpretation = createReadyInterpretation(profile);
    interpretation.sections.s1!.debug = ["mode=coordinate-columns", "rows=grid-lines"];

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.sections[0]).toMatchObject({
      sectionId: "s1",
      status: "ready",
      warnings: ["已用 PDF 真实行线自动分行，建议确认行线后再导出"]
    });
    expect(summary.warningCount).toBe(1);
    expect(summary.blockingCount).toBe(0);
    expect(summary.canExport).toBe(true);
  });

  test("does not warn about row confirmation after row boundaries are saved", () => {
    const profile = createReadyProfile();
    profile.sections[0].rowRules.rowBoundaries = [20, 44, 68];
    profile.sections[0].rowRules.rowBoundarySource = "grid-lines";
    const interpretation = createReadyInterpretation(profile);
    interpretation.sections.s1!.debug = ["mode=coordinate-columns", "rows=grid-lines"];

    const summary = buildProductionExportSummary(profile, interpretation);

    expect(summary.sections[0].warnings).toEqual([]);
    expect(summary.warningCount).toBe(0);
    expect(summary.canExport).toBe(true);
  });
});

function createReadyProfile() {
  const profile = createDefaultProfile({ profileName: "一次性整理", bankName: "未知银行" });
  profile.sections[0] = {
    ...profile.sections[0],
    enabled: true,
    outputColumns: ["账户名称"],
    region: { page: 1, x: 10, y: 20, width: 300, height: 100 },
    columnRules: {
      columns: [
        { sourceName: "账户名称", targetName: "账户名称", xStart: 10, xEnd: 200 }
      ]
    }
  };
  return profile;
}

function createReadyInterpretation(
  profile: ReturnType<typeof createReadyProfile>,
  text: { firstPageText?: string; documentText?: string } = {}
): InterpretationResult & { firstPageText?: string; documentText?: string } {
  return {
    profileId: profile.profileId,
    profileName: profile.profileName,
    bankName: profile.bankName,
    pdfName: "sample.pdf",
    firstPageText: text.firstPageText ?? text.documentText ?? "目标银行函证 银行询证函首页",
    documentText: text.documentText ?? text.firstPageText ?? "目标银行函证 银行询证函首页",
    sections: {
      s1: {
        sectionId: "s1",
        label: "1. 银行存款",
        enabled: true,
        hidden: false,
        debug: [],
        table: {
          columns: ["账户名称"],
          rows: [["账户A"]]
        }
      }
    }
  };
}
