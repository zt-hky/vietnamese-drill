// The Claude window across five scenes: a1-ask, a2-build, a3-copy (0-46 s), b3-install, c1-skill (66-96 s).
// Every scene calls CLAUDE.build(root, id, start, end); each pixel is a function of film time only. c2-apply takes OPTS and stateAt().
(function () {
  "use strict";
  const { clamp, mix, track, spring } = KIT;
  const io = (k) => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };
  const seg = (t, a, b) => io((t - a) / (b - a));        // eased 0 -> 1 between a and b
  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const tap = (t, at) => clamp(1 - Math.abs(t - at) / 0.13); // mouse press around `at`

  const PROMPT = "Làm web đặt lịch khám cho Phòng khám An Bình, thiết kế hiện đại, thật đẹp. Nội dung theo locales/en.json, dịch sang tiếng Việt.";
  const PROMPT2 = "Dùng skill vietnamese, sửa lại chữ trong app này cho bệnh nhân dễ đọc.";
  const ASK = 2.2; // screen px per component px of the lifted composer
  const OPTS = {
    title: "Web đặt lịch khám", url: "localhost:3000", pane: 590, prompt: PROMPT, prompt2: PROMPT2, folder: "phong-kham",
    items: [
      { id: "u1", type: "user", text: PROMPT },
      { id: "r1", type: "row", first: 1, run: ["Reading", "en.json"], done: ["Read", "en.json"] },
      { id: "r2", type: "row", run: ["Creating", "vi.json"], done: ["Created", "vi.json"], add: 38, del: 0 },
      { id: "r3", type: "row", run: ["Creating", "index.html"], done: ["Created", "index.html"], add: 135, del: 0 },
      { id: "r4", type: "row", run: ["Creating", "styles.css"], done: ["Created", "styles.css"], add: 296, del: 0 },
      { id: "r5", type: "row", last: 1, run: ["Creating", "app.js"], done: ["Created", "app.js"], add: 288, del: 0 },
      { id: "g1", type: "gap" },
      { id: "t1", type: "text", text: "Tôi đã làm xong trang đặt lịch khám cho Phòng khám An Bình." },
      { id: "u2", type: "user", text: PROMPT2 },
      { id: "s1", type: "row", first: 1, run: ["Running skill", "vietnamese"], done: ["Ran skill", "vietnamese"] },
      { id: "s2", type: "row", run: ["Using", "vi_lookup"], done: ["Used", "vi_lookup"] },
      { id: "e1", type: "row", run: ["Editing", "vi.json"], done: ["Edited", "vi.json"], add: 18, del: 18 },
      { id: "s3", type: "row", last: 1, run: ["Using", "vi_check"], done: ["Used", "vi_check"] },
      { id: "g2", type: "gap" },
      { id: "t2", type: "text", html: "<p>Mình đã viết lại 18 câu chữ trong <u>locales/vi.json</u> cho bệnh nhân dễ hiểu hơn.</p>" },
      { id: "c1", type: "card", file: "vi.json", add: 18, del: 18 },
      { id: "w", type: "work", label: "Working" },
    ],
  };

  // ---- film times
  const T = {
    type: [0.9, 5.3], send: 8.7, open: [8.9, 10.1],
    rows: { r1: [10.3, 11.3], r2: [11.5, 12.9], r3: [13.0, 15.2], r4: [15.3, 17.0], r5: [17.1, 18.6] },
    pane: [11.7, 12.9], build: [13.1, 18.5], t1: [18.8, 19.8],
    pick: 22.5, slot: 23.6, book: 24.8,
    lift: [[29.5, 34.4], [35.4, 39.4], [40.2, 45.0]],
    c1: { wipe: [78.6, 79.7], type: [80.4, 82.9], send: 84.2, s1: 85.0, s2: 89.4, lift1: [85.9, 89.2], lift2: [90.4, 94.7] },
  };

  function typing(t, a, b, n) { // uneven but steady key rhythm, returns 0..1
    const k = lin(t, a, b); return clamp(k + Math.sin(k * n * 0.9) * 0.35 / n - (k > 0 && k < 1 ? 0.2 / n : 0));
  }
  function items(t) {
    const it = {}, done = {}, add = {};
    it.u1 = seg(t, 9.5, 10.1);
    for (const k in T.rows) { const [a, b] = T.rows[k]; it[k] = seg(t, a, a + 0.45); done[k] = t >= b ? 1 : 0; const d = OPTS.items.find((x) => x.id === k); if (d.add) add[k] = d.add * seg(t, a + 0.1, b); }
    it.g1 = it.r5; it.t1 = lin(t, ...T.t1);
    it.w = t < 12 ? seg(t, 9.8, 10.2) : 1 - seg(t, 18.5, 18.9);
    const c = T.c1;
    if (t >= 78) {
      it.u2 = seg(t, c.send + 0.15, c.send + 0.7); it.s1 = seg(t, c.s1, c.s1 + 0.45); it.s2 = seg(t, c.s2, c.s2 + 0.45);
      done.s1 = t >= c.s1 + 0.9 ? 1 : 0; done.s2 = t >= c.s2 + 0.9 ? 1 : 0; it.w = seg(t, c.send + 0.4, c.send + 0.8);
    }
    return { items: it, done, add, del: {} };
  }
  // State of UI.claudeapp at a film time (0-46 and 78-96). At 96.0 the terms are looked up and the edits are about to start.
  function stateAt(t) {
    const c = T.c1, late = t >= 78, s = items(t);
    s.time = t; s.open = late ? 1 : lin(t, ...T.open);
    s.typed = late ? (t < c.send + 0.12 ? typing(t, ...c.type, 70) : 0) : t < 9.5 ? typing(t, ...T.type, 128) : 0;
    if (late) s.lines = 1 + seg(t, 81.36, 81.64) + seg(t, 82.36, 82.64) - 2 * seg(t, c.send + 0.12, c.send + 0.5); // the box grows just before the text needs the next line
    s.pane = late ? 1 : seg(t, ...T.pane);
    s.press = Math.max(tap(t, T.send), tap(t, c.send));
    s.running = (t > 9.6 && t < 18.7) || t > c.send + 0.12 ? 1 : 0;
    const typingNow = late ? t > c.type[0] && t < c.type[1] : t > T.type[0] && t < T.type[1];
    s.caret = typingNow ? 1 : s.running ? 0 : (t * 0.94) % 1 < 0.56 ? 1 : 0;
    return s;
  }
  // State of UI.clinicapp at a film time. 66 s onward: the finished app at the top of the page, old copy.
  function appAt(t, app) {
    if (t >= 46) return { view: "empty", all: 0, build: 1, scroll: 0, t };
    const s = { view: "empty", all: 0, build: lin(t, ...T.build), t }, f = (s.form = {});
    const at = (name, y) => (app ? app.scrollFor(name, y) : 0);
    if (t >= T.pick) { f.doctor = "minh-anh"; f.doctorAmt = seg(t, T.pick, T.pick + 0.25); }
    if (t >= T.slot) { f.slot = "09:30"; f.slotAmt = seg(t, T.slot, T.slot + 0.25); }
    if (t >= T.slot) { f.name = "Trần Thu Hà"; f.phone = "0901 234 567"; f.typed = { name: lin(t, 23.8, 24.3), phone: lin(t, 24.1, 24.6) }; }
    if (t >= T.book + 0.1) s.list = "future";
    if (t >= 36.4) { f.slots = "none"; f.slot = null; f.name = f.phone = ""; }
    s.toast = { key: "booking_saved", amount: seg(t, T.book + 0.15, T.book + 0.55) - seg(t, 34.4, 34.8) };
    s.tip = seg(t, 35.0, 35.35) - seg(t, 39.3, 39.6);
    s.press = [{ k: "doctor:0", a: tap(t, T.pick) }, { k: "slot:09:30", a: tap(t, T.slot) }, { k: "submit", a: tap(t, T.book) }];
    const a = at("doctor:0", 120), b = at("slot:09:30", 210), c = at("submit", 330), d = at("checkin", 300), e = at("slots:empty", 230);
    // while Claude writes, the page follows the part that is being built, then returns to the top
    const mid = at("doctor:0", 150), low = at("slot:09:30", 250);
    if (t < 19.5) s.scroll = mid * seg(t, 14.5, 15.6) + (low - mid) * seg(t, 15.9, 17.0) - low * seg(t, 17.6, 18.9);
    else s.scroll = a * seg(t, 21.2, 22.2) + (b - a) * seg(t, 22.75, 23.35) + (c - b) * seg(t, 23.85, 24.5) + (d - c) * seg(t, 34.3, 35.2) + (e - d) * seg(t, 39.2, 40.1);
    return s;
  }

  const CSS = (I) => `
    #${I}-root { position:absolute; inset:0; overflow:hidden; background:#e6e9f0; font-family:"Mona Sans"; color:#12103a; }
    #${I}-root .cs-abs { position:absolute; left:0; top:0; }
    #${I}-world { position:absolute; inset:0; }
    #${I}-world i { position:absolute; border-radius:50%; }
    #${I}-pins { position:absolute; inset:0; overflow:hidden; }
    #${I}-win { width:1000px; height:620px; border-radius:22px; }
    #${I}-shade { width:1000px; height:620px; border-radius:22px; box-shadow:0 2px 5px rgba(24,28,70,.10), 0 18px 40px -12px rgba(24,28,70,.20), 0 60px 110px -30px rgba(24,28,70,.30); }
    #${I}-gl { position:absolute; left:0; top:0; width:1920px; height:1080px; }
    #${I}-veil { position:absolute; inset:0; opacity:0; }
    .${I}-cap { position:absolute; left:0; width:1920px; text-align:center; white-space:nowrap; font-weight:750; letter-spacing:-.035em; line-height:1.24; visibility:hidden; }
    .${I}-cap b { display:inline-block; font-weight:inherit; }
    .${I}-lift { position:absolute; left:0; top:0; transform-origin:0 0; visibility:hidden; white-space:nowrap; }
    .cs-toast { background:#fff; color:#0f2a2e; font:600 58px/80px "CABeVietnam"; letter-spacing:-.01em; border-radius:34px; padding:44px 64px; }
    .cs-hint { background:#fff; color:#0f2a2e; font:600 86px/114px "CABeVietnam"; border-radius:34px; padding:44px 68px; }
    .cs-empty { background:#fff; color:#5d7579; font:500 60px/84px "CABeVietnam"; border-radius:34px; padding:58px 72px; border:3px dashed #d5e3e0; }
    .cs-row { background:#fff; border-radius:30px; font:400 74px/100px "CA Inter"; letter-spacing:-.012em; color:#141413; padding:40px 60px; display:flex; gap:24px; align-items:center; }
    .cs-row span { color:#73726c; } .cs-row svg { width:68px; height:68px; }
    .cs-lift-sh { box-shadow:inset 0 2px 0 #fff, 0 3px 0 #f1f3fd, 0 8px 0 #dde2f8, 0 14px 0 #c3cbf0, 0 22px 26px rgba(24,30,120,.20), 0 70px 90px -30px rgba(24,30,120,.42); }
    .cs-term { background:rgba(255,255,255,.86); border-radius:28px; padding:26px 40px; font:500 44px/60px "Mona Sans"; letter-spacing:-.02em; color:#5b5a78; display:flex; gap:22px; align-items:center; }
    .cs-term strong { color:#2b3ff2; font-weight:700; }`;

  // Film time -> the story time the keys above are written in: the click-through of the page runs slower than it was first timed.
  const story = track([[0, 0, "none"], [21, 21, "none"], [29.6, 25.6, "none"], [50, 46, "none"], [70, 66, "none"], [100, 96, "none"]]);

  function load(src, css) {
    window.__CS = window.__CS || {};
    return (window.__CS[src] = window.__CS[src] || new Promise((ok, no) => {
      const e = document.createElement(css ? "link" : "script"); if (css) { e.rel = "stylesheet"; e.href = src; } else e.src = src;
      e.onload = ok; e.onerror = () => no(new Error("load " + src)); document.head.appendChild(e);
    }));
  }

  async function build(root, I, START, END) {
    const late = START >= 66;
    await Promise.all([load("ui/frame/frame.css", 1), load("ui/claudeapp/claudeapp.css", 1), load("ui/clinicapp/clinicapp.css", 1)]);
    await load("compositions/world.js"); await load("ui/frame/frame.js"); await load("ui/claudeapp/claudeapp.js"); await load("ui/claudeapp/open-shot.js"); await load("ui/clinicapp/clinicapp.js");
    const st = document.createElement("style"); st.textContent = CSS(I); root.appendChild(st);
    root.insertAdjacentHTML("beforeend", `<div id="${I}-world"></div><canvas id="${I}-gl" width="1920" height="1080"></canvas>
      <div id="${I}-pins" data-layout-allow-overflow data-layout-allow-overlap><div id="${I}-shade"></div><div id="${I}-win"></div></div>
      <div id="${I}-veil"></div><div id="${I}-over" data-layout-allow-overflow data-layout-allow-overlap></div>`);
    const $ = (s) => root.querySelector(`#${I}-${s}`), O = window.OPEN;
    await Promise.all(["400 17px 'CA Inter'", "500 17px 'CA Inter'", "600 34px 'CA Serif'", "400 38px 'CA Serif'", "14px 'CA Mono'", "750 90px 'Mona Sans'", "500 44px 'Mona Sans'", "500 60px 'CABeVietnam'", "600 60px 'CABeVietnam'"].map((f) => document.fonts.load(f, "Đặt lịch khám cho Phòng khám ệ ữ")));
    // world
    const world = $("world"), palette = late ? WORLD.CLAUDE : WORLD.FRESH, far = WORLD.mount(world, palette);
    const veil = $("veil"), near = WORLD.mount(veil, palette); // the same colours in front of the page while one piece of it is lifted out
    const drain = [world, veil].map((h) => { const e = document.createElement("div"); e.style.cssText = "position:absolute;inset:0;background:#e6e9f0;opacity:0"; h.appendChild(e); return e; });
    // windows
    const win = $("win"), w = UI.claudeapp.mount(win, OPTS);
    const app = UI.clinicapp.mount(w.browserEl, { width: w.browserW, height: w.browserH, layout: "narrow" });
    let w0 = null, clip = null, edge = null;
    if (I === "c1-skill") { clip = document.createElement("div"); clip.style.cssText = "position:absolute;left:0;top:0;width:1000px;height:620px;border-radius:22px;overflow:hidden"; win.appendChild(clip); w0 = UI.claudeapp.mount(clip, OPTS); edge = document.createElement("div"); edge.style.cssText = "position:absolute;top:0;left:-60px;width:60px;height:620px;background:linear-gradient(90deg,rgba(20,24,60,0),rgba(20,24,60,.10))"; win.appendChild(edge); win.style.overflow = "hidden"; }
    // three: slab behind the page
    const S = KIT.stage($("gl"), { start: START, end: END, fov: O.FOV, env: {}, shadows: false, render: frame });
    const TH = S.THREE, g = new TH.Group(); S.scene.add(g);
    const slab = new TH.Mesh(KIT.card(O.W, O.H, { r: 0.22, depth: 0.12, bevel: 0.012 }), new TH.MeshPhysicalMaterial({ color: "#f3f4fa", roughness: 0.25, metalness: 0, clearcoat: 1, envMapIntensity: 0.9 }));
    slab.position.z = -0.085; g.add(slab); S.scene.add(KIT.key({ intensity: 1.4 }));
    S.pin($("shade"), g, O.W, O.H, { offset: [0, 0, -0.05] }); S.pin(win, g, O.W, O.H);

    // ---- overlay parts
    const over = $("over");
    const caps = [], lifts = [];
    function caption(text, a, b, { y = 96, size = 92, inn = 0.7, out = 0.45, color } = {}) {
      const e = document.createElement("div"); e.className = I + "-cap"; e.style.top = y + "px"; e.style.fontSize = size + "px"; if (color) e.style.color = color;
      e.innerHTML = text.split(" ").map((x) => `<b>${x}</b>`).join(" "); over.appendChild(e); caps.push({ e, b: [...e.children], a, z: b, inn, out });
    }
    function lift(cls, html, a, b, from, { y = 540, scale = 1, inn = 0.95, out = 0.75 } = {}) {
      const e = document.createElement("div"); e.className = I + "-lift " + cls + " cs-lift-sh"; e.innerHTML = html; over.appendChild(e);
      lifts.push({ e, a, z: b, from, y, scale, inn, out, W: e.offsetWidth, H: e.offsetHeight });
    }
    const pageXY = (x, y) => S.project([x / 100 - 5, 3.1 - y / 100, 0]); // component px -> screen px
    const appXY = (r) => { const p = w.rect("page"); return { x: p.x + r.x, y: p.y + r.y, w: r.w, h: r.h }; };

    // ---- camera: [film t, component x, component y, screen px per component px, yaw, pitch, screen x, screen y]
    const A = O.shot(), hx = 500, hy = 310;
    const CAM = (late ? [
      [66, hx, hy, 1.76, 0, 0], [66.7, hx, hy, 1.76, 0, 0], [67.7, 640, 210, 2.25, -3, 1.5], [68.6, 620, 220, 2.3, -2.5, 1.5], [69.6, 500, 250, 2.72, 2.5, 1], [72.0, 500, 256, 2.8, 1.5, .8], [73.4, 440, 230, 2.3, -2, 1], [74.5, 470, 230, 2.2, -1, 1], [75.7, hx, 330, 1.86, 0, 0], [76.4, hx, hy, 1.46, 0, 1.2, 960, 680], [78.6, hx, hy, 1.47, 0, 1, 960, 680],
      [79.9, 250, 470, 2.3, 2, 0], [80.6, 205, 520, 4.0, 1.5, 0], [83.0, 205, 512, 4.06, 0, 0], [84.2, 205, 512, 4.06, 0, 0], [85.3, 260, 400, 2.6, 2.5, .5], [89.4, 270, 400, 2.66, 1.5, .4], [94.7, 280, 396, 2.7, 1, .2], [95.9, hx, hy, 1.76, 0, 0], [97, hx, hy, 1.76, 0, 0],
    ] : [
      [0, 130, 262, O.SCALE, 0, 0, 250, 330], [0.6, 130, 262, O.SCALE, 0, 0, 250, 330], [3.4, 500, 350, 2.36, 3, 1.5], [6.6, 500, 330, 1.98, 1.5, 1], [8.5, 500, 316, 1.8, 0, .5], [10.2, hx, hy, 1.7, 0, 0], [12.9, hx, hy, 1.7, -2, .6], [18.2, hx, hy, 1.7, 1.5, .6],
      [19.4, hx, hy, 1.46, 0, 1.2, 960, 680], [21.2, hx, hy, 1.47, 0, 1, 960, 680], [22.2, 705, 356, 2.5, -2.5, .6], [24.6, 705, 370, 2.56, -1.2, .4], [25.5, 705, 380, 2.5, 0, 0],
      [26.7, hx, hy, 1.46, 0, 1.2, 960, 680], [29.4, hx, hy, 1.47, 0, 1, 960, 680], [30.6, 705, 400, 2.2, -2, .6], [34.4, 705, 400, 2.24, -1.4, .5], [35.4, 705, 380, 2.3, 1.6, .5], [39.3, 705, 380, 2.34, 1.2, .5], [40.2, 705, 380, 2.3, -1.6, .5], [44.6, 705, 380, 2.34, -1, .5], [45.75, hx, hy, 0.02, 0, 0], [47, hx, hy, 0.02, 0, 0],
    ]).map((k) => [k[0], [k[1], k[2], Math.log(k[3]), k[4], k[5], k[6] || 960, k[7] || 540], "sine.inOut"]);
    const cam = track(CAM);
    function look(t) {
      const c = cam(t), sc = Math.exp(c[2]), f = O.frame(c[0], c[1], sc, c[5], c[6]); 
      const e = 0.03, a = cam(t - e), b = cam(t + e); // the page leans into every move and is square again when it stops
      f.yaw = c[3] - ((b[0] - a[0]) / (2 * e)) * 0.016; f.pitch = c[4] + ((b[2] - a[2]) / (2 * e)) * 4.5; S.look(f);
    }

    // ---- scene content
    let ask = null; // the first message is typed on the composer itself, lifted out of the window
    if (I === "a1-ask") {
      const e = document.createElement("div"), z = document.createElement("div"); e.className = I + "-lift cs-lift-sh"; e.style.cssText = `overflow:hidden;background:#fff;border-radius:${20 * ASK}px`;
      z.style.cssText = `position:absolute;transform-origin:0 0;transform:scale(${ASK})`; e.appendChild(z); over.appendChild(e);
      ask = { e, z, w: UI.claudeapp.mount(z, OPTS) }; lifts.push({ e, a: 0.5, z: 8.35, from: "composer", y: 540, scale: 1, inn: 1.3, out: 0.95, W: 740 * ASK, H: 0 });
    }
    if (I === "a2-build") caption("Claude làm xong cả web", 18.9, 21.5, { y: 70 });
    if (I === "a3-copy") {
      caption("Web chạy tốt. Chữ thì chưa.", 26.3, 29.8, { y: 70 });
      caption("Dịch từng chữ", 30.1, 33.85, { y: 236, size: 84 }); caption("Đọc không hiểu", 36.0, 38.85, { y: 236, size: 84 }); caption("Báo lỗi, không chỉ cách", 40.9, 44.45, { y: 236, size: 84 });
      lift("cs-toast", '<i style="display:inline-block;width:30px;height:30px;border-radius:50%;background:#19b58f;box-shadow:0 0 0 10px #d9f5ec;margin:0 34px 4px 6px"></i>Lịch hẹn của bạn đã được lưu thành công!', T.lift[0][0], T.lift[0][1], "booking_saved");
      lift("cs-hint", "Khả dụng vào ngày khám", T.lift[1][0], T.lift[1][1], "check_in_hint");
      lift("cs-empty", "Không còn khung giờ trống trong ngày này.", T.lift[2][0], T.lift[2][1], "no_slots");
    }
    if (I === "b3-install") caption("Cài ngay trong app", 75.9, 78.7, { y: 70, inn: 0.6 });
    if (I === "c1-skill") {
      caption("Cài ngay trong app", 75.9, 78.7, { y: 70, inn: 0.6 });
      caption("Đọc skill trước khi viết", 86.3, 88.65, { y: 250, size: 88 }); caption("Tra đúng từ ngành y", 90.8, 94.15, { y: 150, size: 88 });
      lift("cs-row", '<span>Ran skill</span> vietnamese', T.c1.lift1[0], T.c1.lift1[1], "s1", { y: 560 });
      lift("cs-row", '<span>Used</span> vi_lookup', T.c1.lift2[0], T.c1.lift2[1], "s2", { y: 420 });
    }
    const terms = I !== "c1-skill" ? [] : [["referral letter", "giấy chuyển tuyến"], ["health insurance card", "thẻ bảo hiểm y tế"], ["test results", "kết quả xét nghiệm"]].map((x, i) => {
      const e = document.createElement("div"); e.className = I + "-lift cs-term cs-lift-sh"; e.innerHTML = `${x[0]} <svg width="46" height="30" viewBox="0 0 46 30" fill="none" stroke="#a3a7c9" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15h39M30 4l12 11-12 11"/></svg> <strong>${x[1]}</strong>`; over.appendChild(e);
      return { e, i, W: e.offsetWidth };
    });

    const cursorAt = track([[66, [1010, 560]], [66.2, [1010, 560]], [67.15, [898, 172], "power3.inOut"], [67.5, [898, 172]], [68.1, [846, 314], "power3.inOut"], [68.5, [846, 314]], [69.3, [900, 480], "power2.inOut"], [71.2, [900, 480]], [71.9, [760, 425], "power3.inOut"], [73.3, [760, 425]], [74.1, [380, 236], "power3.inOut"], [74.5, [380, 236]], [75.2, [893, 112], "power3.inOut"], [75.7, [893, 112]], [77, [930, 330], "power2.inOut"]]);
    const CLICKS = [67.3, 68.3, 72.0, 74.3, 75.35, T.pick, T.slot, T.book];
    const MOUSE = [[21.4, [980, 640]], [22.3, "doctor:0"], [22.75, "doctor:0"], [23.4, "slot:09:30"], [23.85, "slot:09:30"], [24.6, "submit"], [25.1, "submit"], [26.1, [1040, 660]]];
    function mouseAt(t) { // the pointer rides on the page's own elements while the page scrolls under it
      const pos = (v) => { if (typeof v !== "string") return v; const r = appXY(app.rect(v) || { x: 0, y: 0, w: 0, h: 0 }); return [r.x + Math.min(r.w * 0.5, 190), r.y + r.h * 0.62]; };
      let i = 0; while (i < MOUSE.length - 2 && t > MOUSE[i + 1][0]) i++;
      const a = pos(MOUSE[i][1]), b = pos(MOUSE[i + 1][1]), k = seg(t, MOUSE[i][0], MOUSE[i + 1][0]); return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
    }
    const press = (t) => CLICKS.reduce((m, c) => Math.max(m, tap(t, c)), 0);

    function plugAt(t) {
      const p = { press: { add: tap(t, 67.3), sync: tap(t, 72), item: seg(t, 73.7, 74) * (t < 74.6 ? 1 : 0), install: tap(t, 75.35) } };
      p.menu = seg(t, 67.32, 67.62) - seg(t, 68.32, 68.5); p.hot = t > 67.95 ? "market" : null;
      p.dialog = seg(t, 68.4, 68.95) - seg(t, 72.55, 72.95); p.url = typing(t, 69.3, 70.7, 23); p.will = seg(t, 70.8, 71.1); p.sync = t > 72.05 && t < 72.6 ? 1 : 0;
      if (t < 72.9) p.page = "list"; else if (t < 74.4) { p.page = "list"; p.next = seg(t, 72.9, 73.75); } else { p.page = "market"; p.next = seg(t, 74.4, 75.15); }
      p.added = lin(t, 75.45, 76.3); p.toast = spring(t - 75.7, { zeta: 0.9, freq: 1.6 });
      return p;
    }
    const plugState = (t) => ({ view: "plugins", time: t, plug: plugAt(t), cursor: t < 78.4 ? [...cursorAt(t), press(t)] : null });

    function frame(rel) {
      const t = story(START + rel);
      look(t); far.set(START + rel, S.camera); near.set(START + rel, S.camera);
      if (!late) { const d = 0.3 * seg(t, 30, 31) + 0.27 * seg(t, 35.9, 36.9) + 0.25 * seg(t, 40.8, 41.8); drain[0].style.opacity = Math.max(d, seg(t, 44.6, 45.6)); drain[1].style.opacity = d; }
      // app
      app.set(appAt(t, app));
      if (I === "b3-install") w.set(plugState(t));
      else {
        const s = stateAt(t);
        if (!late && t > 21.4 && t < 26.1) s.cursor = [...mouseAt(t), press(t)];
        w.set(s);
        if (ask) {
          ask.w.set(s); const c = ask.w.rect("composer"), L = lifts[0]; L.W = c.w * ASK; L.H = c.h * ASK;
          w.root.querySelector(".cld-composer").style.opacity = 1 - clamp((seg(t, L.a, L.a + L.inn) - seg(t, L.z - L.out, L.z)) * 16 - 0.3); // its place in the window stays empty meanwhile
          ask.e.style.width = L.W + "px"; ask.e.style.height = L.H + "px"; ask.z.style.left = -c.x * ASK + "px"; ask.z.style.top = -c.y * ASK + "px";
        }
        if (w0) { // page push: plugins page leaves to the left, the session comes in from the right
          const k = seg(t, ...T.c1.wipe); w0.set(plugState(Math.min(t, 78.39)));
          edge.style.visibility = k > 0 && k < 1 ? "inherit" : "hidden"; edge.style.transform = `translateX(${1000 * (1 - k)}px)`; clip.style.visibility = k < 1 ? "inherit" : "hidden"; clip.style.clipPath = `inset(0 ${k * 100}% 0 0)`; w0.root.style.transform = `translateX(${-k * 220}px)`;
          w.root.style.transform = `translateX(${(1 - k) * 420}px)`; w.root.style.clipPath = k < 1 ? `inset(0 0 0 ${Math.max(0, (1 - k) * 1000 - (1 - k) * 420)}px)` : "";
        }
      }
      // veil + lifted pieces
      let v = 0;
      for (const L of lifts) {
        const k = seg(t, L.a, L.a + L.inn) - seg(t, L.z - L.out, L.z); v = Math.max(v, Math.max(0, k));
        const on = t >= L.a && t < L.z; L.e.style.visibility = on ? "inherit" : "hidden"; if (!on) continue;
        let r; try { r = L.from[0] === "s" && L.from.length === 2 ? w.rect("item:" + L.from) : L.from === "composer" ? w.rect(L.from) : appXY(app.rect(L.from)); } catch (e) { r = null; }
        if (!r || !r.w) r = { x: 700, y: 350, w: 200, h: 40 };
        const p = pageXY(r.x + r.w / 2, r.y + r.h / 2), q = pageXY(r.x, r.y + r.h / 2), s0 = Math.max(0.1, ((p[0] - q[0]) * 2) / L.W);
        const s = Math.exp(mix(Math.log(s0), Math.log(L.scale), k)) * (1 + 0.012 * lin(t, L.a + L.inn, L.z)), cx = mix(p[0], 960, k), cy = mix(p[1], L.y, k) - Math.sin(Math.PI * k) * 40;
        const sw = Math.sin(Math.PI * k) ** 2; // it tumbles a little on the way and lies square to be read
        L.e.style.transform = `translate(${cx - (L.W * s) / 2}px,${cy - (L.H * s) / 2}px) scale(${s}) translate(${L.W / 2}px,${L.H / 2}px) perspective(1600px) rotateY(${(sw * -24).toFixed(2)}deg) rotateX(${(sw * 14 + 3 * Math.sin((t - L.a) * 0.9) * k).toFixed(2)}deg) translate(${-L.W / 2}px,${-L.H / 2}px)`; L.e.style.opacity = clamp(k * 16);
      }
      veil.style.opacity = v; const bl = v > 0.002 ? `blur(${(v * 16).toFixed(1)}px)` : ""; $("pins").style.filter = $("gl").style.filter = bl;
      for (const m of terms) {
        const a = 91.5 + m.i * 0.4, k = spring(t - a, { zeta: 0.86, freq: 1.5 }), o = clamp((t - a) * 4) * (1 - seg(t, 94.05, 94.5));
        m.e.style.visibility = o > 0 ? "inherit" : "hidden"; m.e.style.opacity = o; const y = 560 + m.i * 138, s = mix(0.6, 1, k);
        m.e.style.transform = `translate(${960 - (m.W * s) / 2}px,${mix(y - 90, y, k) + 40 * seg(t, 94.05, 94.5)}px) scale(${s})`;
      }
      for (const c of caps) {
        const on = t >= c.a && t < c.z; c.e.style.visibility = on ? "inherit" : "hidden"; if (!on) continue;
        const n = c.b.length;
        c.b.forEach((b, i) => {
          const k = seg(t, c.a + (i * 0.32) / n, c.a + (i * 0.32) / n + c.inn), q = seg(t, c.z - c.out, c.z);
          b.style.transform = `translateY(${(1 - k) * 46 - q * 40}px)`; b.style.opacity = clamp(k * 1.3) * (1 - q); b.style.filter = k < 1 || q > 0 ? `blur(${(1 - k) * 9 + q * 8}px)` : "";
        });
      }
      $("pins").style.opacity = $("gl").style.opacity = !late && t > 45.3 ? 1 - seg(t, 45.3, 45.7) : 1;
    }
    S.ready();
    return { w, app, S };
  }
  window.CLAUDE = { OPTS, T, story, stateAt: (t) => stateAt(story(t)), appAt: (t, app) => appAt(story(t), app), build };
})();
