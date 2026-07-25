// GameControls = ปุ่มหยุดชั่วคราว/ออกจากด่าน และ overlay ที่บังการเล่นตอน Pause
// Component นี้ไม่แก้ GameState เอง แต่แจ้ง main.ts ผ่าน callback เพื่อให้ main เป็นผู้ควบคุมเกม
export class GameControls {
  private container: HTMLElement;
  private onPauseChange: (paused: boolean) => void;
  private onExit: () => void;

  private paused = false;
  private controlsEl: HTMLDivElement | null = null;
  private pauseOverlayEl: HTMLDivElement | null = null;

  constructor(
    container: HTMLElement,
    onPauseChange: (paused: boolean) => void,
    onExit: () => void
  ) {
    this.container = container;
    this.onPauseChange = onPauseChange;
    this.onExit = onExit;
  }

  render(): void {
    const controls = document.createElement("div");
    controls.style.cssText = `
      position: absolute;
      top: 24px;
      left: 24px;
      display: flex;
      gap: 8px;
      pointer-events: auto;
      z-index: 101;
    `;

    const pauseButton = this.createButton("⏸ หยุด", () => this.setPaused(true));
    const exitButton = this.createButton("↩ ออกจากด่าน", this.onExit);
    controls.appendChild(pauseButton);
    controls.appendChild(exitButton);

    // Overlay อยู่ใน hud-layer ซึ่งอยู่เหนือ scene และ items-layer
    // จึงบัง pointer event ของฉาก, item และปุ่มกล่องทั้งหมดขณะ Pause
    const overlay = document.createElement("div");
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(10, 10, 24, 0.78);
      pointer-events: auto;
      z-index: 100;
    `;

    const panel = document.createElement("div");
    panel.style.cssText = `
      width: min(360px, calc(100vw - 40px));
      padding: 32px;
      border: 2px solid #d9a441;
      border-radius: 12px;
      background: #1a1a2e;
      text-align: center;
      box-shadow: 0 16px 50px rgba(0, 0, 0, 0.45);
    `;

    const heading = document.createElement("h2");
    heading.textContent = "หยุดชั่วคราว";
    heading.style.marginBottom = "24px";

    const resumeButton = this.createButton("▶ เล่นต่อ", () => this.setPaused(false));
    const overlayExitButton = this.createButton("↩ ออกจากด่าน", this.onExit);
    overlayExitButton.style.marginLeft = "8px";

    panel.appendChild(heading);
    panel.appendChild(resumeButton);
    panel.appendChild(overlayExitButton);
    overlay.appendChild(panel);

    this.container.appendChild(controls);
    this.container.appendChild(overlay);
    this.controlsEl = controls;
    this.pauseOverlayEl = overlay;
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.controlsEl) {
      this.controlsEl.style.display = paused ? "none" : "flex";
    }
    if (this.pauseOverlayEl) {
      this.pauseOverlayEl.style.display = paused ? "flex" : "none";
    }
    this.onPauseChange(this.paused);
  }

  private createButton(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement("button");
    button.textContent = label;
    button.style.cssText = `
      padding: 10px 16px;
      border: none;
      border-radius: 8px;
      background: #d9a441;
      color: #1a1a2e;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    `;
    button.addEventListener("click", onClick);
    return button;
  }
}
