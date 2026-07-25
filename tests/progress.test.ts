import { describe, expect, it } from "vitest";
import {
  applyProgress,
  createProgress,
  parseProgress,
} from "../src/core/progress";
import { Level } from "../src/types/gameTypes";

// helper: สร้าง Level ขั้นต่ำสำหรับทดสอบเฉพาะสถานะ unlocked
function makeLevel(id: string, unlocked: boolean): Level {
  return {
    id,
    name: id,
    timeLimit: 420,
    items: [],
    backgroundScene: "",
    unlocked,
  };
}

describe("createProgress", () => {
  it("บันทึกเฉพาะ id ของด่านที่ปลดล็อกแล้ว", () => {
    const levels = [
      makeLevel("level-01", true),
      makeLevel("level-02", true),
      makeLevel("level-03", false),
    ];

    expect(createProgress(levels)).toEqual({
      version: 1,
      unlockedLevelIds: ["level-01", "level-02"],
    });
  });
});

describe("parseProgress", () => {
  it("อ่านข้อมูลความคืบหน้าที่มีรูปแบบถูกต้อง", () => {
    const raw = JSON.stringify({
      version: 1,
      unlockedLevelIds: ["level-01", "level-02"],
    });

    expect(parseProgress(raw)).toEqual({
      version: 1,
      unlockedLevelIds: ["level-01", "level-02"],
    });
  });

  it("ตัด id ที่ซ้ำกันออก", () => {
    const raw = JSON.stringify({
      version: 1,
      unlockedLevelIds: ["level-01", "level-01"],
    });

    expect(parseProgress(raw)?.unlockedLevelIds).toEqual(["level-01"]);
  });

  it.each([
    null,
    "",
    "not-json",
    JSON.stringify({ version: 2, unlockedLevelIds: ["level-01"] }),
    JSON.stringify({ version: 1, unlockedLevelIds: "level-01" }),
    JSON.stringify({ version: 1, unlockedLevelIds: [123] }),
  ])("ข้อมูลหายหรือเสียหาย → คืน null โดยไม่ทำให้เกมพัง", (raw) => {
    expect(parseProgress(raw)).toBeNull();
  });
});

describe("applyProgress", () => {
  it("คืนสถานะปลดล็อกตามข้อมูลที่บันทึกไว้", () => {
    const levels = [
      makeLevel("level-01", true),
      makeLevel("level-02", false),
      makeLevel("level-03", true),
    ];

    applyProgress(levels, {
      version: 1,
      unlockedLevelIds: ["level-01", "level-02"],
    });

    expect(levels.map((level) => level.unlocked)).toEqual([true, true, false]);
  });

  it("ด่านแรกยังเปิดเสมอ แม้ข้อมูลบันทึกไม่มี id ของด่านแรก", () => {
    const levels = [
      makeLevel("level-01", false),
      makeLevel("level-02", false),
    ];

    applyProgress(levels, {
      version: 1,
      unlockedLevelIds: [],
    });

    expect(levels.map((level) => level.unlocked)).toEqual([true, false]);
  });

  it("มองข้าม id ของด่านที่ไม่มีอยู่ในเกม", () => {
    const levels = [
      makeLevel("level-01", true),
      makeLevel("level-02", false),
    ];

    applyProgress(levels, {
      version: 1,
      unlockedLevelIds: ["deleted-level"],
    });

    expect(levels.map((level) => level.unlocked)).toEqual([true, false]);
  });
});
