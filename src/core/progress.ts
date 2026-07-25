import { Level } from "../types/gameTypes";

// version ช่วยให้เราเปลี่ยนรูปแบบข้อมูลในอนาคตได้โดยไม่อ่าน Save เก่าผิดวิธี
export interface SavedProgress {
  version: 1;
  unlockedLevelIds: string[];
}

// createProgress = แปลงสถานะด่านปัจจุบันให้เหลือเฉพาะข้อมูลที่จำเป็นต้องบันทึก
// ไม่บันทึก Level ทั้งก้อน เพราะชื่อ เวลา และ items เป็นข้อมูลเกม ไม่ใช่ความคืบหน้าของผู้เล่น
export function createProgress(levels: Level[]): SavedProgress {
  return {
    version: 1,
    unlockedLevelIds: levels
      .filter((level) => level.unlocked)
      .map((level) => level.id),
  };
}

// parseProgress = แปลง JSON string จาก Storage กลับเป็นข้อมูลที่เกมเชื่อถือได้
// return null เมื่อไม่มี Save, JSON เสีย หรือรูปแบบไม่ตรง เพื่อให้เกมใช้ค่าเริ่มต้นได้อย่างปลอดภัย
export function parseProgress(raw: string | null): SavedProgress | null {
  if (raw === null || raw === "") return null;

  try {
    // JSON.parse คืนค่าเป็น unknown ก่อน เพราะข้อมูลใน Storage อาจถูกแก้จากภายนอกได้
    // เราต้องตรวจรูปแบบจริงก่อนบอก TypeScript ว่าค่านี้เป็น SavedProgress
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;

    const candidate = parsed as Record<string, unknown>;
    if (candidate.version !== 1) return null;
    if (!Array.isArray(candidate.unlockedLevelIds)) return null;
    if (!candidate.unlockedLevelIds.every((id) => typeof id === "string")) return null;

    return {
      version: 1,
      // Set ตัด id ซ้ำ ส่วน spread (...) แปลง Set กลับเป็น array
      unlockedLevelIds: [...new Set(candidate.unlockedLevelIds)],
    };
  } catch {
    // JSON.parse จะ throw เมื่อข้อความไม่ใช่ JSON — Save เสียไม่ควรทำให้เกมเปิดไม่ได้
    return null;
  }
}

// applyProgress = นำรายการ id ที่บันทึกไว้ไปกำหนด unlocked ใน levelRegistry
// ด่านแรกเปิดเสมอ เพื่อป้องกันผู้เล่นติดอยู่หน้าเลือกด่านหาก Save ว่างหรือด่านเก่าถูกลบ
export function applyProgress(levels: Level[], progress: SavedProgress): void {
  const unlockedIds = new Set(progress.unlockedLevelIds);

  levels.forEach((level, index) => {
    level.unlocked = index === 0 || unlockedIds.has(level.id);
  });
}
