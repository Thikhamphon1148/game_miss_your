import { SceneItem, ItemSize } from "../types/gameTypes";

// Record<ItemSize, number> = object ที่บังคับให้มีครบทุก key ของ ItemSize ("small"|"medium"|"large")
// และแต่ละ key มีค่าเป็น number — ถ้าลืมใส่ key ใด key หนึ่ง TypeScript จะ error
// ทำไมไม่ใช้ object ธรรมดา? เพราะ Record<> ผูกกับ type ItemSize โดยตรง
// ถ้าเพิ่ม size ใหม่ใน ItemSize ในอนาคต TypeScript จะเตือนทันทีว่าลืมเพิ่ม threshold ด้วย
const PLACEMENT_THRESHOLD: Record<ItemSize, number> = {
  small: 20,
  medium: 35,
  large: 50,
};

// จุดเชื่อมต่อกับ Phase 4-5 (Rust+Wasm): ตอนนี้ return ค่าเดิม (no-op)
// เมื่ออัปเกรดเป็น isometric จริง แก้แค่ฟังก์ชันนี้จุดเดียว ไม่ต้องแตะ logic อื่น
function transformCoordinate(pos: { x: number; y: number }): { x: number; y: number } {
  return pos;
}

// ตรวจว่าของชิ้นนี้วางถูกตำแหน่งหรือยัง
// ใช้ Euclidean distance (ทฤษฎีพีทาโกรัส) วัดระยะจริงในพื้นที่ 2D
// ทำไมไม่เช็คแค่ dx หรือ dy ทีละแกน? เพราะผู้เล่นวางได้ทุกทิศทาง
// ถ้าเช็คทีละแกน: วางเยื้องแนวทแยงห่าง 28px อาจผ่าน threshold 20 ได้ ซึ่งไม่ยุติธรรม
export function isPlacedCorrectly(item: SceneItem): boolean {
  const pos = transformCoordinate(item.currentPosition);
  const dx = pos.x - item.correctPosition.x; // ระยะห่างแนวแกน x
  const dy = pos.y - item.correctPosition.y; // ระยะห่างแนวแกน y
  const distance = Math.sqrt(dx * dx + dy * dy); // √(dx²+dy²) = ระยะห่างจริง
  return distance <= PLACEMENT_THRESHOLD[item.size]; // <= หมายถึงขอบ threshold ผ่านด้วย
}
