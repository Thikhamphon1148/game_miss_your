// import = นำของจากไฟล์อื่นมาใช้ในไฟล์นี้
// { Level, AppState } = เลือกเฉพาะ 2 type นี้จากไฟล์ gameTypes (ไม่ได้นำทั้งไฟล์มา)
// "../types/gameTypes" = path ของไฟล์ที่จะดึงมา (.. = ขึ้นไปโฟลเดอร์บน)
import { Level, AppState } from "../types/gameTypes";

// นำฟังก์ชัน checkLevelComplete มาจากไฟล์ levelLogic ในโฟลเดอร์เดียวกัน
// "./" = โฟลเดอร์ปัจจุบัน (src/core/)
import { checkLevelComplete } from "./levelLogic";

// ตรวจสถานะเกมและ return ว่าควรเปลี่ยนไป AppState ไหน
// เรียกใช้ได้ 2 จังหวะ: หลังผู้เล่นวางของ และหลัง timer หมด
// win ตรวจก่อนเสมอ — ถ้าของครบพอดีตอนเวลาหมด นับว่าชนะ ไม่ใช่แพ้

// export = เปิดให้ไฟล์อื่น import ฟังก์ชันนี้ไปใช้ได้ (ถ้าไม่มี export จะใช้ได้แค่ในไฟล์นี้เท่านั้น)
// function checkWinOrLose = ชื่อฟังก์ชัน
// level: Level = parameter ชื่อ level ต้องเป็น type Level (กำหนดว่ารับค่าอะไร)
// timeRemaining: number = parameter ชื่อ timeRemaining ต้องเป็นตัวเลข
// : AppState = บอกว่าฟังก์ชันนี้จะ return ค่าที่เป็น type AppState เท่านั้น
export function checkWinOrLose(level: Level, timeRemaining: number): AppState {

  // if = ถ้า ... เป็นจริง ให้ทำสิ่งที่อยู่ใน { }
  // checkLevelComplete(level) = เรียกฟังก์ชันที่ import มา ส่ง level เข้าไปตรวจ
  // ถ้าของครบทุกชิ้น → return "level_won" ออกจากฟังก์ชันทันที ไม่ตรวจเงื่อนไขถัดไป
  if (checkLevelComplete(level)) {
    // return = ส่งค่ากลับออกจากฟังก์ชัน และหยุดทำงานทันที
    // "level_won" = string ที่เป็นค่าหนึ่งของ type AppState
    return "level_won";
  }

  // ถึงบรรทัดนี้ได้ แปลว่าของยังไม่ครบ
  // <= 0 = น้อยกว่าหรือเท่ากับ 0 (หมดเวลา)
  if (timeRemaining <= 0) {
    return "level_lost";
  }

  // ถึงบรรทัดนี้ได้ แปลว่าของยังไม่ครบ และเวลายังเหลือ → ยังเล่นอยู่
  return "playing";
}
