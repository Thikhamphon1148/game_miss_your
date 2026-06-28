// นำเครื่องมือ test มาจาก vitest: describe=กล่องรวม test, it=test 1 กรณี, expect=ยืนยันผลลัพธ์
import { describe, it, expect } from "vitest";
// นำฟังก์ชันที่จะทดสอบมา — ยังไม่มีไฟล์นี้ เพราะเราเขียน test ก่อน (TDD)
import { isPlacedCorrectly } from "../src/core/itemPlacement";
// นำ type SceneItem มาใช้กำกับว่า object ใน test ต้องมี field อะไรบ้าง
import { SceneItem } from "../src/types/gameTypes";

// helper: สร้าง SceneItem สำเร็จรูปพร้อมค่า default
// Partial<SceneItem> = ส่ง field ไหนของ SceneItem มาก็ได้ หรือไม่ส่งเลยก็ได้
// ...overrides ทำให้ field ที่ส่งเข้ามาทับค่า default (เรียกว่า object spread override)
// ทำไมต้องมี helper นี้? เพราะแต่ละ test ต้องการแค่ 1-2 field ต่างกัน ไม่ต้องพิมพ์ object ซ้ำทุกรอบ
function makeItem(overrides: Partial<SceneItem>): SceneItem {
  return {
    id: "test-item",
    size: "small",
    status: "floating",
    correctPosition: { x: 100, y: 100 },
    currentPosition: { x: 100, y: 100 },
    ...overrides,
  };
}

// describe = กล่องรวม test ทั้งหมดที่เกี่ยวกับฟังก์ชัน isPlacedCorrectly
describe("isPlacedCorrectly", () => {
  // --- small: threshold = 20px ---
  // ของชิ้นเล็ก วางได้ถ้าห่างจากตำแหน่งถูกต้องไม่เกิน 20px

  // วางตรงตำแหน่งพอดี: currentPosition = correctPosition → ระยะ = 0 → ผ่าน
  it("small item วางตรงตำแหน่งพอดี → true", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 100, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  // ห่าง 15px แนวแกน x → อยู่ใน threshold 20 → ผ่าน
  it("small item วางห่าง 15px (อยู่ใน threshold 20) → true", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 115, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  // ห่างพอดีขอบ threshold 20px → ยังผ่าน (ใช้ <= ไม่ใช่ <)
  it("small item วางที่ขอบ threshold พอดี 20px → true", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 120, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  // ห่าง 21px → เกิน threshold 1px → ไม่ผ่าน
  it("small item วางห่าง 21px (เกิน threshold 20) → false", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 121, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(false);
  });

  // --- medium: threshold = 35px ---
  // ของชิ้นกลาง วางได้ถ้าห่างไม่เกิน 35px (ของใหญ่กว่า จึงยืดหยุ่นกว่า)

  it("medium item วางห่าง 30px (อยู่ใน threshold 35) → true", () => {
    const item = makeItem({ size: "medium", currentPosition: { x: 130, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  it("medium item วางห่าง 36px (เกิน threshold 35) → false", () => {
    const item = makeItem({ size: "medium", currentPosition: { x: 136, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(false);
  });

  // --- large: threshold = 50px ---
  // ของชิ้นใหญ่ วางได้ถ้าห่างไม่เกิน 50px

  it("large item วางห่าง 45px (อยู่ใน threshold 50) → true", () => {
    const item = makeItem({ size: "large", currentPosition: { x: 145, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  it("large item วางห่าง 51px (เกิน threshold 50) → false", () => {
    const item = makeItem({ size: "large", currentPosition: { x: 151, y: 100 } });
    expect(isPlacedCorrectly(item)).toBe(false);
  });

  // --- ระยะห่างแนวทแยง (ใช้ Pythagoras: distance = √(dx²+dy²)) ---
  // ผู้เล่นวางของได้ทุกทิศทาง จึงต้องวัดระยะจริงในพื้นที่ 2D ไม่ใช่แค่แนวแกนเดียว

  // dx=14, dy=14 → distance = √(196+196) = √392 ≈ 19.8 → อยู่ใน threshold 20 → ผ่าน
  it("small item วางเยื้องแนวทแยง dx=14 dy=14 → distance≈19.8 → true", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 114, y: 114 } });
    expect(isPlacedCorrectly(item)).toBe(true);
  });

  // dx=15, dy=15 → distance = √(225+225) = √450 ≈ 21.2 → เกิน threshold 20 → ไม่ผ่าน
  it("small item วางเยื้องแนวทแยง dx=15 dy=15 → distance≈21.2 → false", () => {
    const item = makeItem({ size: "small", currentPosition: { x: 115, y: 115 } });
    expect(isPlacedCorrectly(item)).toBe(false);
  });
});
