import { SceneItem } from "../types/gameTypes";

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
    el.className = `item item--${this.item.size}`;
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
    const itemCenterClient = {
      x: e.clientX - (e.clientX - this.dragStartClientX - itemW / 2),
      y: e.clientY - (e.clientY - this.dragStartClientY - itemH / 2),
    };
    // จุดกลาง item ณ ตอนปล่อยในระบบ client (viewport)
    const dropClientX = parseFloat(this.el.style.left) + itemW / 2
      + this.container.getBoundingClientRect().left;
    const dropClientY = parseFloat(this.el.style.top) + itemH / 2
      + this.container.getBoundingClientRect().top;

    const scenePos = this.clientToSceneFlat(dropClientX, dropClientY);
    this.onDrop(this.item, scenePos);
  }

  // clientToSceneFlat = แปลงพิกัด viewport → flat scene coordinate
  // ขั้นตอน:
  //   1. หาจุดกลางฉากบนหน้าจอ (center of bounding rect — valid เพราะ rotate around center)
  //   2. คำนวณ offset ของ drop point จากจุดกลางฉาก
  //   3. ดึง CSS transform matrix ของฉาก → ตัด translation ออก → เหลือแค่ rotation
  //   4. inverse rotation → ได้ offset ในพื้นที่ flat
  //   5. บวก half-size ฉากกลับเพื่อให้ origin อยู่ที่มุมซ้ายบน
  //
  // Phase 4-5: แทนฟังก์ชันนี้ทั้งหมดด้วย wasmModule.screenToFlat()
  private clientToSceneFlat(clientX: number, clientY: number): { x: number; y: number } {
    const sceneRect = this.sceneEl.getBoundingClientRect();

    // จุดกลางฉากในระบบ viewport
    // rotation ใน CSS เกิดรอบ transform-origin (กลาง element) → center ไม่ขยับ
    const centerX = sceneRect.left + sceneRect.width / 2;
    const centerY = sceneRect.top + sceneRect.height / 2;

    // offset ของ drop point จากจุดกลางฉาก (ในระบบ viewport)
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    // ดึง CSS transform matrix ของฉากจาก browser
    // getComputedStyle คืนค่า matrix ที่รวม translate(-50%,-50%) + rotateX + rotateZ
    const m = new DOMMatrix(getComputedStyle(this.sceneEl).transform);

    // ตัด translation ออก เหลือแค่ส่วน rotation
    // m41/m42/m43 = x/y/z translation ใน 4×4 matrix (column-major ของ CSS)
    m.m41 = 0;
    m.m42 = 0;
    m.m43 = 0;

    // inverse rotation: แปลง viewport offset → flat scene offset
    const flat = m.inverse().transformPoint(new DOMPoint(dx, dy, 0, 1));

    // เปลี่ยน origin จาก "กลางฉาก" → "มุมซ้ายบน" เพื่อให้ตรงกับ correctPosition
    return {
      x: flat.x + this.sceneEl.clientWidth / 2,
      y: flat.y + this.sceneEl.clientHeight / 2,
    };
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
  }

  // bounceBack = ส่ง item กลับตำแหน่งก่อนลาก (เมื่อวางผิด)
  bounceBack(): void {
    if (!this.el) return;
    this.el.style.left = `${this.elStartLeft}px`;
    this.el.style.top = `${this.elStartTop}px`;
  }

  // getEl = คืน element ของ item ให้ main.ts ส่งต่อให้ FeedbackEffects เล่น animation ได้
  getEl(): HTMLDivElement | null {
    return this.el;
  }
}
