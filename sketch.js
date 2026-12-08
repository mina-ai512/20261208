// 宣告 Three.js 核心變數：場景、透視攝影機、渲染器
let scene, camera, renderer;
// 宣告控制攝影機距離縮放的變數 viewSize（代表攝影機到中心點的距離）
let viewSize = 35;
// 宣告攝影機水平旋轉角度（方位角，預設 45 度從右前方觀看）
let camAzimuth = Math.PI / 4;
// 宣告攝影機俯視角度（預設 35 度，範圍限制在 15 度到 50 度之間）
let camPitchDeg = 35;
// 宣告目標俯視角度，用於讓滑鼠上下移動時的視角轉換更滑順
let targetPitchDeg = 35;

// 宣告場景實體變數：NPC 陣列、玩家角色物件、可行走地面網格陣列、5 個集章點陣列
let travelers = [];
let player = null;
let walkableMeshes = [];
let stampSpots = [];

// 宣告目前玩家正踩在裡面的集章點（用於在畫面下方顯示地點說明）
let activeSpot = null;

// 宣告射線偵測器與標準化滑鼠座標向量
let raycaster = new THREE.Raycaster();
let pointerNDC = new THREE.Vector2();

// 宣告滑鼠按下時的起始座標與拖曳狀態（用來區分「點擊移動」與「按住左鍵旋轉鏡頭」）
let pressStartX = 0;
let pressStartY = 0;
let isDraggingCamera = false;

// 宣告用於計算幀間隔時間的變數
let lastTime = 0;

// 宣告玩家初始外觀與暱稱設定物件
let playerConfig = {
  nickname: '快樂小玩家',
  shirtColor: '#ff5252',
  hairColor: '#3e2723',
  hasHat: true,
  hatColor: '#ffd700',
  hasBackpack: true,
  backpackColor: '#29b6f6',
  hasPet: true,
  petColor: '#e6b87d'
};

// p5.js 初始化函式
function setup() {
  // 建立與視窗同寬高的 2D 畫布（疊加在 3D 場景上方，負責繪製白色膠囊標籤、進度與說明 UI）
  let cnv = createCanvas(windowWidth, windowHeight);
  cnv.style('position', 'fixed');
  cnv.style('top', '0');
  cnv.style('left', '0');
  cnv.style('z-index', '10');
  // 設定文字預設字體
  textFont('Microsoft JhengHei, sans-serif');

  // 1. 初始化 Three.js 場景
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbf0ff);
  scene.fog = new THREE.Fog(0xdbf0ff, 50, 120);

  // 2. 設定透視攝影機
  camera = new THREE.PerspectiveCamera(45, windowWidth / windowHeight, 0.1, 1000);
  updateCameraPosition();

  // 3. 初始化 WebGL 渲染器並開啟柔和陰影
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(windowWidth, windowHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  // 4. 設定場景燈光
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x89cff0, 0.65);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff8e7, 0.85);
  dirLight.position.set(22, 35, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  const d = 28;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 90;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // 5. 呼叫 scene.js 初始化世界、NPC、玩家角色與 5 個集章點
  const worldData = initWorld(scene, playerConfig);
  travelers = worldData.travelers;
  player = worldData.player;
  walkableMeshes = worldData.walkableMeshes;
  stampSpots = worldData.stampSpots;

  // 6. 建立左上角的玩家外觀與暱稱設定控制面板（置於集章進度欄下方）
  createPlayerCustomizeUI();

  // 初始化時間戳記
  lastTime = millis();
}

// 建立玩家客製化外觀與暱稱 UI 面板的函式
function createPlayerCustomizeUI() {
  // 建立外層半透明卡片容器（top 設為 88px，留出上方空間給集章進度顯示）
  const panel = createDiv('');
  panel.style('position', 'fixed');
  panel.style('top', '88px');
  panel.style('left', '16px');
  panel.style('z-index', '20');
  panel.style('background', 'rgba(255, 255, 255, 0.92)');
  panel.style('padding', '14px 16px');
  panel.style('border-radius', '12px');
  panel.style('box-shadow', '0 4px 16px rgba(0, 0, 0, 0.15)');
  panel.style('font-family', '"Microsoft JhengHei", sans-serif');
  panel.style('font-size', '14px');
  panel.style('color', '#2c3e50');
  panel.style('width', '210px');
  panel.style('user-select', 'none');

  // 防止在 UI 面板上的滑鼠點擊或滾輪穿透觸發 3D 場景事件
  panel.elt.addEventListener('mousedown', e => e.stopPropagation());
  panel.elt.addEventListener('mouseup', e => e.stopPropagation());
  panel.elt.addEventListener('wheel', e => e.stopPropagation());

  // 面板標題
  const title = createDiv('🎮 玩家角色設定');
  title.parent(panel);
  title.style('font-weight', 'bold');
  title.style('font-size', '15px');
  title.style('margin-bottom', '10px');
  title.style('border-bottom', '1px solid #dfe6e9');
  title.style('padding-bottom', '6px');

  // 1. 玩家暱稱輸入框
  const nameLabel = createDiv('玩家暱稱：');
  nameLabel.parent(panel);
  nameLabel.style('margin-bottom', '4px');

  const nameInput = createInput(playerConfig.nickname);
  nameInput.parent(panel);
  nameInput.style('width', '100%');
  nameInput.style('box-sizing', 'border-box');
  nameInput.style('padding', '5px 8px');
  nameInput.style('margin-bottom', '10px');
  nameInput.style('border', '1px solid #b2bec3');
  nameInput.style('border-radius', '6px');
  nameInput.input(() => {
    playerConfig.nickname = nameInput.value();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 2. 上衣顏色選擇器
  const shirtRow = createDiv('');
  shirtRow.parent(panel);
  shirtRow.style('display', 'flex');
  shirtRow.style('justify-content', 'space-between');
  shirtRow.style('align-items', 'center');
  shirtRow.style('margin-bottom', '8px');
  createSpan('上衣顏色：').parent(shirtRow);

  const shirtPicker = createColorPicker(playerConfig.shirtColor);
  shirtPicker.parent(shirtRow);
  shirtPicker.style('border', 'none');
  shirtPicker.style('width', '44px');
  shirtPicker.style('height', '26px');
  shirtPicker.style('cursor', 'pointer');
  shirtPicker.input(() => {
    playerConfig.shirtColor = shirtPicker.value();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 3. 頭髮顏色選擇器
  const hairRow = createDiv('');
  hairRow.parent(panel);
  hairRow.style('display', 'flex');
  hairRow.style('justify-content', 'space-between');
  hairRow.style('align-items', 'center');
  hairRow.style('margin-bottom', '10px');
  createSpan('頭髮顏色：').parent(hairRow);

  const hairPicker = createColorPicker(playerConfig.hairColor);
  hairPicker.parent(hairRow);
  hairPicker.style('border', 'none');
  hairPicker.style('width', '44px');
  hairPicker.style('height', '26px');
  hairPicker.style('cursor', 'pointer');
  hairPicker.input(() => {
    playerConfig.hairColor = hairPicker.value();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 4. 是否戴帽子勾選框
  const hatCheck = createCheckbox(' 戴帽子', playerConfig.hasHat);
  hatCheck.parent(panel);
  hatCheck.style('margin-bottom', '6px');
  hatCheck.changed(() => {
    playerConfig.hasHat = hatCheck.checked();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 5. 是否背背包勾選框
  const packCheck = createCheckbox(' 背背包', playerConfig.hasBackpack);
  packCheck.parent(panel);
  packCheck.style('margin-bottom', '6px');
  packCheck.changed(() => {
    playerConfig.hasBackpack = packCheck.checked();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 6. 是否帶寵物勾選框
  const petCheck = createCheckbox(' 帶著寵物', playerConfig.hasPet);
  petCheck.parent(panel);
  petCheck.style('margin-bottom', '8px');
  petCheck.changed(() => {
    playerConfig.hasPet = petCheck.checked();
    if (player) player.rebuildAppearance(playerConfig);
  });

  // 操作提示小字
  const tip = createDiv('💡 點擊標籤或平台移動｜拖曳旋轉視角');
  tip.parent(panel);
  tip.style('font-size', '11px');
  tip.style('color', '#636e72');
  tip.style('margin-top', '6px');
  tip.style('border-top', '1px dashed #dfe6e9');
  tip.style('padding-top', '6px');
}

// 根據 viewSize、俯視角度（50°~15°）與水平旋轉角度更新透視攝影機位置
function updateCameraPosition() {
  const centerX = 1.5;
  const centerY = 0;
  const centerZ = 2.0;

  // 將俯視角度限制在 15 度到 50 度之間
  const clampedPitch = constrain(camPitchDeg, 15, 50);
  const pitchRad = radians(clampedPitch);

  const horizontalDist = viewSize * Math.cos(pitchRad);
  const verticalHeight = viewSize * Math.sin(pitchRad);

  const camX = centerX + horizontalDist * Math.sin(camAzimuth);
  const camY = centerY + verticalHeight;
  const camZ = centerZ + horizontalDist * Math.cos(camAzimuth);

  camera.position.set(camX, camY, camZ);
  camera.lookAt(centerX, centerY, centerZ);
}

// 將 3D 世界座標投影轉換為 2D 螢幕像素座標的輔助函式
function projectToScreen(x, y, z) {
  const vec = new THREE.Vector3(x, y, z);
  // 透過攝影機矩陣投影到標準化設備座標 (-1 ~ +1)
  vec.project(camera);
  // 若 Z > 1 代表在攝影機後方，不顯示
  if (vec.z > 1) {
    return null;
  }
  // 轉換為螢幕左上角為原點的像素座標
  const sx = (vec.x * 0.5 + 0.5) * width;
  const sy = (-vec.y * 0.5 + 0.5) * height;
  return { x: sx, y: sy };
}

// 檢查玩家是否走進任何一個集章圓圈內，並更新蓋章與目前踩踏的地點
function checkStampSpots(timeSec) {
  activeSpot = null;
  if (!player) return;

  const px = player.mesh.position.x;
  const pz = player.mesh.position.z;

  for (let spot of stampSpots) {
    // 更新未蓋章圓圈的脈動動畫
    spot.update(timeSec);

    // 計算玩家與集章點圓心的水平距離
    const d = Math.hypot(px - spot.x, pz - spot.z);
    // 若走進圓圈半徑範圍內
    if (d <= spot.radius) {
      // 執行蓋章（將橘色圓圈變為綠色）
      spot.collect();
      // 記錄目前所在景點以在畫面下方顯示說明
      activeSpot = spot;
    }
  }
}

// 使用 p5.js 繪製 5 個集章點上方的「白色膠囊標籤」（編號＋名稱）
function drawStampCapsuleLabels() {
  let hoveringAnyLabel = false;

  for (let spot of stampSpots) {
    // 取得圓圈上方 y = 1.15 處的螢幕投影座標
    const screenPos = projectToScreen(spot.x, 1.15, spot.z);
    if (!screenPos) {
      spot.screenBounds.visible = false;
      continue;
    }

    // 組合標籤文字：已蓋章顯示「✓ 1. 名稱」，未蓋章顯示「1. 名稱」
    const labelText = spot.collected
      ? `✓ ${spot.id}. ${spot.name}`
      : `${spot.id}. ${spot.name}`;

    // 計算膠囊寬度與高度
    textSize(14);
    textStyle(BOLD);
    const txtW = textWidth(labelText);
    const pillW = txtW + 28;
    const pillH = 32;
    const pillX = screenPos.x - pillW / 2;
    const pillY = screenPos.y - pillH / 2;

    // 儲存螢幕碰撞範圍供滑鼠點擊標籤判定
    spot.screenBounds = {
      x: pillX,
      y: pillY,
      w: pillW,
      h: pillH,
      visible: true
    };

    // 判斷滑鼠目前是否懸停在此膠囊標籤上
    const isHover =
      mouseX >= pillX &&
      mouseX <= pillX + pillW &&
      mouseY >= pillY &&
      mouseY <= pillY + pillH;

    if (isHover) {
      hoveringAnyLabel = true;
    }

    push();
    // 繪製下方小指引線連接地面圓圈中心
    const groundPos = projectToScreen(spot.x, 0.05, spot.z);
    if (groundPos) {
      stroke(spot.collected ? '#2ecc71' : '#ff7b00');
      strokeWeight(2);
      line(screenPos.x, pillY + pillH, groundPos.x, groundPos.y);
    }

    // 繪製膠囊陰影與白色圓角膠囊底框（圓角半徑 = pillH / 2 形成完美膠囊外型）
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.22)';
    drawingContext.shadowBlur = 8;
    drawingContext.shadowOffsetY = 3;

    // 若滑鼠懸停則稍微提亮背景色
    fill(isHover ? '#fffdf5' : '#ffffff');
    // 外框顏色：已蓋章為綠色，未蓋章為亮橘色
    stroke(spot.collected ? '#2ecc71' : '#ff7b00');
    strokeWeight(isHover ? 3 : 2);
    rect(pillX, pillY, pillW, pillH, pillH / 2);

    // 清除陰影避免影響文字清晰度
    drawingContext.shadowBlur = 0;
    drawingContext.shadowOffsetY = 0;

    // 繪製膠囊內的編號與地點名稱文字
    noStroke();
    fill(spot.collected ? '#1e8449' : '#2c3e50');
    textAlign(CENTER, CENTER);
    text(labelText, screenPos.x, screenPos.y + 1);
    pop();
  }

  // 若滑鼠懸停在任何一個膠囊標籤上，將游標切換為手指點擊圖示
  cursor(hoveringAnyLabel ? HAND : ARROW);
}

// 使用 p5.js 在左上角繪製集章進度，以及集滿時的完成訊息
function drawStampProgressAndCompletion() {
  // 計算目前已蓋章數量與總數量
  const collectedCount = stampSpots.filter(s => s.collected).length;
  const totalCount = stampSpots.length;
  const isAllCompleted = collectedCount === totalCount && totalCount > 0;

  push();
  // 1. 左上角集章進度卡片（位於玩家角色設定面板正上方）
  const boxX = 16;
  const boxY = 16;
  const boxW = 242;
  const boxH = 58;

  drawingContext.shadowColor = 'rgba(0, 0, 0, 0.15)';
  drawingContext.shadowBlur = 12;
  drawingContext.shadowOffsetY = 4;

  fill(255, 255, 255, 240);
  stroke(isAllCompleted ? '#2ecc71' : '#ff7b00');
  strokeWeight(2);
  rect(boxX, boxY, boxW, boxH, 12);

  drawingContext.shadowBlur = 0;
  drawingContext.shadowOffsetY = 0;

  // 繪製進度標題文字
  noStroke();
  fill('#2c3e50');
  textSize(15);
  textStyle(BOLD);
  textAlign(LEFT, CENTER);
  text(`🏅 集章進度：${collectedCount} / ${totalCount}`, boxX + 14, boxY + 20);

  // 繪製 5 顆圓形小印章狀態燈
  for (let i = 0; i < totalCount; i++) {
    const dotX = boxX + 24 + i * 24;
    const dotY = boxY + 42;
    if (stampSpots[i].collected) {
      fill('#2ecc71');
      noStroke();
      circle(dotX, dotY, 14);
      fill('#ffffff');
      textSize(10);
      textAlign(CENTER, CENTER);
      text('✓', dotX, dotY + 0.5);
    } else {
      fill('#ffeaa7');
      stroke('#ff7b00');
      strokeWeight(1.5);
      circle(dotX, dotY, 14);
    }
  }

  // 2. 若全部 5 個集章點皆已集滿，在畫面頂部中央顯示完成慶祝訊息
  if (isAllCompleted) {
    const bannerW = 460;
    const bannerH = 56;
    const bannerX = width / 2 - bannerW / 2;
    const bannerY = 18;

    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.25)';
    drawingContext.shadowBlur = 16;
    drawingContext.shadowOffsetY = 5;

    fill('#fff9db');
    stroke('#f1c40f');
    strokeWeight(3);
    rect(bannerX, bannerY, bannerW, bannerH, 28);

    drawingContext.shadowBlur = 0;
    drawingContext.shadowOffsetY = 0;

    noStroke();
    fill('#d35400');
    textSize(18);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    text('🎉 恭喜完成！已集滿全部 5 個景點印章！', width / 2, bannerY + bannerH / 2 + 1);
  }
  pop();
}

// 使用 p5.js 在畫面正下方繪製目前踩踏集章點的詳細說明卡片
function drawBottomSpotDescription() {
  if (!activeSpot) return;

  push();
  const cardW = min(560, width - 40);
  const cardH = 104;
  const cardX = width / 2 - cardW / 2;
  const cardY = height - cardH - 24;

  drawingContext.shadowColor = 'rgba(0, 0, 0, 0.22)';
  drawingContext.shadowBlur = 16;
  drawingContext.shadowOffsetY = 6;

  // 繪製深色半透明質感說明底框
  fill(25, 35, 50, 235);
  stroke('#2ecc71');
  strokeWeight(2.5);
  rect(cardX, cardY, cardW, cardH, 16);

  drawingContext.shadowBlur = 0;
  drawingContext.shadowOffsetY = 0;

  // 繪製標題與「已蓋章」徽章
  noStroke();
  fill('#2ecc71');
  textSize(17);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(`📍 集章點 #${activeSpot.id}：${activeSpot.name}（已蓋章 ✓）`, cardX + 20, cardY + 16);

  // 繪製地點介紹內文（支援自動換行）
  fill('#ecf0f1');
  textSize(14);
  textStyle(NORMAL);
  text(activeSpot.description, cardX + 20, cardY + 46, cardW - 40, cardH - 54);
  pop();
}

// p5.js 持續執行的主繪圖迴圈
function draw() {
  const now = millis();
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  // 平滑更新俯視角度
  camPitchDeg = lerp(camPitchDeg, targetPitchDeg, 0.12);
  updateCameraPosition();

  // 更新所有 NPC 路人與腳踏車騎士
  for (let person of travelers) {
    person.update(dt);
  }

  // 更新玩家角色移動與手腳擺動
  if (player) {
    player.update(dt);
  }

  // 檢查玩家是否走進集章圓圈並更新蓋章狀態
  checkStampSpots(now / 1000);

  // 渲染 Three.js 3D 場景
  renderer.render(scene, camera);

  // 清除上一幀的 p5.js 2D 透明圖層並重繪所有 UI 標籤與卡片
  clear();
  drawStampCapsuleLabels();
  drawStampProgressAndCompletion();
  drawBottomSpotDescription();
}

// p5.js 滑鼠移動事件：控制俯視角度 50 度到 15 度
function mouseMoved() {
  targetPitchDeg = map(mouseY, 0, height, 50, 15, true);
}

// p5.js 滑鼠按下事件：記錄起始點擊位置
function mousePressed() {
  if (mouseButton === LEFT) {
    pressStartX = mouseX;
    pressStartY = mouseY;
    isDraggingCamera = false;
  }
}

// p5.js 滑鼠拖曳事件：按住左鍵拖曳超過微小距離時旋轉攝影機水平視角
function mouseDragged() {
  if (mouseButton === LEFT) {
    if (dist(pressStartX, pressStartY, mouseX, mouseY) > 4) {
      isDraggingCamera = true;
    }
    const deltaX = mouseX - pmouseX;
    camAzimuth -= deltaX * 0.008;
  }
}

// p5.js 滑鼠放開事件：優先檢查是否點擊「白色膠囊標籤」，其次檢查點擊平台地面移動
function mouseReleased() {
  if (mouseButton === LEFT && !isDraggingCamera && player) {
    // 1. 優先檢查是否點擊到任何一個集章點的「白色膠囊標籤」
    for (let spot of stampSpots) {
      const b = spot.screenBounds;
      if (
        b.visible &&
        mouseX >= b.x &&
        mouseX <= b.x + b.w &&
        mouseY >= b.y &&
        mouseY <= b.y + b.h
      ) {
        // 點擊標籤後，命令玩家角色直接走往該集章點圓圈中心
        player.setDestination(spot.x, spot.z);
        isDraggingCamera = false;
        return;
      }
    }

    // 2. 若未點中標籤，則透過射線偵測點擊平台或橋樑地面移動
    pointerNDC.x = (mouseX / windowWidth) * 2 - 1;
    pointerNDC.y = -(mouseY / windowHeight) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(walkableMeshes, false);

    if (hits.length > 0) {
      const hitPoint = hits[0].point;
      player.setDestination(hitPoint.x, hitPoint.z);
    }
  }
  isDraggingCamera = false;
}

// p5.js 滑鼠滾輪事件：改變 viewSize 縮放距離
function mouseWheel(event) {
  viewSize += event.delta * 0.025;
  viewSize = constrain(viewSize, 12, 75);
  return false;
}

// p5.js 視窗大小改變事件
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  clear();
  camera.aspect = windowWidth / windowHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(windowWidth, windowHeight);
}