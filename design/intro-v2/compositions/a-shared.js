// a-shared.js: one continuous shot over a1-ask (0-6 s) and a2-retry (6-16 s).
// Both scenes call AWORLD.build(root, id, start, end); every pixel is a function of film time only.
(function () {
  "use strict";
  const { clamp, mix, rng, track } = KIT;
  const E = (n) => gsap.parseEase(n);
  const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const TAN14 = Math.tan((14 * Math.PI) / 180);
  let TOP = 2.62; const WU = 8.84, THK = 0.16; // window top (world y), width, glass thickness (units; 100 px = 1 unit)

  // ------------------------------------------------------------------ typing schedules (film seconds)
  const T1 = "Viết thông báo cho bệnh nhân: từ 01/08 đổi được giờ khám ngay trên app, chậm nhất 2 tiếng trước giờ khám.";
  const T2 = "Dài quá, ngắn lại đi";
  const T3 = "Vẫn sến, viết cho tự nhiên hơn";
  function schedule(text, N, anchors, seed, slow) {
    const r = rng(seed), ch = [...text.normalize("NFC")], w = [0, 0];
    for (let i = 2; i <= N; i++) {
      const pv = ch[i - 2] || "a";
      let g = 0.75 + r() * 0.55;
      if (pv === " ") g += 0.5;
      if (pv === "," || pv === ":") g += 1.8;
      if (pv === ".") g += 1;
      if (slow && i <= 12) g *= 1.9 - (i - 2) * 0.09;
      w[i] = g;
    }
    const t = [0, anchors[0][1]];
    for (let a = 0; a + 1 < anchors.length; a++) {
      const [na, ta] = anchors[a], [nb, tb] = anchors[a + 1];
      let s = 0; for (let i = na + 1; i <= nb; i++) s += w[i];
      let acc = ta; for (let i = na + 1; i <= nb; i++) { acc += ((tb - ta) * w[i]) / s; t[i] = acc; }
    }
    return t; // t[n] = film time the n-th key lands (1-based)
  }
  const nAt = (ks, t) => { let lo = 0, hi = ks.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ks[m] <= t + 1e-9) lo = m; else hi = m - 1; } return ks[lo] <= t + 1e-9 ? lo : 0; };

  // film time <-> recorded session time
  const SEG = [ // [film a, film b, session a, session b]
    [5.0, 6.0, 9.937, 11.785], [6.0, 7.65, 11.785, 15.41],
    [11.0, 11.6, 20.371, 22.124], [11.6, 12.2, 22.124, 22.822],
    [13.5, 14.0, 28.346, 30.101], [14.0, 14.2, 30.101, 30.435],
  ];
  const HOLD = [[7.65, 9.95, 15.41], [12.2, 12.3, 22.822]];
  const TYPE = [[0, 5.0, 1], [9.95, 11.0, 2], [12.3, 13.5, 3]];

  const cap = (parent, cls, css) => { const d = document.createElement("div"); d.className = cls; if (css) d.style.cssText = css; parent.appendChild(d); return d; };

  async function build(root, ID, START, END) {
    const $ = (s) => root.querySelector(s);
    const P = (s) => `${ID}-${s}`;
    const THREE = window.THREE;
    const css = `
      #${ID}-root { position:absolute; inset:0; overflow:hidden; background:#0b0a1f; }
      .${P("bg")} { position:absolute; inset:0; background: radial-gradient(80% 70% at 50% 42%, #141a36 0%, #0d0f26 55%, #0b0a1f 100%); }
      .${P("lamp")} { position:absolute; border-radius:50%; mix-blend-mode:screen; will-change:transform,opacity; }
      .${P("shaft")} { position:absolute; top:-300px; height:1900px; mix-blend-mode:screen; transform-origin:50% 0; filter:blur(18px); background:linear-gradient(90deg, rgba(150,180,255,0), rgba(170,195,255,.5) 50%, rgba(150,180,255,0)); }
      .${P("cv")} { position:absolute; left:0; top:0; width:1920px; height:1080px; }
      #${ID}-pins { position:absolute; inset:0; overflow:hidden; }
      .${P("sheen")} { position:absolute; inset:0; border-radius:10px; pointer-events:none; }
      .${P("rim")} { position:absolute; inset:0; border-radius:10px; pointer-events:none; }
      #${ID}-vig { position:absolute; inset:0; background: radial-gradient(75% 85% at 50% 48%, rgba(5,5,20,0) 50%, rgba(5,5,20,.72) 100%); }
      #${ID}-scrim { position:absolute; left:0; right:0; bottom:0; height:470px; background:linear-gradient(0deg, rgba(11,10,31,.88) 0%, rgba(11,10,31,.6) 45%, rgba(11,10,31,0) 100%); opacity:0; }
      #${ID}-cap { position:absolute; left:96px; width:840px; top:380px; height:320px; }
      .${P("c")} { position:absolute; left:0; top:0; width:840px; height:320px; text-align:left; white-space:nowrap; font-family:"Mona Sans"; font-size:118px; font-weight:760; letter-spacing:-.035em; line-height:140px; color:#f1f4ff; text-shadow:0 6px 40px rgba(5,6,25,.8); visibility:hidden; display:flex; flex-direction:column; justify-content:center; }
      .${P("c")} b { display:inline-block; font-weight:inherit; will-change:transform,opacity,filter; }
      #${ID}-grain { position:absolute; inset:-200px; opacity:.07; mix-blend-mode:overlay; }`;
    const st = document.createElement("style"); st.textContent = css; root.appendChild(st);
    root.insertAdjacentHTML("beforeend", `
      <div class="${P("bg")}"></div><div id="${ID}-flat" style="position:absolute;inset:0;background:#1e1e1e"></div>
      <div class="${P("lamp")}" id="${ID}-l1" style="left:-300px;top:-520px;width:1500px;height:1100px;background:radial-gradient(closest-side, rgba(86,118,196,.40), rgba(86,118,196,0))"></div>
      <div class="${P("lamp")}" id="${ID}-l2" style="left:900px;top:200px;width:1400px;height:1000px;background:radial-gradient(closest-side, rgba(120,150,205,.22), rgba(120,150,205,0))"></div>
      <div class="${P("lamp")}" id="${ID}-l3" style="left:560px;top:300px;width:900px;height:700px;background:radial-gradient(closest-side, rgba(200,220,255,.20), rgba(200,220,255,0))"></div>
      <div class="${P("shaft")}" id="${ID}-sh1" style="left:380px;width:180px"></div><div class="${P("shaft")}" id="${ID}-sh2" style="left:860px;width:300px"></div><div class="${P("shaft")}" id="${ID}-sh3" style="left:1380px;width:140px"></div>
      <canvas class="${P("cv")}" id="${ID}-fxb" width="1920" height="1080"></canvas>
      <canvas class="${P("cv")}" id="${ID}-gl" width="1920" height="1080"></canvas>
      <div id="${ID}-pins" data-layout-allow-overflow data-layout-allow-overlap><div id="${ID}-win"></div></div>
      <canvas class="${P("cv")}" id="${ID}-fxf" width="1920" height="1080" style="pointer-events:none"></canvas>
      <div id="${ID}-vig"></div><div id="${ID}-vig2" style="position:absolute;inset:0;opacity:0;background:radial-gradient(75% 85% at 50% 48%, rgba(5,5,20,0) 62%, rgba(5,5,20,.65) 100%)"></div><div id="${ID}-scrim"></div><div id="${ID}-cap"></div>
      <canvas id="${ID}-grain" width="256" height="256" style="width:2320px;height:1480px"></canvas>`);

    // ---------------------------------------------------------------- UI
    await new Promise((ok) => {
      const need = [];
      if (!window.UI || !window.UI.claude) {
        const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "ui/claude/claude.css"; document.head.appendChild(l);
        const add = (src) => new Promise((r) => { const s = document.createElement("script"); s.src = src; s.onload = r; document.head.appendChild(s); });
        add("ui/claude/data/without.js").then(() => add("ui/claude/claude.js")).then(() => add("ui/claude/open-shot.js")).then(ok);
      } else ok();
    });
    await Promise.all([
      document.fonts.load('400 15px "claude-mono"', "Viết thông báo ứng dụng ệ ❯●"), document.fonts.load('700 15px "claude-mono"', "THÔNG BÁO Ệ"),
      document.fonts.load('400 15px "claude-sym"', "✻⏵◐"), document.fonts.load('400 15px "claude-sym2"', "⎿"), document.fonts.load('500 13px "claude-ui"', "Thông báo đổi giờ"),
      document.fonts.load('760 132px "Mona Sans"', "Hỏi hai ý, nhận cả trang Ba lượt mới dùng được Claude Code"),
    ]);
    await document.fonts.ready;
    const OPEN = window.OPEN; TOP = OPEN.H / 2; const NROW = OPEN.ROWS || 34;
    const win = $(`#${ID}-win`);
    const w = UI.claude.mount(win, { session: "without", rows: NROW });
    const D = UI.claudeData.without, FT = D.frames.map((f) => f.t);
    const sheen = document.createElement("i"); sheen.className = P("sheen"); w.root.appendChild(sheen);
    const HLS = [];
    const rim = document.createElement("i"); rim.className = P("rim"); w.root.appendChild(rim);

    const NK = D.turns.map((t) => Math.max.apply(null, t.typed));
    const KEYS = [null,
      schedule(T1, NK[0], [[1, 0.6], [91, 3.95], [NK[0], 4.75]], 11, true),
      schedule(T2, NK[1], [[1, 9.95], [NK[1], 10.88]], 21, false),
      schedule(T3, NK[2], [[1, 12.3], [NK[2], 13.42]], 31, false)];
    const ENTER = [5.0, 11.0, 13.5];

    w.seek(0); const HI = w.text().findIndex((r) => r.includes("Claude")); // row of the header while the view is unscrolled
    let tallOn = false;
    function sessionAt(t) {
      for (const [a, b, sa, sb] of SEG) if (t >= a && t < b) return sa + ((sb - sa) * (t - a)) / (b - a);
      for (const [a, b, s] of HOLD) if (t >= a && t < b) return s;
      return t < 5 ? 0 : t < 9.95 ? 15.41 : t < 12.3 ? 22.822 : 30.435;
    }
    function applyUI(t) {
      let typed = null;
      for (const [a, b, turn] of TYPE) if (t >= (a === 0 ? 0 : a - 1e-9) && t < b) { typed = turn; break; }
      if (typed) w.type(nAt(KEYS[typed], t) / NK[typed - 1], typed);
      else w.seek(sessionAt(t));
      // normal 24-row view while the transcript still sits at the top of it; tall as soon as that view would scroll
      if (tallOn) { w.tall(false); tallOn = false; }
      if (!w.text()[HI].includes("Claude")) { w.tall(true); tallOn = true; }
    }

    // ---------------------------------------------------------------- precompute follow signals at 60 Hz
    const NS = Math.round(16 * 60) + 1;
    const tCx = new Float32Array(NS), tCy = new Float32Array(NS), tHb = new Float32Array(NS), tH = new Float32Array(NS);
    let lc = { x: 28, y: 656, h: 20 };
    for (let i = 0; i < NS; i++) {
      applyUI(i / 60);
      const c = w.rect("caret"); if (c) lc = c;
      tCx[i] = lc.x; tCy[i] = lc.y + lc.h / 2; tH[i] = w.height; tHb[i] = w.height;
    }
    function smoothSeries(tgt, om) {
      const n = (tgt.length - 1) * 4 + 1, out = new Float32Array(n), dt = 1 / 240; let x = tgt[0], v = 0;
      for (let k = 0; k < n; k++) { out[k] = x; const g = tgt[Math.min(tgt.length - 1, k >> 2)]; v += (om * om * (g - x) - 2 * om * v) * dt; x += v * dt; }
      return (t) => { const f = clamp(t * 240, 0, n - 1.001), i = Math.floor(f); return mix(out[i], out[i + 1], f - i); };
    }
    const folCx = smoothSeries(tCx, 7), folCy = smoothSeries(tCy, 7), folB = smoothSeries(tHb, 4.5), folH = smoothSeries(tH, 6);

    // the three user requests catch light one after another
    w.tall(true); w.seek(30.435);
    const HLT = [14.5, 15.0, 15.5];
    [1, 2, 3].forEach((n, k) => { const r = w.rect("prompt:" + n), e = document.createElement("i"); e.style.cssText = `position:absolute;left:${r.x - 4}px;top:${r.y}px;width:${864 + 8}px;height:${r.h}px;border-radius:3px;pointer-events:none;opacity:0`; w.root.appendChild(e); HLS.push(e); });
    tallOn = true; w.tall(false); tallOn = false;
    // ---------------------------------------------------------------- camera
    const ln = Math.log;
    const tSp = new Float32Array(NS); { let m = 0; for (let i = 0; i < NS; i++) { if (i / 60 < 5) m = Math.max(m, tCx[i]); tSp[i] = m; } }
    const folSp = smoothSeries(tSp, 6);
    const yawT1 = track([[0, 0], [0.8, 0, "none"], [2.5, -4], [3.5, -6]]);
    const pitT1 = track([[0, 0], [0.8, 0, "none"], [2.5, 2], [3.5, 5]]);
    const Y = (r) => 36 + 20 * r;
    const SW = 1.4;
    const readU = (t) => E("power3.inOut")(clamp((t - 7.1) / 0.32));
    const bump = (t) => Math.pow(Math.sin(Math.PI * clamp((t - 7.1) / 0.32)), 1.5);
    const POSES = {
      open: () => [tCx[0], tCy[0], ln(10), 276, 540, 0, 0, 0],
      // the typed prompt always fits the frame (40 px margin) until it is complete: scale follows the line length
      fit: (t) => { const Wd = Math.max(54, folSp(t) + 36 - 10); return [10 + Wd / 2, folCy(t), ln(Math.min(10, 1840 / Wd)), 960, 540, yawT1(t), pitT1(t), 0]; },
      wholeA: (t) => [442, 262 - 4 * (t - 4), ln(SW) + 0.07 * sstep(4.3, 6.4, t), 960, 640 - 10 * sstep(4.3, 6.4, t), -5 + 2 * sstep(4.3, 6.4, t), 4, 0],
      // hold on "Kính gửi Quý bệnh nhân,", slide down the wall, hold on "Trân trọng cảm ơn ..."
      read: (t) => { const u = readU(t), b = bump(t); return [mix(311, 365, u), mix(Y(12.5), Y(32.5), u), ln(mix(3.0, 2.3, u)) - 0.12 * b, 960, 520, mix(-2, -3, u) - 9 * b, mix(1, 1.5, u) + 4 * b, 0]; },
      // the page stands in the right 60%, the caption has the left
      wall: (t) => [442, folH(t) / 2, ln(1.0), 1380, 540, -10, 3, 0],
      type2: (t) => [320, folB(t) - 120, ln(mix(2.8, 2.9, sstep(9.9, 11, t))), 960, 560, -6, 3, 0],
      bot: (t) => [320, folB(t) - 150 - 190 * sstep(13.6, 14.3, t), ln(mix(2.6, 2.9, sstep(12.2, 13.4, t)) * (1 + 0.04 * sstep(13.4, 14.1, t))), 960, 580, -5, 3, 0],
      pull: (t) => [442, folH(t) / 2, ln(0.72 * (1 - 0.046 * sstep(15.4, 16, t))), mix(1380, 960, sstep(15.62, 16.0, t)), 540, mix(-8, 0, sstep(14.7, 15.6, t)), mix(3, 0, sstep(14.7, 15.6, t)), 0],
    };
    const SHOTS = [["open", 0, 0], ["fit", 0.55, 1.4], ["wholeA", 3.45, 4.35], ["read", 5.5, 6.45], ["wall", 8.1, 8.7], ["type2", 9.7, 10.3], ["bot", 11.05, 11.6], ["pull", 14.05, 14.7]];
    const ENV = { fit: "power2.inOut", read: "power2.inOut", wall: "power3.inOut", type2: "power3.inOut", bot: "power2.inOut", pull: "power3.inOut", wholeA: "power2.inOut" };
    const BACKR = (t) => { const u = clamp((t - 15.55) / 0.45); return 1.5 * Math.pow(u, 1.6); };
    // integral of BACKR: 1.5 * 0.45 / 2.6 * u^2.6
    const BACKI = (t) => { const u = clamp((t - 15.55) / 0.45); return (1.5 * 0.45 * Math.pow(u, 2.6)) / 2.6; };
    const kick = (t) => { let k = 0; for (const e of ENTER) if (t >= e) k += 0.016 * Math.exp(-(t - e) / 0.14) * sstep(0, 0.03, t - e); return k; };
    function camPose(t) {
      let p = POSES[SHOTS[0][0]](t);
      for (let i = 1; i < SHOTS.length; i++) {
        const [id, a, b] = SHOTS[i], u = E(ENV[id])(clamp((t - a) / (b - a)));
        if (u <= 0) continue;
        const q = POSES[id](t);
        p = p.map((v, k) => mix(v, q[k], u));
      }
      p = p.slice(); p[2] += kick(t) - BACKI(t);
      return { fx: p[0], fy: p[1], s: Math.exp(p[2]), sx: p[3], sy: p[4], yaw: p[5], pitch: p[6], roll: p[7] };
    }

    // ---------------------------------------------------------------- 3D stage
    const S = KIT.stage($(`#${ID}-gl`), { start: START, end: END, fov: 28, env: null, shadows: false, render: (t) => draw(START + t) });
    const R = S.renderer, scene = S.scene, camera = S.camera;
    R.setClearColor(0x000000, 0);
    // cold studio environment: no warm or pink tints
    (function () {
      const s = new THREE.Scene(), room = new THREE.SphereGeometry(20, 48, 32), up = new THREE.Color("#1c2650"), low = new THREE.Color("#04051a"), rgb = [];
      for (let i = 0; i < room.attributes.position.count; i++) { const k = clamp(room.attributes.position.getY(i) / 26 + 0.45), c = low.clone().lerp(up, k * k * (3 - 2 * k)); rgb.push(c.r, c.g, c.b); }
      room.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
      s.add(new THREE.Mesh(room, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      const strip = (x, y, z, wd, h, v, tint) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
      strip(0, 12, 2, 14, 6, 7, "#cfdcff"); strip(-11, 3, 6, 1.6, 12, 12, "#b4c9ff"); strip(11, 2, 4, 1.6, 12, 8, "#9db8ff"); strip(0, -9, -6, 12, 3, 3, "#7f95ff"); strip(3, 4, -13, 6, 2, 5, "#ffffff");
      const g = new THREE.PMREMGenerator(R); scene.environment = g.fromScene(s, 0.02).texture; g.dispose();
    })();
    const key = new THREE.DirectionalLight("#a9c1ff", 1.2); key.position.set(-6, 7, 8); scene.add(key);

    // window slab, geometry cached per height
    const slabMat = new THREE.MeshPhysicalMaterial({ color: "#0b0f22", roughness: 0.16, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.2 });
    const geoCache = new Map();
    const slabGeo = (h) => { const k = Math.round(h); let g = geoCache.get(k); if (!g) { const H = k / 100, b = 0.012; g = KIT.card(WU - 2 * b, H - 2 * b, { r: 0.1 - b, depth: THK, bevel: b, segments: 10 }); g.translate(0, 0, -b - 0.004); geoCache.set(k, g); } return g; };
    const slab = new THREE.Mesh(slabGeo(w.height), slabMat); scene.add(slab);
    const plane = new THREE.Object3D(); scene.add(plane);
    const ZK = 4, holder = document.createElement("div");
    w.root.parentNode.insertBefore(holder, w.root); holder.appendChild(w.root); w.root.style.zoom = ZK; w.root.style.left = w.root.style.top = "0";
    holder.style.width = 884 * ZK + "px"; holder.style.height = OPEN.H * 100 * ZK + "px";
    S.pin(holder, plane, WU, OPEN.H);
    const pin = S.pins[0]; pin.w = 884 * ZK;

    // soft glow behind the glass
    function blurTex(wd, ht, rad, blur, col) {
      const c = document.createElement("canvas"); c.width = wd; c.height = ht; const g = c.getContext("2d");
      g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath(); g.roundRect(blur * 2, blur * 2, wd - blur * 4, ht - blur * 4, rad); g.fill();
      const t = KIT.texture(c, { color: false }); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
    }
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blurTex(256, 256, 30, 26, "#6f8fe8"), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.position.z = -THK - 0.3; scene.add(glow);

    // floor: cold pool of light + soft mirrored window
    const floorMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uG: { value: 1 } },
      vertexShader: "varying vec3 vW; void main(){ vec4 p = modelMatrix * vec4(position,1.0); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec3 vW; uniform float uG;
        void main(){ vec2 p = vW.xz; float pool = exp(-pow(length(vec2(p.x/10.0, (p.y-2.5)/7.5)), 2.0)); float far = exp(-max(0.0, -p.y - 2.0) * 0.07) * exp(-max(0.0, p.y - 40.0) * 0.1);
          vec3 c = vec3(0.10, 0.15, 0.33) * pool * far * uG; float a = clamp(max(c.r, max(c.g, c.b)) * 3.0, 0.0, 1.0); float d = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) / 255.0; gl_FragColor = vec4(c / max(a, 1e-3) + d, a); }`,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorMat); floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2; scene.add(floor);
    const rc = document.createElement("canvas"); rc.width = 512; rc.height = 1024; // bottom 7 units of the window, bottom edge at the canvas bottom
    (function () {
      const g = rc.getContext("2d"), px = 512 / 884, H = 1024; g.fillStyle = "#1e1e1e"; g.fillRect(0, 0, 512, H);
      g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(0, 0, 512, 2); g.fillRect(0, H - 2, 512, 2); g.fillRect(0, 0, 2, H); g.fillRect(510, 0, 2, H);
      const row = (hu, a, col, wd) => { g.fillStyle = col; g.globalAlpha = a; g.fillRect(10 * px, H - hu * 100 * px * 1.1 - 2, wd * px, 2); g.globalAlpha = 1; };
      row(0.7, 1, "#888", 864); row(0.92, 0.9, "#cfcfcf", 70); row(1.18, 1, "#888", 864); row(0.38, 0.9, "#ffc107", 150); row(0.38, 0.5, "#888", 200);
      const t = KIT.texture(rc, { color: false }); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; rc.__t = t;
    })();
    const reflMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { tex: { value: rc.__t }, yF: { value: 0 }, k: { value: 1 } },
      vertexShader: "varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 p = modelMatrix * vec4(position,1.0); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec3 vW; varying vec2 vU; uniform sampler2D tex; uniform float yF, k;
        void main(){ float d = max(yF - vW.y, 0.0); float hx = vW.x / ${WU.toFixed(2)} + 0.5;
          float edge = smoothstep(0.0, 0.004 + d * 0.03, hx) * smoothstep(0.0, 0.004 + d * 0.03, 1.0 - hx);
          vec2 uv = vec2(hx, d / 7.0); vec4 c = textureLod(tex, uv, d * 2.2);
          float a = 0.9 * exp(-d / 1.1) * edge * k; gl_FragColor = vec4(c.rgb * vec3(0.9, 1.0, 1.25), a); }`,
    });
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(WU, 7), reflMat); refl.renderOrder = -1; scene.add(refl);
    const shd = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blurTex(256, 128, 20, 28, "#000008"), transparent: true, opacity: 0.7, depthWrite: false }));
    shd.rotation.x = -Math.PI / 2; shd.renderOrder = -1; scene.add(shd);

    // "Claude Code": big quiet letters standing behind the window (stacked layers give them body)
    const WORD = "Claude Code", LZ = -5.2, EM = 2.45;
    const wc = document.createElement("canvas"), FS = 560; wc.width = 4096; wc.height = 1024;
    const wg = wc.getContext("2d"); wg.font = `760 ${FS}px "Mona Sans"`; wg.letterSpacing = `${-0.035 * FS}px`;
    const tw = wg.measureText(WORD).width; wg.fillStyle = "#fff"; wg.textBaseline = "alphabetic"; wg.fillText(WORD, (4096 - tw) / 2, 700);
    const wtex = KIT.texture(wc, { color: false }); wtex.generateMipmaps = true; wtex.minFilter = THREE.LinearMipmapLinearFilter;
    const WWU = (4096 / FS) * EM, WHU = (1024 / FS) * EM; // world size of the texture plane
    const wordMats = [], wordMeshes = [];
    const LAY = [[0, "#c4d0ee", "#8397c9"], [0.08, "#4a5788", "#4a5788"], [0.16, "#3a4672", "#3a4672"], [0.24, "#2d375c", "#2d375c"], [0.32, "#222a47", "#222a47"]];
    LAY.forEach(([dz, c0, c1], i) => {
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tex: { value: wtex }, c0: { value: new THREE.Color(c0) }, c1: { value: new THREE.Color(c1) }, lod: { value: 0 }, op: { value: 1 }, rimK: { value: i === 0 ? 1 : 0 } },
        vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "varying vec2 vU; uniform sampler2D tex; uniform vec3 c0, c1; uniform float lod, op, rimK; void main(){ float a = textureLod(tex, vU, lod).r; float up = textureLod(tex, vU + vec2(0.0, 0.007), lod).r; float rim = clamp(a - up, 0.0, 1.0) * rimK; vec3 col = mix(c1, c0, smoothstep(0.45, 0.75, vU.y)) + rim * vec3(0.55, 0.65, 0.85); gl_FragColor = vec4(col, a * op); }" });
      const me = new THREE.Mesh(new THREE.PlaneGeometry(WWU, WHU), m); me.position.set(0, 0, LZ - dz); me.renderOrder = -5 - i * 0.1; scene.add(me); wordMats.push(m); wordMeshes.push(me);
    });
    // baseline sits just above the window top (texture baseline at 700/1024 of its height)
    const WORD_Y = TOP + 0.74 + (700 / 1024 - 0.5) * WHU;
    wordMeshes.forEach((m) => (m.position.y = WORD_Y));

    // ---------------------------------------------------------------- look + project helpers
    const cam2 = new THREE.PerspectiveCamera(28, 16 / 9, 0.05, 400);
    const V3 = THREE.Vector3;
    function look(cm, P) {
      const pw = new V3(P.fx / 100 - WU / 2, TOP - P.fy / 100, 0), d = OPEN.dist(P.s), u = P.s * 100;
      const y = (P.yaw * Math.PI) / 180, p = (P.pitch * Math.PI) / 180, T = pw.clone();
      for (let it = 0; it < 3; it++) {
        cm.position.set(T.x + d * Math.sin(y) * Math.cos(p), T.y + d * Math.sin(p), T.z + d * Math.cos(y) * Math.cos(p));
        cm.up.set(0, 1, 0); cm.lookAt(T); cm.rotateZ((P.roll * Math.PI) / 180); cm.updateProjectionMatrix(); cm.updateMatrixWorld();
        const q = pw.clone().project(cm), qx = (q.x + 1) * 960, qy = (1 - q.y) * 540;
        if (Math.abs(qx - P.sx) + Math.abs(qy - P.sy) < 0.01) break;
        const r = new V3().setFromMatrixColumn(cm.matrixWorld, 0), up = new V3().setFromMatrixColumn(cm.matrixWorld, 1);
        T.addScaledVector(r, (qx - P.sx) / u).addScaledVector(up, (P.sy - qy) / u);
      }
      return d;
    }

    // ---------------------------------------------------------------- dust (2D, projected through the real camera)
    const fxb = $(`#${ID}-fxb`).getContext("2d"), fxf = $(`#${ID}-fxf`).getContext("2d");
    const RD = rng(91), dust = [];
    for (let i = 0; i < 420; i++) dust.push({ x: RD(), y: RD(), z: RD(), a: 0.25 + RD() * 0.75, big: RD() < 0.12, far: i >= 140 });
    // a3-pile's dust, at its t=0 camera, so the cut at 16.0 lands on the same dots
    const A3 = (() => { const R3 = rng(77), o = [], Pp = 1900, cx0 = 73.168, cy0 = 111.465;
      for (let i = 0; i < 300; i++) { const front = i % 9 === 0, sz = front ? 26 + R3() * 60 : 2 + R3() * 3, x = (R3() * 2 - 1) * 3000, y = (R3() * 2 - 1) * 1700, d0 = Math.pow(R3(), 1.5) * 7000, a = 0.25 + R3() * 0.75;
        const d = ((d0 + 90000) % 7000) + 120, env = clamp((d - 120) / 500) * (1 - clamp((d - 4800) / 2200)), al = env * a * (front ? 0.5 : 1) * 0.55;
        if (al < 0.02) continue; const sc = Pp / d; o.push({ front, sz: front ? sz * sc : sz, al, qx: (x - cx0) * sc + 960, qy: (y - cy0) * sc + 540 }); }
      return o; })();
    const BOX = { near: [16, 10, 16], far: [90, 50, 90] };
    function drawDust(t, P, d) {
      fxb.clearRect(0, 0, 1920, 1080); fxf.clearRect(0, 0, 1920, 1080);
      const sp = clamp(BACKI(t) * 0 + BACKR(t) / 1.5), boost = 0.4 + 0.9 * sp;
      const T0 = camera.position.clone().add(new V3(0, 0, 0)), fwd = camera.getWorldDirection(new V3()), foc = T0.clone().addScaledVector(fwd, d);
      const dtp = 1 / 70; look(cam2, camPose(t - dtp)); const foc2 = cam2.position.clone().addScaledVector(cam2.getWorldDirection(new V3()), OPEN.dist(camPose(t - dtp).s));
      const drift = t * 0.12;
      const wd = sstep(15.55, 15.98, t), kd = 1 - wd;
      for (const p of dust) {
        const B = p.far ? BOX.far : BOX.near, wrap = (v, b) => ((((v % b) + b * 1.5) % b) - b / 2);
        const wx = (p.x * 977 + drift * (p.far ? 0.5 : 1)) , wy = p.y * 733 + drift * 0.3, wz = p.z * 911;
        const mk = (f) => new V3(f.x + wrap(wx - f.x, B[0]), f.y + wrap(wy - f.y, B[1]), f.z + wrap(wz - f.z, B[2]));
        const q = mk(foc), q2 = mk(foc2);
        const a = q.clone().project(camera), b2 = q2.clone().project(cam2);
        if (a.z > 1 || a.z < -1) continue;
        const x = (a.x + 1) * 960, y = (1 - a.y) * 540, x2 = (b2.x + 1) * 960, y2 = (1 - b2.y) * 540;
        const rel = q.clone().sub(foc), env = Math.max(0, 1 - Math.pow(Math.abs(rel.x) / (B[0] / 2), 4)) * Math.max(0, 1 - Math.pow(Math.abs(rel.y) / (B[1] / 2), 4)) * Math.max(0, 1 - Math.pow(Math.abs(rel.z) / (B[2] / 2), 4));
        const dep = q.clone().sub(camera.position).dot(fwd);
        if (dep < 0.3) continue;
        const al = env * p.a * (p.far ? 0.5 : 0.65) * boost * clamp(dep / 3) * 0.5 * kd;
        if (al < 0.01) continue;
        const front = dep < d, ctx = front ? fxf : fxb, len = Math.hypot(x - x2, y - y2);
        ctx.strokeStyle = `rgba(200,218,255,${al.toFixed(3)})`; ctx.fillStyle = ctx.strokeStyle;
        const rad = (p.big ? 2.8 : 1.3) * Math.min(3, 12 / Math.max(dep, 4) + 0.7);
        if (len > 3) { ctx.lineWidth = rad; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x2 - x) * 2.2, y + (y2 - y) * 2.2); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); }
      }
      if (wd > 0) for (const q of A3) {
        const ctx = q.front ? fxf : fxb;
        if (q.front) { const g = ctx.createRadialGradient(q.qx, q.qy, 0, q.qx, q.qy, q.sz / 2); g.addColorStop(0, `rgba(205,220,255,${(0.55 * q.al * wd).toFixed(3)})`); g.addColorStop(1, "rgba(205,220,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.qx, q.qy, q.sz / 2, 0, 7); ctx.fill(); }
        else { ctx.shadowColor = `rgba(190,210,255,${(0.8 * q.al * wd).toFixed(3)})`; ctx.shadowBlur = 6; ctx.fillStyle = `rgba(215,228,255,${(q.al * wd).toFixed(3)})`; ctx.beginPath(); ctx.arc(q.qx, q.qy, q.sz / 2, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; }
      }
    }

    // ---------------------------------------------------------------- captions
    const CAPS = [[["Hỏi hai ý,", "nhận cả trang"], 8.3, 9.7], [["Ba lượt", "mới dùng được"], 14.3, 15.7]];
    const capEl = $(`#${ID}-cap`);
    const caps = CAPS.map(([txt, a, b]) => {
      const d = cap(capEl, P("c"));
      d.innerHTML = txt.map((ln2) => `<div>${ln2.normalize("NFC").split(" ").map((x) => `<b>${x}</b>`).join(" ")}</div>`).join("");
      return { d, a, b, w: [...d.querySelectorAll("b")] };
    });
    function drawCaps(t) {
      let s = 0;
      for (const c of caps) {
        const tin = t - c.a, tout = t - c.b;
        if (tin < 0 || tout > 0.1) { c.d.style.visibility = "hidden"; continue; }
        c.d.style.visibility = "inherit";
        c.w.forEach((el, i) => {
          const p = E("power3.out")(clamp((tin - i * 0.03) / 0.14)), o = E("power2.in")(clamp(tout / 0.09)), op = p * (1 - o);
          el.style.opacity = op.toFixed(3); el.style.transform = `translate3d(0,${((1 - p) * 54 - o * 18).toFixed(1)}px,0) scale(${(1 + o * 0.04).toFixed(4)})`;
          el.style.filter = p < 1 || o > 0 ? `blur(${((1 - p) * 14 + o * 10).toFixed(1)}px)` : "none";
        });
        s = Math.max(s, E("power2.out")(clamp(tin / 0.2)) * (1 - E("power2.in")(clamp(tout / 0.09))));
      }
      return s;
    }

    // ---------------------------------------------------------------- grain
    const gr = $(`#${ID}-grain`), gg = gr.getContext("2d"), gi = gg.createImageData(256, 256), RG = rng(5);
    for (let i = 0; i < 65536; i++) { const v = (RG() * 255) | 0; gi.data[i * 4] = gi.data[i * 4 + 1] = gi.data[i * 4 + 2] = v; gi.data[i * 4 + 3] = 255; }
    gg.putImageData(gi, 0, 0);
    const lamps = [1, 2, 3].map((i) => $(`#${ID}-l${i}`)), shafts = [1, 2, 3].map((i) => $(`#${ID}-sh${i}`));

    // ---------------------------------------------------------------- frame
    let curSlabH = -1;
    function draw(t) {
      applyUI(t);
      const H = w.height, Hu = H / 100, yc = TOP - Hu / 2, yF = TOP - Hu;
      if (Math.round(H) !== curSlabH) { curSlabH = Math.round(H); slab.geometry = slabGeo(H); }
      slab.position.y = yc; plane.position.y = yc; pin.H = Hu; pin.h = H * ZK;
      glow.scale.set(WU + 3.2, Hu + 3.2, 1); glow.position.y = yc;
      floor.position.y = yF - 0.004;
      refl.position.y = yF - 3.5; reflMat.uniforms.yF.value = yF; refl.position.z = 0; refl.rotation.x = 0;
      shd.position.set(0, yF + 0.003, 0.5); shd.scale.set(WU + 2.4, 3.2, 1);

      const P = camPose(t);
      let pose = P;
      if (t === 0) { const o = OPEN.shot(w); S.look(o); } else look(camera, pose);
      const d = OPEN.dist(P.s);
      // moving cold light across the edges
      scene.environmentRotation.y = 0.5 + 0.35 * Math.sin(t * 0.35) + P.yaw * 0.02;
      key.position.set(-6 + 3 * Math.sin(t * 0.4), 7, 8);
      // depth of field on the letters (focus on the window plane)
      const dl = d + 5.2, coc = Math.min(1, Math.abs(1 - d / dl) * 3.2);
      wordMats.forEach((m, i) => { m.uniforms.lod.value = coc * 0.9; m.uniforms.op.value = 1 - sstep(5.6, 6.3, t); });
      // glass sheen + rim on the window itself (light only, the UI underneath is untouched)
      const sw = 140 - 280 * ((((t * 0.07) % 1) + 1) % 1);
      sheen.style.backgroundImage = "linear-gradient(112deg, rgba(160,190,255,0) 40%, rgba(185,208,255,.075) 50%, rgba(160,190,255,0) 60%)";
      sheen.style.backgroundSize = "320% 100%"; sheen.style.backgroundPosition = `${sw.toFixed(1)}% 0`;
      let flash = 0; for (const e of ENTER) if (t >= e) flash += Math.exp(-(t - e) / 0.18) * sstep(0, 0.02, t - e);
      rim.style.boxShadow = `inset 0 0 0 1px rgba(150,180,255,${(0.2 + 0.4 * flash).toFixed(3)}), inset 0 1.5px 0 rgba(255,255,255,${(0.2 + 0.25 * flash).toFixed(3)})`;
      // light + lens
      const hh = BACKR(t) / 1.5, tt = t - 16, wd3 = sstep(15.4, 16, t);
      lamps[0].style.transform = `translate3d(${(-60 * Math.sin(tt * 0.3) - P.fx * 0.02 * (1 - wd3) - 3.66 * wd3).toFixed(1)}px,${(30 * Math.sin(tt * 0.4)).toFixed(1)}px,0)`;
      lamps[1].style.transform = `translate3d(${(80 * Math.cos(tt * 0.27) - 2.93 * wd3).toFixed(1)}px,${(-40 * Math.sin(tt * 0.33)).toFixed(1)}px,0)`;
      shafts.forEach((e, i) => { e.style.transform = `rotate(${(24 - i * 7 + 4 * Math.sin(tt * (0.3 + i * 0.11) + i)).toFixed(2)}deg) translateX(${((i - 1) * 40 - 2.2 * wd3).toFixed(1)}px)`; e.style.opacity = (0.05 + 0.03 * Math.sin(tt * 0.5 + i * 2) + 0.05 * hh * (1 - wd3)).toFixed(3); });
      $(`#${ID}-flat`).style.opacity = (1 - sstep(0.6, 1.3, t)).toFixed(3);
      const ov = sstep(0.6, 1.6, t);
      slab.visible = glow.visible = floor.visible = refl.visible = ov > 0; slabMat.transparent = true; slabMat.opacity = ov; glow.material.opacity = 0.32 * ov; floorMat.uniforms.uG.value = ov; // every overlay is exactly 0 for the first 0.6 s: frame 0 is the pure open shot
      lamps.forEach((e, i) => { e.style.opacity = ((i === 2 ? 1 - 0.2 * wd3 : 1) * ov).toFixed(3); });
      shafts.forEach((e) => { e.style.opacity = (e.style.opacity * ov).toFixed(4); });
      gr.style.opacity = (0.07 * ov).toFixed(4); fxb.canvas.style.opacity = fxf.canvas.style.opacity = ov.toFixed(3);
      sheen.style.opacity = rim.style.opacity = ov.toFixed(3);
      $(`#${ID}-vig`).style.opacity = ((1 - wd3) * ov).toFixed(3); $(`#${ID}-vig2`).style.opacity = (0.85 * wd3 * ov).toFixed(3);
      drawDust(t, P, d);
      const cs = drawCaps(t);
      HLS.forEach((e, k) => { const u = t - HLT[k], v = u < 0 ? 0 : sstep(0, 0.08, u) * (0.3 + 0.7 * Math.exp(-u / 0.35)); e.style.opacity = v.toFixed(3);
        e.style.background = "rgba(150,190,255,.42)"; e.style.boxShadow = "0 0 26px 4px rgba(130,175,255,.8), inset 0 0 0 1px rgba(205,225,255,.95)"; });
      
      const fr = Math.floor(t * 60); gr.style.transform = `translate(${((fr * 53) % 200) - 200}px,${((fr * 97) % 200) - 200}px)`;
    }

    S.ready(); S.draw(0);
    await window.__hf.buildReady["kit" + START + $(`#${ID}-gl`).id];
    window.AWORLD.info = { KEYS, ENTER, NK };
    return S;
  }
  window.AWORLD = { build };
})();
