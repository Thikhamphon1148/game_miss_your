import { GameState, Level } from "./types/gameTypes";
import { levelRegistry } from "./data/levelRegistry";
import { LevelSelectView } from "./components/LevelSelectView";
import { SceneView } from "./components/SceneView";
import { ItemView } from "./components/ItemView";
import { TimerDisplay } from "./components/TimerDisplay";
import { BoxButton } from "./components/BoxButton";
import { FeedbackEffects } from "./components/FeedbackEffects";
import { isPlacedCorrectly } from "./core/itemPlacement";
import { checkLevelComplete } from "./core/levelLogic";
import { checkWinOrLose } from "./core/gameState";
import { tickTimer } from "./core/timer";

// ดึง element #app จาก index.html มาเป็นจุดวาง UI ทั้งหมด
// ! (non-null assertion) = บอก TypeScript ว่าเราแน่ใจว่า element นี้มีอยู่จริง
// ถ้าไม่ใส่ ! TypeScript จะบอกว่า "อาจเป็น null" และ error
const app = document.getElementById("app")!;

// state กลางของแอป — เก็บไว้ที่นี่ที่เดียว ทุก component อ่านและแจ้งการเปลี่ยนแปลงผ่านที่นี่
// เริ่มต้นที่ level_select เสมอ ยังไม่ได้เลือกด่านไหน
let state: GameState = {
  appState: "level_select",
  currentLevel: null,
  timeRemaining: 0,
};

// timerInterval = id ของ setInterval ที่กำลังทำงานอยู่
// เก็บไว้เพื่อ clearInterval() ได้เมื่อด่านจบหรือออกจากหน้า playing
// ถ้าไม่ clear: timer จะยังเดินต่อแม้ด่านจบแล้ว
let timerInterval: ReturnType<typeof setInterval> | null = null;

function stopTimer() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// render = ฟังก์ชันหลักที่ตัดสินใจว่าจะแสดงหน้าไหน
// เรียกใหม่ทุกครั้งที่ state เปลี่ยน
function render() {
  if (state.appState === "level_select") {
    renderLevelSelect();
  } else if (state.appState === "playing") {
    renderPlaying();
  } else if (state.appState === "level_won") {
    renderLevelWon();
  } else if (state.appState === "level_lost") {
    renderLevelLost();
  }
}

// --- screens (จะถูกแทนด้วย component จริงทีละตัว) ---

function renderLevelSelect() {
  stopTimer(); // หยุด timer ถ้าผู้เล่นออกจากด่านกลางคัน
  const view = new LevelSelectView(app, (level) => {
    state = { appState: "playing", currentLevel: level, timeRemaining: level.timeLimit };
    render();
  });
  view.render();
}

function renderPlaying() {
  if (!state.currentLevel) return;

  // ล้าง layer เก่าออกก่อน (กรณีกลับมาเล่นใหม่)
  app.innerHTML = "";

  // สร้าง 3 layer — แต่ละ layer เป็น position:fixed ครอบ viewport
  // ไม่ถูก #app จำกัด ฉากลอยได้อิสระ ไม่โดนตัดขอบ
  const sceneLayer = document.createElement("div");
  sceneLayer.className = "scene-layer";

  const itemsLayer = document.createElement("div");
  itemsLayer.className = "items-layer";

  const hudLayer = document.createElement("div");
  hudLayer.className = "hud-layer";

  app.appendChild(sceneLayer);
  app.appendChild(itemsLayer);
  app.appendChild(hudLayer);

  // deep copy items เพื่อไม่ให้การเล่นแก้ข้อมูลต้นฉบับใน levelRegistry
  const level: Level = {
    ...state.currentLevel,
    items: state.currentLevel.items.map((item) => ({
      ...item,
      correctPosition: { ...item.correctPosition },
      currentPosition: { ...item.currentPosition },
    })),
  };
  state.currentLevel = level;

  // วาดฉากใน scene-layer
  const sceneView = new SceneView(sceneLayer, level);
  sceneView.render();

  const sceneEl = sceneView.getSceneEl();
  if (!sceneEl) return;

  // วาด timer ใน hud-layer และเริ่มนับถอยหลัง
  const timerDisplay = new TimerDisplay(hudLayer);
  timerDisplay.render(state.timeRemaining);

  stopTimer(); // หยุด timer เก่าถ้ามี (กันกรณีกลับมาเล่นใหม่)
  timerInterval = setInterval(() => {
    state.timeRemaining = tickTimer(state.timeRemaining);
    timerDisplay.update(state.timeRemaining);

    // ตรวจสอบแพ้เมื่อเวลาหมด (checkWinOrLose จัดการ logic ให้)
    if (state.timeRemaining === 0) {
      stopTimer();
      const outcome = checkWinOrLose(level, state.timeRemaining);
      if (outcome === "level_lost") {
        state = { appState: "level_lost", currentLevel: null, timeRemaining: 0 };
        render();
      }
    }
  }, 1000);

  const itemViews = new Map<string, ItemView>();

  // items-layer เป็น position:fixed ครอบ viewport ทั้งหมด
  // left/top ของ item จึงเป็นพิกัด viewport โดยตรง ไม่ต้องลบ offset ของ container
  const sceneRect = sceneEl.getBoundingClientRect();

  // releasedCount = นับว่ามีกี่ชิ้นถูกปล่อยออกมาแล้ว ใช้กระจายตำแหน่งลอยไม่ให้ทับกัน
  let releasedCount = 0;

  // feedbackEffects = เล่น animation ตอนวาง item ถูกตำแหน่ง
  const feedbackEffects = new FeedbackEffects();

  // createFloatingItem = สร้าง ItemView ให้ item 1 ชิ้น แล้วปล่อยให้ลอย
  // แยกเป็นฟังก์ชันเพื่อให้ BoxButton เรียกซ้ำได้ทุกครั้งที่กด (แทนที่จะ render ตายตัวครั้งเดียว)
  function createFloatingItem(item: (typeof level.items)[number]) {
    const startLeft = sceneRect.left + releasedCount * 90;
    const startTop = sceneRect.bottom + 16;
    releasedCount++;

    // ส่ง itemsLayer แทน app — item ลอยใน items-layer เหนือฉากเสมอ
    const view = new ItemView(itemsLayer, item, sceneEl!, (droppedItem, scenePos) => {
      droppedItem.currentPosition = scenePos;

      if (isPlacedCorrectly(droppedItem)) {
        droppedItem.status = "placed";
        const placedView = itemViews.get(droppedItem.id);
        placedView?.snapToCorrect();

        const placedEl = placedView?.getEl();
        if (placedEl) feedbackEffects.playCorrectPlacement(placedEl);

        sceneView.updateItem(droppedItem);

        const outcome = checkWinOrLose(level, state.timeRemaining);
        if (outcome === "level_won") {
          stopTimer();
          state = { appState: "level_won", currentLevel: null, timeRemaining: 0 };
          render();
        }
      } else {
        itemViews.get(droppedItem.id)?.bounceBack();
      }
    });

    view.render(startLeft, startTop);
    itemViews.set(item.id, view);
  }

  // BoxButton = ปุ่มกดปล่อย item ทีละชิ้นจากที่ยังเป็น "in_box"
  // onRelease callback เรียก createFloatingItem() ให้ item ที่เพิ่งถูกปล่อย
  const boxButton = new BoxButton(hudLayer, level.items, (releasedItem) => {
    createFloatingItem(releasedItem);
  });
  boxButton.render();
}

function renderLevelWon() {
  app.innerHTML = `<div style="text-align:center; padding:40px;"><h2>🎉 ชนะ!</h2></div>`;
}

function renderLevelLost() {
  app.innerHTML = `<div style="text-align:center; padding:40px;"><h2>⏰ หมดเวลา</h2></div>`;
}

// เริ่มต้นแอป
render();
