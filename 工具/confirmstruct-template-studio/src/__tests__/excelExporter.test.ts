import { describe, expect, test } from "vitest";
import { buildExcelPayloads } from "../shared/excelExporter";
import type { InterpretationResult } from "../shared/profileInterpreter";

describe("excel exporter", () => {
  test("builds one Excel payload for each non-empty interpreted section", () => {
    const result: InterpretationResult = {
      profileId: "profile-1",
      profileName: "未知银行模板",
      bankName: "未知银行",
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
            rows: [["账户A", "62220001"]]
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

    const payloads = buildExcelPayloads(result);

    expect(payloads).toHaveLength(1);
    expect(payloads[0].fileName).toContain("s1_银行存款_sample_未知银行_ConfirmStruct.xlsx");
    expect(payloads[0].arrayBuffer.byteLength).toBeGreaterThan(0);
  });

  test("sanitizes production Excel file names", () => {
    const result: InterpretationResult = {
      profileId: "profile-1",
      profileName: "当前整理",
      bankName: "未知/银行 *",
      pdfName: "sample:bad?.pdf",
      sections: {
        s6_1: {
          sectionId: "s6_1",
          label: "6.(1) 本公司为其他单位提供的担保",
          enabled: true,
          hidden: false,
          debug: [],
          table: {
            columns: ["被担保人"],
            rows: [["担保人A"]]
          }
        }
      }
    };

    const payloads = buildExcelPayloads(result);

    expect(payloads[0].fileName).toBe("s6_1_本公司为其他单位提供的担保_samplebad_未知银行_ConfirmStruct.xlsx");
  });
});
