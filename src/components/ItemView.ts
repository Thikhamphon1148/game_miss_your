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
  //   3. แก้สมการเชิงเส้น 2 ตัวแปร (2x2 affine) จาก transform matrix ของฉาก
  //   4. บวก half-size ฉากกลับเพื่อให้ origin อยู่ที่มุมซ้ายบน
  //
  // หมายเหตุ: เดิมใช้วิธี invert matrix 4x4 ทั้งก้อนโดยสมมติว่า z=0 ซึ่งผิด
  // เพราะฉากหมุนแบบ compound (rotateX ตามด้วย rotateZ) ทำให้จุดที่แปลงแล้วมี z ไม่เท่ากับ 0 จริง
  // (browser drop ค่า z ทิ้งตอนวาดบนจอเพราะไม่ได้ตั้ง perspective) การ invert แบบสมมติ z=0
  // จึงคำนวณย้อนกลับผิด วิธีใหม่นี้ใช้แค่ 4 ค่า (m11,m12,m21,m22) ที่เป็นส่วนหมุน/สเกลอย่างเดียว
  // ไม่ต้องยุ่งกับ z เลย จึงถูกต้องเสมอไม่ว่าจะหมุนแบบไหน
  //
  // ทำไมไม่ต้องใช้ m41/m42 (translation) เลย: การหมุน/สเกลรอบจุดกึ่งกลางกล่อง (transform-origin)
  // ทำให้ bounding box จาก getBoundingClientRect() ยังคง "centered" อยู่ที่จุดกึ่งกลางเดิมเสมอ
  // (คุณสมบัติ point-symmetry ของการหมุน/สเกลรอบจุดตัวเอง) ส่วน translate(-50%,-50%) ใน CSS
  // ก็แค่ขยับทั้ง rect center และผลลัพธ์การแปลงจุดไปพร้อมกันเท่าๆ กัน พิสูจน์ได้ว่าพจน์ translation
  // (m41,m42) หักล้างกันหมดพอดี เหลือแค่: screenPos = rectCenter + R * localPointRelativeToCenter
  // (R = ส่วนหมุน/สเกลอย่างเดียวจาก matrix ไม่รวม translation)
  //
  // Phase 4-5: แทนฟังก์ชันนี้ทั้งหมดด้วย wasmModule.screenToFlat()
  private clientToSceneFlat(clientX: number, clientY: number): { x: number; y: number } {
    const sceneRect = this.sceneEl.getBoundingClientRect();

    // จุดกลางฉากในระบบ viewport
    // rotation ใน CSS เกิดรอบ transform-origin (กลาง element) → center ไม่ขยับ
    const centerX = sceneRect.left + sceneRect.width / 2;
    const centerY = sceneRect.top + sceneRect.height / 2;

    // offset ของ drop point จากจุดกลางฉาก (ในระบบ viewport)
    // = R * localPointRelativeToCenter พอดี (ไม่มี translation ปน เพราะหักล้างกันไปแล้วตามที่พิสูจน์ข้างบน)
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    // ดึง CSS transform matrix ของฉากจาก browser (เอาแค่ m11,m12,m21,m22 มาใช้)
    const m = new DOMMatrix(getComputedStyle(this.sceneEl).transform);

    // แก้ระบบสมการเชิงเส้น 2 ตัวแปร ด้วย Cramer's rule: dx = m11*localX + m21*localY ; dy = m12*localX + m22*localY
    const det = m.m11 * m.m22 - m.m21 * m.m12;
    const localX = (dx * m.m22 - m.m21 * dy) / det;
    const localY = (m.m11 * dy - dx * m.m12) / det;

    // เปลี่ยน origin จาก "กลางฉาก" → "มุมซ้ายบน" เพื่อให้ตรงกับ correctPosition
    // ใช้ offsetWidth/Height (ขนาดเต็มรวม border) ไม่ใช่ clientWidth/Height (ไม่รวม border)
    // เพราะ clientWidth เพี้ยนไปไม่กี่ px จาก border ทำให้ origin ผิดตำแหน่ง
    return {
      x: localX + this.sceneEl.offsetWidth / 2,
      y: localY + this.sceneEl.offsetHeight / 2,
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
