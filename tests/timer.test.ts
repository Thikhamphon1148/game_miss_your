import { describe, it, expect } from "vitest";
import { tickTimer } from "../src/core/timer";

// tickTimer = ฟังก์ชันกลางของ timer ใน core/
// รับ timeRemaining (วินาทีที่เหลือ) คืนค่าที่ลดลง 1
// ไม่ใช้ setInterval ไม่แตะ browser — ทดสอบได้ทันที

describe("tickTimer", () => {
  // กรณีปกติ: ลดลง 1 วินาที
  it("ลด timeRemaining ลง 1 วินาที", () => {
    expect(tickTimer(60)).toBe(59);
  });

  it("ลดจาก 420 (เวลาเต็มด่าน) ลงได้ถูกต้อง", () => {
    expect(tickTimer(420)).toBe(419);
  });

  // กรณีขอบ: วินาทีสุดท้าย
  it("ลดจาก 1 → 0 (วินาทีสุดท้าย)", () => {
    expect(tickTimer(1)).toBe(0);
  });

  // กรณีขอบ: ไม่ติดลบ
  it("ถ้าเวลา = 0 แล้ว ให้คืน 0 ไม่ใช่ -1", () => {
    expect(tickTimer(0)).toBe(0);
  });
});
