import { SceneItem } from "../types/gameTypes";
import { clientToSceneFlat, sceneFlatToClient } from "./coordinateTransform";
import { isImageAssetSource } from "../graphics/assetLoader";

// ItemView = component ที่รับผิดชอบ item 1 ชิ้น — วาดและจัดการการลาก
// รับ 4 อย่าง:
//   container = .items-layer (position:fixed ครอบ viewport — item ลอยเหนือฉากได้อิสระ)
//   item      = ข้อมูล item ชิ้นนี้
//   sceneEl   = element ของฉาก ใช้คำนวณพิกัด flat จากพิกัดหน้าจอ
//   onDrop    = callback เรียกเมื่อผู้เล่นปล่อย item พร้อมพิกัด flat ในฉาก
export class ItemView {
  // ความเร็วลอยอยู่ในช่วงนี้ (pixel/วินาที) — ช้าพอให้จับบนมือถือได้
  // แต่เร็วพอให้มองเห็นชัดว่า item กำลังเคลื่อนที่ ไม่ได้หยุดค้าง
  private static readonly MIN_FLOAT_SPEED = 10;
  private static readonly MAX_FLOAT_SPEED = 18;
  private static readonly FLY_IN_DURATION_MS = 300;
  private static readonly NUDGE_DURATION_MS = 150;
  private static readonly EDGE_PADDING = 8;

  private container: HTMLElement;
  private item: SceneItem;
  private sceneEl: HTMLElement;
  private onDrop: (item: SceneItem, scenePos: { x: number; y: number }) => void;

  private el: HTMLDivElement | null = null;

  // floating state = ความเร็วและเฟรมล่าสุดของการลอยแบบไร้แรงโน้มถ่วง
  // ใช้ requestAnimationFrame เพื่อให้ browser ขยับ item ตามจังหวะวาดหน้าจอ
  private velocityX = 0;
  private velocityY = 0;
  private floatFrameId: number | null = null;
  private lastFloatTime = 0;
  private resumeFloatTimeout: ReturnType<typeof setTimeout> | null = null;
  private isPaused = false;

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

  // render = สร้าง element แล้ววางที่ (startLeft, startTop) — จุดส่งต่อเข้าสู่การลอยอิสระ
  // ถ้าส่ง fromLeft/fromTop มาด้วย (เช่น ตำแหน่งกล่อง) จะวาง element ที่จุดนั้นก่อน
  // แล้วเล่น animation เลื่อนไปจุดจอดพักจริง ให้ดูเหมือน "ลอยพุ่งออกมาจากกล่อง"
  render(startLeft: number, startTop: number, fromLeft?: number, fromTop?: number): void {
    const el = document.createElement("div");
    el.className = `item item--${this.item.size}`;
    el.dataset.itemId = this.item.id;

    if (isImageAssetSource(this.item.sprite)) {
      const spriteImage = document.createElement("img");
      spriteImage.src = this.item.sprite;
      spriteImage.alt = "";
      spriteImage.draggable = false;
      spriteImage.style.cssText = `
        width: 100%;
        height: 100%;
        object-fit: contain;
        image-rendering: pixelated;
        pointer-events: none;
      `;

      // ลบสี fallback เฉพาะเมื่อภาพพร้อมแสดงจริง หากไฟล์เสียกล่องสียังอยู่
      spriteImage.addEventListener("load", () => el.classList.add("item--has-sprite"));
      spriteImage.addEventListener("error", () => spriteImage.remove());
      el.appendChild(spriteImage);
    }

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
        const destination = this.keepInsideViewport(startLeft, startTop);
        el.style.left = `${destination.left}px`;
        el.style.top = `${destination.top}px`;
        this.scheduleFloating(ItemView.FLY_IN_DURATION_MS);
      });
    } else {
      const destination = this.keepInsideViewport(startLeft, startTop);
      el.style.left = `${destination.left}px`;
      el.style.top = `${destination.top}px`;
      this.startFloating();
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.el) return;
    // หยุดการลอยทันทีขณะผู้เล่นจับ เพื่อไม่ให้ item หนีจากนิ้วหรือเมาส์
    this.stopFloating();

    // ถ้าจับระหว่าง fly-in หรือ nudge ค่า style.left/top จะเป็น "ปลายทาง" ของ transition
    // แต่ getBoundingClientRect() คือจุดที่ผู้เล่นมองเห็นจริงในเฟรมนั้น จึงตรึง element
    // ไว้ที่ตำแหน่งจริงก่อนลบ transition เพื่อไม่ให้กระโดดหนีทันทีที่แตะ
    const currentRect = this.el.getBoundingClientRect();
    const containerRect = this.container.getBoundingClientRect();
    this.el.style.transition = "";
    this.el.style.left = `${currentRect.left - containerRect.left}px`;
    this.el.style.top = `${currentRect.top - containerRect.top}px`;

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

    // แปลงพิกัดหน้าจอ → flat scene coordinate ด้วยฟังก์ชันกลาง (ใช้ร่วมกับ SceneView ตอนซูม)
    const scenePos = clientToSceneFlat(this.sceneEl, dropClientX, dropClientY);
    this.onDrop(this.item, scenePos);
  }

  // startFloating = สุ่มทิศทางครั้งแรก แล้วเริ่มขยับต่อเนื่องทีละเฟรม
  // เก็บ velocity เดิมไว้เมื่อหยุดลาก เพื่อให้วางผิดแล้วลอยต่ออย่างเป็นธรรมชาติ
  private startFloating(): void {
    if (
      !this.el ||
      !this.el.isConnected ||
      this.isDragging ||
      this.isPaused ||
      this.item.status !== "floating" ||
      this.floatFrameId !== null
    ) {
      return;
    }

    if (this.velocityX === 0 && this.velocityY === 0) {
      const angle = Math.random() * Math.PI * 2;
      const speed =
        ItemView.MIN_FLOAT_SPEED +
        Math.random() * (ItemView.MAX_FLOAT_SPEED - ItemView.MIN_FLOAT_SPEED);
      this.velocityX = Math.cos(angle) * speed;
      this.velocityY = Math.sin(angle) * speed;
    }

    this.lastFloatTime = 0;
    this.floatFrameId = requestAnimationFrame((time) => this.updateFloating(time));
  }

  // updateFloating = คำนวณตำแหน่งใหม่จาก "ความเร็ว × เวลาที่ผ่านไป"
  // จึงเคลื่อนที่ด้วยความเร็วใกล้เคียงกันทั้งจอ 60Hz และ 120Hz
  private updateFloating(time: number): void {
    if (!this.el || !this.el.isConnected || this.item.status !== "floating") {
      this.floatFrameId = null;
      this.lastFloatTime = 0;
      return;
    }

    if (this.lastFloatTime === 0) {
      this.lastFloatTime = time;
    }

    // จำกัด delta ไม่เกิน 50ms ป้องกัน item กระโดดไกลเมื่อกลับมาจากแท็บที่ถูกพักไว้
    const deltaSeconds = Math.min((time - this.lastFloatTime) / 1000, 0.05);
    this.lastFloatTime = time;

    let nextLeft = parseFloat(this.el.style.left) + this.velocityX * deltaSeconds;
    let nextTop = parseFloat(this.el.style.top) + this.velocityY * deltaSeconds;

    const minLeft = ItemView.EDGE_PADDING;
    const minTop = ItemView.EDGE_PADDING;
    const maxLeft = Math.max(minLeft, window.innerWidth - this.el.offsetWidth - ItemView.EDGE_PADDING);
    const maxTop = Math.max(minTop, window.innerHeight - this.el.offsetHeight - ItemView.EDGE_PADDING);

    // ชนขอบแล้วกลับเครื่องหมายความเร็วแกนนั้น ทำให้สะท้อนกลับเหมือนวัตถุไร้แรงโน้มถ่วง
    if (nextLeft <= minLeft) {
      nextLeft = minLeft;
      this.velocityX = Math.abs(this.velocityX);
    } else if (nextLeft >= maxLeft) {
      nextLeft = maxLeft;
      this.velocityX = -Math.abs(this.velocityX);
    }

    if (nextTop <= minTop) {
      nextTop = minTop;
      this.velocityY = Math.abs(this.velocityY);
    } else if (nextTop >= maxTop) {
      nextTop = maxTop;
      this.velocityY = -Math.abs(this.velocityY);
    }

    this.el.style.left = `${nextLeft}px`;
    this.el.style.top = `${nextTop}px`;
    this.floatFrameId = requestAnimationFrame((nextTime) => this.updateFloating(nextTime));
  }

  private stopFloating(): void {
    if (this.floatFrameId !== null) {
      cancelAnimationFrame(this.floatFrameId);
      this.floatFrameId = null;
    }
    if (this.resumeFloatTimeout !== null) {
      clearTimeout(this.resumeFloatTimeout);
      this.resumeFloatTimeout = null;
    }
    this.lastFloatTime = 0;
  }

  // scheduleFloating = รอให้ animation พุ่งออกจากกล่องหรือ nudge จบก่อน
  // แล้วจึงลบ transition และส่งต่อให้วงจรลอย เพื่อไม่ให้สอง animation แย่งแก้ left/top พร้อมกัน
  private scheduleFloating(delayMs: number): void {
    this.stopFloating();
    this.resumeFloatTimeout = setTimeout(() => {
      this.resumeFloatTimeout = null;
      if (this.el) this.el.style.transition = "";
      this.startFloating();
    }, delayMs);
  }

  // บังคับตำแหน่งให้อยู่ใน viewport รวมขนาดของ item และช่องว่างจากขอบ
  // ใช้ทั้งตอนบินออกจากกล่องและตอน nudge เพื่อไม่ให้เริ่มลอยจากนอกจอ
  private keepInsideViewport(left: number, top: number): { left: number; top: number } {
    if (!this.el) return { left, top };

    const minLeft = ItemView.EDGE_PADDING;
    const minTop = ItemView.EDGE_PADDING;
    const maxLeft = Math.max(minLeft, window.innerWidth - this.el.offsetWidth - ItemView.EDGE_PADDING);
    const maxTop = Math.max(minTop, window.innerHeight - this.el.offsetHeight - ItemView.EDGE_PADDING);

    return {
      left: Math.min(Math.max(left, minLeft), maxLeft),
      top: Math.min(Math.max(top, minTop), maxTop),
    };
  }

  // setPaused = หยุด/เริ่มเฉพาะ animation ของ item โดยไม่เปลี่ยน status หรือ velocity
  // เมื่อกลับมาเล่น item จึงลอยต่อด้วยทิศทางเดิม ไม่สุ่มใหม่และไม่เสียความคืบหน้า
  setPaused(paused: boolean): void {
    this.isPaused = paused;

    if (paused) {
      if (this.el && this.item.status === "floating") {
        // กรณี Pause จากการแตะอีกนิ้วระหว่างลาก ให้ยกเลิก drag โดยไม่ตรวจการวาง
        this.isDragging = false;
        this.el.style.cursor = "grab";
        this.el.style.zIndex = "1";

        // ตรึงตำแหน่งที่มองเห็นจริง หาก Pause เกิดระหว่าง fly-in หรือ nudge transition
        const currentRect = this.el.getBoundingClientRect();
        const containerRect = this.container.getBoundingClientRect();
        this.stopFloating();
        this.el.style.transition = "";
        this.el.style.left = `${currentRect.left - containerRect.left}px`;
        this.el.style.top = `${currentRect.top - containerRect.top}px`;
      } else {
        this.stopFloating();
      }
      return;
    }

    this.startFloating();
  }

  // snapToCorrect = ย้าย item เข้าไปใน .scene พร้อมวางที่ correctPosition (flat coordinate)
  // เมื่ออยู่ใน .scene แล้ว CSS transform ของฉากจัดการ visual ให้อัตโนมัติ
  // ไม่ต้องคำนวณพิกัดหน้าจอเองเลย
  snapToCorrect(): void {
    if (!this.el) return;

    // วางถูกแล้วหยุดวงจรลอยถาวรก่อนย้าย element เข้าไปในฉาก
    this.stopFloating();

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

  // nudgeWrong = วางผิดตำแหน่ง — item ไม่ดีดกลับไปจุดเริ่มต้น
  // ดันออกจาก target เล็กน้อย (~18px) ให้รู้ว่าวางผิด แล้วกลับไปลอยอิสระจากตำแหน่งใหม่
  // ผู้เล่นจับลากต่อจากจุดที่มันลอยอยู่ได้ — สมกับคอนเซปต์ไร้แรงโน้มถ่วง ไม่มีจุด "บ้าน" ให้กลับ
  nudgeWrong(): void {
    if (!this.el) return;

    // ป้องกันวงจรลอยแก้ตำแหน่งซ้อนกับ transition ของ nudge
    this.stopFloating();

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
    const nudgedPosition = this.keepInsideViewport(
      newCenterX - itemW / 2,
      newCenterY - itemH / 2
    );

    // ใส่ transition สั้นๆ ให้ดูเหมือน "ดีดออก" แทนการกระโดดตำแหน่งทันที
    // ลบทิ้งเองหลัง animation จบ (setTimeout ให้เวลาตรงกับ transition ด้านบน) กันไปค้าง
    // รบกวนตอนเริ่มลากรอบถัดไป (มี safety net อีกชั้นใน onPointerDown ด้วย)
    this.el.style.transition = "left 0.15s ease-out, top 0.15s ease-out";
    this.el.style.left = `${nudgedPosition.left}px`;
    this.el.style.top = `${nudgedPosition.top}px`;
    this.scheduleFloating(ItemView.NUDGE_DURATION_MS);
  }

  // getEl = คืน element ของ item ให้ main.ts ส่งต่อให้ FeedbackEffects เล่น animation ได้
  getEl(): HTMLDivElement | null {
    return this.el;
  }
}
