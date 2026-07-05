import { Level, SceneItem } from "../types/gameTypes";

// SceneView = component ที่รับผิดชอบวาดฉากเกม (พื้นที่ isometric)
// รับ 2 อย่าง:
//   container = element #app ที่จะ render ลงไป
//   level     = ข้อมูลด่าน (items + positions)
export class SceneView {
  private container: HTMLElement;
  private level: Level;
  // sceneEl = div ฉากจริง เก็บไว้เพื่อให้ method อื่นเข้าถึงได้
  private sceneEl: HTMLDivElement | null = null;

  constructor(container: HTMLElement, level: Level) {
    this.container = container;
    this.level = level;
  }

  render(): void {
    this.container.innerHTML = "";

    // sceneEl = div ฉากจริงที่ถูก CSS transform ให้เอียงเป็น isometric
    // ใช้ class .scene ที่นิยามไว้ใน main.css
    // ใส่โดยตรงใน .scene-layer (container) ไม่ต้องมี wrapper อีกแล้ว
    // เพราะ .scene-layer เป็น position:fixed ครอบ viewport — ไม่มี overflow:hidden มาตัดขอบ
    const sceneEl = document.createElement("div");
    sceneEl.className = "scene";
    this.sceneEl = sceneEl;

    // วาด target spot ทุกชิ้น
    this.level.items.forEach((item) => {
      sceneEl.appendChild(this.createTargetSpot(item));
    });

    this.container.appendChild(sceneEl);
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
      // เปลี่ยน spot เป็นทึบ บอกว่าวางสำเร็จแล้ว
      spot.style.backgroundColor = this.spotColor(item) + "88";
      spot.style.border = `2px solid ${this.spotColor(item)}`;
    }
  }

  // setZoom = ปรับขนาดฉากผ่าน CSS variable --zoom (อ่านโดย .scene ใน main.css)
  // clamp ค่าไว้ 0.5–2 กันผู้เล่นซูมจนฉากเล็ก/ใหญ่เกินจะเล่นได้
  setZoom(scale: number): void {
    if (!this.sceneEl) return;
    const clamped = Math.min(2, Math.max(0.5, scale));
    this.sceneEl.style.setProperty("--zoom", String(clamped));
  }
}
