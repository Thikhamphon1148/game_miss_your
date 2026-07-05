// FeedbackEffects = ให้ผลตอบรับทางสายตาเมื่อวาง item ถูกตำแหน่ง
// ตอนนี้ยังไม่มีไฟล์เสียงจริงในโปรเจ็ค จึงทำแค่ animation ก่อน
// เสียงจะเพิ่มทีหลังโดยแก้แค่ playCorrectPlacement() ไม่ต้องแตะที่เรียกใช้ใน main.ts
export class FeedbackEffects {
  // playCorrectPlacement = ใส่ animation "pop" ชั่วคราวบน element ที่วางถูก
  // el = element ของ item ที่เพิ่ง snap เข้าตำแหน่ง (จาก ItemView)
  playCorrectPlacement(el: HTMLElement): void {
    el.classList.add("pop-effect");

    // ลบ class ออกหลัง animation จบ เพื่อให้เล่นซ้ำได้ทุกครั้งที่วางถูกอีก
    // (ถ้าไม่ลบ class จะค้างอยู่ ครั้งต่อไป browser จะไม่ trigger animation ซ้ำ)
    el.addEventListener(
      "animationend",
      () => el.classList.remove("pop-effect"),
      { once: true } // once: true = ฟัง event นี้แค่ครั้งเดียวแล้วเลิกฟังเอง
    );
  }
}
