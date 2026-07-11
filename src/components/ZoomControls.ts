// ZoomControls = ปุ่ม + / − / รีเซ็ต ใน hud-layer สำหรับควบคุมมุมมองฉาก
// ไม่รู้จักค่า zoom/pan ปัจจุบันเอง แค่แจ้ง SceneView ผ่าน callback ให้ไปจัดการเอง
// (SceneView เก็บ zoom/pan state และเป็นคนแก้ค่าจริงทั้งหมด — ดู SceneView.ts)
export class ZoomControls {
  private container: HTMLElement;
  private onZoomIn: () => void;
  private onZoomOut: () => void;
  private onReset: () => void;

  constructor(
    container: HTMLElement,
    onZoomIn: () => void,
    onZoomOut: () => void,
    onReset: () => void
  ) {
    this.container = container;
    this.onZoomIn = onZoomIn;
    this.onZoomOut = onZoomOut;
    this.onReset = onReset;
  }

  render(): void {
    const wrapper = document.createElement("div");
    wrapper.style.cssText = `
      position: absolute;
      top: 24px;
      right: 24px;
      display: flex;
      gap: 8px;
      pointer-events: auto;
    `;

    const zoomInBtn = this.createButton("+", () => this.onZoomIn());
    const zoomOutBtn = this.createButton("−", () => this.onZoomOut());
    // ⟳ = สัญลักษณ์ลูกศรวนรอบ สื่อความหมาย "รีเซ็ต/กลับสู่ค่าเดิม" ทั่วไป
    const resetBtn = this.createButton("⟳", () => this.onReset());

    wrapper.appendChild(resetBtn);
    wrapper.appendChild(zoomOutBtn);
    wrapper.appendChild(zoomInBtn);
    this.container.appendChild(wrapper);
  }

  // createButton = สร้างปุ่มซ้ำแบบเดียวกันสำหรับทั้ง + และ − กันเขียนซ้ำ
  private createButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.style.cssText = `
      width: 40px;
      height: 40px;
      font-size: 20px;
      border-radius: 6px;
      border: none;
      background-color: #d9a441;
      color: #1a1a2e;
      cursor: pointer;
    `;
    btn.addEventListener("click", onClick);
    return btn;
  }
}
