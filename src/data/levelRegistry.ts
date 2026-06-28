import { Level } from "../types/gameTypes";
import { level01 } from "./level_01";

// รายชื่อด่านทั้งหมดในเกม เรียงตามลำดับการเล่น
// การเพิ่มด่านใหม่: สร้างไฟล์ level_XX.ts ใน data/ แล้ว import มาใส่ใน array นี้เท่านั้น
// ไม่ต้องแตะ core/ หรือ components/ เลย — ตาม user story ข้อ 13
export const levelRegistry: Level[] = [
  level01,
];
