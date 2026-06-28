// tickTimer = ลด timeRemaining ลง 1 วินาที
// ส่งกลับค่าใหม่ ไม่แก้ค่าเดิม (pure function)
// Math.max(0, ...) = ป้องกันไม่ให้ติดลบ ถ้าถึง 0 แล้วก็หยุดที่ 0
export function tickTimer(timeRemaining: number): number {
  return Math.max(0, timeRemaining - 1);
}
