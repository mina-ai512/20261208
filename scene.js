// 動態生成黃黑斜條紋 Canvas 貼圖的函式
function createHazardTexture() {
  // 建立一個 2D 畫布元素
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 128 像素
  canvas.width = 128;
  // 設定畫布高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');

  // 設定背景填充顏色為亮黃色
  ctx.fillStyle = '#FFD700';
  // 填滿整個畫布
  ctx.fillRect(0, 0, 128, 128);

  // 設定斜條紋顏色為深黑色
  ctx.fillStyle = '#1E1E1E';
  // 透過迴圈繪製多條斜向平行四邊形
  for (let i = -128; i < 256; i += 32) {
    // 開始新路徑
    ctx.beginPath();
    // 移動到左上起點
    ctx.moveTo(i, 0);
    // 畫線到右上點
    ctx.lineTo(i + 16, 0);
    // 畫線到右下點（產生 45 度傾斜）
    ctx.lineTo(i + 16 - 128, 128);
    // 畫線到左下點
    ctx.lineTo(i - 128, 128);
    // 封閉路徑
    ctx.closePath();
    // 填滿黑色條紋
    ctx.fill();
  }

  // 將 HTML Canvas 轉換為 Three.js 紋理貼圖
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平方向為重複平鋪模式
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直方向為重複平鋪模式
  texture.wrapT = THREE.RepeatWrapping;
  // 設定貼圖重複次數以符合長方形平台側面比例
  texture.repeat.set(8, 1);
  // 回傳建立好的紋理
  return texture;
}

// 建立低多邊形膠囊網格的輔助函式（相容 Three.js r128，由圓柱＋上下半球組成）
function createCapsuleMesh(radius, totalHeight, material, radialSegments = 8) {
  // 建立膠囊群組以統一管理圓柱與上下端球體
  const capsuleGroup = new THREE.Group();
  // 計算中間圓柱部分的高度（總高度扣除上下兩個半球的高度）
  const cylinderHeight = Math.max(0.01, totalHeight - radius * 2);

  // 建立中間圓柱幾何體
  const cylGeo = new THREE.CylinderGeometry(radius, radius, cylinderHeight, radialSegments);
  // 建立圓柱網格
  const cylMesh = new THREE.Mesh(cylGeo, material);
  // 開啟圓柱投射陰影
  cylMesh.castShadow = true;
  // 開啟圓柱接收陰影
  cylMesh.receiveShadow = true;
  // 將圓柱加入群組
  capsuleGroup.add(cylMesh);

  // 建立頂部半球幾何體
  const topSphereGeo = new THREE.SphereGeometry(radius, radialSegments, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  // 建立頂部半球網格
  const topSphere = new THREE.Mesh(topSphereGeo, material);
  // 將頂部半球對齊圓柱上端
  topSphere.position.y = cylinderHeight / 2;
  // 開啟投射陰影
  topSphere.castShadow = true;
  // 加入群組
  capsuleGroup.add(topSphere);

  // 建立底部半球幾何體
  const botSphereGeo = new THREE.SphereGeometry(radius, radialSegments, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  // 建立底部半球網格
  const botSphere = new THREE.Mesh(botSphereGeo, material);
  // 將底部半球對齊圓柱下端
  botSphere.position.y = -cylinderHeight / 2;
  // 開啟投射陰影
  botSphere.castShadow = true;
  // 加入群組
  capsuleGroup.add(botSphere);

  // 回傳完整的膠囊網格群組（中心點位於正中央）
  return capsuleGroup;
}

// 動態建立頭頂 3D 暱稱標籤精靈（Sprite）的函式
function createNicknameSprite(nickname) {
  // 建立離屏 2D 畫布繪製文字
  const canvas = document.createElement('canvas');
  // 設定畫布寬度
  canvas.width = 320;
  // 設定畫布高度
  canvas.height = 80;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');

  // 清除畫布透明背景
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 處理顯示文字（若為空字串則顯示預設名稱）
  const displayText = nickname && nickname.trim() !== '' ? nickname.trim() : '冒險玩家';

  // 設定字體大小與粗體
  ctx.font = 'bold 30px "Microsoft JhengHei", sans-serif';
  // 量測文字寬度以繪製貼合的圓角底框
  const textWidth = ctx.measureText(displayText).width;
  const boxWidth = Math.min(300, textWidth + 36);
  const boxHeight = 48;
  const boxX = (canvas.width - boxWidth) / 2;
  const boxY = (canvas.height - boxHeight) / 2;

  // 繪製半透明深色圓角背景框
  ctx.fillStyle = 'rgba(20, 30, 45, 0.78)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 14);
  ctx.fill();

  // 繪製亮黃色細外框增加辨識度
  ctx.strokeStyle = '#FFD700';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 繪製白色置中暱稱文字
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayText, canvas.width / 2, canvas.height / 2 + 2);

  // 轉換為 Three.js 紋理貼圖
  const texture = new THREE.CanvasTexture(canvas);
  // 建立始終面向攝影機的 Sprite 材質
  const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
  // 建立精靈物件
  const sprite = new THREE.Sprite(spriteMat);
  // 設定精靈在 3D 空間中的縮放比例
  sprite.scale.set(2.2, 0.55, 1);
  // 回傳暱稱精靈
  return sprite;
}

// 建立單一浮動方形平台的函式
function buildPlatform(scene, x, z, width, depth, hazardMat, walkableMeshes) {
  // 建立平台群組以方便統一管理
  const group = new THREE.Group();
  // 設定平台在世界座標中的位置
  group.position.set(x, 0, z);

  // 設定平台高度（厚度）
  const height = 1.2;
  // 建立平台長方體幾何形狀
  const geo = new THREE.BoxGeometry(width, height, depth);
  // 建立頂部與底部的草地綠色材質（平面著色）
  const topMat = new THREE.MeshStandardMaterial({ color: 0x7ec850, roughness: 0.8, flatShading: true });
  // 為六個面指定不同材質：前後左右為黃黑斜條紋，上下為草地綠
  const materials = [
    hazardMat, // 右側面
    hazardMat, // 左側面
    topMat,    // 頂面（草地）
    topMat,    // 底面
    hazardMat, // 前側面
    hazardMat  // 後側面
  ];

  // 結合幾何體與多面材質建立網格
  const mesh = new THREE.Mesh(geo, materials);
  // 設定平台 Y 軸位置，使頂面剛好位於 y = 0 方便放置物件
  mesh.position.y = -height / 2;
  // 允許平台接收其他物件投射的陰影
  mesh.receiveShadow = true;
  // 允許平台投射陰影到水面上
  mesh.castShadow = true;
  // 將平台網格加入群組
  group.add(mesh);

  // 將平台網格加入可行走碰撞偵測清單（供滑鼠點擊射線偵測）
  if (walkableMeshes) {
    walkableMeshes.push(mesh);
  }

  // 將平台群組加入主場景
  scene.add(group);
  // 回傳平台群組
  return group;
}

// 建立連接平台的橋樑與黃色欄杆函式
function buildBridge(scene, x1, z1, x2, z2, width, walkableMeshes) {
  // 建立橋樑群組
  const bridgeGroup = new THREE.Group();
  // 計算兩點間的中心 X 座標
  const midX = (x1 + x2) / 2;
  // 計算兩點間的中心 Z 座標
  const midZ = (z1 + z2) / 2;
  // 計算兩點之間的直線距離（橋長）
  const length = Math.hypot(x2 - x1, z2 - z1);
  // 計算兩點連線的旋轉角度
  const angle = Math.atan2(x2 - x1, z2 - z1);

  // 將橋樑群組移動到中心點
  bridgeGroup.position.set(midX, 0, midZ);
  // 繞 Y 軸旋轉對準兩平台方向
  bridgeGroup.rotation.y = angle;

  // 建立木頭橋面幾何體
  const deckGeo = new THREE.BoxGeometry(width, 0.3, length);
  // 建立棕色木板材質
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9, flatShading: true });
  // 建立橋面網格
  const deck = new THREE.Mesh(deckGeo, deckMat);
  // 設定橋面高度與平台表面齊平
  deck.position.y = -0.15;
  // 開啟接收陰影
  deck.receiveShadow = true;
  // 開啟投射陰影
  deck.castShadow = true;
  // 將橋面加入橋樑群組
  bridgeGroup.add(deck);

  // 將橋面加入可行走點擊清單
  if (walkableMeshes) {
    walkableMeshes.push(deck);
  }

  // 建立黃色欄杆材質
  const railMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.4, flatShading: true });
  // 計算左右欄杆的 X 軸偏移位置
  const railOffset = width / 2 - 0.15;

  // 建立左右兩側的橫向扶手
  [-railOffset, railOffset].forEach(rx => {
    // 建立上方橫桿幾何體
    const topBarGeo = new THREE.BoxGeometry(0.15, 0.15, length);
    // 建立上方橫桿網格
    const topBar = new THREE.Mesh(topBarGeo, railMat);
    // 設定扶手高度
    topBar.position.set(rx, 0.9, 0);
    // 開啟投射陰影
    topBar.castShadow = true;
    // 加入橋樑群組
    bridgeGroup.add(topBar);

    // 沿著橋長每隔一段距離建立垂直欄杆柱
    const postCount = Math.floor(length / 1.5);
    // 迴圈產生欄杆支柱
    for (let i = 0; i <= postCount; i++) {
      // 計算每根柱子的 Z 座標
      const pz = -length / 2 + (length / postCount) * i;
      // 建立柱子幾何體
      const postGeo = new THREE.BoxGeometry(0.12, 0.9, 0.12);
      // 建立柱子網格
      const post = new THREE.Mesh(postGeo, railMat);
      // 設定柱子位置
      post.position.set(rx, 0.45, pz);
      // 開啟投射陰影
      post.castShadow = true;
      // 加入橋樑群組
      bridgeGroup.add(post);
    }
  });

  // 將整座橋加入主場景
  scene.add(bridgeGroup);
}

// 建立低多邊形樹（圓柱樹幹 + 三顆大小不同的多面體球樹冠）
function buildTree(scene, x, z, isPurple = false) {
  // 建立樹木群組
  const tree = new THREE.Group();
  // 設定樹木在平台上的位置
  tree.position.set(x, 0, z);

  // 建立圓柱體樹幹幾何形狀（上細下粗，8邊形低多邊形感）
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 1.8, 7);
  // 建立深棕色樹幹材質
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9, flatShading: true });
  // 建立樹幹網格
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  // 設定樹幹高度中心
  trunk.position.y = 0.9;
  // 開啟樹幹投射陰影
  trunk.castShadow = true;
  // 開啟樹幹接收陰影
  trunk.receiveShadow = true;
  // 加入樹木群組
  tree.add(trunk);

  // 根據參數決定樹葉為紫色系或綠色系
  const leafColor = isPurple ? 0x9b59b6 : 0x2ecc71;
  // 建立低多邊形平面著色樹冠材質
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.7, flatShading: true });

  // 定義三顆大小與位置不同的二十面體（多面體球）參數
  const foliageSpecs = [
    { r: 1.15, x: 0.0,  y: 2.3, z: 0.0 },  // 中央主樹冠（最大）
    { r: 0.85, x: 0.65, y: 1.9, z: 0.45 }, // 右前側副樹冠（中等）
    { r: 0.70, x: -0.6, y: 2.0, z: -0.4 }  // 左後側副樹冠（最小）
  ];

  // 迴圈建立三顆多面體球並加入樹木
  foliageSpecs.forEach(spec => {
    // 使用 IcosahedronGeometry 建立低多邊形球體（細節層級 0）
    const leafGeo = new THREE.IcosahedronGeometry(spec.r, 0);
    // 建立樹冠網格
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    // 設定樹冠偏移位置
    leaf.position.set(spec.x, spec.y, spec.z);
    // 隨機旋轉角度增加自然感
    leaf.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    // 開啟樹冠投射陰影
    leaf.castShadow = true;
    // 開啟樹冠接收陰影
    leaf.receiveShadow = true;
    // 加入樹木群組
    tree.add(leaf);
  });

  // 將樹木加入場景
  scene.add(tree);
}

// 建立低多邊形公園長椅函式
function buildBench(scene, x, z, rotationY) {
  // 建立長椅群組
  const bench = new THREE.Group();
  // 設定長椅位置
  bench.position.set(x, 0, z);
  // 設定長椅朝向角度
  bench.rotation.y = rotationY;

  // 建立木頭椅面與椅背材質
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc07a3e, roughness: 0.8, flatShading: true });
  // 建立深鐵灰色椅腳材質
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, flatShading: true });

  // 建立椅面方塊
  const seatGeo = new THREE.BoxGeometry(1.8, 0.12, 0.65);
  // 建立椅面網格
  const seat = new THREE.Mesh(seatGeo, woodMat);
  // 設定椅面高度
  seat.position.set(0, 0.45, 0);
  // 開啟陰影
  seat.castShadow = true;
  seat.receiveShadow = true;
  // 加入群組
  bench.add(seat);

  // 建立椅背方塊
  const backGeo = new THREE.BoxGeometry(1.8, 0.55, 0.12);
  // 建立椅背網格
  const back = new THREE.Mesh(backGeo, woodMat);
  // 設定椅背位置並稍微向後傾斜
  back.position.set(0, 0.78, -0.28);
  back.rotation.x = -0.15;
  // 開啟陰影
  back.castShadow = true;
  back.receiveShadow = true;
  // 加入群組
  bench.add(back);

  // 建立左右兩側椅腳方塊
  [-0.7, 0.7].forEach(lx => {
    // 建立椅腳幾何體
    const legGeo = new THREE.BoxGeometry(0.12, 0.45, 0.6);
    // 建立椅腳網格
    const leg = new THREE.Mesh(legGeo, metalMat);
    // 設定椅腳位置
    leg.position.set(lx, 0.225, 0);
    // 開啟陰影
    leg.castShadow = true;
    // 加入群組
    bench.add(leg);
  });

  // 將長椅加入場景
  scene.add(bench);
}

// 建立低多邊形路燈函式
function buildStreetLamp(scene, x, z) {
  // 建立路燈群組
  const lamp = new THREE.Group();
  // 設定路燈位置
  lamp.position.set(x, 0, z);

  // 建立深灰色燈柱材質
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.6, flatShading: true });
  // 建立圓柱燈座底座
  const baseGeo = new THREE.CylinderGeometry(0.25, 0.35, 0.4, 6);
  // 建立底座網格
  const base = new THREE.Mesh(baseGeo, poleMat);
  base.position.y = 0.2;
  base.castShadow = true;
  lamp.add(base);

  // 建立細長圓柱燈桿
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6);
  // 建立燈桿網格
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 1.8;
  pole.castShadow = true;
  lamp.add(pole);

  // 建立發光球形燈泡（自發光暖黃色）
  const bulbGeo = new THREE.IcosahedronGeometry(0.32, 1);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cc,
    emissive: 0xffdd55,
    emissiveIntensity: 0.8,
    flatShading: true
  });
  // 建立燈泡網格
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.y = 3.55;
  lamp.add(bulb);

  // 建立路燈頂蓋（扁平圓柱）
  const capGeo = new THREE.CylinderGeometry(0.05, 0.42, 0.2, 6);
  const cap = new THREE.Mesh(capGeo, poleMat);
  cap.position.y = 3.85;
  cap.castShadow = true;
  lamp.add(cap);

  // 將路燈加入場景
  scene.add(lamp);
}

// 地圖集章點類別（包含地上橘色／綠色雙層圓圈、蓋章狀態與景點說明）
class StampSpot {
  // 建構子：傳入場景、編號、名稱、3D X 座標、3D Z 座標、景點說明文字
  constructor(scene, id, name, x, z, description) {
    // 儲存編號（1~5）
    this.id = id;
    // 儲存地點名稱
    this.name = name;
    // 儲存世界座標 X 與 Z
    this.x = x;
    this.z = z;
    // 儲存地點詳細說明文字
    this.description = description;
    // 儲存是否已經蓋章（預設為 false）
    this.collected = false;
    // 定義觸發蓋章與顯示說明的圓圈半徑
    this.radius = 1.05;
    // 儲存 p5.js 膠囊標籤在螢幕上的點擊碰撞矩形（由 sketch.js 每幀更新）
    this.screenBounds = { x: 0, y: 0, w: 0, h: 0, visible: false };

    // 建立集章點地面圓圈群組
    this.group = new THREE.Group();
    this.group.position.set(x, 0.02, z);

    // 1. 建立外層圓環（未蓋章為亮橘色 0xff7b00，蓋章後變為翠綠色 0x2ecc71）
    const outerRingGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    this.outerMat = new THREE.MeshBasicMaterial({
      color: 0xff7b00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92
    });
    this.outerRing = new THREE.Mesh(outerRingGeo, this.outerMat);
    // 旋轉為水平貼地
    this.outerRing.rotation.x = -Math.PI / 2;
    this.group.add(this.outerRing);

    // 2. 建立內層半透明圓盤（填滿圓圈內部）
    const innerDiscGeo = new THREE.CircleGeometry(0.75, 32);
    this.innerMat = new THREE.MeshBasicMaterial({
      color: 0xff9f43,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35
    });
    this.innerDisc = new THREE.Mesh(innerDiscGeo, this.innerMat);
    this.innerDisc.rotation.x = -Math.PI / 2;
    this.innerDisc.position.y = -0.005;
    this.group.add(this.innerDisc);

    // 將集章圓圈群組加入場景
    scene.add(this.group);
  }

  // 執行蓋章動作並將地上橘色圓圈變為綠色
  collect() {
    if (!this.collected) {
      this.collected = true;
      // 外環改為亮綠色
      this.outerMat.color.setHex(0x2ecc71);
      // 內盤改為柔和綠色
      this.innerMat.color.setHex(0x27ae60);
      this.innerMat.opacity = 0.45;
      // 恢復標準大小
      this.outerRing.scale.set(1, 1, 1);
    }
  }

  // 每幀更新圓圈呼吸脈動提示（尚未蓋章時微微縮放吸引注意）
  update(timeSec) {
    if (!this.collected) {
      const pulse = 1.0 + Math.sin(timeSec * 4 + this.id) * 0.07;
      this.outerRing.scale.set(pulse, pulse, 1);
    }
  }
}

// 輔助函式：根據外觀設定組裝角色模型（供 NPC 與玩家共用，並支援玩家即時換裝）
function assembleCharacterModel(characterGroup, options, isCyclist) {
  // 先清空原本群組內的子物件（支援動態換裝重建）
  while (characterGroup.children.length > 0) {
    characterGroup.remove(characterGroup.children[0]);
  }

  // 讀取客製化外觀設定
  const shirtColor = options.shirtColor || 0x3498db;       // 上衣顏色
  const hairColor = options.hairColor || 0x2c1e16;         // 頭髮顏色
  const hasHat = options.hasHat || false;                  // 是否戴帽子
  const hasBackpack = options.hasBackpack || false;        // 是否背背包
  const hatColor = options.hatColor || 0xe74c3c;           // 帽子顏色
  const backpackColor = options.backpackColor || 0xf39c12; // 背包顏色

  // 建立各部位低多邊形材質
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffccaa, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x34495e, flatShading: true });

  // === 頭身比例 1 : 1.5 尺寸計算 ===
  // 頭部球體半徑 = 0.24（頭部直徑 = 0.48）
  const headRadius = 0.24;
  const headDiameter = headRadius * 2; // 0.48
  // 身體總高度 = 頭部直徑 × 1.5 = 0.72
  const bodyTotalHeight = headDiameter * 1.5; // 0.72
  const legLength = bodyTotalHeight * 0.5;   // 0.36
  const torsoLength = bodyTotalHeight * 0.55; // 0.40

  // 1. 建立軀幹膠囊
  const torsoCenterY = legLength + torsoLength * 0.5 - 0.02;
  const torso = createCapsuleMesh(0.18, torsoLength, shirtMat, 8);
  torso.position.set(0, torsoCenterY, 0);
  characterGroup.add(torso);

  // 2. 建立球體頭部
  const headCenterY = legLength + torsoLength + headRadius - 0.04;
  const headGeo = new THREE.SphereGeometry(headRadius, 10, 8);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, headCenterY, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  characterGroup.add(head);

  // 3. 建立頭髮（覆蓋頭部後半與頂部的低多邊形半球殼）
  const hairGeo = new THREE.SphereGeometry(headRadius * 1.06, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, headCenterY + 0.01, -0.02);
  hair.rotation.x = -0.35;
  hair.castShadow = true;
  characterGroup.add(hair);

  // 4. 若設定戴帽子，建立低多邊形鴨舌帽
  if (hasHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, flatShading: true });
    // 帽冠半球
    const crownGeo = new THREE.SphereGeometry(headRadius * 1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.set(0, headCenterY + 0.03, 0);
    crown.castShadow = true;
    characterGroup.add(crown);

    // 向前突出的帽簷方塊
    const brimGeo = new THREE.BoxGeometry(0.32, 0.04, 0.24);
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.set(0, headCenterY + 0.04, headRadius * 0.95);
    brim.rotation.x = 0.12;
    brim.castShadow = true;
    characterGroup.add(brim);
  }

  // 5. 若設定背背包，建立背部低多邊形雙肩背包
  if (hasBackpack) {
    const packMat = new THREE.MeshStandardMaterial({ color: backpackColor, flatShading: true });
    // 背包主體膠囊
    const packBody = createCapsuleMesh(0.13, 0.34, packMat, 6);
    packBody.position.set(0, torsoCenterY + 0.02, -0.19);
    characterGroup.add(packBody);

    // 背包上方小口袋方塊
    const pocketGeo = new THREE.BoxGeometry(0.2, 0.14, 0.08);
    const pocket = new THREE.Mesh(pocketGeo, packMat);
    pocket.position.set(0, torsoCenterY - 0.05, -0.29);
    pocket.castShadow = true;
    characterGroup.add(pocket);
  }

  // 6. 建立左右手臂關節群組
  const armLength = 0.34;
  const armRadius = 0.065;
  const shoulderY = legLength + torsoLength - 0.08;

  // 左肩關節群組
  const leftShoulderJoint = new THREE.Group();
  leftShoulderJoint.position.set(-0.22, shoulderY, 0);
  const leftArm = createCapsuleMesh(armRadius, armLength, shirtMat, 6);
  leftArm.position.set(0, -armLength / 2 + 0.04, 0);
  leftShoulderJoint.add(leftArm);
  characterGroup.add(leftShoulderJoint);

  // 右肩關節群組
  const rightShoulderJoint = new THREE.Group();
  rightShoulderJoint.position.set(0.22, shoulderY, 0);
  const rightArm = createCapsuleMesh(armRadius, armLength, shirtMat, 6);
  rightArm.position.set(0, -armLength / 2 + 0.04, 0);
  rightShoulderJoint.add(rightArm);
  characterGroup.add(rightShoulderJoint);

  // 7. 建立左右腿部關節群組
  const legRadius = 0.075;
  const hipY = legLength;

  // 左髖關節群組
  const leftHipJoint = new THREE.Group();
  leftHipJoint.position.set(-0.09, hipY, 0);
  const leftLeg = createCapsuleMesh(legRadius, legLength, pantsMat, 6);
  leftLeg.position.set(0, -legLength / 2, 0);
  leftHipJoint.add(leftLeg);
  characterGroup.add(leftHipJoint);

  // 右髖關節群組
  const rightHipJoint = new THREE.Group();
  rightHipJoint.position.set(0.09, hipY, 0);
  const rightLeg = createCapsuleMesh(legRadius, legLength, pantsMat, 6);
  rightLeg.position.set(0, -legLength / 2, 0);
  rightHipJoint.add(rightLeg);
  characterGroup.add(rightHipJoint);

  // 回傳四肢關節參照供動畫使用
  return {
    leftShoulderJoint,
    rightShoulderJoint,
    leftHipJoint,
    rightHipJoint
  };
}

// 輔助函式：建立跟隨在角色側後方的低多邊形小狗寵物群組
function buildPetGroup(petColor = 0xd2996c) {
  // 建立寵物群組
  const petGroup = new THREE.Group();
  // 放置在角色右側稍微靠後的位置
  petGroup.position.set(0.55, 0, -0.15);

  const petMat = new THREE.MeshStandardMaterial({ color: petColor, flatShading: true });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, flatShading: true });

  // 寵物身體膠囊（水平橫放）
  const petBody = createCapsuleMesh(0.11, 0.36, petMat, 6);
  petBody.rotation.x = Math.PI / 2;
  petBody.position.set(0, 0.2, 0);
  petGroup.add(petBody);

  // 寵物頭部球體
  const petHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), petMat);
  petHead.position.set(0, 0.32, 0.18);
  petHead.castShadow = true;
  petGroup.add(petHead);

  // 寵物小黑鼻子
  const petNose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), noseMat);
  petNose.position.set(0, 0.31, 0.3);
  petGroup.add(petNose);

  // 寵物左右耳朵（小膠囊）
  [-0.09, 0.09].forEach(ex => {
    const ear = createCapsuleMesh(0.03, 0.12, noseMat, 5);
    ear.position.set(ex, 0.38, 0.16);
    petGroup.add(ear);
  });

  // 寵物尾巴（向上翹的小膠囊）
  const tail = createCapsuleMesh(0.025, 0.14, petMat, 5);
  tail.position.set(0, 0.28, -0.2);
  tail.rotation.x = -0.5;
  petGroup.add(tail);

  // 寵物四隻腳關節陣列
  const petLegs = [];
  const legCoords = [
    { x: -0.06, z: 0.11 },  // 左前腳
    { x: 0.06,  z: 0.11 },  // 右前腳
    { x: -0.06, z: -0.11 }, // 左後腳
    { x: 0.06,  z: -0.11 }  // 右後腳
  ];
  legCoords.forEach(pos => {
    const pJoint = new THREE.Group();
    pJoint.position.set(pos.x, 0.14, pos.z);
    const pLeg = createCapsuleMesh(0.032, 0.14, petMat, 5);
    pLeg.position.set(0, -0.07, 0);
    pJoint.add(pLeg);
    petGroup.add(pJoint);
    petLegs.push(pJoint);
  });

  // 回傳寵物群組與四肢關節
  return { petGroup, petLegs };
}

// 玩家控制的角色類別（支援即時外觀客製化、頭頂暱稱與滑鼠點擊尋路移動）
class PlayerCharacter {
  // 建構子：傳入場景與初始外觀設定
  constructor(scene, initialOptions) {
    // 儲存場景參照
    this.scene = scene;
    // 複製儲存目前外觀設定
    this.options = Object.assign({}, initialOptions);
    // 設定玩家移動速度
    this.speed = 4.6;
    // 動畫計時器
    this.animTime = 0;
    // 尋路佇列（存放玩家要依序經過的目標座標陣列）
    this.pathQueue = [];

    // 建立玩家總群組
    this.mesh = new THREE.Group();
    // 初始位置放在左上主平台偏南側空地
    this.mesh.position.set(-7.5, 0, -4.5);

    // 建立人物模型群組
    this.characterGroup = new THREE.Group();
    this.mesh.add(this.characterGroup);

    // 建立頭頂暱稱標籤精靈並放在頭部上方
    this.nicknameSprite = createNicknameSprite(this.options.nickname);
    this.nicknameSprite.position.set(0, 1.55, 0);
    this.mesh.add(this.nicknameSprite);

    // 建立點擊目標地面的黃色發光指示圓環
    const ringGeo = new THREE.RingGeometry(0.25, 0.42, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffdd00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    this.targetMarker = new THREE.Mesh(ringGeo, ringMat);
    // 旋轉為水平貼地
    this.targetMarker.rotation.x = -Math.PI / 2;
    this.targetMarker.position.y = 0.03;
    // 預設未移動時隱藏指示圓環
    this.targetMarker.visible = false;
    this.scene.add(this.targetMarker);

    // 執行外觀組裝
    this.rebuildAppearance(this.options);

    // 將玩家總群組加入場景
    this.scene.add(this.mesh);
  }

  // 即時更新玩家外觀與暱稱的方法
  rebuildAppearance(newOptions) {
    // 更新外觀設定物件
    this.options = Object.assign(this.options, newOptions);

    // 1. 重新組裝人物身體、上衣、頭髮、帽子與背包
    const joints = assembleCharacterModel(this.characterGroup, this.options, false);
    this.leftShoulderJoint = joints.leftShoulderJoint;
    this.rightShoulderJoint = joints.rightShoulderJoint;
    this.leftHipJoint = joints.leftHipJoint;
    this.rightHipJoint = joints.rightHipJoint;

    // 2. 更新寵物顯示狀態（先移除舊寵物，若有勾選則重新建立）
    if (this.petGroup) {
      this.mesh.remove(this.petGroup);
      this.petGroup = null;
      this.petLegs = null;
    }
    if (this.options.hasPet) {
      const petData = buildPetGroup(this.options.petColor || 0xf5deb3);
      this.petGroup = petData.petGroup;
      this.petLegs = petData.petLegs;
      this.mesh.add(this.petGroup);
    }

    // 3. 更新頭頂暱稱標籤
    if (this.nicknameSprite) {
      this.mesh.remove(this.nicknameSprite);
    }
    this.nicknameSprite = createNicknameSprite(this.options.nickname);
    this.nicknameSprite.position.set(0, 1.55, 0);
    this.mesh.add(this.nicknameSprite);
  }

  // 輔助方法：判斷某個 (x, z) 座標屬於哪一塊平台（0: 左上, 1: 右上, 2: 右下）
  getPlatformZone(x, z) {
    // 若 X 座標在 0.75 以左，判定為左上平台區（0）
    if (x < 0.75) return 0;
    // 若 Z 座標在 2.5 以北，判定為右上平台區（1）
    if (z < 2.5) return 1;
    // 否則判定為右下平台區（2）
    return 2;
  }

  // 設定玩家點擊的新目的地（自動計算跨平台與過橋的安全路徑點）
  setDestination(targetX, targetZ) {
    // 取得目前所在平台區塊編號
    const startZone = this.getPlatformZone(this.mesh.position.x, this.mesh.position.z);
    // 取得目標點擊位置所屬平台區塊編號
    const endZone = this.getPlatformZone(targetX, targetZ);

    // 清空舊的路徑佇列
    this.pathQueue = [];

    // 橋樑關鍵出入口節點定義
    const bridge1West = { x: -2.2, z: -6.0 }; // 左上平台接水平橋西端
    const bridge1East = { x: 3.7,  z: -6.0 }; // 右上平台接水平橋東端
    const bridge2North = { x: 9.0, z: -0.7 }; // 右上平台接垂直橋北端
    const bridge2South = { x: 9.0, z: 5.7 };  // 右下平台接垂直橋南端

    // 根據起點與終點所屬平台插入過橋路徑點，確保玩家沿著橋面行走不落水
    if (startZone === 0 && endZone === 1) {
      this.pathQueue.push(bridge1West, bridge1East);
    } else if (startZone === 1 && endZone === 0) {
      this.pathQueue.push(bridge1East, bridge1West);
    } else if (startZone === 1 && endZone === 2) {
      this.pathQueue.push(bridge2North, bridge2South);
    } else if (startZone === 2 && endZone === 1) {
      this.pathQueue.push(bridge2South, bridge2North);
    } else if (startZone === 0 && endZone === 2) {
      this.pathQueue.push(bridge1West, bridge1East, bridge2North, bridge2South);
    } else if (startZone === 2 && endZone === 0) {
      this.pathQueue.push(bridge2South, bridge2North, bridge1East, bridge1West);
    }

    // 最後加入玩家實際點擊的終點座標
    this.pathQueue.push({ x: targetX, z: targetZ });

    // 顯示並移動地面黃色目標圓環到最終點擊處
    this.targetMarker.position.set(targetX, 0.03, targetZ);
    this.targetMarker.visible = true;
  }

  // 每幀更新玩家移動與四肢擺動動畫
  update(dt) {
    // 讓地面目標圓環產生呼吸縮放動畫
    if (this.targetMarker.visible) {
      const pulse = 1 + Math.sin(millis() * 0.008) * 0.15;
      this.targetMarker.scale.set(pulse, pulse, 1);
    }

    // 若尋路佇列還有目標點，執行移動
    if (this.pathQueue.length > 0) {
      const nextPt = this.pathQueue[0];
      const dx = nextPt.x - this.mesh.position.x;
      const dz = nextPt.z - this.mesh.position.z;
      const dist = Math.hypot(dx, dz);

      // 若已接近當前節點則彈出該節點
      if (dist < 0.15) {
        this.pathQueue.shift();
        // 若所有路徑點皆已抵達，隱藏目標圓環
        if (this.pathQueue.length === 0) {
          this.targetMarker.visible = false;
        }
      } else {
        // 朝目標點推進位置
        this.mesh.position.x += (dx / dist) * this.speed * dt;
        this.mesh.position.z += (dz / dist) * this.speed * dt;
        // 讓角色平滑轉向移動方向
        this.mesh.rotation.y = Math.atan2(dx, dz);
      }

      // 移動中累加動畫時間並前後擺動手腳關節
      this.animTime += dt * 11;
      const swing = Math.sin(this.animTime);
      this.leftHipJoint.rotation.x = swing * 0.65;
      this.rightHipJoint.rotation.x = -swing * 0.65;
      this.leftShoulderJoint.rotation.x = -swing * 0.6;
      this.rightShoulderJoint.rotation.x = swing * 0.6;

      // 若有帶寵物，寵物四肢同步奔跑擺動
      if (this.options.hasPet && this.petLegs) {
        this.petLegs[0].rotation.x = swing * 0.75;
        this.petLegs[1].rotation.x = -swing * 0.75;
        this.petLegs[2].rotation.x = -swing * 0.75;
        this.petLegs[3].rotation.x = swing * 0.75;
        this.petGroup.position.y = Math.abs(Math.cos(this.animTime)) * 0.04;
      }
    } else {
      // 靜止站立時，讓手腳關節平滑回復自然垂放姿勢
      this.leftHipJoint.rotation.x *= 0.85;
      this.rightHipJoint.rotation.x *= 0.85;
      this.leftShoulderJoint.rotation.x *= 0.85;
      this.rightShoulderJoint.rotation.x *= 0.85;

      // 靜止時寵物四肢也回復站立
      if (this.options.hasPet && this.petLegs) {
        this.petLegs.forEach(leg => (leg.rotation.x *= 0.85));
        this.petGroup.position.y = 0;
      }
    }
  }
}

// NPC 行人與腳踏車騎士的移動控制類別
class Traveler {
  // 建構子：傳入場景、是否騎腳踏車、路徑節點、速度，以及外觀設定物件 options
  constructor(scene, isCyclist, waypoints, speed, options = {}) {
    this.isCyclist = isCyclist;
    this.waypoints = waypoints;
    this.speed = speed;
    this.targetIndex = 1;
    this.animTime = Math.random() * 10;
    this.hasPet = options.hasPet || false;

    // 建立總容器群組
    this.mesh = new THREE.Group();
    // 建立人物專屬群組
    this.characterGroup = new THREE.Group();
    this.mesh.add(this.characterGroup);

    // 組裝人物外觀與關節
    const joints = assembleCharacterModel(this.characterGroup, options, isCyclist);
    this.leftShoulderJoint = joints.leftShoulderJoint;
    this.rightShoulderJoint = joints.rightShoulderJoint;
    this.leftHipJoint = joints.leftHipJoint;
    this.rightHipJoint = joints.rightHipJoint;

    // 若為騎腳踏車的路人，組裝腳踏車並調整人物坐姿
    if (this.isCyclist) {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xe74c3c, flatShading: true });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, flatShading: true });

      const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 10);
      const backWheel = new THREE.Mesh(wheelGeo, wheelMat);
      backWheel.rotation.z = Math.PI / 2;
      backWheel.position.set(0, 0.3, -0.45);
      backWheel.castShadow = true;
      this.mesh.add(backWheel);

      const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(0, 0.3, 0.45);
      frontWheel.castShadow = true;
      this.mesh.add(frontWheel);

      const bodyFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.9), frameMat);
      bodyFrame.position.set(0, 0.52, 0);
      bodyFrame.castShadow = true;
      this.mesh.add(bodyFrame);

      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), wheelMat);
      handleBar.position.set(0, 0.82, 0.38);
      this.mesh.add(handleBar);

      this.characterGroup.position.set(0, 0.36, -0.08);
      this.leftShoulderJoint.rotation.x = -Math.PI / 3;
      this.rightShoulderJoint.rotation.x = -Math.PI / 3;
    }

    // 若設定帶寵物，建立跟隨寵物
    if (this.hasPet) {
      const petData = buildPetGroup(options.petColor || 0xd2996c);
      this.petGroup = petData.petGroup;
      this.petLegs = petData.petLegs;
      this.mesh.add(this.petGroup);
    }

    // 設定初始位置
    const startPt = this.waypoints[0];
    this.mesh.position.set(startPt.x, 0, startPt.z);

    // 加入場景
    scene.add(this.mesh);
  }

  // 每幀更新位置與手腳關節擺動動作
  update(dt) {
    const target = this.waypoints[this.targetIndex];
    const dx = target.x - this.mesh.position.x;
    const dz = target.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.15) {
      this.targetIndex = (this.targetIndex + 1) % this.waypoints.length;
    } else {
      this.mesh.position.x += (dx / dist) * this.speed * dt;
      this.mesh.position.z += (dz / dist) * this.speed * dt;
      this.mesh.rotation.y = Math.atan2(dx, dz);
    }

    this.animTime += dt * (this.isCyclist ? 12 : 8);
    const swing = Math.sin(this.animTime);

    this.leftHipJoint.rotation.x = swing * 0.6;
    this.rightHipJoint.rotation.x = -swing * 0.6;

    if (!this.isCyclist) {
      this.leftShoulderJoint.rotation.x = -swing * 0.55;
      this.rightShoulderJoint.rotation.x = swing * 0.55;
    } else {
      this.leftShoulderJoint.rotation.x = -Math.PI / 3 + swing * 0.05;
      this.rightShoulderJoint.rotation.x = -Math.PI / 3 - swing * 0.05;
    }

    if (this.hasPet && this.petLegs) {
      this.petLegs[0].rotation.x = swing * 0.7;
      this.petLegs[1].rotation.x = -swing * 0.7;
      this.petLegs[2].rotation.x = -swing * 0.7;
      this.petLegs[3].rotation.x = swing * 0.7;
      this.petGroup.position.y = Math.abs(Math.cos(this.animTime)) * 0.04;
    }
  }
}

// 統一初始化並組裝整個 3D 場景的函式
function initWorld(scene, initialPlayerOptions) {
  // 儲存所有可供玩家點擊行走的平台與橋樑網格
  const walkableMeshes = [];

  // 產生黃黑斜條紋材質
  const hazardMat = new THREE.MeshStandardMaterial({
    map: createHazardTexture(),
    roughness: 0.6,
    flatShading: true
  });

  // 1. 建立淡藍色水面（大型平面）
  const waterGeo = new THREE.PlaneGeometry(250, 250);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x89cff0,
    roughness: 0.25,
    metalness: 0.1
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.6;
  water.receiveShadow = true;
  scene.add(water);

  // 2. 建立三塊浮在水面上的方形平台（並登錄至 walkableMeshes）
  buildPlatform(scene, -8, -6, 12, 12, hazardMat, walkableMeshes);
  buildPlatform(scene, 9, -6, 11, 11, hazardMat, walkableMeshes);
  buildPlatform(scene, 9, 11, 12, 11, hazardMat, walkableMeshes);

  // 3. 在平台之間建立帶有黃色欄杆的連接橋樑（並登錄至 walkableMeshes）
  buildBridge(scene, -2, -6, 3.5, -6, 2.6, walkableMeshes);
  buildBridge(scene, 9, -0.5, 9, 5.5, 2.6, walkableMeshes);

  // 4. 放置低多邊形樹木
  buildTree(scene, -11.5, -9.5, false);
  buildTree(scene, -5.0, -10.0, true);
  buildTree(scene, -11.0, -2.5, false);
  buildTree(scene, 12.0, -9.5, true);
  buildTree(scene, 6.0, -9.8, false);
  buildTree(scene, 12.5, 14.0, false);
  buildTree(scene, 5.5, 13.5, true);
  buildTree(scene, 13.0, 8.0, false);

  // 5. 放置低多邊形長椅
  buildBench(scene, -8.0, -9.5, 0);
  buildBench(scene, 9.0, -9.5, 0);
  buildBench(scene, 5.0, 9.5, Math.PI / 2);

  // 6. 放置低多邊形路燈
  buildStreetLamp(scene, -3.2, -8.0);
  buildStreetLamp(scene, 4.5, -8.0);
  buildStreetLamp(scene, 11.0, -1.5);
  buildStreetLamp(scene, 11.0, 6.5);

  // 7. 在三塊平台上建立 5 個集章點（地上畫橘色圓圈與景點說明）
  const stampSpots = [
    new StampSpot(
      scene,
      1,
      '湖畔休憩長椅',
      -8.0,
      -8.0,
      '位於西北草坪北側的木造長椅，微風拂過淡藍色水面，是整座水上公園最受歡迎的發呆與賞景角落。'
    ),
    new StampSpot(
      scene,
      2,
      '紫葉森之樹',
      -5.0,
      -2.2,
      '這座島嶼特有的低多邊形紫色樹冠植被，與周圍翠綠草地形成鮮明對比，陽光灑落時會投射出柔和幾何樹影。'
    ),
    new StampSpot(
      scene,
      3,
      '黃欄雙島大橋',
      4.8,
      -6.0,
      '連接西島與東北島的木板棧橋，兩側設有醒目的亮黃色安全欄杆，也是自行車騎士往返各島的必經要道。'
    ),
    new StampSpot(
      scene,
      4,
      '東北觀景燈塔',
      11.2,
      -8.2,
      '佇立在東北廣場角落的暖光路燈，每當黃昏降臨便會點亮暖黃色光球，為夜歸的散步旅人指引方向。'
    ),
    new StampSpot(
      scene,
      5,
      '南島綠蔭廣場',
      9.0,
      11.5,
      '位於最南端的開闊水岸廣場，四周環繞著綠樹與紫樹，適合帶著寵物在草地上奔跑並享受悠閒午後。'
    )
  ];

  // 8. 建立 NPC 步行路人與腳踏車騎士
  const travelers = [];

  travelers.push(new Traveler(scene, true, [
    { x: -10, z: -6 },
    { x: 9, z: -6 },
    { x: 9, z: 12 },
    { x: 9, z: -6 }
  ], 4.0, {
    shirtColor: 0x3498db,
    hairColor: 0x4a2e1b,
    hasHat: true,
    hatColor: 0xe74c3c,
    hasBackpack: true,
    backpackColor: 0xf1c40f,
    hasPet: false
  }));

  travelers.push(new Traveler(scene, true, [
    { x: 9, z: 13 },
    { x: 9, z: -6 },
    { x: 12, z: -6 },
    { x: 9, z: -6 }
  ], 3.5, {
    shirtColor: 0xf1c40f,
    hairColor: 0x1a1a1a,
    hasHat: false,
    hasBackpack: true,
    backpackColor: 0x2ecc71,
    hasPet: true,
    petColor: 0xffffff
  }));

  travelers.push(new Traveler(scene, false, [
    { x: 6, z: 8 },
    { x: 12, z: 8 },
    { x: 12, z: 13 },
    { x: 6, z: 13 }
  ], 1.5, {
    shirtColor: 0x1abc9c,
    hairColor: 0x3b2314,
    hasHat: false,
    hasBackpack: true,
    backpackColor: 0xe74c3c,
    hasPet: false
  }));

  // 9. 建立玩家專屬可控角色
  const player = new PlayerCharacter(scene, initialPlayerOptions);

  // 回傳 NPC 陣列、玩家物件、可行走網格清單與 5 個集章點陣列
  return { travelers, player, walkableMeshes, stampSpots };
}