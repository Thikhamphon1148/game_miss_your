// นำเครื่องมือ test มาจาก vitest
import { describe, it, expect } from "vitest";
// นำฟังก์ชันที่จะทดสอบมา — ยังไม่มีไฟล์นี้ เพราะเราเขียน test ก่อน (TDD)
import { checkLevelComplete } from "../src/core/levelLogic";
// นำ type มาใช้กำกับว่า object ใน test ต้องมี field อะไรบ้าง
import { Level, SceneItem } from "../src/types/gameTypes";

// helper: สร้าง SceneItem สำเร็จรูป กำหนดแค่ id กับ status เพราะนั่นคือสิ่งที่ checkLevelComplete สนใจ
// field อื่น (size, position) ไม่มีผลต่อฟังก์ชันนี้ แต่ต้องใส่ให้ครบตาม interface
function makeItem(id: string, status: SceneItem["status"]): SceneItem {
  return {
    id,
    size: "small",
    status,
    correctPosition: { x: 0, y: 0 },
    currentPosition: { x: 0, y: 0 },
  };
}

// helper: สร้าง Level สำเร็จรูป รับแค่ items เพราะนั่นคือสิ่งที่ checkLevelComplete สนใจ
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

describe("checkLevelComplete", () => {
  // กรณีที่ด่านจบแล้ว
  it("ทุก item มี status placed → true", () => {
    const level = makeLevel([
      makeItem("a", "placed"),
      makeItem("b", "placed"),
      makeItem("c", "placed"),
    ]);
    expect(checkLevelComplete(level)).toBe(true);
  });

  // กรณีที่ด่านยังไม่จบ
  it("ไม่มี item ไหน placed เลย → false", () => {
    const level = makeLevel([
      makeItem("a", "in_box"),
      makeItem("b", "in_box"),
      makeItem("c", "in_box"),
    ]);
    expect(checkLevelComplete(level)).toBe(false);
  });

  it("บาง item placed บางตัวยัง floating → false", () => {
    const level = makeLevel([
      makeItem("a", "placed"),
      makeItem("b", "floating"),
      makeItem("c", "placed"),
    ]);
    expect(checkLevelComplete(level)).toBe(false);
  });

  it("บาง item placed บางตัวยัง in_box → false", () => {
    const level = makeLevel([
      makeItem("a", "placed"),
      makeItem("b", "placed"),
      makeItem("c", "in_box"),
    ]);
    expect(checkLevelComplete(level)).toBe(false);
  });

  // กรณีขอบ: item ชิ้นเดียว
  it("มี item เดียวและ placed → true", () => {
    const level = makeLevel([makeItem("a", "placed")]);
    expect(checkLevelComplete(level)).toBe(true);
  });

  it("มี item เดียวแต่ยัง floating → false", () => {
    const level = makeLevel([makeItem("a", "floating")]);
    expect(checkLevelComplete(level)).toBe(false);
  });
});
