// coordinateTransform.ts = ฟังก์ชันแปลงพิกัดระหว่างหน้าจอ (client/viewport) กับ flat scene coordinate
// แยกออกมาเป็นไฟล์กลาง เพราะทั้ง ItemView (ลาก item) และ SceneView (ซูมที่จุดเคอร์เซอร์/นิ้ว)
// ต้องใช้สูตรเดียวกัน — ถ้าเขียนซ้ำสองที่แล้ววันหนึ่งมีบั๊ก จะต้องแก้สองจุดและอาจแก้ไม่ตรงกัน
//
// หลักการ (พิสูจน์ไว้ตอนแก้บั๊กพิกัดของ ItemView):
// การหมุน/สเกลรอบจุดกึ่งกลางของ element เอง (transform-origin ค่า default) ไม่ทำให้จุดกึ่งกลาง
// ของ bounding box ขยับ (point symmetry) ส่วน translate(-50%,-50%) ก็แค่เลื่อนทั้งกล่องเท่าๆ กัน
// พจน์ translation (m41,m42) จึงหักล้างกันหมดพอดี เหลือแค่:
//   screenPos = rectCenter + R * localPointRelativeToCenter
// (R = ส่วนหมุน/สเกลอย่างเดียวจาก CSS transform matrix ไม่รวม translation)
//
// Phase 4-5: แทนทั้งไฟล์นี้ด้วย wasmModule.screenToFlat() / wasmModule.flatToScreen()

// clientToSceneFlat = แปลงพิกัดหน้าจอ (เช่น ตำแหน่งเมาส์/นิ้ว) → flat scene coordinate
export function clientToSceneFlat(
  sceneEl: HTMLElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const sceneRect = sceneEl.getBoundingClientRect();
  const centerX = sceneRect.left + sceneRect.width / 2;
  const centerY = sceneRect.top + sceneRect.height / 2;

  const dx = clientX - centerX;
  const dy = clientY - centerY;

  const m = new DOMMatrix(getComputedStyle(sceneEl).transform);

  // แก้ระบบสมการเชิงเส้น 2 ตัวแปรด้วย Cramer's rule: dx = m11*x + m21*y ; dy = m12*x + m22*y
  const det = m.m11 * m.m22 - m.m21 * m.m12;
  const localX = (dx * m.m22 - m.m21 * dy) / det;
  const localY = (m.m11 * dy - dx * m.m12) / det;

  return {
    x: localX + sceneEl.offsetWidth / 2,
    y: localY + sceneEl.offsetHeight / 2,
  };
}

// sceneFlatToClient = ทิศทางตรงข้าม: flat scene coordinate → พิกัดหน้าจอ
// ใช้ตอนซูมที่จุดเคอร์เซอร์/นิ้ว เพื่อดูว่าจุด flat เดิมไปโผล่ตรงไหนบนจอหลังเปลี่ยนซูมแล้ว
export function sceneFlatToClient(
  sceneEl: HTMLElement,
  flatX: number,
  flatY: number
): { x: number; y: number } {
  const sceneRect = sceneEl.getBoundingClientRect();
  const centerX = sceneRect.left + sceneRect.width / 2;
  const centerY = sceneRect.top + sceneRect.height / 2;

  const localX = flatX - sceneEl.offsetWidth / 2;
  const localY = flatY - sceneEl.offsetHeight / 2;

  const m = new DOMMatrix(getComputedStyle(sceneEl).transform);

  return {
    x: centerX + m.m11 * localX + m.m21 * localY,
    y: centerY + m.m12 * localX + m.m22 * localY,
  };
}
