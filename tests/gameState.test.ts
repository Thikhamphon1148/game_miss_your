// นำเครื่องมือ test มาจาก vitest
import { describe, it, expect } from "vitest";
// นำฟังก์ชันที่จะทดสอบมา — ยังไม่มีไฟล์นี้ เพราะเราเขียน test ก่อน (TDD)
import { checkWinOrLose } from "../src/core/gameState";
// นำ type มาใช้กำกับ object ใน test
import { Level, SceneItem } from "../src/types/gameTypes";

// helper: สร้าง SceneItem สำเร็จรูป กำหนดแค่ status เพราะนั่นคือสิ่งที่ checkWinOrLose สนใจ
function makeItem(status: SceneItem["status"]): SceneItem {
  return {
    id: "test-item",
    size: "small",
    status,
    correctPosition: { x: 0, y: 0 },
    currentPosition: { x: 0, y: 0 },
  };
}

// helper: สร้าง Level สำเร็จรูป รับแค่ items
function makeLevel(items: SceneItem[]): Level {
  return {
    id: "test-level",
    name: "Test Level",
    timeLimit: 420,
    items,
    backgroundScene: "",
    unlocked: true,
  };
}

describe("checkWinOrLose", () => {
  // --- กรณีชนะ ---
  // เงื่อนไข: ทุก item placed ครบ (ไม่ว่าเวลาจะเหลือเท่าไหร่)

  it("ทุก item placed และยังมีเวลาเหลือ → level_won", () => {
    const level = makeLevel([makeItem("placed"), makeItem("placed")]);
    expect(checkWinOrLose(level, 100)).toBe("level_won");
  });

  it("ทุก item placed และเวลาเหลือแค่ 1 วินาที → level_won", () => {
    const level = makeLevel([makeItem("placed"), makeItem("placed")]);
    expect(checkWinOrLose(level, 1)).toBe("level_won");
  });

  // กรณีขอบ: placed ครบพอดีกับเวลาหมด → win มีลำดับก่อน lose
  it("ทุก item placed และเวลาเหลือ 0 พอดี → level_won (win มีลำดับก่อน)", () => {
    const level = makeLevel([makeItem("placed"), makeItem("placed")]);
    expect(checkWinOrLose(level, 0)).toBe("level_won");
  });

  // --- กรณีแพ้ ---
  // เงื่อนไข: เวลาหมด (timeRemaining <= 0) และยังมี item ที่ไม่ใช่ placed

  it("เวลาหมด และมี item ยัง in_box → level_lost", () => {
    const level = makeLevel([makeItem("placed"), makeItem("in_box")]);
    expect(checkWinOrLose(level, 0)).toBe("level_lost");
  });

  it("เวลาหมด และมี item ยัง floating → level_lost", () => {
    const level = makeLevel([makeItem("placed"), makeItem("floating")]);
    expect(checkWinOrLose(level, 0)).toBe("level_lost");
  });

  it("เวลาติดลบ (นาฬิกา overrun) และ item ยังไม่ครบ → level_lost", () => {
    const level = makeLevel([makeItem("in_box"), makeItem("in_box")]);
    expect(checkWinOrLose(level, -1)).toBe("level_lost");
  });

  // --- กรณียังเล่นอยู่ ---
  // เงื่อนไข: ยังมีเวลา และ item ยังไม่ครบ

  it("มีเวลาเหลือ และ item ยังไม่ครบ → playing", () => {
    const level = makeLevel([makeItem("placed"), makeItem("floating")]);
    expect(checkWinOrLose(level, 100)).toBe("playing");
  });

  it("มีเวลาเหลือ 1 วินาที และไม่มี item placed เลย → playing", () => {
    const level = makeLevel([makeItem("in_box"), makeItem("in_box")]);
    expect(checkWinOrLose(level, 1)).toBe("playing");
  });
});
