import { Level } from "../types/gameTypes";
import { levelRegistry } from "../data/levelRegistry";

// LevelSelectView = component ที่รับผิดชอบหน้าเลือกด่านทั้งหมด
// รับ 2 อย่าง:
//   container = element ที่จะ render ลงไป (#app)
//   onLevelSelect = callback ฟังก์ชันที่ main.ts ส่งมา เรียกเมื่อผู้เล่นกดเลือกด่าน
// ทำไมใช้ callback แทนการเปลี่ยน state ตรงๆ?
// เพราะ component ไม่ควรรู้จัก state กลาง — หน้าที่ของ component คือแค่แสดงผลและแจ้งเหตุการณ์
// main.ts เป็นคนตัดสินใจว่าจะทำอะไรต่อ
export class LevelSelectView {
  private container: HTMLElement;
  private onLevelSelect: (level: Level) => void;

  // constructor = ฟังก์ชันที่รันอัตโนมัติตอน new LevelSelectView(...)
  // private = field นี้ใช้ได้แค่ภายใน class นี้เท่านั้น ไฟล์อื่นแตะไม่ได้
  constructor(container: HTMLElement, onLevelSelect: (level: Level) => void) {
    this.container = container;
    this.onLevelSelect = onLevelSelect;
  }

  // render = วาด UI ลงใน container
  // เรียกครั้งเดียวตอนสร้าง ไม่ต้องเรียกซ้ำเพราะหน้านี้ไม่มี state ที่เปลี่ยนเองได้
  render(): void {
    this.container.innerHTML = "";

    const wrapper = document.createElement("div");
    wrapper.style.cssText = "text-align:center; padding: 60px 40px;";

    const title = document.createElement("h1");
    title.textContent = "Tidying Game";
    title.style.cssText = "font-size: 2rem; margin-bottom: 8px;";

    const subtitle = document.createElement("p");
    subtitle.textContent = "เลือกด่านที่จะเล่น";
    subtitle.style.cssText = "color: #aaa; margin-bottom: 40px;";

    const levelList = document.createElement("div");
    levelList.style.cssText = "display:flex; gap:16px; justify-content:center; flex-wrap:wrap;";

    // สร้างปุ่มสำหรับแต่ละด่านใน levelRegistry
    levelRegistry.forEach((level) => {
      const btn = this.createLevelButton(level);
      levelList.appendChild(btn);
    });

    wrapper.appendChild(title);
    wrapper.appendChild(subtitle);
    wrapper.appendChild(levelList);
    this.container.appendChild(wrapper);
  }

  // แยก logic สร้างปุ่มออกมาเป็น method ของตัวเอง เพราะทำหลายขั้นตอน
  // ถ้าใส่ไว้ใน render() จะยาวเกินไปอ่านยาก
  private createLevelButton(level: Level): HTMLButtonElement {
    const btn = document.createElement("button");

    // style ปุ่มตาม unlocked/locked
    btn.style.cssText = `
      padding: 24px 32px;
      font-size: 1rem;
      border-radius: 8px;
      border: 2px solid ${level.unlocked ? "#7bc67e" : "#555"};
      background-color: ${level.unlocked ? "#2d5a27" : "#222"};
      color: ${level.unlocked ? "#fff" : "#666"};
      cursor: ${level.unlocked ? "pointer" : "not-allowed"};
      min-width: 140px;
      transition: background-color 0.15s;
    `;

    // แสดงชื่อด่านและสถานะ
    btn.innerHTML = `
      <div style="font-size:0.75rem; margin-bottom:6px;">
        ${level.unlocked ? "✓ UNLOCKED" : "🔒 LOCKED"}
      </div>
      <div>${level.name}</div>
      <div style="font-size:0.75rem; margin-top:6px; color:#aaa;">
        ${level.items.length} items · ${level.timeLimit / 60} min
      </div>
    `;

    btn.disabled = !level.unlocked;

    if (level.unlocked) {
      // hover effect: สว่างขึ้นเมื่อเมาส์วางบน
      btn.addEventListener("mouseenter", () => {
        btn.style.backgroundColor = "#3d7a37";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.backgroundColor = "#2d5a27";
      });

      // เมื่อกดปุ่ม → แจ้ง main.ts ผ่าน callback
      btn.addEventListener("click", () => {
        this.onLevelSelect(level);
      });
    }

    return btn;
  }
}
