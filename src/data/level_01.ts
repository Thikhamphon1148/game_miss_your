import { Level } from "../types/gameTypes";
import bedroomScene from "../assets/scenes/level-01-bedroom.png";
import bookSprite from "../assets/items/book.png";
import laundryBasketSprite from "../assets/items/laundry-basket.png";
import pillowSprite from "../assets/items/pillow.png";

// ด่านแรก — placeholder ทั้งหมด ยังไม่มี real art
// coordinate space: 800 x 600 (flat) → CSS จะ transform ให้เอียงเป็น isometric ทีหลัง
// items ทุกชิ้นเริ่มต้นเป็น "in_box" และ currentPosition = {x:0,y:0}
// currentPosition จะถูก component อัปเดตตอนผู้เล่นกดปล่อยของออกจากกล่อง
export const level01: Level = {
  id: "level-01",
  name: "Level 1",
  timeLimit: 420, // 7 นาที = 420 วินาที ตาม GDD
  unlocked: true, // ด่านแรกเปิดให้เล่นได้ทันที
  backgroundScene: bedroomScene,

  items: [
    // --- large (5 ชิ้น) threshold 50px — วางตรงกลาง-บนของฉาก ---
    {
      id: "item-01",
      size: "large",
      status: "in_box",
      correctPosition: { x: 670, y: 440 },
      currentPosition: { x: 0, y: 0 },
      sprite: laundryBasketSprite,
      targetSprite: laundryBasketSprite,
    },
    {
      id: "item-02",
      size: "large",
      status: "in_box",
      correctPosition: { x: 110, y: 150 },
      currentPosition: { x: 0, y: 0 },
      sprite: pillowSprite,
      targetSprite: pillowSprite,
    },
    {
      id: "item-03",
      size: "large",
      status: "in_box",
      correctPosition: { x: 485, y: 115 },
      currentPosition: { x: 0, y: 0 },
      sprite: bookSprite,
      targetSprite: bookSprite,
    },
    { id: "item-04", size: "large", status: "in_box", correctPosition: { x: 150, y: 350 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-05", size: "large", status: "in_box", correctPosition: { x: 600, y: 300 }, currentPosition: { x: 0, y: 0 } },

    // --- medium (8 ชิ้น) threshold 35px — กระจายทั่วฉาก ---
    { id: "item-06", size: "medium", status: "in_box", correctPosition: { x: 200, y: 200 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-07", size: "medium", status: "in_box", correctPosition: { x: 400, y: 180 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-08", size: "medium", status: "in_box", correctPosition: { x: 650, y: 150 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-09", size: "medium", status: "in_box", correctPosition: { x: 100, y: 450 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-10", size: "medium", status: "in_box", correctPosition: { x: 350, y: 400 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-11", size: "medium", status: "in_box", correctPosition: { x: 550, y: 420 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-12", size: "medium", status: "in_box", correctPosition: { x: 700, y: 350 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-13", size: "medium", status: "in_box", correctPosition: { x: 250, y: 500 }, currentPosition: { x: 0, y: 0 } },

    // --- small (7 ชิ้น) threshold 20px — เติมช่องว่าง ---
    { id: "item-14", size: "small", status: "in_box", correctPosition: { x: 450, y: 280 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-15", size: "small", status: "in_box", correctPosition: { x: 320, y: 300 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-16", size: "small", status: "in_box", correctPosition: { x: 600, y: 500 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-17", size: "small", status: "in_box", correctPosition: { x: 150, y: 250 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-18", size: "small", status: "in_box", correctPosition: { x: 700, y: 200 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-19", size: "small", status: "in_box", correctPosition: { x: 400, y: 520 }, currentPosition: { x: 0, y: 0 } },
    { id: "item-20", size: "small", status: "in_box", correctPosition: { x: 500, y: 470 }, currentPosition: { x: 0, y: 0 } },
  ],
};
