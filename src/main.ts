import { GameState, ItemSize, Level } from "./types/gameTypes";
import { levelRegistry } from "./data/levelRegistry";
import { LevelSelectView } from "./components/LevelSelectView";
import { SceneView } from "./components/SceneView";
import { ItemView } from "./components/ItemView";
import { TimerDisplay } from "./components/TimerDisplay";
import { BoxButton } from "./components/BoxButton";
import { FeedbackEffects } from "./components/FeedbackEffects";
import { ZoomControls } from "./components/ZoomControls";
import { GameControls } from "./components/GameControls";
import { isPlacedCorrectly } from "./core/itemPlacement";
import { checkLevelComplete } from "./core/levelLogic";
import { checkWinOrLose } from "./core/gameState";
import { tickTimer } from "./core/timer";
import {
  loadProgressFromStorage,
  saveProgressToStorage,
} from "./data/progressStorage";
import {
  collectLevelImageSources,
  preloadImageSources,
} from "./graphics/assetLoader";

// ขนาด item เป็นพิกเซล ตรงกับ .item--small/medium/large ใน main.css
// ต้องคัดลอกค่าตัวเลขไว้ที่นี่ (ไม่มีทางอ่านค่า CSS จาก JS ได้ก่อน element ถูกวาดจริง)
// ใช้แค่คำนวณจุดเริ่มลอย (fromLeft/fromTop) ให้ item อยู่กึ่งกลางปุ่มกล่องพอดี
const ITEM_PX: Record<ItemSize, number> = { small: 32, medium: 52, large: 72 };
function itemW(item: { size: ItemSize }): number {
  return ITEM_PX[item.size];
}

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

// lastLevelId = จำไว้ว่าด่านล่าสุดที่กำลังเล่น/เพิ่งเล่นจบคือด่านไหน
// ไม่ใส่ใน GameState เพราะ SDS ไม่ได้นิยาม field นี้ไว้ — เป็นแค่ตัวช่วยจำใน main.ts เอง
let lastLevelId: string | null = null;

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
    void startLevel(level);
  });
  view.render();
}

// startLevel = โหลด Graphic Asset ก่อนเริ่ม timer และสร้างหน้าเล่น
// ถ้าบางภาพเสีย Loader ยังจบตามปกติ แล้ว Component จะแสดง Placeholder fallback
async function startLevel(level: Level): Promise<void> {
  const sources = collectLevelImageSources(level);
  renderLevelLoading(level, 0, sources.length);

  const report = await preloadImageSources(
    sources,
    undefined,
    (completed, total) => renderLevelLoading(level, completed, total)
  );

  if (report.failed.length > 0) {
    console.warn("Some graphic assets failed to load; using fallbacks:", report.failed);
  }

  state = {
    appState: "playing",
    currentLevel: level,
    timeRemaining: level.timeLimit,
  };
  render();
}

function renderLevelLoading(level: Level, completed: number, total: number): void {
  app.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.style.cssText = `
    min-height: 100vh;
    display: grid;
    place-content: center;
    gap: 16px;
    padding: 32px;
    text-align: center;
  `;

  const heading = document.createElement("h2");
  heading.textContent = `กำลังเตรียม ${level.name}`;

  const progress = document.createElement("progress");
  progress.max = Math.max(1, total);
  progress.value = total === 0 ? 1 : completed;
  progress.style.cssText = "width:min(320px, 75vw); height:16px;";

  const detail = document.createElement("p");
  detail.textContent = total === 0
    ? "ใช้กราฟิกสำรอง"
    : `โหลดภาพ ${completed}/${total}`;
  detail.style.color = "#aaa";

  wrapper.appendChild(heading);
  wrapper.appendChild(progress);
  wrapper.appendChild(detail);
  app.appendChild(wrapper);
}

function renderPlaying() {
  if (!state.currentLevel) return;

  // จำ id ของด่านนี้ไว้ ใช้ตอน win (ปลดล็อกด่านถัดไป) หรือ lose (retry ด่านเดิม)
  lastLevelId = state.currentLevel.id;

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

  // ระดับซูมตอนนี้เก็บอยู่ใน sceneView เอง (source of truth เดียว) — ปุ่มแค่เรียก zoomIn/zoomOut
  // เดิม main.ts เก็บตัวแปร zoom แยกเอง แต่พอเพิ่มซูมด้วยสกอลล์เมาส์/pinch (แก้ค่าใน sceneView ตรงๆ)
  // ตัวแปรแยกนี้จะไม่ sync กับค่าจริง ทำให้กดปุ่มแล้วซูมกระโดดผิดที่ได้
  const zoomControls = new ZoomControls(
    hudLayer,
    () => sceneView.zoomIn(),
    () => sceneView.zoomOut(),
    () => sceneView.resetView()
  );
  zoomControls.render();

  // วาด timer ใน hud-layer และเริ่มนับถอยหลัง
  const timerDisplay = new TimerDisplay(hudLayer);
  timerDisplay.render(state.timeRemaining);

  // สถานะ Pause เป็น runtime state ของรอบการเล่นนี้ ไม่ใช่ AppState ใหม่
  // เพราะ Pause ไม่เปลี่ยนหน้าและต้องเก็บ Level/Item เดิมไว้ทั้งหมด
  let isPaused = false;
  const itemViews = new Map<string, ItemView>();

  stopTimer(); // หยุด timer เก่าถ้ามี (กันกรณีกลับมาเล่นใหม่)
  timerInterval = setInterval(() => {
    // setInterval ยังถูกเรียกตามปกติ แต่ไม่ลดเวลาในช่วง Pause
    if (isPaused) return;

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

  // items-layer เป็น position:fixed ครอบ viewport ทั้งหมด
  // left/top ของ item จึงเป็นพิกัด viewport โดยตรง ไม่ต้องลบ offset ของ container
  const sceneRect = sceneEl.getBoundingClientRect();

  // releasedCount = นับว่ามีกี่ชิ้นถูกปล่อยออกมาแล้ว ใช้กระจายจุดเริ่มลอยไม่ให้ทับกัน
  let releasedCount = 0;

  // feedbackEffects = เล่น animation ตอนวาง item ถูกตำแหน่ง
  const feedbackEffects = new FeedbackEffects();

  // createFloatingItem = สร้าง ItemView ให้ item 1 ชิ้น แล้วปล่อยให้ลอย
  // แยกเป็นฟังก์ชันเพื่อให้ BoxButton เรียกซ้ำได้ทุกครั้งที่กด (แทนที่จะ render ตายตัวครั้งเดียว)
  function createFloatingItem(item: (typeof level.items)[number]) {
    // ถ้าวางเรียงแถวเดียวไปเรื่อยๆ (เดิม) item ชิ้นหลังๆ จะหลุดขอบจอ (viewport กว้างจำกัด)
    // จึงคำนวณว่าวางได้กี่ชิ้นต่อแถว (maxCols) แล้ว "ขึ้นแถวใหม่" เมื่อเต็มแถว
    const spacing = 90;
    const maxCols = Math.max(1, Math.floor((window.innerWidth - sceneRect.left) / spacing));
    const col = releasedCount % maxCols;
    const row = Math.floor(releasedCount / maxCols);
    const startLeft = sceneRect.left + col * spacing;

    // แถวแรก (row 0) วางใต้ฉากได้ปกติ แต่แถวถัดไปถ้าวางใต้ฉากต่อจะไปชนปุ่ม "กล่อง"
    // (BoxButton อยู่ position:absolute; bottom:24px กินพื้นที่แถบล่างสุดของจอไว้)
    // จึงย้ายแถวที่ 2 เป็นต้นไปไปวางเหนือฉากแทน (พื้นที่ว่างกว่า มีแค่ TimerDisplay ที่ pointer-events:none
    // กับ ZoomControls ที่ชิดขวาสุด ไม่ชนคอลัมน์ฝั่งซ้ายที่ใช้อยู่)
    const startTop =
      row === 0
        ? sceneRect.bottom + 16
        : sceneRect.top - 16 - row * 90;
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
        itemViews.get(droppedItem.id)?.nudgeWrong();
      }
    });

    // จุดเริ่มลอย = ตำแหน่งปุ่มกล่องบนจอตอนนี้ (ถ้ายังหาปุ่มไม่เจอ ใช้จุดส่งต่อโดยตรง)
    // items-layer เป็น position:fixed; inset:0 → left/top ใช้แทนพิกัด client ได้ตรงๆ (เหมือน nudgeWrong())
    const boxEl = boxButton.getEl();
    if (boxEl) {
      const boxRect = boxEl.getBoundingClientRect();
      const fromLeft = boxRect.left + boxRect.width / 2 - itemW(item) / 2;
      const fromTop = boxRect.top + boxRect.height / 2 - itemW(item) / 2;
      view.render(startLeft, startTop, fromLeft, fromTop);
    } else {
      view.render(startLeft, startTop);
    }
    itemViews.set(item.id, view);
  }

  // BoxButton = ปุ่มกดปล่อย item ทีละชิ้นจากที่ยังเป็น "in_box"
  // onRelease callback เรียก createFloatingItem() ให้ item ที่เพิ่งถูกปล่อย
  const boxButton = new BoxButton(hudLayer, level.items, (releasedItem) => {
    createFloatingItem(releasedItem);
  });
  boxButton.render();

  const gameControls = new GameControls(
    hudLayer,
    (paused) => {
      isPaused = paused;
      itemViews.forEach((view) => view.setPaused(paused));
    },
    () => {
      stopTimer();
      state = { appState: "level_select", currentLevel: null, timeRemaining: 0 };
      render();
    }
  );
  gameControls.render();
}

function renderLevelWon() {
  app.innerHTML = "";

  // ปลดล็อกด่านถัดไป (ถ้ามี) — หาตำแหน่งด่านที่เพิ่งเล่นจบใน levelRegistry แล้วดูตัวถัดไป
  const finishedIndex = levelRegistry.findIndex((lvl) => lvl.id === lastLevelId);
  const nextLevel = levelRegistry[finishedIndex + 1];
  if (nextLevel) nextLevel.unlocked = true;
  // บันทึกหลังอัปเดต unlocked เพื่อให้รีเฟรชหรือปิด browser แล้วด่านยังเปิดอยู่
  saveProgressToStorage(levelRegistry);

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "text-align:center; padding:40px;";

  const heading = document.createElement("h2");
  heading.textContent = "🎉 ชนะ!";

  const continueButton = document.createElement("button");
  continueButton.textContent = "ไปต่อ";
  continueButton.style.cssText = "font-size:18px; padding:10px 24px; margin-top:16px; cursor:pointer;";
  continueButton.addEventListener("click", () => {
    state = { appState: "level_select", currentLevel: null, timeRemaining: 0 };
    render();
  });

  wrapper.appendChild(heading);
  wrapper.appendChild(continueButton);
  app.appendChild(wrapper);
}

function renderLevelLost() {
  app.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "text-align:center; padding:40px;";

  const heading = document.createElement("h2");
  heading.textContent = "⏰ หมดเวลา";

  const retryButton = document.createElement("button");
  retryButton.textContent = "ลองใหม่";
  retryButton.style.cssText = "font-size:18px; padding:10px 24px; margin-top:16px; cursor:pointer;";
  retryButton.addEventListener("click", () => {
    // ดึงด่านต้นฉบับจาก levelRegistry มาเล่นใหม่
    // ข้อมูลต้นฉบับไม่เคยถูกแก้ไข เพราะ renderPlaying() deep-copy ทุกครั้งก่อนเล่น
    // ดังนั้นดึงมาใหม่ = ได้ item ทุกชิ้นกลับไปเป็น "in_box" อัตโนมัติ (full reset)
    const originalLevel = levelRegistry.find((lvl) => lvl.id === lastLevelId);
    if (!originalLevel) return;

    void startLevel(originalLevel);
  });

  wrapper.appendChild(heading);
  wrapper.appendChild(retryButton);
  app.appendChild(wrapper);
}

// โหลดความคืบหน้าก่อน render หน้าเลือกด่าน เพื่อให้ปุ่มแสดง locked/unlocked ถูกต้องตั้งแต่เฟรมแรก
loadProgressFromStorage(levelRegistry);

// เริ่มต้นแอป
render();
