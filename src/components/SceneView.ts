import { Level, SceneItem } from "../types/gameTypes";
import { isImageAssetSource } from "../graphics/assetLoader";
import { clientToSceneFlat, sceneFlatToClient } from "./coordinateTransform";

// SceneView = component ที่รับผิดชอบวาดฉากเกม (พื้นที่ isometric)
// รับ 2 อย่าง:
//   container = element #app ที่จะ render ลงไป
//   level     = ข้อมูลด่าน (items + positions)
export class SceneView {
  private container: HTMLElement;
  private level: Level;
  // sceneEl = div ฉากจริง เก็บไว้เพื่อให้ method อื่นเข้าถึงได้
  private sceneEl: HTMLDivElement | null = null;
  // panEl = div ห่อฉากอีกชั้น ใช้ translate ล้วนๆ (ไม่หมุน/ไม่สเกล) สำหรับ "เลื่อน" ฉาก
  // ตอนซูมที่จุดเคอร์เซอร์/นิ้ว (ดู zoomAtClientPoint ด้านล่าง)
  private panEl: HTMLDivElement | null = null;

  // zoom/panX/panY = state เดียวที่ SceneView ถือเอง (แหล่งความจริงเดียว — single source of truth)
  // ปุ่ม +/-, สกอลล์เมาส์, และ pinch สองนิ้ว ล้วนแก้ค่าพวกนี้ผ่าน method ของ SceneView ทั้งหมด
  // ไม่ให้ main.ts เก็บตัวแปร zoom แยกเองอีก เพราะจะกลายเป็นสอง source of truth ที่ไม่ตรงกันได้
  private zoom = 1;
  private panX = 0;
  private panY = 0;

  // activePointers = pointer ที่กำลังแตะฉากอยู่ตอนนี้
  // ใช้ตัดสินทั้ง pan (เหลือ pointer เดียว) และ pinch-to-zoom (มี 2 pointer พร้อมกัน) — ดู
  // onScenePointerMove ด้านล่าง จำนวน pointer ที่ค้างอยู่ตอนนี้เป็นตัวกำหนดว่าจะ pan หรือ pinch
  // key = pointerId ที่ browser กำหนดให้แต่ละนิ้ว/เมาส์ไม่ซ้ำกัน
  private activePointers = new Map<number, { x: number; y: number }>();
  // pinchDistance = ระยะห่างระหว่างสองนิ้วครั้งล่าสุด ใช้เทียบว่าบีบเข้า/ถ่างออกกี่ % ในแต่ละ move
  private pinchDistance = 0;

  constructor(container: HTMLElement, level: Level) {
    this.container = container;
    this.level = level;
  }

  render(): void {
    this.container.innerHTML = "";

    // panEl = ตัวห่อชั้นนอกสุด รับผิดชอบแค่ "เลื่อนตำแหน่ง" (translate) ล้วนๆ
    // แยกจาก .scene (ที่หมุน+สเกล) เพื่อให้คณิตศาสตร์ใน coordinateTransform.ts ยังใช้ได้ตรงๆ
    // (สูตรนั้นสมมติว่า sceneEl หมุน/สเกลรอบจุดกึ่งกลางตัวเอง ถ้าเอา pan ไปรวมในตัวเดียวกับ
    // sceneEl จะทำให้จุดกึ่งกลางขยับเวลา pan และสูตรพังทันที)
    const panEl = document.createElement("div");
    panEl.className = "scene-pan";
    this.panEl = panEl;

    // sceneEl = div ฉากจริงที่ถูก CSS transform ให้เอียงเป็น isometric
    // ใช้ class .scene ที่นิยามไว้ใน main.css
    const sceneEl = document.createElement("div");
    sceneEl.className = "scene";
    this.sceneEl = sceneEl;

    // backgroundScene เป็น path ภาพจริงเมื่อไม่ใช่ค่า placeholder
    // สีเขียวจาก CSS ยังคงอยู่ด้านล่างและทำหน้าที่ fallback หากภาพโหลดไม่สำเร็จ
    if (isImageAssetSource(this.level.backgroundScene)) {
      sceneEl.style.backgroundImage = `url("${this.level.backgroundScene}")`;
      sceneEl.style.backgroundSize = "cover";
      sceneEl.style.backgroundPosition = "center";
      sceneEl.style.backgroundRepeat = "no-repeat";
      sceneEl.style.imageRendering = "pixelated";
    }

    // วาด target spot ทุกชิ้น
    this.level.items.forEach((item) => {
      sceneEl.appendChild(this.createTargetSpot(item));
    });

    panEl.appendChild(sceneEl);
    this.container.appendChild(panEl);

    this.attachZoomGestures(sceneEl);
  }

  // attachZoomGestures = ผูก event สำหรับซูมด้วยสกอลล์เมาส์ (wheel) และ pinch สองนิ้ว (pointer events)
  // ผูกไว้ที่ sceneEl เอง (ไม่ใช่ container/.scene-layer) เพราะ .scene-layer ตั้ง pointer-events:none
  // ไว้ (กันไม่ให้บัง item/ปุ่มที่อยู่ layer อื่น) — .scene ใน main.css เปิด pointer-events:auto
  // เฉพาะตัวเองแทน จึงรับ wheel/pointer event ได้เฉพาะตอนเมาส์/นิ้วอยู่เหนือฉากจริงๆ
  private attachZoomGestures(sceneEl: HTMLDivElement): void {
    // { passive: false } จำเป็นเพราะเราเรียก e.preventDefault() ข้างในเพื่อกัน browser scroll หน้าเว็บ
    // (ปกติ wheel listener เป็น passive โดย default เพื่อ performance แต่ preventDefault ต้องปิด passive)
    sceneEl.addEventListener("wheel", this.onWheel.bind(this), { passive: false });
    sceneEl.addEventListener("pointerdown", this.onScenePointerDown.bind(this));
    sceneEl.addEventListener("pointermove", this.onScenePointerMove.bind(this));
    sceneEl.addEventListener("pointerup", this.onScenePointerUp.bind(this));
    sceneEl.addEventListener("pointercancel", this.onScenePointerUp.bind(this));
  }

  // onWheel = สกอลล์เมาส์ 1 ครั้ง = ซูมเข้า/ออกที่จุดเมาส์ชี้
  // ใช้ตัวคูณ exponential แทน step คงที่ เพราะ deltaY มาไม่เท่ากันในแต่ละอุปกรณ์
  // (เมาส์ปกติส่งเป็นก้อนใหญ่ ~100 ต่อคลิกล้อ, trackpad ส่งค่าเล็กต่อเนื่อง)
  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const SENSITIVITY = 0.001;
    const factor = Math.exp(-e.deltaY * SENSITIVITY);
    this.zoomAtClientPoint(e.clientX, e.clientY, this.zoom * factor);
  }

  private onScenePointerDown(e: PointerEvent): void {
    // setPointerCapture = บังคับให้ pointer event ต่อจากนี้ (move/up) ส่งมาที่ element นี้เสมอ
    // แม้นิ้ว/เมาส์จะเลื่อนออกนอกขอบ element ไปแล้วก็ตาม กัน event หลุดหายระหว่าง pinch
    // ห่อด้วย try/catch เพราะ browser ปฏิเสธ capture ได้ในบางกรณี (เช่น pointer ถูกปล่อยไปแล้ว)
    // ไม่อยากให้ error ตรงนี้ทำให้ handler ทั้งก้อนพังจนไม่ได้บันทึก pointer ลง activePointers
    try {
      this.sceneEl?.setPointerCapture(e.pointerId);
    } catch {
      // capture ไม่สำเร็จก็ไม่เป็นไร — ยังติดตาม pointer ต่อได้ปกติ แค่เสี่ยงหลุดถ้านิ้วออกนอกขอบ
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      this.pinchDistance = this.currentPointerDistance();
    }
  }

  private onScenePointerMove(e: PointerEvent): void {
    // previous = ตำแหน่ง pointer นี้ครั้งก่อนหน้า (ก่อนจะทับด้วยตำแหน่งใหม่ด้านล่าง)
    // ต้องอ่านไว้ก่อน เพราะ pan ต้องรู้ "ระยะที่ลากไป" ไม่ใช่แค่ตำแหน่งปัจจุบัน
    const previous = this.activePointers.get(e.pointerId);
    if (!previous) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // มี pointer เดียวกำลังลาก = pan (เลื่อนฉากตรงๆ ตามระยะทางที่ลาก ไม่ต้องคำนวณจุดอ้างอิงซับซ้อน
    // แบบซูม เพราะ pan ไม่มีจุด "คงที่" ให้ยึด แค่เลื่อนตามนิ้ว/เมาส์ไปเรื่อยๆ)
    if (this.activePointers.size === 1) {
      this.panX += e.clientX - previous.x;
      this.panY += e.clientY - previous.y;
      this.applyPan();
      return;
    }

    // ซูมด้วย pinch เกิดขึ้นเฉพาะตอนมี 2 นิ้วแตะพร้อมกันเท่านั้น
    if (this.activePointers.size === 2) {
      const newDistance = this.currentPointerDistance();
      if (this.pinchDistance > 0) {
        // อัตราส่วนระยะห่างใหม่/เก่า = อัตราส่วนที่ควรซูม (บีบเข้า < 1, ถ่างออก > 1)
        const ratio = newDistance / this.pinchDistance;
        const mid = this.pointerMidpoint();
        this.zoomAtClientPoint(mid.x, mid.y, this.zoom * ratio);
      }
      this.pinchDistance = newDistance;
    }
  }

  private onScenePointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    // เหลือนิ้วเดียวหรือไม่เหลือเลย = ไม่ใช่ pinch แล้ว รีเซ็ตระยะอ้างอิง
    if (this.activePointers.size < 2) this.pinchDistance = 0;
  }

  // currentPointerDistance/pointerMidpoint = คำนวณระยะห่างและจุดกึ่งกลางระหว่าง 2 นิ้วที่แตะอยู่
  private currentPointerDistance(): number {
    const pts = Array.from(this.activePointers.values());
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private pointerMidpoint(): { x: number; y: number } {
    const pts = Array.from(this.activePointers.values());
    return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  }

  // zoomAtClientPoint = ซูมโดยให้จุด (clientX,clientY) บนจอ "อยู่นิ่งกับที่" ไม่ขยับไปไหน
  // ใช้ทั้งกับสกอลล์เมาส์ (จุด = ตำแหน่งเมาส์) และ pinch (จุด = กึ่งกลางสองนิ้ว)
  private zoomAtClientPoint(clientX: number, clientY: number, targetZoom: number): void {
    if (!this.sceneEl) return;

    // ขั้น 1: หาว่าจุดที่เมาส์/นิ้วชี้ ตรงกับ flat coordinate ไหนในฉาก (ก่อนเปลี่ยนซูม)
    const anchorFlat = clientToSceneFlat(this.sceneEl, clientX, clientY);

    // ขั้น 2: เปลี่ยนซูมจริง (จะ clamp ค่าให้อยู่ในช่วงที่กำหนดให้อัตโนมัติ)
    this.setZoom(targetZoom);

    // ขั้น 3: ดูว่าจุด flat เดิมนั้น ตอนนี้ไปโผล่ตรงไหนบนจอ (หลังซูมเปลี่ยนไปแล้ว)
    const movedTo = sceneFlatToClient(this.sceneEl, anchorFlat.x, anchorFlat.y);

    // ขั้น 4: ชดเชยส่วนต่างด้วย pan (เลื่อนฉาก) ให้จุดเดิมกลับไปอยู่ใต้เมาส์/นิ้วเหมือนเดิม
    this.panX += clientX - movedTo.x;
    this.panY += clientY - movedTo.y;
    this.applyPan();
  }

  private applyPan(): void {
    if (!this.panEl) return;
    this.panEl.style.transform = `translate(${this.panX}px, ${this.panY}px)`;
  }

  // วาด target spot = วงกลมจางๆ บอกว่าของชิ้นนี้ต้องวางตรงไหน
  // ขนาดสัมพันธ์กับ ItemSize เพื่อให้ดูสมเหตุสมผล
  private createTargetSpot(item: SceneItem): HTMLDivElement {
    const spot = document.createElement("div");

    // ขนาด target spot ตาม size — ใหญ่กว่า item นิดหน่อยเพื่อให้เห็นชัด
    const sizeMap = { small: 40, medium: 60, large: 80 };
    const size = sizeMap[item.size];

    // position: absolute = วางตามพิกัดที่กำหนด ไม่เข้าไปอยู่ใน flow ปกติของ HTML
    // translate(-50%, -50%) = ขยับ origin จากมุมซ้ายบนมาที่กลาง
    // ทำให้ correctPosition ชี้ที่ "จุดกลาง" ของ spot ไม่ใช่มุม
    spot.style.cssText = `
      position: absolute;
      left: ${item.correctPosition.x}px;
      top: ${item.correctPosition.y}px;
      width: ${size}px;
      height: ${size}px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      border: 2px dashed ${this.spotColor(item)};
      background-color: ${this.spotColor(item)}22;
      box-sizing: border-box;
    `;

    // data-item-id = เก็บ id ไว้บน element เพื่อให้ drop logic หา item ตรงนี้ได้ทีหลัง
    spot.dataset.itemId = item.id;
    spot.dataset.role = "target-spot";

    if (isImageAssetSource(item.targetSprite)) {
      const targetImage = document.createElement("img");
      targetImage.src = item.targetSprite;
      targetImage.alt = "";
      targetImage.draggable = false;
      targetImage.style.cssText = `
        width: 100%;
        height: 100%;
        object-fit: contain;
        image-rendering: pixelated;
        pointer-events: none;
      `;

      // เปลี่ยนจากวงกลม fallback เป็นภาพเงาเฉพาะเมื่อไฟล์โหลดสำเร็จจริง
      targetImage.addEventListener("load", () => {
        spot.dataset.hasTargetSprite = "true";
        spot.style.border = "none";
        spot.style.backgroundColor = "transparent";
        // ป้องกัน race: หากผู้เล่นวางสำเร็จก่อน load event ถูกส่งมา ต้องไม่แสดงเป้าหมายกลับขึ้นมา
        spot.style.opacity = item.status === "placed" ? "0" : "0.42";
      });
      targetImage.addEventListener("error", () => targetImage.remove());
      spot.appendChild(targetImage);
    }

    return spot;
  }

  // สีของ target spot แยกตาม size เพื่อช่วย visual ให้แยกแยะง่าย
  private spotColor(item: SceneItem): string {
    const colorMap = {
      small: "#e07b54",   // ส้ม — ตรงกับสี .item--small ใน main.css
      medium: "#5b8dd9",  // น้ำเงิน — ตรงกับ .item--medium
      large: "#7bc67e",   // เขียว — ตรงกับ .item--large
    };
    return colorMap[item.size];
  }

  // คืน element ฉากจริง ให้ ItemView อ่านตำแหน่งบนหน้าจอได้ด้วย getBoundingClientRect()
  getSceneEl(): HTMLDivElement | null {
    return this.sceneEl;
  }

  // updateItem = อัปเดต visual ของ item ชิ้นเดียว เรียกได้หลัง drop event
  // ไม่ต้อง render ใหม่ทั้งหมด — แค่ปรับ spot ที่ตรงกับ item นั้น
  updateItem(item: SceneItem): void {
    if (!this.sceneEl) return;
    const spot = this.sceneEl.querySelector(`[data-item-id="${item.id}"]`) as HTMLElement;
    if (!spot) return;

    if (item.status === "placed") {
      if (spot.dataset.hasTargetSprite === "true") {
        // ภาพ Item จริงจะอยู่ตรงนี้แล้ว จึงซ่อนภาพเงาเป้าหมายไม่ให้ซ้อนกัน
        spot.style.opacity = "0";
        return;
      }

      // เปลี่ยน spot เป็นทึบ บอกว่าวางสำเร็จแล้ว
      spot.style.backgroundColor = this.spotColor(item) + "88";
      spot.style.border = `2px solid ${this.spotColor(item)}`;
    }
  }

  // setZoom = ปรับขนาดฉากผ่าน CSS variable --zoom (อ่านโดย .scene ใน main.css)
  // clamp ค่าไว้ 0.5–2 กันผู้เล่นซูมจนฉากเล็ก/ใหญ่เกินจะเล่นได้
  // เก็บค่าไว้ใน this.zoom ด้วย เพื่อให้เป็น source of truth เดียวที่ปุ่ม/สกอลล์/pinch ใช้ร่วมกัน
  setZoom(scale: number): void {
    if (!this.sceneEl) return;
    const clamped = Math.min(2, Math.max(0.5, scale));
    this.zoom = clamped;
    this.sceneEl.style.setProperty("--zoom", String(clamped));
  }

  // zoomIn/zoomOut = ให้ปุ่ม +/− (ZoomControls) เรียกใช้ ซูมเข้า/ออกทีละ step คงที่
  // ซูมรอบจุดกึ่งกลางฉากเสมอ (ไม่ต้องชดเชย pan เพราะไม่มีจุดอ้างอิงจากเมาส์/นิ้ว)
  zoomIn(step = 0.1): void {
    this.setZoom(this.zoom + step);
  }

  zoomOut(step = 0.1): void {
    this.setZoom(this.zoom - step);
  }

  // resetView = คืนมุมมอง (ซูม+pan) กลับเป็นค่าเริ่มต้น — ไม่แตะสถานะเกม (item ที่วางแล้ว/เวลาที่เหลือ)
  // ใช้ตอนผู้เล่นซูม/เลื่อนจนหลงทาง อยากกลับมาดูฉากแบบเต็มจอตรงกลางเหมือนตอนเริ่มเล่น
  resetView(): void {
    this.setZoom(1);
    this.panX = 0;
    this.panY = 0;
    this.applyPan();
  }
}
