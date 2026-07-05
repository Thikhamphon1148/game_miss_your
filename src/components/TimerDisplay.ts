// TimerDisplay = component แสดงเวลาถอยหลังใน hud-layer
// รับ container (hudLayer) แล้วสร้าง element แสดงเวลา
// main.ts เรียก update() ทุกวินาทีเพื่อรีเฟรชตัวเลข
export class TimerDisplay {
  private container: HTMLElement;
  private el: HTMLDivElement | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  render(timeRemaining: number): void {
    const el = document.createElement("div");
    el.className = "hud";
    el.style.cssText = `
      position: absolute;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 28px;
      font-weight: bold;
      color: #fff;
      background: rgba(0,0,0,0.45);
      padding: 6px 20px;
      border-radius: 8px;
      pointer-events: none;
      letter-spacing: 2px;
    `;
    el.textContent = this.format(timeRemaining);
    this.el = el;
    this.container.appendChild(el);
  }

  // update = เรียกทุกวินาทีจาก main.ts เพื่ออัปเดตตัวเลข
  update(timeRemaining: number): void {
    if (!this.el) return;
    this.el.textContent = this.format(timeRemaining);

    // เปลี่ยนสีเป็นแดงเมื่อเหลือ 60 วินาที — แจ้งเตือนผู้เล่น
    this.el.style.color = timeRemaining <= 60 ? "#ff6b6b" : "#fff";
  }

  // format = แปลงวินาทีเป็น MM:SS
  // เช่น 420 → "7:00", 65 → "1:05", 9 → "0:09"
  private format(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    // padStart(2, "0") = เติม 0 ข้างหน้าถ้าตัวเลขหลักเดียว เช่น 9 → "09"
    return `${m}:${String(s).padStart(2, "0")}`;
  }
}
