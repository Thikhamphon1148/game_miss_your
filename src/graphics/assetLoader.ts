import { Level } from "../types/gameTypes";

export interface AssetLoadReport {
  total: number;
  loaded: string[];
  failed: string[];
}

export type ImageSourceLoader = (source: string) => Promise<boolean>;
export type AssetProgressCallback = (completed: number, total: number) => void;

// isRealAssetSource = แยก path ภาพจริงออกจากค่า placeholder ที่ด่าน MVP ใช้อยู่
export function isImageAssetSource(source: string | undefined): source is string {
  return source !== undefined && source.trim() !== "" && source !== "placeholder";
}

// collectLevelImageSources = สร้างรายการภาพทั้งหมดที่ต้องพร้อมก่อนเริ่มด่าน
// Set รักษาลำดับที่เพิ่มและตัด URL ซ้ำ เพื่อไม่ดาวน์โหลดภาพเดียวกันหลายครั้ง
export function collectLevelImageSources(level: Level): string[] {
  const sources = new Set<string>();

  if (isImageAssetSource(level.backgroundScene)) {
    sources.add(level.backgroundScene);
  }

  level.items.forEach((item) => {
    if (isImageAssetSource(item.sprite)) sources.add(item.sprite);
    if (isImageAssetSource(item.targetSprite)) sources.add(item.targetSprite);
  });

  return [...sources];
}

// Cache เก็บ Promise ไม่ใช่แค่ผลลัพธ์ เพื่อให้คำขอที่เกิดพร้อมกันใช้การโหลดครั้งเดียวกันได้
const browserImageCache = new Map<string, Promise<boolean>>();
const IMAGE_LOAD_TIMEOUT_MS = 10_000;

export function loadBrowserImageSource(source: string): Promise<boolean> {
  const cached = browserImageCache.get(source);
  if (cached) return cached;

  const pending = new Promise<boolean>((resolve) => {
    const image = new Image();
    let settled = false;

    const finish = (loaded: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      image.onload = null;
      image.onerror = null;
      resolve(loaded);
    };

    // ป้องกันหน้า Loading ค้างตลอดไปเมื่อ request ไม่ส่งทั้ง load และ error กลับมา
    const timeoutId = setTimeout(() => finish(false), IMAGE_LOAD_TIMEOUT_MS);
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = source;
  });

  browserImageCache.set(source, pending);
  // ความล้มเหลวอาจเกิดจากเครือข่ายชั่วคราว จึงลบจาก Cache เพื่อให้เข้าใหม่แล้วลองได้อีกครั้ง
  void pending.then((loaded) => {
    if (!loaded) browserImageCache.delete(source);
  });
  return pending;
}

// preloadImageSources = โหลดทุกภาพพร้อมกันและคืนรายงานเสมอ แม้บางไฟล์เสีย
// loadSource แยกเป็น parameter เพื่อให้ Test ส่ง Fake Loader เข้ามาโดยไม่ต้องเปิด Browser จริง
export async function preloadImageSources(
  sources: string[],
  loadSource: ImageSourceLoader = loadBrowserImageSource,
  onProgress?: AssetProgressCallback
): Promise<AssetLoadReport> {
  if (sources.length === 0) {
    return { total: 0, loaded: [], failed: [] };
  }

  let completed = 0;
  const results = await Promise.all(
    sources.map(async (source) => {
      let loaded = false;
      try {
        loaded = await loadSource(source);
      } catch {
        loaded = false;
      }

      completed++;
      onProgress?.(completed, sources.length);
      return { source, loaded };
    })
  );

  return {
    total: sources.length,
    loaded: results.filter((result) => result.loaded).map((result) => result.source),
    failed: results.filter((result) => !result.loaded).map((result) => result.source),
  };
}
