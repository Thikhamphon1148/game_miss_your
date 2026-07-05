// ZoomControls = ปุ่ม + / − ใน hud-layer สำหรับซูมฉากเข้า-ออก
// ไม่รู้จักค่า zoom ปัจจุบันเอง แค่แจ้ง main.ts ผ่าน callback ให้ไปจัดการเอง
// (main.ts เก็บ zoom state และเรียก sceneView.setZoom() จริง)
export class ZoomControls {
  private container: HTMLElement;
  private onZoomIn: () => void;
  private onZoomOut: () => void;

  constructor(container: HTMLElement, onZoomIn: () => void, onZoomOut: () => void) {
    this.container = container;
    this.onZoomIn = onZoomIn;
    this.onZoomOut = onZoomOut;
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
