// type = นิยามชนิดข้อมูลแบบง่าย
// | (pipe) แปลว่า "หรือ" — ค่าที่ใส่ได้มีแค่ 3 ค่านี้เท่านั้น ถ้าพิมพ์ผิด TypeScript จะ error ทันที
// ใช้ string ("small") แทนตัวเลข (0,1,2) เพราะอ่านออกทันทีว่าหมายถึงอะไร
export type ItemSize = "small" | "medium" | "large";

// ติดตาม "ชีวิต" ของของแต่ละชิ้น: อยู่ในกล่อง → ลอยอยู่ → วางแล้ว
export type ItemStatus = "in_box" | "floating" | "placed";

// interface = แม่พิมพ์ของ object บอกว่าต้องมี field อะไรบ้าง และแต่ละ field เป็นชนิดอะไร
// export = ไฟล์อื่นสามารถ import ไปใช้ได้ ถ้าไม่มี export จะใช้ได้แค่ในไฟล์นี้เท่านั้น
export interface SceneItem {
  id: string;        // ระบุของแต่ละชิ้นไม่ซ้ำกัน ใช้ค้นหาและอัปเดตใน array
  size: ItemSize;    // กำหนด threshold การวาง (ดู PLACEMENT_THRESHOLD ใน itemPlacement.ts)
  status: ItemStatus;
  correctPosition: { x: number; y: number }; // พิกัดที่ "ถูกต้อง" ใช้คำนวณระยะห่างตอนวาง
  currentPosition: { x: number; y: number }; // พิกัดปัจจุบัน ถ้าวางผิดจะ reset กลับจุดนี้
  // sprite/targetSprite เป็น optional (?) — ด่านเก่าที่ยังไม่มีภาพยังใช้กล่องสีได้ตามปกติ
  sprite?: string;       // path ภาพ item พื้นหลังโปร่งใส
  targetSprite?: string; // path ภาพเงา/outline ที่ตำแหน่งเป้าหมาย
  // { x: number; y: number } คือ inline object type — นิยาม shape ตรงนี้เลย ไม่แยกสร้าง interface ใหม่
  // เพราะ coordinate มีแค่ 2 field ไม่ซับซ้อนพอจะแยก
}

export interface Level {
  id: string;             // ระบุด่านไม่ซ้ำ ใช้ตอน unlock ด่านถัดไป
  name: string;           // ชื่อด่านแสดงบนหน้า level select
  timeLimit: number;      // จำนวนวินาที (420 = 7 นาที) แต่ละด่านกำหนดได้อิสระ
  items: SceneItem[];     // [] หลัง SceneItem หมายถึง array (รายการ) ของ SceneItem
  backgroundScene: string; // อ้างอิง asset รูปฉากหลัง ตอนนี้เป็น placeholder string
  unlocked: boolean;      // false = ยังล็อค เปิดได้เมื่อผ่านด่านก่อนหน้า
}

// สถานะหลัก 4 โหมดของแอป ใช้ตัดสินว่าจะแสดง UI อะไรบนหน้าจอ
// ตาม state machine ใน SDS section 4
export type AppState = "level_select" | "playing" | "level_won" | "level_lost";

export interface GameState {
  appState: AppState;
  currentLevel: Level | null; // Level | null = มีค่าเป็น Level หรือ null (ไม่มีค่า)
  // null ใช้ตอนอยู่หน้า level select ยังไม่ได้เลือกด่าน
  // TypeScript บังคับให้ประกาศชัดๆ ว่า field นี้อาจเป็น null ได้
  timeRemaining: number;      // เวลาที่เหลือเป็นวินาที timer จะ countdown ค่านี้ทุกวินาที
}
