import { SceneItem } from "../types/gameTypes";

// BoxButton = ปุ่มในกล่อง กดทีละครั้งเพื่อปล่อย item ที่ยังอยู่ใน "in_box" ออกมาลอย
// รับ:
//   container = hudLayer ที่จะวางปุ่ม
//   items     = รายการ item ทั้งหมดของด่าน (ใช้หา item ที่ยังไม่ถูกปล่อย)
//   onRelease = callback เรียกเมื่อปล่อย item สำเร็จ ส่ง item ที่ถูกปล่อยกลับไป
export class BoxButton {
  private container: HTMLElement;
  private items: SceneItem[];
  private onRelease: (item: SceneItem) => void;
  private el: HTMLButtonElement | null = null;

  constructor(
    container: HTMLElement,
    items: SceneItem[],
    onRelease: (item: SceneItem) => void
  ) {
    this.container = container;
    this.items = items;
    this.onRelease = onRelease;
  }

  render(): void {
    const button = document.createElement("button");
    button.textContent = "📦 กล่อง";
    button.style.cssText = `
      position: absolute;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 18px;
      padding: 12px 24px;
      border-radius: 8px;
      border: none;
      background-color: #d9a441;
      color: #1a1a2e;
      cursor: pointer;
      pointer-events: auto;
    `;

    button.addEventListener("click", () => this.handleClick());
    this.container.appendChild(button);
    this.el = button;
  }

  // getEl = คืน element ปุ่มกล่อง ให้ main.ts อ่านตำแหน่งจริงบนจอ
  // (ใช้เป็นจุดเริ่มต้นของ animation ตอน item ลอยออกมาจากกล่อง)
  getEl(): HTMLButtonElement | null {
    return this.el;
  }

  // handleClick = หา item ชิ้นแรกที่ยังเป็น "in_box" แล้วปล่อยออกมา
  // Array.find() = คืน element แรกที่ทำให้เงื่อนไขเป็นจริง หรือ undefined ถ้าไม่เจอ
  private handleClick(): void {
    const nextItem = this.items.find((item) => item.status === "in_box");
    if (!nextItem) return; // ปล่อยครบทุกชิ้นแล้ว ไม่ต้องทำอะไร

    nextItem.status = "floating";
    this.onRelease(nextItem);
  }
}
