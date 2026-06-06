import { describe, expect, test } from "vitest";
import {
  CONFIRMSTRUCT_SECTION_IDS,
  createDefaultProfile,
  getStandardColumns,
  validateProfile
} from "../shared/profile";

describe("ConfirmStruct Template Studio profile contract", () => {
  test("creates a default profile with exactly the 16 ConfirmStruct sections", () => {
    const profile = createDefaultProfile({
      profileName: "未知银行模板",
      bankName: "未知银行"
    });

    expect(profile.sections.map((section) => section.sectionId)).toEqual(CONFIRMSTRUCT_SECTION_IDS);
    expect(profile.sections.every((section) => section.enabled === false)).toBe(true);
    expect(getStandardColumns("s1")).toContain("银行账号");
    expect(getStandardColumns("s15")).toContain("资金使用机构账号");
  });

  test("rejects unsupported section ids and extraction modes", () => {
    const profile = createDefaultProfile({ profileName: "测试", bankName: "测试银行" });
    profile.sections[0] = {
      ...profile.sections[0],
      sectionId: "s16",
      enabled: true,
      extractionMode: "ocr"
    } as never;

    const result = validateProfile(profile);

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.stringContaining("sections[0].sectionId"),
      expect.stringContaining("sections[0].extractionMode")
    ]));
  });

  test("rejects profiles with missing required top-level objects", () => {
    const profile = createDefaultProfile({ profileName: "测试", bankName: "测试银行" }) as any;
    delete profile.detectors;
    profile.pageFilters = { headerCutoffYPt: "top", footerCutoffYPt: 0, endMarkers: "END" };

    const result = validateProfile(profile);

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(expect.arrayContaining([
      "detectors must be an object",
      "pageFilters.headerCutoffYPt must be a finite number",
      "pageFilters.endMarkers must be an array of strings"
    ]));
  });

  test("rejects profiles with incomplete or invalid section contracts", () => {
    const profile = createDefaultProfile({ profileName: "测试", bankName: "测试银行" }) as any;
    profile.sections = profile.sections.slice(0, 15);
    profile.sections[0] = {
      ...profile.sections[0],
      region: { page: 1, x: 0, y: 0, width: "wide", height: 100 },
      columnRules: { columns: [{ sourceName: 123, targetName: "账户名称", xStart: 0, xEnd: "bad" }] },
      rowRules: { headerRows: "1", mergeContinuationRows: "no", rowBoundaries: [10, "20"], rowBoundarySource: "ocr" },
      emptyRules: { hideWhenContainsOnly: [null] },
      outputColumns: "账户名称",
      sampleEvidence: {}
    };

    const result = validateProfile(profile);

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(expect.arrayContaining([
      "sections must contain exactly 16 ConfirmStruct sections",
      "sections[0].region.width must be a finite number",
      "sections[0].columnRules.columns[0].sourceName must be a string",
      "sections[0].columnRules.columns[0].xEnd must be a finite number",
      "sections[0].rowRules.headerRows must be a finite number",
      "sections[0].rowRules.mergeContinuationRows must be boolean",
      "sections[0].rowRules.rowBoundaries must be an array of finite numbers",
      "sections[0].rowRules.rowBoundarySource must be one of grid-lines, manual, text-rows",
      "sections[0].emptyRules.hideWhenContainsOnly must be an array of strings",
      "sections[0].outputColumns must be an array of strings",
      "sections[0].sampleEvidence must be an array"
    ]));
  });
});
