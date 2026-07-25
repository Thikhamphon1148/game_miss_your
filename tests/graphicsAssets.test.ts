import { describe, expect, it, vi } from "vitest";
import {
  collectLevelImageSources,
  preloadImageSources,
} from "../src/graphics/assetLoader";
import { Level } from "../src/types/gameTypes";

function makeLevel(): Level {
  return {
    id: "test-level",
    name: "Test Level",
    timeLimit: 420,
    backgroundScene: "/assets/scenes/test-room.png",
    unlocked: true,
    items: [
      {
        id: "item-01",
        size: "small",
        status: "in_box",
        correctPosition: { x: 100, y: 100 },
        currentPosition: { x: 0, y: 0 },
        sprite: "/assets/items/book.png",
        targetSprite: "/assets/targets/book.png",
      },
      {
        id: "item-02",
        size: "medium",
        status: "in_box",
        correctPosition: { x: 200, y: 200 },
        currentPosition: { x: 0, y: 0 },
        // ใช้ sprite ซ้ำเพื่อทดสอบว่าระบบไม่โหลด URL เดิมสองครั้ง
        sprite: "/assets/items/book.png",
      },
    ],
  };
}

describe("collectLevelImageSources", () => {
  it("รวบรวม background, item sprite และ target sprite โดยไม่ซ้ำ", () => {
    expect(collectLevelImageSources(makeLevel())).toEqual([
      "/assets/scenes/test-room.png",
      "/assets/items/book.png",
      "/assets/targets/book.png",
    ]);
  });

  it("มองข้ามค่า placeholder และ path ว่าง เพื่อใช้กราฟิกสำรองเดิม", () => {
    const level = makeLevel();
    level.backgroundScene = "placeholder";
    level.items[0].sprite = "";
    level.items[0].targetSprite = "placeholder";
    level.items[1].sprite = undefined;

    expect(collectLevelImageSources(level)).toEqual([]);
  });
});

describe("preloadImageSources", () => {
  it("รายงานไฟล์ที่โหลดสำเร็จและล้มเหลวโดยไม่ทำให้ทั้งด่านล้ม", async () => {
    const loadSource = vi.fn(async (source: string) => source !== "broken.png");
    const progress: Array<{ completed: number; total: number }> = [];

    const report = await preloadImageSources(
      ["scene.png", "broken.png", "item.png"],
      loadSource,
      (completed, total) => progress.push({ completed, total })
    );

    expect(report).toEqual({
      total: 3,
      loaded: ["scene.png", "item.png"],
      failed: ["broken.png"],
    });
    expect(progress).toEqual([
      { completed: 1, total: 3 },
      { completed: 2, total: 3 },
      { completed: 3, total: 3 },
    ]);
  });

  it("นับ loader ที่ throw เป็นไฟล์ล้มเหลวและยังโหลดไฟล์อื่นต่อ", async () => {
    const loadSource = vi.fn(async (source: string) => {
      if (source === "throws.png") throw new Error("network error");
      return true;
    });

    const report = await preloadImageSources(
      ["throws.png", "works.png"],
      loadSource
    );

    expect(report.loaded).toEqual(["works.png"]);
    expect(report.failed).toEqual(["throws.png"]);
  });

  it("รายการว่างคืนผลสำเร็จทันที", async () => {
    const loadSource = vi.fn(async () => true);

    await expect(preloadImageSources([], loadSource)).resolves.toEqual({
      total: 0,
      loaded: [],
      failed: [],
    });
    expect(loadSource).not.toHaveBeenCalled();
  });
});
