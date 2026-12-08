// 引入 Node.js 內建的 http 模組，用來建立底層 HTTP 伺服器
const http = require("http");
// 引入 Node.js 內建的 path 模組，用來安全組合跨平台檔案路徑
const path = require("path");
// 引入 express 模組，用來建立 Web 應用與提供靜態網頁
const express = require("express");
// 引入 socket.io 的 Server 類別，用來建立即時雙向 WebSocket/輪詢連線
const { Server } = require("socket.io");

// 建立 Express 應用程式實例
const app = express();
// 建立 HTTP 伺服器並掛載 Express 處理一般 HTTP 請求
const server = http.createServer(app);

// 從環境變數讀取 PORT，若未設定或非正數則預設為 3000
const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 3000;
// 從環境變數讀取老師重置密碼 TEACHER_KEY，若未設定則預設為 "teacher123"
const TEACHER_KEY = process.env.TEACHER_KEY || "teacher123";
// 從環境變數讀取允許跨網域的來源網址 ALLOW_ORIGIN，支援單一或逗號分隔多個網址
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN
  ? process.env.ALLOW_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
  : "*";

// 初始化 Socket.IO 伺服器並設定 CORS 跨網域連線規則
const io = new Server(server, {
  cors: {
    // 允許來自 GitHub Pages 或指定網址的跨網域連線
    origin: ALLOW_ORIGIN,
    // 允許使用的 HTTP 方法
    methods: ["GET", "POST"],
  },
});

// 設定 Express 提供專案目錄下 public 資料夾的靜態網頁檔案
app.use(express.static(path.join(__dirname, "public")));

// 定義答題總數常數，達成六題全對即視為完成
const TOTAL_QUESTIONS = 6;
// 定義角色編號的允許最小值
const MIN_AVATAR_ID = 0;
// 定義角色編號的允許最大值
const MAX_AVATAR_ID = 20;
// 定義座標 x、z 的允許絕對值上限
const MAX_COORD = 5000;
// 定義面向角度的允許最小值
const MIN_FACING = -360;
// 定義面向角度的允許最大值
const MAX_FACING = 360;

// 以 Map 結構在記憶體保存線上玩家狀態，鍵值為 socket.id
const players = new Map();
// 以陣列在記憶體保存排行榜資料（不寫入任何資料庫）
let leaderboard = [];
// 記錄目前這一局開始的伺服器時間戳記（毫秒）
let roundStartTime = Date.now();
// 記錄玩家位置是否有更新，協助控制定時廣播
let positionsDirty = false;

/**
 * 清理並限制玩家暱稱長度（最多 12 個字元）
 * @param {unknown} rawName - 前端傳入的原始暱稱
 * @returns {string} 驗證後的暱稱
 */
function sanitizeNickname(rawName) {
  // 若非字串型別，回傳預設暱稱
  if (typeof rawName !== "string") return "玩家";
  // 去除前後空白並移除不可見控制字元
  const cleaned = rawName.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  // 若清理後為空字串，回傳預設暱稱
  if (!cleaned) return "玩家";
  // 依 Unicode 字元拆分為陣列，取前 12 個字元再拼回字串
  return Array.from(cleaned).slice(0, 12).join("");
}

/**
 * 驗證數值是否為有限數字，並限制在 [min, max] 範圍內
 * @param {unknown} value - 前端傳入的原始數值
 * @param {number} min - 最小值
 * @param {number} max - 最大值
 * @param {number} fallback - 無效數值時的預設值
 * @returns {number} 合法範圍內的數字
 */
function clampNumber(value, min, max, fallback) {
  // 將輸入轉為數值
  const num = Number(value);
  // 若不是有限數字（如 NaN、Infinity、null、物件），回傳 fallback
  if (!Number.isFinite(num)) return fallback;
  // 若小於最小值，回傳最小值
  if (num < min) return min;
  // 若大於最大值，回傳最大值
  if (num > max) return max;
  // 回傳合法範圍內的數值
  return num;
}

/**
 * 依完成狀態、完成順序、答對題數與第一次答對題數排序排行榜
 * @returns {Array<Object>} 排序後的排行榜陣列
 */
function getSortedLeaderboard() {
  // 複製陣列後排序，避免直接改動原始陣列順序
  return [...leaderboard]
    .sort((a, b) => {
      // 若兩人都已完成六題，依伺服器記錄的 finishOrder 由小到大排列（先完成者在前）
      if (a.completed && b.completed) {
        return a.finishOrder - b.finishOrder;
      }
      // 若僅其中一人完成六題，已完成者排在前面
      if (a.completed !== b.completed) {
        return a.completed ? -1 : 1;
      }
      // 尚未完成六題時，答對題數較多者排在前面
      if (b.correctCount !== a.correctCount) {
        return b.correctCount - a.correctCount;
      }
      // 答對題數相同時，第一次就答對題數較多者排在前面
      if (b.firstTryCount !== a.firstTryCount) {
        return b.firstTryCount - a.firstTryCount;
      }
      // 其餘條件相同時，依加入時間先後排序
      return a.joinedAt - b.joinedAt;
    })
    .map((entry, idx) => ({
      // 計算名次（1 起算）
      rank: idx + 1,
      // 玩家 socket ID
      id: entry.id,
      // 玩家暱稱
      nickname: entry.nickname,
      // 角色編號
      avatarId: entry.avatarId,
      // 答對題數
      correctCount: entry.correctCount,
      // 第一次就答對題數
      firstTryCount: entry.firstTryCount,
      // 是否已完成六題全對
      completed: entry.completed,
      // 完成順序（未完成為 null）
      finishOrder: entry.finishOrder,
      // 完成所用時間（毫秒，未完成為 null）
      elapsedMs: entry.elapsedMs,
    }));
}

/**
 * 廣播最新排行榜給所有已連線的用戶端
 */
function broadcastRank() {
  // 取得排序後的排行榜資料
  const ranked = getSortedLeaderboard();
  // 發送 rank 事件給所有連線中的玩家
  io.emit("rank", ranked);
}

// 監聽新的 Socket.IO 用戶端連線
io.on("connection", (socket) => {
  // 記錄該連線建立時的伺服器時間戳記
  const connectedAt = Date.now();

  // 監聽玩家加入事件：join（暱稱、角色編號）
  socket.on("join", (payload = {}) => {
    // 確保 payload 為可用物件
    const data = typeof payload === "object" && payload !== null ? payload : {};
    // 檢查並限制暱稱最多 12 個字
    const nickname = sanitizeNickname(data.nickname);
    // 檢查並限制角色編號在合法整數範圍內
    const avatarId = Math.floor(
      clampNumber(data.avatarId, MIN_AVATAR_ID, MAX_AVATAR_ID, 0)
    );

    // 查詢是否已有同一個 socket.id 的玩家資料
    const prevPlayer = players.get(socket.id);
    // 決定本局起始時間（取連線時間與目前局開始時間較晚者）
    const startedAt = prevPlayer
      ? prevPlayer.startedAt
      : Math.max(connectedAt, roundStartTime);

    // 建立或更新玩家位置與基本資訊
    const playerData = {
      // 玩家唯一識別碼
      id: socket.id,
      // 清理後的暱稱
      nickname,
      // 驗證後的角色編號
      avatarId,
      // X 座標，預設 0
      x: prevPlayer ? prevPlayer.x : 0,
      // Z 座標，預設 0
      z: prevPlayer ? prevPlayer.z : 0,
      // 面向角度，預設 0
      facing: prevPlayer ? prevPlayer.facing : 0,
      // 本局開始時間戳記
      startedAt,
    };

    // 存入記憶體 Map
    players.set(socket.id, playerData);
    // 標記位置狀態已更新
    positionsDirty = true;

    // 檢查排行榜中是否已有此玩家紀錄
    const existingRank = leaderboard.find((item) => item.id === socket.id);
    if (existingRank) {
      // 若已存在，更新暱稱與角色編號
      existingRank.nickname = nickname;
      existingRank.avatarId = avatarId;
    } else {
      // 若不存在，新增初始排行榜紀錄
      leaderboard.push({
        id: socket.id,
        nickname,
        avatarId,
        correctCount: 0,
        firstTryCount: 0,
        completed: false,
        finishOrder: null,
        finishedAt: null,
        elapsedMs: null,
        joinedAt: startedAt,
      });
    }

    // 排行榜有新玩家加入，立即廣播 rank
    broadcastRank();
  });

  // 監聽玩家移動事件：move（x、z、面向）
  socket.on("move", (payload = {}) => {
    // 取得玩家資料，若尚未 join 則忽略
    const player = players.get(socket.id);
    if (!player) return;

    // 確保 payload 為可用物件
    const data = typeof payload === "object" && payload !== null ? payload : {};
    // 檢查並限制 x 座標範圍
    player.x = clampNumber(data.x, -MAX_COORD, MAX_COORD, player.x);
    // 檢查並限制 z 座標範圍
    player.z = clampNumber(data.z, -MAX_COORD, MAX_COORD, player.z);
    // 讀取面向欄位（相容 facing、rotY、rotation），並限制在合法範圍內
    const rawFacing =
      data.facing !== undefined
        ? data.facing
        : data.rotY !== undefined
        ? data.rotY
        : data.rotation;
    player.facing = clampNumber(rawFacing, MIN_FACING, MAX_FACING, player.facing);

    // 標記位置已變動
    positionsDirty = true;
  });

  // 監聽玩家作答進度事件：progress（答對題數、第一次就答對題數）
  socket.on("progress", (payload = {}) => {
    // 取得玩家與排行榜紀錄，若尚未 join 則忽略
    const player = players.get(socket.id);
    const rankItem = leaderboard.find((item) => item.id === socket.id);
    if (!player || !rankItem) return;

    // 確保 payload 為可用物件
    const data = typeof payload === "object" && payload !== null ? payload : {};
    // 檢查並限制答對題數在 0 到 TOTAL_QUESTIONS（6）之間的整數
    const correctCount = Math.floor(
      clampNumber(data.correctCount, 0, TOTAL_QUESTIONS, rankItem.correctCount)
    );
    // 檢查並限制第一次就答對題數在 0 到目前答對題數之間的整數
    const firstTryCount = Math.floor(
      clampNumber(data.firstTryCount, 0, correctCount, rankItem.firstTryCount)
    );

    // 判斷分數進度是否有變化
    const changed =
      rankItem.correctCount !== correctCount ||
      rankItem.firstTryCount !== firstTryCount;

    // 更新答對題數與第一次就答對題數
    rankItem.correctCount = correctCount;
    rankItem.firstTryCount = firstTryCount;

    // 當六題全對且尚未記錄完成時，使用「伺服器時間」記下完成順序與用時
    if (correctCount === TOTAL_QUESTIONS && !rankItem.completed) {
      // 取得伺服器當下毫秒時間戳記
      const serverNow = Date.now();
      // 計算目前已完成六題的人數
      const finishedCount = leaderboard.filter((item) => item.completed).length;
      // 標記為已完成
      rankItem.completed = true;
      // 記錄完成順序（第 1 位完成為 1，依此類推）
      rankItem.finishOrder = finishedCount + 1;
      // 記錄完成的伺服器時間
      rankItem.finishedAt = serverNow;
      // 計算從本局開始／加入至今所花費的毫秒數
      rankItem.elapsedMs = Math.max(0, serverNow - player.startedAt);
    }

    // 排行榜有變化時廣播 rank
    if (changed) {
      broadcastRank();
    }
  });

  // 監聽老師重置事件：reset（需附上環境變數 TEACHER_KEY 的密碼）
  socket.on("reset", (payload = {}) => {
    // 支援傳入字串密碼或包含 key / password / teacherKey 的物件
    const key =
      typeof payload === "string"
        ? payload
        : typeof payload === "object" && payload !== null
        ? payload.key || payload.password || payload.teacherKey
        : "";

    // 驗證密碼是否正確，錯誤則拒絕重置
    if (typeof key !== "string" || key !== TEACHER_KEY) {
      // 僅回覆發送者驗證失敗訊息
      socket.emit("reset_denied", { message: "老師密碼錯誤，無法重置遊戲" });
      return;
    }

    // 更新新一局的伺服器開始時間
    roundStartTime = Date.now();
    // 清空記憶體中的排行榜
    leaderboard = [];

    // 重置所有線上玩家的位置、面向與本局開始時間，並重建初始排行榜紀錄
    for (const [id, player] of players.entries()) {
      // 重置 X 座標
      player.x = 0;
      // 重置 Z 座標
      player.z = 0;
      // 重置面向角度
      player.facing = 0;
      // 重置本局開始時間為伺服器新時間
      player.startedAt = roundStartTime;

      // 為仍在線上的玩家建立新一局初始排行資料
      leaderboard.push({
        id,
        nickname: player.nickname,
        avatarId: player.avatarId,
        correctCount: 0,
        firstTryCount: 0,
        completed: false,
        finishOrder: null,
        finishedAt: null,
        elapsedMs: null,
        joinedAt: roundStartTime,
      });
    }

    // 標記位置已重置
    positionsDirty = true;
    // 廣播 reset 事件通知所有用戶端開新一局
    io.emit("reset", { roundStartTime });
    // 廣播重置後的最新排行榜 rank
    broadcastRank();
  });

  // 監聽玩家斷線事件
  socket.on("disconnect", () => {
    // 從線上玩家 Map 移除該玩家
    const removed = players.delete(socket.id);
    if (removed) {
      // 從記憶體排行榜移除該玩家
      leaderboard = leaderboard.filter((item) => item.id !== socket.id);
      // 標記位置清單有變化
      positionsDirty = true;
      // 排行榜有變化，廣播最新 rank
      broadcastRank();
    }
  });
});

// 每 0.1 秒（100 毫秒）將所有玩家的位置廣播給大家
setInterval(() => {
  // 若沒有玩家且位置未變動，略過廣播
  if (players.size === 0 && !positionsDirty) return;

  // 整理所有玩家的位置與面向快照
  const snapshot = Array.from(players.values()).map((player) => ({
    // 玩家 ID
    id: player.id,
    // 玩家暱稱
    nickname: player.nickname,
    // 角色編號
    avatarId: player.avatarId,
    // X 座標
    x: player.x,
    // Z 座標
    z: player.z,
    // 面向角度
    facing: player.facing,
  }));

  // 廣播 players 事件給所有連線用戶端
  io.emit("players", snapshot);
  // 重置位置變動旗標
  positionsDirty = false;
}, 100);

// 啟動伺服器並監聽指定的 PORT
server.listen(PORT, () => {
  // 印出伺服器啟動資訊
  console.log(`Server running on http://localhost:${PORT}`);
});