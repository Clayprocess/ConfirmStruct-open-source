import { describe, expect, test } from "vitest";
import { createDefaultProfile } from "../shared/profile";
import { parseProfileContent } from "../shared/profileImport";

describe("profile import", () => {
  test("returns a profile for valid JSON content", () => {
    const profile = createDefaultProfile({ profileName: "有效模板", bankName: "测试银行" });

    const result = parseProfileContent(JSON.stringify(profile));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.profileName).toBe("有效模板");
      expect(result.profile.bankName).toBe("测试银行");
    }
  });

  test("returns a clear error for invalid JSON", () => {
    const result = parseProfileContent("{bad json");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("模板 JSON 无法解析");
    }
  });

  test("returns validation errors for invalid profile contracts", () => {
    const result = parseProfileContent(JSON.stringify({
      profileName: "坏模板",
      bankName: "测试银行",
      version: 1,
      sections: []
    }));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("detectors must be an object");
      expect(result.message).toContain("sections must contain exactly 16 ConfirmStruct sections");
    }
  });
});
