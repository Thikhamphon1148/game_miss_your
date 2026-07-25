import { applyProgress, createProgress, parseProgress } from "../core/progress";
import { Level } from "../types/gameTypes";

// ใส่ version ในชื่อ key ด้วย เพื่อให้ Save รูปแบบใหม่ในอนาคตอยู่ร่วมกับของเก่าได้
const PROGRESS_STORAGE_KEY = "tidying-game.progress.v1";

// loadProgressFromStorage = อ่าน Save แล้วนำไปใช้กับ levelRegistry
// ครอบด้วย try/catch เพราะ Browser อาจปิด localStorage ในโหมดความเป็นส่วนตัวบางแบบ
export function loadProgressFromStorage(levels: Level[]): void {
  try {
    const progress = parseProgress(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
    if (progress) applyProgress(levels, progress);
  } catch {
    // ถ้า Storage ใช้งานไม่ได้ เกมยังเปิดด้วยสถานะด่านเริ่มต้นจาก levelRegistry
  }
}

// saveProgressToStorage = บันทึกทันทีหลังชนะและปลดล็อกด่านถัดไป
// JSON.stringify แปลง object ให้เป็นข้อความ เพราะ localStorage เก็บได้เฉพาะ string
export function saveProgressToStorage(levels: Level[]): void {
  try {
    const progress = createProgress(levels);
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage เต็มหรือถูกปิดไม่ควรทำให้หน้าชนะของเกมพัง
  }
}
