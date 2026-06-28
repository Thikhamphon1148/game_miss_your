import { Level } from "../types/gameTypes";

// ตรวจว่าด่านจบแล้วหรือยัง
// เงื่อนไข: ทุก item ต้องมี status === "placed" ครบทุกชิ้น
// .every() = วนดูทุกตัวใน array ถ้าทุกตัวผ่านเงื่อนไข → return true, มีตัวใดไม่ผ่าน → return false ทันที
// ทำไมใช้ .every() ไม่ใช่ for loop? เพราะ .every() อ่านออกว่า "ทุกชิ้นต้องเป็น placed"
// ตรงกับความหมายของโค้ดโดยตรง ไม่ต้องติดตาม counter หรือ flag เพิ่มเติม
export function checkLevelComplete(level: Level): boolean {
  return level.items.every((item) => item.status === "placed");
}
