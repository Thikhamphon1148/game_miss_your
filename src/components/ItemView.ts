import { SceneItem } from "../types/gameTypes";
import { clientToSceneFlat, sceneFlatToClient } from "./coordinateTransform";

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

  // render = สร้าง element แล้ววางที่ (startLeft, startTop) — ตำแหน่ง "จอดพัก" ปลายทาง
  // ถ้าส่ง fromLeft/fromTop มาด้วย (เช่น ตำแหน่งกล่อง) จะวาง element ที่จุดนั้นก่อน
  // แล้วเล่น animation เลื่อนไปจุดจอดพักจริง ให้ดูเหมือน "ลอยพุ่งออกมาจากกล่อง"
  render(startLeft: number, startTop: number, fromLeft?: number, fromTop?: number): void {
    const el = document.createElement("div");
    el.className = `item item--${this.item.size}`;
    el.dataset.itemId = this.item.id;

    const hasFlyIn = fromLeft !== undefined && fromTop !== undefined;
    el.style.left = `${hasFlyIn ? fromLeft : startLeft}px`;
    el.style.top = `${hasFlyIn ? fromTop : startTop}px`;

    el.addEventListener("pointerdown", this.onPointerDown.bind(this));
    el.addEventListener("pointermove", this.onPointerMove.bind(this));
    el.addEventListener("pointerup", this.onPointerUp.bind(this));

    this.el = el;
    this.container.appendChild(el);

    if (hasFlyIn) {
      // ต้องรอ 1 เฟรมก่อนใส่ transition + เปลี่ยนตำแหน่ง ไม่งั้น browser รวบตำแหน่งเริ่ม/จบ
      // เป็นค่าเดียวกัน (ยังไม่ทัน paint ตำแหน่งเริ่มต้นก่อน) ทำให้ไม่มี animation ให้เห็นเลย
      requestAnimationFrame(() => {
        el.style.transition = "left 0.3s ease-out, top 0.3s ease-out";
        el.style.left = `${startLeft}px`;
        el.style.top = `${startTop}px`;
        setTimeout(() => { el.style.transition = ""; }, 300);
      });
    }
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
    // เผื่อ nudgeWrong() ตั้ง transition ค้างไว้จากรอบก่อน — ลบทิ้งก่อนลากรอบใหม่
    // กัน left/top ตอนลากมี delay จาก transition (ต้องขยับตามเมาส์ทันที ไม่มี lag)
    this.el.style.transition = "";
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
  }

  // nudgeWrong = วางผิดตำแหน่ง — item "ลอยอิสระ" ต่อไปตรงนั้นเลย ไม่ดีดกลับไปจุดเริ่มต้น
  // แค่ดันออกจากจุด target เล็กน้อย (~18px) ให้รู้ว่าวางผิด แล้วค้างอยู่ที่ตำแหน่งใหม่นั้น
  // ผู้เล่นลากต่อจากตรงนี้ได้เลยในครั้งถัดไป — สมกับคอนเซปต์ไร้แรงโน้มถ่วง ไม่มีจุด "บ้าน" ให้กลับ
  nudgeWrong(): void {
    if (!this.el) return;

    const itemW = this.el.offsetWidth;
    const itemH = this.el.offsetHeight;
    // จุดกลาง item ตอนนี้ ในระบบ client — .items-layer เป็น position:fixed; inset:0
    // จุด (0,0) ของมันจึงตรงกับมุมซ้ายบนของ viewport พอดี ทำให้ el.style.left/top
    // ใช้แทนพิกัด client ได้ตรงๆ โดยไม่ต้องบวก offset ของ container เพิ่ม
    const centerX = parseFloat(this.el.style.left) + itemW / 2;
    const centerY = parseFloat(this.el.style.top) + itemH / 2;

    // ตำแหน่งของจุด target บนจอตอนนี้ (แปลงจาก flat correctPosition ด้วยฟังก์ชันกลางตัวเดียว
    // กับที่ SceneView ใช้ตอนซูม — รองรับทุกระดับซูม/pan ปัจจุบันโดยอัตโนมัติ)
    const targetClient = sceneFlatToClient(
      this.sceneEl,
      this.item.correctPosition.x,
      this.item.correctPosition.y
    );

    // ทิศทางที่จะดันออก = จาก target ไปหา item (เวกเตอร์ชี้ "ออกจาก" target)
    let dirX = centerX - targetClient.x;
    let dirY = centerY - targetClient.y;
    const length = Math.hypot(dirX, dirY);
    if (length === 0) {
      // กรณีพิเศษ: วางทับ target พอดีแต่ยังนับว่าผิด (เกิดยากมาก) — ดันลงล่างเป็นทิศ default
      dirX = 0;
      dirY = 1;
    } else {
      dirX /= length;
      dirY /= length;
    }

    const NUDGE_DISTANCE = 18;
    const newCenterX = centerX + dirX * NUDGE_DISTANCE;
    const newCenterY = centerY + dirY * NUDGE_DISTANCE;

    // ใส่ transition สั้นๆ ให้ดูเหมือน "ดีดออก" แทนการกระโดดตำแหน่งทันที
    // ลบทิ้งเองหลัง animation จบ (setTimeout ให้เวลาตรงกับ transition ด้านบน) กันไปค้าง
    // รบกวนตอนเริ่มลากรอบถัดไป (มี safety net อีกชั้นใน onPointerDown ด้วย)
    this.el.style.transition = "left 0.15s ease-out, top 0.15s ease-out";
    this.el.style.left = `${newCenterX - itemW / 2}px`;
    this.el.style.top = `${newCenterY - itemH / 2}px`;
    const el = this.el;
    setTimeout(() => { el.style.transition = ""; }, 150);
  }

  // getEl = คืน element ของ item ให้ main.ts ส่งต่อให้ FeedbackEffects เล่น animation ได้
  getEl(): HTMLDivElement | null {
    return this.el;
  }
}
