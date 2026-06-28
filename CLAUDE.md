# Tidying Game Project

โปรเจ็คเรียนรู้การเขียนโค้ด ผ่านการสร้างเกมจัดของให้เข้าที่ (tidying game)
**เป้าหมายหลักคือการเรียนรู้ ไม่ใช่ตัวเกม** — ผู้ใช้เป็นมือใหม่ ต้องการเข้าใจโค้ดทุกบรรทัด ไม่ใช่แค่ได้โค้ดที่ใช้งานได้

## เอกสารหลัก (อ่านก่อนเขียนโค้ดเสมอ)
- `docs/GDD.md` — กลไกเกมทั้งหมด
- `docs/user-stories.md` — 19 ข้อ requirement
- `docs/SDS.md` — โครงสร้างเทคนิค data structure, เกณฑ์ตำแหน่ง, state management

## Stack ปัจจุบัน (ขั้น 1-3 ของแผน)
- TypeScript (เขียนดิบ ไม่ใช้ framework)
- Node.js ผ่าน nvm-windows (เวอร์ชันดูใน .nvmrc)
- Test: vitest

## Stack อนาคต (ยังไม่ติดตั้ง รออยู่)
- Rust + WebAssembly — สำหรับคำนวณพิกัด isometric แบบเต็มรูปแบบ (ขั้น 4-5)
- Go — สำหรับ network/server (ขั้น 6)

## Architecture: MVC แบบเบา + Component-based
- `src/core/` = ตรรกะเกมล้วนๆ **ห้ามอ้างอิง DOM/UI เด็ดขาด** ต้องทดสอบได้โดยไม่เปิดเกมจริง
- `src/components/` = ส่วนแสดงผล จับ event, วาดจอ
- `src/data/` = ข้อมูลด่าน (เพิ่มด่านใหม่ = เพิ่มไฟล์ใหม่ใน data/ เท่านั้น ห้ามแก้ core/components)
- `src/types/` = type/interface กลาง

## กฎการคำนวณพิกัด (สำคัญ)
ใช้ **Flat Coordinate** — ภาพดูเอียงเป็น isometric ด้วย CSS แต่พิกัดที่คำนวณจริง (correctPosition, currentPosition) เป็นพิกัดราบธรรมดา ห้ามผสมตรรกะการแปลงมุมเข้าไปใน core logic ตรงๆ ให้ผ่านฟังก์ชัน `transformCoordinate()` เผื่อไว้เสมอ (ตอนนี้ return ค่าเดิม รออัปเกรดเป็น Rust+Wasm ทีหลัง)

## Conventions
- ก่อนแก้ไขโค้ดที่มีอยู่แล้ว ให้ commit ก่อนเสมอ
- ฟังก์ชันใน `core/` ที่เป็นหัวใจเกม (เช่น isPlacedCorrectly, checkLevelComplete) **ต้องเขียน test ก่อนเขียนฟังก์ชันจริง (TDD)**
- ฟังก์ชันใน `components/` ไม่ต้องทำ TDD (ทดสอบด้วยการเล่นจริงแทน)
- ถ้าจุดไหนใน SDS ไม่ชัดพอจะเขียนโค้ดได้ ให้ถามก่อน อย่าเดาเอง
- อธิบายแนวคิด/ขั้นตอนก่อนเขียนโค้ดเสมอ รอผู้ใช้โอเคก่อนเขียนจริง
- สั่งงานทีละฟังก์ชันเล็กๆ ไม่เขียนรวดเดียวทั้งระบบ

## ไม่ใช้ Skill.md จาก community ในรอบเขียนโค้ดแรก
เขียนโค้ดให้ทำงานได้ตาม SDS ของโปรเจ็คนี้ให้ครบก่อน ค่อยนำ skill.md อ้างอิง (ดู `docs/external-skills-reference.md`) มาเทียบปรับปรุงทีหลัง

## เกณฑ์ตำแหน่งวางของ (อ้างอิงจาก SDS)
```typescript
const PLACEMENT_THRESHOLD: Record<ItemSize, number> = {
  small: 20,
  medium: 35,
  large: 50,
};
```

## คำสั่งที่ใช้บ่อย
- `npm run build` — compile TypeScript
- `npm test` — รัน test ทั้งหมด
- `npm run test:watch` — รัน test แบบ watch mode
