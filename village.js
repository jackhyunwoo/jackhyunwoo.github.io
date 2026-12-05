/*!
 * 현황판 · 마을 (v16)
 * 포켓몬 풍 2D 픽셀 타운 — 건물/NPC를 누르거나 걸어가 대화하면 data.json 현황이 열립니다.
 * 데이터는 index.html 의 DATA 를 그대로 읽고, 바뀌면 Village.refresh() 로 다시 그립니다.
 */
(function () {
  "use strict";

  /* ── 타일 상수 ─────────────────────────────────────── */
  var T = 16, COLS = 15, ROWS = 18;
  var W = COLS * T, H = ROWS * T;          // 240 × 288 (논리 픽셀)

  /* ── 색 유틸 ───────────────────────────────────────── */
  function rgb(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  var nightCache = {};
  function shade(hex) {
    if (nightCache[hex]) return nightCache[hex];
    var c = rgb(hex);
    var o = "rgb(" + Math.min(255, Math.round(c[0] * 0.60 + 11)) + "," +
      Math.min(255, Math.round(c[1] * 0.66 + 15)) + "," +
      Math.min(255, Math.round(c[2] * 0.76 + 30)) + ")";
    return (nightCache[hex] = o);
  }
  function C(hex, N) { return N ? shade(hex) : hex; }
  function px(g, x, y, w, h, col) {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  function poly(g, pts, col) {
    g.fillStyle = col; g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath(); g.fill();
  }
  function hash(x, y) {
    var h = (x * 374761393 + y * 668265263) | 0;
    h = ((h ^ (h >> 13)) * 1274126177) | 0;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }
  function escq(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ── 장소 정의 ─────────────────────────────────────── */
  /*  kind: 그림 종류 · door: 왼쪽에서 몇 번째 칸이 문인지 · goto: 아래 버튼이 데려갈 탭 */
  var PLACES = [
    {
      key: "hotel", name: "숙소 호텔", icon: "🏨", kind: "hotel", x: 1, y: 1, w: 4, h: 4, door: 2, goto: "home",
      say: "여기는 숙소 호텔! 남은 밤이랑 다음 숙소, 귀국편까지 다 여기 붙어 있어.",
      pal: { roof: "#BF4E3B", roofHi: "#DD6F55", wall: "#F5E7C9", wallLo: "#DFC9A0", trim: "#8B5633", accent: "#E7B84B" },
      ids: ["stay-16", "checkout-1207", "marriott-chal", "return-1224", "return-day"]
    },
    {
      key: "tower", name: "일정 시계탑", icon: "⏰", kind: "tower", x: 6, y: 1, w: 3, h: 4, door: 1, goto: "plan",
      say: "종이 울리면 약속 시간이야. 다가오는 일정을 차례대로 읽어 줄게.",
      pal: { roof: "#4A6BA8", roofHi: "#6E90CB", wall: "#EAE3D2", wallLo: "#CFC6B2", trim: "#3B4E75", accent: "#F2CE63" }
    },
    {
      key: "lab", name: "자소서 연구소", icon: "🧪", kind: "lab", x: 10, y: 1, w: 4, h: 4, door: 2, goto: "board",
      say: "여기는 자소서 연구소. 박사님이 문항을 다듬고 있어 — 마감이 코앞이야!",
      pal: { roof: "#3E7E8B", roofHi: "#5FA4B1", wall: "#EDF2F4", wallLo: "#CBD8DE", trim: "#2E5C66", accent: "#7FD3D8" },
      ids: ["essay-iae", "essay-due"]
    },
    {
      key: "shop", name: "응모 상점", icon: "🎁", kind: "shop", x: 1, y: 7, w: 4, h: 4, door: 2, goto: "board",
      say: "어서 오세요! 오늘도 0원 응모 상품이 잔뜩 들어왔어요. 당첨 발표도 여기서 확인해요.",
      pal: { roof: "#E0842F", roofHi: "#F2A455", wall: "#FCEBD2", wallLo: "#E6D0AC", trim: "#9A5A1E", accent: "#E04B41" },
      ids: ["giveaway-53"]
    },
    {
      key: "bank", name: "공모주 은행", icon: "🏦", kind: "bank", x: 6, y: 8, w: 3, h: 3, door: 1, goto: "board",
      say: "공모주 창구가 열렸습니다. 12월 청약 일정과 결제일을 확인해 두세요.",
      pal: { roof: "#C6A033", roofHi: "#E2C160", wall: "#F1EADA", wallLo: "#D7CDB6", trim: "#86691C", accent: "#3E6B4E" },
      ids: ["ipo-dec", "card-bill"]
    },
    {
      key: "post", name: "블로그 우체국", icon: "✉️", kind: "post", x: 10, y: 7, w: 4, h: 4, door: 2, goto: "board",
      say: "새 글이 도착했어요! 아직 비공개로 쌓아 둔 원고가 여기 있어요.",
      pal: { roof: "#2E7D5B", roofHi: "#4CA47C", wall: "#F1EBD9", wallLo: "#D8D0B8", trim: "#1E5A40", accent: "#D9453B" },
      ids: ["blog-17"]
    },
    {
      key: "gym", name: "차량 체육관", icon: "🚗", kind: "gym", x: 1, y: 12, w: 4, h: 4, door: 2, goto: "board",
      say: "도전자여, 차를 골라 오너라! 후보를 좁히면 관장이 비교표를 내주지.",
      pal: { roof: "#77519A", roofHi: "#9A73B7", wall: "#EFE8F3", wallLo: "#D5CAE0", trim: "#4C3163", accent: "#F0C33C" },
      ids: ["car-review", "car-tax"]
    },
    {
      key: "hall", name: "기록 보관소", icon: "📚", kind: "hall", x: 10, y: 12, w: 4, h: 4, door: 2, goto: "board",
      say: "지나온 일들이 여기 차곡차곡 보관돼 있어. 끝낸 일을 세어 보자.",
      pal: { roof: "#6B5B4A", roofHi: "#8A7660", wall: "#EEE7D9", wallLo: "#D2C7B3", trim: "#483B2C", accent: "#8FA36A" },
      done: true
    },
    {
      key: "board", name: "게시판", icon: "📌", kind: "board", x: 13, y: 17, w: 1, h: 1, goto: "board",
      say: "마을 게시판이야. 어느 건물에도 안 붙은 안건을 여기 모아 뒀어.",
      pal: { roof: "#A5713F", roofHi: "#C08B55", wall: "#E4CBA6", wallLo: "#CBAE85", trim: "#6C4623", accent: "#F2E3C6" }
    },
    {
      key: "pickle", name: "피클", icon: "🥒", kind: "npc", x: 7, y: 14, w: 1, h: 1,
      say: "ㅂ! 나는 네 현황판을 지키는 피클이야. 마을 구경은 어때?",
      pal: {}
    }
  ];
  var byKey = {};
  PLACES.forEach(function (p) { byKey[p.key] = p; });

  /* ── 지도 ──────────────────────────────────────────── */
  function buildMap() {
    var g = [], x, y;
    for (y = 0; y < ROWS; y++) { g.push([]); for (x = 0; x < COLS; x++) g[y].push("."); }
    function set(x, y, c) { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y][x] = c; }

    for (x = 0; x < COLS; x++) set(x, 0, "T");           // 위 테두리 숲
    for (y = 1; y < ROWS; y++) { set(0, y, "T"); set(COLS - 1, y, "T"); }

    for (x = 1; x < COLS - 1; x++) { set(x, 5, ","); set(x, 11, ","); }   // 가로 길
    for (y = 5; y <= 16; y++) { set(5, y, ","); set(9, y, ","); }         // 건물 사이 세로 길

    for (y = 11; y <= 15; y++) for (x = 6; x <= 8; x++) set(x, y, "=");   // 가운데 광장
    for (y = 16; y <= 17; y++) for (x = 2; x <= 12; x++) set(x, y, "=");  // 아래 광장

    set(6, 12, "~"); set(7, 12, "~"); set(6, 13, "~"); set(7, 13, "~"); // 연못

    set(1, 6, "f"); set(2, 6, "f"); set(3, 6, "b");
    set(11, 6, "f"); set(12, 6, "f"); set(13, 6, "b");
    set(1, 17, "f"); set(1, 16, "b"); set(13, 16, "f");
    return g;
  }
  var MAP = buildMap();

  function inFootprint(p, x, y) { return x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h; }
  function blockedByPlace(x, y) {
    for (var i = 0; i < PLACES.length; i++) if (inFootprint(PLACES[i], x, y)) return true;
    return false;
  }
  function walkable(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    var c = MAP[y][x];
    if (c === "T" || c === "~") return false;
    return !blockedByPlace(x, y);
  }
  function faceTiles(p) {
    var out = [], x, y, i;
    for (x = p.x; x < p.x + p.w; x++) { out.push({ x: x, y: p.y - 1 }); out.push({ x: x, y: p.y + p.h }); }
    for (y = p.y; y < p.y + p.h; y++) { out.push({ x: p.x - 1, y: y }); out.push({ x: p.x + p.w, y: y }); }
    var seen = {}, res = [];
    for (i = 0; i < out.length; i++) {
      var t = out[i], k = t.y * COLS + t.x;
      if (seen[k]) continue; seen[k] = 1;
      if (walkable(t.x, t.y)) res.push(t);
    }
    return res;
  }
  // 문 앞 칸 (건물 아래) — 카메라가 아니라 '걸어갈 목표'로 우선 사용
  function doorTile(p) {
    var dx = p.x + (p.door == null ? Math.floor(p.w / 2) : p.door);
    var dy = p.y + p.h;
    return walkable(dx, dy) ? { x: dx, y: dy } : null;
  }

  /* ── 스프라이트 ────────────────────────────────────── */
  var SPR_PAL = { H: "#2A2320", S: "#F0C49B", E: "#221F1D", C: "#3A63AE", P: "#3C4453", W: "#EFEFEF", B: "#C1873F" };
  var SPR = {
    down: [
      [
        "..HHHHHH..", ".HHHHHHHH.", ".HSSSSSSH.", ".HSESSESH.", ".HSSSSSSH.", "..SSSSSS..",
        ".CCCCCCCC.", "CCCCCCCCCC", "SCCCBCCCCS", ".CCCCCCCC.", ".PPPPPPPP.", ".PPP..PPP.",
        ".WWW..WWW.", ".WWW..WWW."
      ],
      [
        "..HHHHHH..", ".HHHHHHHH.", ".HSSSSSSH.", ".HSESSESH.", ".HSSSSSSH.", "..SSSSSS..",
        ".CCCCCCCC.", "CCCCCCCCCC", "SCCCBCCCCS", ".CCCCCCCC.", ".PPPPPPPP.", ".PPP..PPP.",
        ".WWW..WWW.", ".WWW...WW."
      ]
    ],
    up: [
      [
        "..HHHHHH..", ".HHHHHHHH.", "HHHHHHHHHH", "HHSSSSSSHH", ".HHHHHHHH.", "..SSSSSS..",
        "..CCCCCC..", ".CCCCCCCC.", "SCCCBCCCCS", ".CCCCCCCC.", ".PPPPPPPP.", ".PPP..PPP.",
        ".WWW..WWW.", ".WWW..WWW."
      ],
      [
        "..HHHHHH..", ".HHHHHHHH.", "HHHHHHHHHH", "HHSSSSSSHH", ".HHHHHHHH.", "..SSSSSS..",
        "..CCCCCC..", ".CCCCCCCC.", "SCCCBCCCCS", ".CCCCCCCC.", ".PPPPPPPP.", ".PPP..PPP.",
        ".WWW..WWW.", ".WWW...WW."
      ]
    ],
    side: [
      [
        "..HHHHH...", ".HHHHHHH..", ".HHSSSSH..", ".HHSSESS..", "..SSSSS...", "..SSSS....",
        "..CCCCC...", ".CCCCCCC..", "SCCCBCCC..", "..CCCCC...", "..PPPPP...", "..PPP.PP..",
        "..WWW.WW..", "..WWW.WW.."
      ],
      [
        "..HHHHH...", ".HHHHHHH..", ".HHSSSSH..", ".HHSSESS..", "..SSSSS...", "..SSSS....",
        "..CCCCC...", ".CCCCCCC..", "SCCCBCCC..", "..CCCCC...", "..PPPPP...", "..PPP.PP..",
        "..WWW.WW..", "...WW.WW.."
      ]
    ]
  };
  var NPC_PAL = { G: "#61A940", D: "#3E7A2A", E: "#20241C", L: "#86D65E", W: "#E9E3C8" };
  var NPC_SPR = [
    "...LL.......",
    "..LLLL......",
    ".GGGGGGG....",
    "GGGGGGGGG...",
    "GGEEGGEEG...",
    "GGGGGGGGG...",
    "GDGGGGGDG...",
    "GGGGGGGGG...",
    ".GGGGGGG....",
    "..GGGGG.....",
    "..WWW.WW....",
    "............"
  ];

  function makeSprite(rows, pal, S, flip) {
    var w = rows[0].length, h = rows.length;
    var c = document.createElement("canvas");
    c.width = w * S; c.height = h * S;
    var g = c.getContext("2d");
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y][x], col = pal[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect((flip ? w - 1 - x : x) * S, y * S, S, S);
      }
    }
    c._w = w; c._h = h;
    return c;
  }

  /* ── 바닥 그리기 ───────────────────────────────────── */
  function grassTile(g, tx, ty, x0, y0, N) {
    var A = C("#79C25A", N), B = C("#71BB52", N), L = C("#8ED06D", N);
    px(g, x0, y0, T, T, A);
    for (var sy = 0; sy < 2; sy++) for (var sx = 0; sx < 2; sx++) {
      if ((sx + sy + tx + ty) % 2 === 0) px(g, x0 + sx * 8, y0 + sy * 8, 8, 8, B);
    }
    for (var i = 0; i < 3; i++) {
      var r1 = hash(tx * 7 + i, ty * 13 + i * 3), r2 = hash(tx * 3 + i * 5, ty * 11 + i);
      px(g, x0 + 2 + Math.floor(r1 * 12), y0 + 3 + Math.floor(r2 * 11), 2, 1, L);
    }
  }
  function pathTile(g, tx, ty, x0, y0, N) {
    var A = C("#D9B486", N), B = C("#D1AA7C", N), D = C("#C39B6C", N);
    px(g, x0, y0, T, T, A);
    for (var i = 0; i < 4; i++) {
      var r1 = hash(tx * 5 + i, ty * 17 + i * 2), r2 = hash(tx * 19 + i, ty * 7 + i);
      px(g, x0 + Math.floor(r1 * 14), y0 + Math.floor(r2 * 14), 2, 1, i % 2 ? B : D);
    }
  }
  function stoneTile(g, tx, ty, x0, y0, N) {
    var A = C("#D2D7DD", N), B = C("#C8CED6", N), L = C("#DEE2E7", N);
    px(g, x0, y0, T, T, (tx + ty) % 2 ? A : B);
    px(g, x0, y0, T, 1, L);
    px(g, x0, y0, 1, T, L);
    px(g, x0, y0 + T - 1, T, 1, C("#B7BEC7", N));
    px(g, x0 + T - 1, y0, 1, T, C("#B7BEC7", N));
  }
  function waterTile(g, x0, y0, N) {
    px(g, x0, y0, T, T, C("#4C9FE0", N));
    px(g, x0, y0, T, 2, C("#2F7CB8", N));
    px(g, x0, y0 + T - 2, T, 2, C("#2F7CB8", N));
  }
  function treeTile(g, tx, ty, x0, y0, N) {
    grassTile(g, tx, ty, x0, y0, N);
    px(g, x0 + 3, y0 + 14, 10, 2, "rgba(20,45,25,.22)");
    px(g, x0 + 7, y0 + 9, 3, 6, C("#7A4B2A", N));
    px(g, x0 + 2, y0 + 2, 12, 9, C("#2C6E37", N));
    px(g, x0 + 1, y0 + 4, 14, 5, C("#2C6E37", N));
    px(g, x0 + 4, y0 + 1, 8, 3, C("#3D8F45", N));
    px(g, x0 + 3, y0 + 4, 5, 3, C("#57AB55", N));
    px(g, x0 + 9, y0 + 7, 5, 2, C("#3D8F45", N));
  }
  function flowerTile(g, tx, ty, x0, y0, N) {
    grassTile(g, tx, ty, x0, y0, N);
    var cols = ["#E8574D", "#F2C94C", "#F7F7F7", "#C86AD4"];
    for (var i = 0; i < 3; i++) {
      var r1 = hash(tx * 13 + i, ty * 29 + i), r2 = hash(tx * 31 + i, ty * 3 + i * 7);
      var fx = x0 + 3 + Math.floor(r1 * 10), fy = y0 + 4 + Math.floor(r2 * 9);
      px(g, fx, fy + 2, 1, 2, C("#4E9B3E", N));
      px(g, fx - 1, fy, 3, 2, C(cols[(i + tx) % 4], N));
      px(g, fx, fy - 1, 1, 1, C(cols[(i + tx) % 4], N));
    }
  }
  function bushTile(g, tx, ty, x0, y0, N) {
    grassTile(g, tx, ty, x0, y0, N);
    px(g, x0 + 4, y0 + 12, 9, 2, "rgba(20,45,25,.18)");
    px(g, x0 + 3, y0 + 6, 10, 7, C("#3D8F45", N));
    px(g, x0 + 4, y0 + 5, 8, 3, C("#4E9B3E", N));
    px(g, x0 + 5, y0 + 7, 3, 2, C("#67BE5D", N));
  }

  /* ── 건물 그리기 ───────────────────────────────────── */
  function drawShadow(g, x0, y0, w, h) {
    px(g, x0 + 3, y0 + h - 4, w - 6, 4, "rgba(18,40,22,.22)");
    px(g, x0 + 6, y0 + h - 1, w - 12, 2, "rgba(18,40,22,.16)");
  }

  function windowPane(g, x, y, w, h, N, pal) {
    var frame = C(pal.trim, N);
    px(g, x - 1, y - 1, w + 2, h + 2, frame);
    if (N) px(g, x - 4, y - 4, w + 8, h + 8, "rgba(255,206,120,.16)");
    px(g, x, y, w, h, N ? "#FFD98A" : "#9FD8F2");
    if (!N) {
      px(g, x, y, w, 2, "#C9EEFF");
      px(g, x + Math.floor(w / 2), y, 1, h, frame);
      px(g, x, y + Math.floor(h / 2), w, 1, frame);
    } else {
      px(g, x + Math.floor(w / 2), y, 1, h, "#B07E2A");
      px(g, x, y + Math.floor(h / 2), w, 1, "#B07E2A");
    }
  }

  function drawHouse(g, p, N) {
    var pal = p.pal, x0 = p.x * T, y0 = p.y * T, w = p.w * T, h = p.h * T;
    var roofH = Math.round(h * 0.46);
    var wallTop = y0 + roofH;
    var wallX = x0 + 3, wallW = w - 6;
    var wallBot = y0 + h - 2, wallH = wallBot - wallTop;

    drawShadow(g, x0, y0, w, h);

    /* 벽 */
    px(g, wallX, wallTop, wallW, wallH, C(pal.wall, N));
    px(g, wallX, wallBot - 4, wallW, 4, C(pal.wallLo, N));
    px(g, wallX, wallTop, 2, wallH, C(pal.wallLo, N));
    px(g, wallX + wallW - 2, wallTop, 2, wallH, C(pal.wallLo, N));
    for (var sx = wallX + 8; sx < wallX + wallW - 4; sx += 9) px(g, sx, wallTop + 1, 1, wallH - 5, "rgba(120,95,60,.16)");

    /* 창문 */
    var wy = wallTop + Math.round(wallH * 0.30);
    windowPane(g, wallX + 5, wy, 7, 6, N, pal);
    windowPane(g, wallX + wallW - 12, wy, 7, 6, N, pal);

    /* 문 */
    var dx = Math.round((p.x + (p.door == null ? p.w / 2 : p.door)) * T + T / 2) - 7;
    var dorY = wallBot - 20;
    px(g, dx - 2, dorY + 16, 18, 4, C(pal.trim, N));
    px(g, dx, dorY, 14, 20, C("#5C3C24", N));
    px(g, dx + 1, dorY + 1, 12, 4, C("#6E4A2C", N));
    px(g, dx + 10, dorY + 12, 2, 2, C(pal.accent, N));
    px(g, dx + 3, dorY + 22, 8, 2, "rgba(30,20,10,.18)");

    /* 지붕 */
    var eaveY = wallTop - 1;
    poly(g, [[x0 + 1, eaveY], [x0 + w + 4, eaveY], [x0 + w - 5, y0 + 3], [x0 + 9, y0 + 3]], C(pal.roof, N));
    poly(g, [[x0 + 1, eaveY - 4], [x0 + w + 4, eaveY - 4], [x0 + w + 4, eaveY], [x0 + 1, eaveY]], C(pal.roof, N));
    px(g, x0 + 1, eaveY + 1, w + 4, 3, C(pal.trim, N));            // 처마 그늘
    poly(g, [[x0 + 9, y0 + 3], [x0 + w - 5, y0 + 3], [x0 + w - 9, y0 + 9], [x0 + 13, y0 + 9]], C(pal.roofHi, N));
    px(g, x0 + 9, y0 + 2, w - 14, 2, C(pal.roofHi, N));
    for (var rx = x0 + 12; rx < x0 + w - 4; rx += 8) px(g, rx, y0 + 10, 1, roofH - 13, "rgba(0,0,0,.10)");

    /* 종류별 장식 */
    var kind = p.kind;
    if (kind === "shop") {                     // 차양
      var ay = wallTop + 3;
      for (var i = 0; i < 10; i++) px(g, x0 + 4 + i * 6, ay, 6, 5, i % 2 ? C("#F5F0E4", N) : C(pal.accent, N));
      px(g, x0 + 4, ay + 5, 60, 2, C(pal.trim, N));
    }
    if (kind === "post") {                     // 빨간 우체통
      px(g, x0 + w - 14, wallBot - 12, 8, 11, C("#D9453B", N));
      px(g, x0 + w - 13, wallBot - 13, 6, 2, C("#B4352D", N));
      px(g, x0 + w - 12, wallBot - 8, 4, 4, C("#F7E7C9", N));
    }
    if (kind === "bank") {                     // 기둥
      px(g, x0 + 7, wallTop + 1, 3, wallH - 3, C("#F7F2E4", N));
      px(g, x0 + w - 11, wallTop + 1, 3, wallH - 3, C("#F7F2E4", N));
    }
    if (kind === "lab") {                      // 굴뚝 + 기포
      px(g, x0 + w - 16, y0 - 2, 5, 10, C("#8E9AA3", N));
      px(g, x0 + w - 17, y0 - 3, 7, 3, C("#6E7A83", N));
      px(g, x0 + w - 22, y0 - 8, 3, 3, C("#C8E7F2", N));
      px(g, x0 + w - 27, y0 - 13, 2, 2, C("#DCF2F8", N));
    }
    if (kind === "gym") {                      // 지붕 깃발
      px(g, x0 + w / 2, y0 - 8, 1, 10, C("#5C4A33", N));
      px(g, x0 + w / 2 + 1, y0 - 8, 8, 5, C(pal.accent, N));
    }
    if (kind === "hotel") {                    // 현관 차양
      for (var j = 0; j < 5; j++) px(g, dx - 3 + j * 4, dorY - 5, 4, 4, j % 2 ? C("#F5E7C9", N) : C(pal.accent, N));
      px(g, dx - 3, dorY - 1, 20, 2, C(pal.trim, N));
    }
    if (kind === "hall") {                     // 책 계단 + 기둥
      px(g, x0 + 6, wallBot - 2, w - 12, 3, C("#CFC5AE", N));
    }

    /* 간판 */
    px(g, wallX + 1, wallTop - 4, 12, 5, C(pal.trim, N));
    px(g, wallX + 2, wallTop - 3, 10, 3, C(pal.accent, N));
  }

  function drawTower(g, p, N) {
    var pal = p.pal, x0 = p.x * T, y0 = p.y * T, w = p.w * T, h = p.h * T;
    var cx = x0 + w / 2;
    drawShadow(g, x0, y0, w, h);
    px(g, x0 + 3, y0 + h - 3, w - 6, 3, "rgba(18,40,22,.22)");

    /* 몸체 */
    var bodyTop = y0 + 18;
    px(g, x0 + 5, bodyTop, w - 10, h - 20, C(pal.wall, N));
    px(g, x0 + 5, y0 + h - 6, w - 10, 4, C(pal.wallLo, N));
    px(g, x0 + 5, bodyTop, 2, h - 20, C(pal.wallLo, N));
    px(g, x0 + w - 7, bodyTop, 2, h - 20, C(pal.wallLo, N));
    for (var by = bodyTop + 6; by < y0 + h - 8; by += 7) px(g, x0 + 6, by, w - 12, 1, "rgba(120,95,60,.16)");

    /* 문 */
    var dx = Math.round((p.x + (p.door == null ? 1 : p.door)) * T + T / 2) - 6;
    px(g, dx, y0 + h - 20, 12, 18, C("#4E3520", N));
    px(g, dx + 2, y0 + h - 18, 8, 3, C("#6D4C2F", N));
    px(g, dx + 8, y0 + h - 10, 2, 2, C(pal.accent, N));

    /* 시계 */
    var cy = bodyTop + 12, cr = 9;
    g.fillStyle = C(pal.trim, N);
    g.beginPath(); g.arc(cx, cy, cr + 1.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = N ? "#FFE39A" : "#FBF6E4";
    g.beginPath(); g.arc(cx, cy, cr, 0, Math.PI * 2); g.fill();
    px(g, cx - 0.5, cy - 6, 1, 6, C("#3A3226", N));
    px(g, cx, cy, 5, 1, C("#3A3226", N));
    px(g, cx - 0.5, cy - 0.5, 1, 1, C("#3A3226", N));

    /* 첨탑 */
    poly(g, [[cx, y0 - 9], [x0 + w + 4, y0 + 20], [x0 - 4, y0 + 20]], C(pal.roof, N));
    poly(g, [[cx, y0 - 9], [cx + 8, y0 + 8], [cx - 8, y0 + 8]], C(pal.roofHi, N));
    px(g, x0 - 4, y0 + 19, w + 8, 3, C(pal.trim, N));
    px(g, cx - 0.5, y0 - 14, 2, 6, C(pal.accent, N));
    px(g, cx + 1, y0 - 14, 5, 4, C(pal.accent, N));
  }

  function drawBoard(g, p, N) {
    var x0 = p.x * T, y0 = p.y * T, pal = p.pal;
    px(g, x0 + 3, y0 + 13, 10, 2, "rgba(18,40,22,.22)");
    px(g, x0 + 6, y0 + 7, 2, 8, C("#6C4623", N));
    px(g, x0 + 9, y0 + 7, 2, 8, C("#6C4623", N));
    px(g, x0 + 1, y0 + 1, 14, 9, C(pal.trim, N));
    px(g, x0 + 2, y0 + 2, 12, 7, C(pal.wall, N));
    px(g, x0 + 4, y0 + 3, 4, 4, C("#F2E3C6", N));
    px(g, x0 + 9, y0 + 4, 4, 3, C("#EBD9B4", N));
    px(g, x0 + 1, y0 + 0, 14, 2, C(pal.roof, N));
  }

  /* ── 마을 그리기 ───────────────────────────────────── */
  var WATER_TILES = [];

  function buildWorld(N, S) {
    var c = document.createElement("canvas");
    c.width = W * S; c.height = H * S;
    var g = c.getContext("2d");
    g.setTransform(S, 0, 0, S, 0, 0);
    g.imageSmoothingEnabled = false;

    var tx, ty, x0, y0, ch;
    for (ty = 0; ty < ROWS; ty++) {
      for (tx = 0; tx < COLS; tx++) {
        ch = MAP[ty][tx];
        x0 = tx * T; y0 = ty * T;
        if (ch === "T") treeTile(g, tx, ty, x0, y0, N);
        else if (ch === ",") pathTile(g, tx, ty, x0, y0, N);
        else if (ch === "=") stoneTile(g, tx, ty, x0, y0, N);
        else if (ch === "~") waterTile(g, x0, y0, N);
        else if (ch === "f") flowerTile(g, tx, ty, x0, y0, N);
        else if (ch === "b") bushTile(g, tx, ty, x0, y0, N);
        else grassTile(g, tx, ty, x0, y0, N);
      }
    }

    /* 길 가장자리 그림자 */
    for (ty = 0; ty < ROWS; ty++) for (tx = 0; tx < COLS; tx++) {
      if (MAP[ty][tx] !== ",") continue;
      if (ty > 0 && MAP[ty - 1][tx] !== "," && MAP[ty - 1][tx] !== "=") px(g, tx * T, ty * T, T, 1, "rgba(120,95,60,.14)");
    }

    /* 소품: 가로등 */
    var lamps = [[5, 5], [9, 5], [5, 11], [9, 11], [2, 16], [12, 16]];
    lamps.forEach(function (l, i) {
      var lx = l[0] * T + 12, ly = l[1] * T + 2;
      px(g, lx, ly, 2, 14, C("#4A5560", N));
      px(g, lx - 2, ly - 4, 6, 5, N ? "#FFE7A3" : "#F6E3A8");
      px(g, lx - 2, ly + 1, 6, 1, C("#3A434C", N));
      if (N) { px(g, lx - 4, ly - 6, 10, 9, "rgba(255,220,140,.14)"); }
    });

    /* 건물 (앞쪽이 뒤를 덮도록 y 순) */
    PLACES.filter(function (p) { return p.kind !== "npc"; })
      .sort(function (a, b) { return a.y - b.y; })
      .forEach(function (p) {
        if (p.kind === "tower") drawTower(g, p, N);
        else if (p.kind === "board") drawBoard(g, p, N);
        else drawHouse(g, p, N);
      });

    WATER_TILES = [];
    for (ty = 0; ty < ROWS; ty++) for (tx = 0; tx < COLS; tx++) if (MAP[ty][tx] === "~") WATER_TILES.push({ x: tx, y: ty });

    /* 연못 수련잎 */
    WATER_TILES.forEach(function (t, i) {
      if (i % 2) return;
      px(g, t.x * T + 3, t.y * T + 4, 5, 3, C("#4FA24E", N));
      px(g, t.x * T + 9, t.y * T + 10, 4, 2, C("#57AB55", N));
    });

    return c;
  }

  /* ── 상태 ──────────────────────────────────────────── */
  var cv, ctx, labelsEl, dlg, dlgBody, dlgList, dlgSay, dlgName, dlgIco, dlgN, dlgGo;
  var worldCv = null, worldNight = null;
  var SCALE = 3, running = false, inited = false, raf = 0, lastTs = 0;
  var sprites = null;
  var ALERTS = [];
  var night = false;

  var P = { x: 7, y: 16, dir: "up", mv: null, path: [], held: null, pending: null, frame: 0 };
  var SPEED = 150;          // 한 칸 걷는 시간(ms)
  var DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

  /* ── BFS ───────────────────────────────────────────── */
  function bfs(sx, sy) {
    var dist = new Array(COLS * ROWS).fill(-1);
    var prev = new Array(COLS * ROWS).fill(-1);
    if (!walkable(sx, sy)) return { dist: dist, prev: prev };
    var q = [sy * COLS + sx], head = 0;
    dist[sy * COLS + sx] = 0;
    while (head < q.length) {
      var cur = q[head++], cx = cur % COLS, cy = (cur - cx) / COLS;
      for (var k in DIRV) {
        var nx = cx + DIRV[k].x, ny = cy + DIRV[k].y;
        if (!walkable(nx, ny)) continue;
        var ni = ny * COLS + nx;
        if (dist[ni] !== -1) continue;
        dist[ni] = dist[cur] + 1; prev[ni] = cur; q.push(ni);
      }
    }
    return { dist: dist, prev: prev };
  }
  function pathTo(r, tx, ty) {
    var i = ty * COLS + tx;
    if (r.dist[i] < 0) return null;
    var out = [];
    while (i !== -1 && r.prev[i] !== -1) { out.unshift({ x: i % COLS, y: Math.floor(i / COLS) }); i = r.prev[i]; }
    return out;
  }
  function neighbours(p) {
    var out = [];
    for (var k in DIRV) out.push({ x: p.x + DIRV[k].x, y: p.y + DIRV[k].y });
    return out;
  }

  /* ── 걷기 ──────────────────────────────────────────── */
  function startStep(nx, ny) {
    P.mv = { fx: P.x, fy: P.y, tx: nx, ty: ny, t: 0, dur: SPEED };
    P.frame = 1 - P.frame;
  }
  function tryInteract(dx, dy) {
    var tx = P.x + dx, ty = P.y + dy;
    for (var i = 0; i < PLACES.length; i++) {
      if (inFootprint(PLACES[i], tx, ty)) { openPlace(PLACES[i]); return true; }
    }
    return false;
  }
  function step(dx, dy, fromPath) {
    if (!dx && !dy) return false;
    P.dir = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
    var nx = P.x + dx, ny = P.y + dy;
    if (!walkable(nx, ny)) {
      if (!fromPath) tryInteract(dx, dy);
      if (P.path.length) P.path = [];
      P.pending = null;
      return false;
    }
    startStep(nx, ny);
    return true;
  }
  function onArrive() {
    if (P.pending) {
      var p = P.pending;
      var faces = faceTiles(p);
      var here = faces.some(function (f) { return f.x === P.x && f.y === P.y; });
      if (here) { P.pending = null; P.path = []; openPlace(p); return; }
      if (!P.path.length) P.pending = null;
    }
  }

  function visit(p) {
    if (dlg.classList.contains("on")) return;
    var here = faceTiles(p).some(function (f) { return f.x === P.x && f.y === P.y; });
    if (here) { faceToward(p); openPlace(p); return; }
    var r = bfs(P.x, P.y);
    var best = null, bestD = 1e9;
    var faces = faceTiles(p);
    var dt = doorTile(p);
    if (dt) faces.push(dt);
    faces.forEach(function (f) {
      var d = r.dist[f.y * COLS + f.x];
      if (d >= 0 && d < bestD) { bestD = d; best = f; }
    });
    if (!best) { toast("거기까지는 걸어갈 수 없어."); return; }
    P.path = pathTo(r, best.x, best.y) || [];
    P.pending = p;
  }
  function faceToward(p) {
    var cx = p.x + p.w / 2 - 0.5, cy = p.y + p.h / 2 - 0.5;
    var dx = cx - P.x, dy = cy - P.y;
    P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }

  function update(dt) {
    if (P.mv) {
      P.mv.t += dt;
      if (P.mv.t >= P.mv.dur) {
        P.x = P.mv.tx; P.y = P.mv.ty; P.mv = null;
        onArrive();
      }
      return;
    }
    if (P.path.length) {
      var n = P.path[0];
      if (n.x === P.x && n.y === P.y) { P.path.shift(); return; }
      step(n.x - P.x, n.y - P.y, true);
      return;
    }
    if (P.held) step(DIRV[P.held].x, DIRV[P.held].y, false);
  }

  /* ── 그리기 ────────────────────────────────────────── */
  function playerPos() {
    if (P.mv) {
      var k = Math.min(1, P.mv.t / P.mv.dur);
      return { x: (P.mv.fx + (P.mv.tx - P.mv.fx) * k) * T, y: (P.mv.fy + (P.mv.ty - P.mv.fy) * k) * T };
    }
    return { x: P.x * T, y: P.y * T };
  }

  function drawWaterFx(ts) {
    var ph = Math.floor(ts / 460) % 2;
    for (var i = 0; i < WATER_TILES.length; i++) {
      var t = WATER_TILES[i], x0 = t.x * T, y0 = t.y * T;
      for (var k = 0; k < 3; k++) {
        var xx = x0 + 2 + ((i * 5 + k * 6 + (ph ? 3 : 0)) % 10);
        var yy = y0 + 4 + k * 4;
        px(ctx, xx, yy, 5, 1, "rgba(196,235,255,.55)");
      }
    }
  }

  function drawPlayer(ts) {
    var pos = playerPos();
    var moving = !!P.mv;
    var frame = moving ? P.frame : 0;
    var spr;
    if (P.dir === "down") spr = sprites.down[frame];
    else if (P.dir === "up") spr = sprites.up[frame];
    else if (P.dir === "right") spr = sprites.side[frame];
    else spr = sprites.sideL[frame];
    ctx.drawImage(spr, Math.round(pos.x) + 3, Math.round(pos.y) + 2, spr._w, spr._h);
    /* 발밑 그림자 */
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#12290f";
    ctx.beginPath();
    ctx.ellipse(Math.round(pos.x) + 8, Math.round(pos.y) + 15, 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawNpc(ts) {
    var p = byKey.pickle;
    var bob = Math.round(Math.sin(ts / 520) * 1);
    var spr = sprites.npc;
    ctx.drawImage(spr, p.x * T + 2, p.y * T + 3 + bob, spr._w, spr._h);
    if (!running) return;
  }

  function drawAlerts(ts) {
    ALERTS.forEach(function (p, i) {
      var t = Math.sin(ts / 420 + i * 1.7) * 1.6;
      var cx = (p.x + p.w) * T - 5;
      var cy = p.y * T + 10 + t;
      px(ctx, cx - 5, cy - 8, 10, 11, "#F6C445");
      px(ctx, cx - 3, cy + 3, 5, 2, "#F6C445");
      px(ctx, cx - 3, cy + 5, 2, 2, "#F6C445");
      px(ctx, cx - 1, cy - 6, 2, 5, "#5B3F00");
      px(ctx, cx - 1, cy + 0.5, 2, 2, "#5B3F00");
    });
  }

  function render(ts) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    if (worldCv) ctx.drawImage(worldCv, 0, 0, W, H);
    drawWaterFx(ts);
    drawNpc(ts);
    drawPlayer(ts);
    drawAlerts(ts);
  }

  function loop(ts) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    var dt = lastTs ? Math.min(80, ts - lastTs) : 16;
    lastTs = ts;
    update(dt);
    render(ts);
  }

  /* ── 크기 ──────────────────────────────────────────── */
  function computeScale() {
    var rect = cv.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var w = rect.width || 320;
    return Math.max(2, Math.min(5, Math.round((w * dpr) / W)));
  }

  /* 화면 높이에 맞춰 지도 높이를 직접 계산 (safe-area·헤더 높이 변화 대응) */
  function fit() {
    if (!cv || !cv.offsetParent) return;
    var wrap = cv.closest(".vw-wrap");
    var hdr = document.getElementById("hdr");
    var hud = wrap && wrap.querySelector(".vw-hud");
    var ctl = wrap && wrap.querySelector(".vw-ctl");
    var hint = wrap && wrap.querySelector(".vw-hint");
    var tab = document.querySelector(".tabbar");
    var vh = window.innerHeight || 800;
    var used = (hdr ? hdr.offsetHeight : 0) + (hud ? hud.offsetHeight : 0) +
      (ctl ? ctl.offsetHeight : 0) + (hint ? hint.offsetHeight : 0) +
      (tab ? tab.offsetHeight : 0) + 92;   // 여백·간격·본문 패딩
    var avail = vh - used;
    var maxW = (wrap ? wrap.clientWidth : 330) - 14;
    var h = Math.min(avail, Math.round(maxW * 1.2), 430);
    h = Math.max(230, Math.round(h));
    cv.style.height = h + "px";
  }
  function resize(force) {
    fit();
    var s = computeScale();
    if (!force && s === SCALE && cv.width) return;
    SCALE = s;
    cv.width = W * S_();
    cv.height = H * S_();
    sprites = buildSprites();
    rebuildWorld();
    if (running) render(performance.now());
  }
  function S_() { return SCALE; }

  function buildSprites() {
    var s = {};
    ["down", "up", "side"].forEach(function (d) {
      s[d] = SPR[d].map(function (rows) { return makeSprite(rows, SPR_PAL, SCALE, false); });
    });
    s.sideL = s.side.map(function (c, i) { return flipSprite(SPR.side[i], SPR_PAL, SCALE); });
    s.npc = makeSprite(NPC_SPR, NPC_PAL, SCALE, false);
    return s;
  }
  function flipSprite(rows, pal, S) {
    var w = rows[0].length, h = rows.length;
    var c = document.createElement("canvas");
    c.width = w * S; c.height = h * S;
    var g = c.getContext("2d");
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var ch = rows[y][x], col = pal[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect((w - 1 - x) * S, y * S, S, S);
    }
    c._w = w; c._h = h;
    return c;
  }

  function rebuildWorld() {
    night = document.documentElement.getAttribute("data-theme") === "dark";
    worldCv = buildWorld(night, SCALE);
    worldNight = night;
  }

  /* ── 데이터 연결 ───────────────────────────────────── */
  function items() { return (typeof DATA !== "undefined" && DATA && DATA.items) || []; }
  function schedule() { return (typeof DATA !== "undefined" && DATA && DATA.schedule) || []; }

  var KEYWORD = [
    [/숙소|호텔|체크인|체크아웃|숙박|귀국|항공|비행|예약/i, "hotel"],
    [/자소서|지원|채용|면접|서류|이력|공고/i, "lab"],
    [/블로그|글|발행|원고|기록/i, "post"],
    [/응모|래플|경품|이벤트|쿠폰|할인|핫딜/i, "shop"],
    [/차|자동차|주유|운전|보험|타이어/i, "gym"],
    [/공모주|청약|증권|카드|결제|세금|환급|은행|보험료/i, "bank"]
  ];
  function guessPlace(it) {
    if (it.group === "done") return "hall";
    var hay = [it.title, it.sub, it.note].join(" ");
    for (var i = 0; i < KEYWORD.length; i++) if (KEYWORD[i][0].test(hay)) return KEYWORD[i][1];
    return "board";
  }
  function distributed() {
    var map = {}, idTo = {};
    PLACES.forEach(function (p) { map[p.key] = []; (p.ids || []).forEach(function (id) { idTo[id] = p.key; }); });
    items().forEach(function (it) {
      var k = idTo[it.id] || guessPlace(it);
      if (!map[k]) { k = "board"; }
      map[k].push(it);
    });
    return map;
  }
  function freshAlerts() {
    var dist = distributed();
    ALERTS = PLACES.filter(function (p) {
      return (dist[p.key] || []).some(function (it) { return it.group === "decision" || it.priority === "high"; });
    });
  }

  function completion() {
    var all = items(), done = all.filter(function (i) { return i.group === "done"; }).length;
    return { done: done, total: all.length, pct: all.length ? Math.round((done / all.length) * 100) : 0 };
  }

  /* ── 대화창 ────────────────────────────────────────── */
  var typeTimer = 0, typeTarget = null, typeFull = "";

  function typeInto(el, text, done) {
    typeTarget = el; typeFull = text;
    el.textContent = "";
    clearInterval(typeTimer);
    var i = 0;
    typeTimer = setInterval(function () {
      i += 2;
      if (i >= text.length) { el.textContent = text; clearInterval(typeTimer); done && done(); return; }
      el.textContent = text.slice(0, i);
    }, 18);
  }
  function finishTyping() {
    if (!typeTarget) return;
    clearInterval(typeTimer);
    typeTarget.textContent = typeFull;
    typeTarget = null;
  }

  function pillTone(it) { return it.tone || "blue"; }

  function rowHTML(it) {
    var n = typeof daysTo === "function" ? daysTo(it.due) : null;
    var d = (typeof dLabel === "function") ? dLabel(n) : "";
    var meta = [it.sub, it.dueLabel].filter(Boolean).join(" · ");
    return '<button class="vw-row" data-id="' + escq(it.id) + '">' +
      '<span class="vw-row-ic">' + escq(it.icon || "•") + "</span>" +
      '<span class="vw-row-tx"><b>' + escq(it.title) + "</b><i>" + escq(meta) + "</i></span>" +
      '<span class="vw-row-end">' +
      (it.status ? '<span class="pill p-' + escq(pillTone(it)) + '">' + escq(it.status) + "</span>" : "") +
      (n != null && it.group !== "done" ? '<span class="dnum">' + escq(d) + "</span>" : "") +
      "</span></button>";
  }

  function schedHTML(s) {
    var n = typeof daysTo === "function" ? daysTo(s.date) : null;
    var d = (typeof dLabel === "function") ? dLabel(n) : "";
    var when = (typeof mdLabel === "function" ? mdLabel(s.date) : s.date) + (s.time ? " " + s.time : "");
    return '<div class="vw-row flat">' +
      '<span class="vw-row-ic">' + escq(s.icon || "•") + "</span>" +
      '<span class="vw-row-tx"><b>' + escq(s.title) + "</b><i>" + escq(when + (s.note ? " · " + s.note : "")) + "</i></span>" +
      '<span class="vw-row-end">' + (n != null ? '<span class="dnum">' + escq(d) + "</span>" : "") + "</span></div>";
  }

  function placeContent(p) {
    var dist = distributed();
    var list = dist[p.key] || [];
    var out = { rows: "", count: "", go: "" };

    if (p.kind === "npc") {
      var c = completion();
      var tripD = (DATA && DATA.trip) || {};
      var nextS = schedule().filter(function (s) { return (typeof daysTo === "function" ? daysTo(s.date) : 9) >= 0; })[0];
      out.count = "마을 안내";
      out.rows =
        '<div class="vw-rows">' +
        '<div class="vw-row flat"><span class="vw-row-ic">🏅</span><span class="vw-row-tx"><b>완료 ' + c.done + " / " + c.total + "개</b><i>마을 전체 진행률 " + c.pct + '%</i></span></div>' +
        (tripD.nightsDone != null ? '<div class="vw-row flat"><span class="vw-row-ic">🌙</span><span class="vw-row-tx"><b>체류 ' + tripD.nightsDone + " / " + (tripD.nightsTotal || 0) + '박</b><i>' + escq(tripD.returnNote || "") + "</i></span></div>" : "") +
        (nextS ? '<div class="vw-row flat"><span class="vw-row-ic">📌</span><span class="vw-row-tx"><b>다음 일정 · ' + escq(nextS.title) + "</b><i>" + escq((nextS.time || "") + " " + (nextS.note || "")) + "</i></span></div>" : "") +
        '<div class="vw-row flat"><span class="vw-row-ic">💡</span><span class="vw-row-tx"><b>건물을 눌러 봐</b><i>캐릭터가 걸어가서 대화를 열어 줘</i></span></div>' +
        "</div>";
      out.go = "";
      return out;
    }

    if (p.kind === "tower") {
      var now = typeof startOfDay === "function" ? startOfDay(new Date()) : new Date();
      var up = schedule().filter(function (s) {
        var d = new Date(String(s.date).slice(0, 10) + "T00:00:00");
        return !isNaN(d) && d >= now;
      }).slice(0, 7);
      var past = schedule().filter(function (s) {
        var d = new Date(String(s.date).slice(0, 10) + "T00:00:00");
        return !isNaN(d) && d < now;
      }).slice(-2).reverse();
      out.count = up.length + "개 예정";
      out.rows = '<div class="vw-rows">' + (up.length ? up.map(schedHTML).join("") : '<p class="vw-empty">예정된 일정이 없어.</p>') + "</div>" +
        (past.length ? '<p class="vw-rows-h">지난 일정</p><div class="vw-rows dim">' + past.map(schedHTML).join("") + "</div>" : "");
      out.go = { label: "일정 전체 보기", tab: "plan" };
      return out;
    }

    if (p.kind === "board") {
      var meta = (DATA && DATA.meta) || {};
      out.count = list.length ? list.length + "건" : "비어 있음";
      out.rows = '<div class="vw-rows">' +
        (list.length ? list.map(rowHTML).join("") : '<p class="vw-empty">어느 건물에도 안 붙은 안건이 없어. 깔끔해!</p>') +
        "</div>" +
        '<p class="vw-meta">마지막 정리 ' + escq(meta.updatedLabel || "-") + " · " + escq(meta.note || "") + "</p>";
      out.go = { label: "보드 전체 보기", tab: "board" };
      return out;
    }

    var open = list.filter(function (i) { return i.group !== "done"; });
    var done = list.filter(function (i) { return i.group === "done"; });
    out.count = list.length ? list.length + "건" : "비어 있음";
    out.rows = (open.length ? '<div class="vw-rows">' + open.map(rowHTML).join("") + "</div>" : "") +
      (done.length ? '<p class="vw-rows-h">끝낸 일</p><div class="vw-rows dim">' + done.map(rowHTML).join("") + "</div>" : "") +
      (!list.length ? '<p class="vw-empty">여기 붙은 일은 아직 없어.</p>' : "");
    out.go = { label: "보드에서 보기", tab: "board" };

    /* 응모 상점 → 당첨 발표 요약 */
    if (p.key === "shop") {
      var r = (typeof DATA !== "undefined" && DATA && DATA.raffle) || null;
      if (r) {
        var ups = (r.draws || []).filter(function (d) {
          return d.date && (typeof daysTo === "function" ? daysTo(d.date) : 1) >= 0;
        }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(0, 3);
        out.count = list.length + "건 · 당첨 " + (r.wins || 0);
        out.rows += '<p class="vw-rows-h">당첨 발표</p><div class="vw-rows">' +
          '<div class="vw-row flat"><span class="vw-row-ic">🎉</span><span class="vw-row-tx"><b>당첨 ' + (r.wins || 0) + "건</b><i>" + escq(r.winsNote || "") + "</i></span></div>" +
          ups.map(drawRow).join("") + "</div>";
        out.go = { label: "당첨리스트 전체", tab: "raffle" };
      }
    }
    return out;
  }

  function drawRow(d) {
    var n = typeof daysTo === "function" ? daysTo(d.date) : null;
    var lab = typeof dLabel === "function" ? dLabel(n) : "";
    var md = typeof mdLabel === "function" ? mdLabel(d.date) : String(d.date || "");
    return '<div class="vw-row flat"><span class="vw-row-ic">🎁</span>' +
      '<span class="vw-row-tx"><b>' + escq(d.host) + "</b><i>" + escq(md + " · " + (d.prize || "") + (d.winners ? " " + d.winners : "")) + "</i></span>" +
      '<span class="vw-row-end"><span class="dnum">' + escq(lab) + "</span></span></div>";
  }

  function openPlace(p) {
    if (!p) return;
    P.held = null;
    P.path = [];
    P.pending = null;
    faceToward(p);
    if (running) render(performance.now());

    var c = placeContent(p);
    dlgIco.textContent = p.icon || "•";
    dlgName.textContent = p.name;
    dlgN.textContent = c.count || "";
    dlgList.innerHTML = c.rows;
    dlgList.scrollTop = 0;
    dlg.classList.add("on");

    var say = p.say || "";
    if (p.kind === "hotel" && DATA && DATA.trip) {
      say = p.say;
    }
    typeInto(dlgSay, say, function () { typeTarget = null; });

    /* 항목 줄 → 기존 상세 시트 */
    Array.prototype.forEach.call(dlgList.querySelectorAll(".vw-row[data-id]"), function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-id");
        if (typeof window.openItem === "function") window.openItem(id);
      });
    });

    if (c.go && c.go.tab) {
      dlgGo.hidden = false;
      dlgGo.textContent = c.go.label;
      dlgGo.onclick = function () {
        closePlace();
        if (typeof window.setTab === "function") window.setTab(c.go.tab);
      };
    } else {
      dlgGo.hidden = true;
    }
    buzz(6);
  }

  function closePlace() {
    dlg.classList.remove("on");
    finishTyping();
  }

  function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }
  function toast(msg) {
    if (typeof window.toast === "function") return window.toast(msg);
    var t = document.createElement("div");
    t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1600);
  }

  /* ── 입력 ──────────────────────────────────────────── */
  function bindInput() {
    /* 화면 탭 → 그 자리로 */
    cv.addEventListener("pointerdown", function (e) {
      if (dlg.classList.contains("on")) {
        finishTyping();
        return;
      }
      var r = cv.getBoundingClientRect();
      var lx = ((e.clientX - r.left) / r.width) * W;
      var ly = ((e.clientY - r.top) / r.height) * H;
      var tx = Math.floor(lx / T), ty = Math.floor(ly / T);
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
      for (var i = 0; i < PLACES.length; i++) {
        if (inFootprint(PLACES[i], tx, ty)) { visit(PLACES[i]); return; }
      }
      if (!walkable(tx, ty)) return;
      var res = bfs(P.x, P.y);
      var path = pathTo(res, tx, ty);
      if (path) { P.path = path; P.pending = null; }
    });

    /* D-패드 */
    Array.prototype.forEach.call(document.querySelectorAll("[data-vwdir]"), function (b) {
      var dir = b.getAttribute("data-vwdir");
      var on = function (e) {
        e.preventDefault();
        if (dlg.classList.contains("on")) return;
        P.held = dir; P.path = []; P.pending = null;
        if (!P.mv) step(DIRV[dir].x, DIRV[dir].y, false);
      };
      var off = function () { if (P.held === dir) P.held = null; };
      b.addEventListener("pointerdown", on);
      b.addEventListener("pointerup", off);
      b.addEventListener("pointercancel", off);
      b.addEventListener("pointerleave", off);
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });

    var aBtn = document.getElementById("vwA");
    if (aBtn) aBtn.addEventListener("click", function () {
      if (dlg.classList.contains("on")) { closePlace(); return; }
      P.held = null;
      for (var k in DIRV) if (tryInteract(DIRV[k].x, DIRV[k].y)) return;
      toast("여기엔 아무것도 없어. 건물 쪽으로 걸어가 봐!");
    });

    document.getElementById("vwDlgX").addEventListener("click", closePlace);
    dlgSay.addEventListener("click", finishTyping);

    document.addEventListener("keydown", function (e) {
      if (!running) return;
      var k = e.key;
      var map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", a: "left", s: "down", d: "right", W: "up", A: "left", S: "down", D: "right" };
      if (map[k]) {
        e.preventDefault();
        if (dlg.classList.contains("on")) { if (k === "Escape") closePlace(); return; }
        P.path = []; P.pending = null;
        step(DIRV[map[k]].x, DIRV[map[k]].y, false);
        return;
      }
      if (k === "Enter" || k === " ") {
        if (dlg.classList.contains("on")) { e.preventDefault(); closePlace(); }
      }
      if (k === "Escape" && dlg.classList.contains("on")) closePlace();
    });

    /* 라벨 탭 */
    labelsEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-place]");
      if (!b) return;
      var p = byKey[b.getAttribute("data-place")];
      if (p) visit(p);
    });

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { resize(false); });
      ro.observe(cv);
    } else {
      window.addEventListener("resize", function () { resize(false); });
    }

    /* 테마 전환 → 밤 마을로 다시 그리기 */
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var n = document.documentElement.getAttribute("data-theme") === "dark";
        if (n !== night) { rebuildWorld(); if (running) render(performance.now()); }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }

  /* ── 라벨 / HUD ────────────────────────────────────── */
  function drawLabels() {
    labelsEl.innerHTML = PLACES.map(function (p) {
      var cx = (p.x + p.w / 2) * T;
      var top = p.y * T - 5;
      var below = false;
      if (p.kind === "tower") top = p.y * T - 16;
      if (p.kind === "board") top = p.y * T - 2;
      if (p.kind === "npc") { top = (p.y + 1) * T + 4; below = true; }
      if (!below && top < 14) { top = p.y * T + 3; below = true; }
      var left = (cx / W) * 100, tp = (top / H) * 100;
      return '<button class="vw-tag' + (below ? " below" : "") + '" data-place="' + p.key + '" style="left:' + left.toFixed(2) + '%;top:' + tp.toFixed(2) + '%">' +
        escq(p.name) + "</button>";
    }).join("");
  }

  function refresh() {
    if (!inited) return;
    freshAlerts();
    var c = completion();
    var lv = document.getElementById("vwLevel");
    var cnt = document.getElementById("vwCount");
    var bar = document.getElementById("vwBar");
    var pct = document.getElementById("vwPct");
    if (lv) lv.textContent = "LV." + c.done;
    if (cnt) cnt.textContent = "완료 " + c.done + " / " + c.total;
    if (bar) bar.style.width = c.pct + "%";
    if (pct) pct.textContent = c.pct + "%";
    if (running) render(performance.now());
  }

  /* ── init / show / hide ────────────────────────────── */
  function init() {
    if (inited) return;
    cv = document.getElementById("vwMap");
    if (!cv) return;
    ctx = cv.getContext("2d");
    labelsEl = document.getElementById("vwLabels");
    dlg = document.getElementById("vwDlg");
    dlgSay = document.getElementById("vwDlgSay");
    dlgList = document.getElementById("vwDlgList");
    dlgName = document.getElementById("vwDlgName");
    dlgIco = document.getElementById("vwDlgIco");
    dlgN = document.getElementById("vwDlgN");
    dlgGo = document.getElementById("vwDlgGo");
    inited = true;
    drawLabels();
    fit();
    SCALE = computeScale();
    cv.width = W * SCALE; cv.height = H * SCALE;
    sprites = buildSprites();
    rebuildWorld();
    bindInput();
    freshAlerts();
    refresh();
    render(0);
  }

  function show() {
    init();
    if (!inited) return;
    fit();
    resize(false);
    running = true;
    lastTs = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    refresh();
  }
  function hide() {
    running = false;
    cancelAnimationFrame(raf);
    P.held = null;
    if (inited) closePlace();
  }

  window.Village = { init: init, show: show, hide: hide, refresh: refresh, open: function (k) { var p = byKey[k]; if (p) visit(p); } };
})();
