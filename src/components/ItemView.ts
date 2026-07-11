import { SceneItem } from "../types/gameTypes";
import { clientToSceneFlat } from "./coordinateTransform";

// ItemView = component ที่รับผิดชอบ item 1 ชิ้น — วาดและจัดการการลาก
// รับ 4 อย่าง:
//   container = .items-layer (position:fixed ครอบ viewport — item ลอยเหนือฉากได้อิสระ)
//   item      = ข้อมูล item ชิ้นนี้
//   sceneEl   = element ของฉาก ใช้คำนวณพิกัด flat จากพิกัดหน้าจอ
//   onDrop    = callback เรียกเมื่อผู้เล่นปล่อย item พร้อมพิกัด flat ในฉาก
export class ItemView {
  private container: HTMLElement;
  private item: SceneItem;
  private sceneEl: HTMLElement;
  private onDrop: (item: SceneItem, scenePos: { x: number; y: number }) => void;

  private el: HTMLDivElement | null = null;

  // drag state = ข้อมูลที่ต้องจำตลอดช่วงที่กำลังลาก
  private isDragging = false;
  private dragStartClientX = 0;
  private dragStartClientY = 0;
  private elStartLeft = 0;
  private elStartTop = 0;

  constructor(
    container: HTMLElement,
    item: SceneItem,
    sceneEl: HTMLElement,
    onDrop: (item: SceneItem, scenePos: { x: number; y: number }) => void
  ) {
    this.container = container;
    this.item = item;
    this.sceneEl = sceneEl;
    this.onDrop = onDrop;
  }

  render(startLeft: number, startTop: number): void {
    const el = document.createElement("div");
    // item--floating-idle = คลาสที่ทำให้ลอยขึ้นลงเบาๆ อัตโนมัติ (ดู @keyframes ใน main.css)
    // item ที่เพิ่งถูกปล่อยจากกล่องยังไม่ถูกจับลาก จึงเริ่มด้วยคลาสนี้ตั้งแต่แรกเลย
    el.className = `item item--${this.item.size} item--floating-idle`;
    el.dataset.itemId = this.item.id;
    el.style.left = `${startLeft}px`;
    el.style.top = `${startTop}px`;

    el.addEventListener("pointerdown", this.onPointerDown.bind(this));
    el.addEventListener("pointermove", this.onPointerMove.bind(this));
    el.addEventListener("pointerup", this.onPointerUp.bind(this));

    this.el = el;
    this.container.appendChild(el);
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.el) return;
    this.isDragging = true;
    this.dragStartClientX = e.clientX;
    this.dragStartClientY = e.clientY;
    this.elStartLeft = parseFloat(this.el.style.left);
    this.elStartTop = parseFloat(this.el.style.top);
    this.el.setPointerCapture(e.pointerId);
    this.el.style.zIndex = "100";
    this.el.style.cursor = "grabbing";

    // หยุดลอยอัตโนมัติทันทีที่ผู้เล่นเริ่มจับ — ไม่งั้น animation (transform) กับตำแหน่งลาก
    // (left/top ที่ onPointerMove ควบคุม) จะซ้อนกันดูกระตุก
    this.el.classList.remove("item--floating-idle");
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isDragging || !this.el) return;
    const dx = e.clientX - this.dragStartClientX;
    const dy = e.clientY - this.dragStartClientY;
    this.el.style.left = `${this.elStartLeft + dx}px`;
    this.el.style.top = `${this.elStartTop + dy}px`;
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.isDragging || !this.el) return;
    this.isDragging = false;
    this.el.style.cursor = "grab";
    this.el.style.zIndex = "1";

    // --- Phase 1-3: แปลงพิกัดหน้าจอ → flat scene coordinate ด้วย DOMMatrix ---
    // Phase 4-5: แทนบล็อกนี้ด้วย wasmModule.screenToFlat(e.clientX, e.clientY, sceneEl)
    const itemW = this.el.offsetWidth;
    const itemH = this.el.offsetHeight;
    // จุดกลาง item ณ ตอนปล่อยในระบบ client (viewport)
    const dropClientX = parseFloat(this.el.style.left) + itemW / 2
      + this.container.getBoundingClientRect().left;
    const dropClientY = parseFloat(this.el.style.top) + itemH / 2
      + this.container.getBoundingClientRect().top;

    // แปลงพิกัดหน้าจอ → flat scene coordinate ด้วยฟังก์ชันกลาง (ใช้ร่วมกับ SceneView ตอนซูม)
    const scenePos = clientToSceneFlat(this.sceneEl, dropClientX, dropClientY);
    this.onDrop(this.item, scenePos);
  }

  // snapToCorrect = ย้าย item เข้าไปใน .scene พร้อมวางที่ correctPosition (flat coordinate)
  // เมื่ออยู่ใน .scene แล้ว CSS transform ของฉากจัดการ visual ให้อัตโนมัติ
  // ไม่ต้องคำนวณพิกัดหน้าจอเองเลย
  snapToCorrect(): void {
    if (!this.el) return;

    // ย้ายจาก .items-layer → .scene
    this.container.removeChild(this.el);
    this.sceneEl.appendChild(this.el);

    const itemW = this.el.offsetWidth;
    const itemH = this.el.offsetHeight;

    // วางด้วย flat coordinate โดยตรง — .scene transform ทำให้ดูถูกต้องบนหน้าจอ
    this.el.style.left = `${this.item.correctPosition.x - itemW / 2}px`;
    this.el.style.top = `${this.item.correctPosition.y - itemH / 2}px`;
    this.el.style.zIndex = "2";
    this.el.style.cursor = "default";
    this.el.style.pointerEvents = "none";
    // item วางถูกที่แล้ว ไม่ต้องลอยอีกต่อไป (เผื่อกรณี class ยังไม่ถูกลบตอน pointerdown)
    this.el.classList.remove("item--floating-idle");
  }

  // bounceBack = ส่ง item กลับตำแหน่งก่อนลาก (เมื่อวางผิด)
  bounceBack(): void {
    if (!this.el) return;
    this.el.style.left = `${this.elStartLeft}px`;
    this.el.style.top = `${this.elStartTop}px`;
    // วางผิดที่ ยังเป็น item ที่ลอยอยู่ ("floating") — ให้กลับมาลอยอัตโนมัติต่อ
    this.el.classList.add("item--floating-idle");
  }

  // getEl = คืน element ของ item ให้ main.ts ส่งต่อให้ FeedbackEffects เล่น animation ได้
  getEl(): HTMLDivElement | null {
    return this.el;
  }
}
