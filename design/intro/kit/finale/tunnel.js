      // ===== Shared tunnel: the SAME code is in s8-many and s9-mark, so the cut at 52.0 s is seamless. Everything is a function of film time f. =====
      const CARDS = /*@CARDS@*/;
      const TUN_PICS = {
        croissant: "assets/img/emoji/croissant.png", baguette: "assets/img/emoji/baguette-bread.png", star: "assets/img/emoji/glowing-star.png",
        warning: "assets/img/emoji/warning.png", pack: "assets/img/emoji/package.png", palette: "assets/img/emoji/artist-palette.png",
        crayon: "assets/img/emoji/crayon.png", tools: "assets/img/emoji/hammer-and-wrench.png", talk: "assets/img/emoji/speech-balloon.png",
        banhmi: "assets/img/banh-mi.webp",
        ph0: "assets/img/classroom.jpg",
        ph1: "assets/img/coffee-pour.jpg",
        ph2: "assets/img/longcoc-fog.jpg",
        ph3: "assets/img/eatery-night.jpg",
        ph4: "assets/img/rider-box.jpg",
        ph5: "assets/img/vaccination.jpg",
        ph6: "assets/img/sewing.jpg",
        ph7: "assets/img/halong.jpg",
        ph8: "assets/img/hoian-red.jpg",
        ph9: "assets/img/child-running.jpg",
        ph10: "assets/img/feast-overhead.jpg",
        ph11: "assets/img/dog-corgi.jpg",
        ph12: "assets/img/pet-shop.jpg",
        ph13: "assets/img/homestay-veranda.jpg",
        ph14: "assets/img/coffee-harvest-hand.jpg",
        i0: "assets/img/emoji/bell.png", i1: "assets/img/emoji/calendar.png", i2: "assets/img/emoji/books.png", i3: "assets/img/emoji/ticket.png", i4: "assets/img/emoji/graduation-cap.png",
        i5: "assets/img/emoji/wrapped-gift.png", i6: "assets/img/emoji/steaming-bowl.png", i7: "assets/img/emoji/hot-beverage.png", i8: "assets/img/emoji/house-with-garden.png", i9: "assets/img/emoji/stethoscope.png",
        i10: "assets/img/emoji/motor-scooter.png", i11: "assets/img/emoji/airplane.png", i12: "assets/img/emoji/megaphone.png", i13: "assets/img/emoji/envelope.png", i14: "assets/img/emoji/key.png",
        i15: "assets/img/emoji/rocket.png", i16: "assets/img/emoji/gear.png", i17: "assets/img/emoji/lotus.png", i18: "assets/img/emoji/memo.png", i19: "assets/img/emoji/scroll.png", bakery: "assets/img/banh-mi-photo.jpg", paper: "assets/img/paper-white.jpg",
      };
      // The ten posters of s8, as the tunnel shows them (drawn small, same ground, line and picture as the full-frame version).
      const POSTERS = [
        { tag: "tin tuyển dụng", bg: "#f3e1bb", ink: "#2a1608", tagBg: "#2a1608", tagInk: "#f3e1bb", font: "900 condensed", lines: ["Tuyển thợ bánh", "ca sáng"], pic: "croissant", pr: [0.62, 0.36, 0.42] },
        { tag: "nhiệm vụ game", bg: ["#1d0f52", "#6a2d8f", "#ff7aa8"], ink: "#ffffff", tagBg: "#ffd84a", tagInk: "#12103a", font: "800 expanded", lines: ["Nhặt 5 ngôi sao", "trước khi trời tối"], pic: "star", pr: [0.5, 0.08, 0.2], center: 1 },
        { tag: "bài blog", bg: "#fbfaf6", ink: "#12103a", tagBg: "#2b3ff2", tagInk: "#ffffff", font: "300 normal", lines: ["Vì sao bánh mì", "để nguội", "thì dai?"], pic: "banhmi", pr: [0.02, 0.22, 0.5], right: 0.52 },
        { tag: "hỏi đáp", bg: "#0b7a5e", ink: "#ffffff", tagBg: "#c9f5df", tagInk: "#0b3d2f", font: "700 normal", lines: ["Đổi hàng trong bao lâu?", "Trong 7 ngày, còn nguyên tem mác."], pic: "talk", pr: [0.72, 0.55, 0.26] },
        { tag: "sổ tay sự cố", bg: "#12103a", ink: "#ffffff", tagBg: "#ff6b7d", tagInk: "#12103a", font: "700 condensed", lines: ["API trả lỗi 503:", "kiểm tra kết nối", "cơ sở dữ liệu trước."], pic: "tools", pr: [0.72, 0.5, 0.24] },
        { tag: "kịch bản TikTok", bg: "#1a1410", ink: "#ffffff", tagBg: "#ffffff", tagInk: "#12103a", font: "900 expanded", lines: ["3 giây đầu:", "mở lò, khói bay ra"], photo: "bakery" },
        { tag: "biển báo", bg: "#ffd21f", ink: "#111111", tagBg: "#111111", tagInk: "#ffd21f", font: "900 condensed", lines: ["Sàn ướt,", "đi chậm nhé"], pic: "warning", pr: [0.05, 0.25, 0.34], right: 0.42 },
        { tag: "hợp đồng", bg: "#f7f4ec", ink: "#1b1a2e", tagBg: "#1b1a2e", tagInk: "#f7f4ec", font: "tinos", lines: ["Điều 3.", "Thời hạn thuê: 12 tháng"], photo: "paper", center: 1 },
        { tag: "email", bg: "#eef0fb", ink: "#2b3ff2", tagBg: "#2b3ff2", tagInk: "#ffffff", font: "800 normal", lines: ["Đơn A1024", "đã đóng gói xong"], pic: "pack", pr: [0.66, 0.3, 0.32] },
        { tag: "bài Facebook", bg: "#ff7aa8", ink: "#12103a", tagBg: "#12103a", tagInk: "#ffffff", font: "800 semi-expanded", lines: ["Mình mở lớp vẽ", "cho bé 6 tuổi"], pic: "palette", pr: [0.66, 0.34, 0.3] },
      ];
      const CARD_GROUNDS = {
        f: [["#fbfaf6", "#12103a", "#2b3ff2"], ["#2b3ff2", "#ffffff", "#ffd84a"], ["#ffe3ec", "#12103a", "#c2185b"], ["#12103a", "#ffffff", "#ff7aa8"], ["#f3e1bb", "#2a1608", "#9a4a12"], ["#ffffff", "#12103a", "#d6263c"], ["#0b7a5e", "#ffffff", "#c9f5df"]],
        a: [["#ffd84a", "#12103a", "#12103a"], ["#eef0fb", "#12103a", "#2b3ff2"], ["#ff7aa8", "#12103a", "#12103a"], ["#12103a", "#ffffff", "#ff7aa8"]],
        i: [["#0b7a5e", "#ffffff", "#c9f5df"], ["#12103a", "#ffffff", "#ff7aa8"], ["#2b3ff2", "#ffffff", "#ffd84a"], ["#d6263c", "#ffffff", "#ffe3ec"], ["#ffd84a", "#12103a", "#12103a"]],
      };
      const TUN = { T0: 49, VMAX: 6.5, D0: 0.54 / Math.tan((14 * Math.PI) / 180) };

      // load pictures with onload (img.decode() can stall under the render clock)
      const tunImages = (map) => Promise.all(Object.entries(map).map(([k, src]) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res([k, i]); i.onerror = () => rej(new Error("missing " + src)); i.src = src; }))).then(Object.fromEntries);
      function tunWrap(ctx, text, maxW) {
        const out = []; let cur = "";
        for (const w of text.split(" ")) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
        if (cur) out.push(cur);
        return out;
      }
      function tunRound(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
      function tunFont(ctx, spec, px) {
        if (spec === "tinos") { ctx.font = `700 ${px}px Tinos`; ctx.fontStretch = "normal"; return; }
        const [wt, st] = spec.split(" "); ctx.font = `${wt} ${px}px "Mona Sans"`; ctx.fontStretch = st;
      }
      function tunTag(ctx, x, y, text, bg, ink, px) {
        ctx.font = `650 ${px}px "Mona Sans"`; ctx.fontStretch = "normal";
        const w = ctx.measureText(text).width + px * 1.3;
        ctx.fillStyle = bg; tunRound(ctx, x, y, w, px * 1.6, px * 0.8); ctx.fill();
        ctx.fillStyle = ink; ctx.textBaseline = "middle"; ctx.fillText(text, x + px * 0.65, y + px * 0.82); ctx.textBaseline = "alphabetic";
      }
      function tunCover(ctx, img, W, H) { const k = Math.max(W / img.width, H / img.height); ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); }
      // A poster at 768 x 432.
      function tunPoster(p, pics) {
        const W = 768, H = 432, c = document.createElement("canvas"); c.width = W; c.height = H;
        const x = c.getContext("2d");
        if (Array.isArray(p.bg)) { const g = x.createLinearGradient(0, 0, 0, H); p.bg.forEach((col, i) => g.addColorStop(i / (p.bg.length - 1), col)); x.fillStyle = g; } else x.fillStyle = p.bg;
        x.fillRect(0, 0, W, H);
        if (p.photo) { tunCover(x, pics[p.photo], W, H); if (p.photo === "bakery") { const g = x.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(10,6,4,0)"); g.addColorStop(1, "rgba(10,6,4,.78)"); x.fillStyle = g; x.fillRect(0, 0, W, H); } }
        if (p.pic === "star") { const im = pics.star; for (let i = 0; i < 5; i++) x.drawImage(im, W / 2 + (i - 2) * 92 - 40, 50 + Math.abs(i - 2) * 14, 80, 80); }
        else if (p.pic) { const im = pics[p.pic], s = p.pr[2] * W; x.drawImage(im, p.pr[0] * W, p.pr[1] * H, s, (s * im.height) / im.width); }
        tunTag(x, 40, 34, p.tag, p.tagBg, p.tagInk, 20);
        const n = p.lines.length, px = n > 2 ? 54 : p.lines[0].length > 18 ? 52 : 70;
        x.fillStyle = p.ink; tunFont(x, p.font, px);
        const left = p.right ? p.right * W : 40;
        p.lines.forEach((ln, i) => {
          if (i > 0 && p.font === "700 normal") { x.font = `500 ${px * 0.62}px "Mona Sans"`; x.fillStyle = "#c9f5df"; }
          const y = (p.photo === "bakery" ? H - 60 - (n - 1 - i) * px * 1.05 : H * 0.42 + (i - (n - 1) / 2) * px * 1.05 + px * 0.35 + (p.center ? 24 : 0));
          const w = x.measureText(ln).width;
          x.fillText(ln, p.center ? (W - w) / 2 : left, y);
        });
        return c;
      }
      // A card at 640 x 400: the kind of text, then one real line from the glossary.
      function tunCard(card, k, pics) {
        const W = 640, H = 400, c = document.createElement("canvas"); c.width = W; c.height = H;
        const x = c.getContext("2d"), set = CARD_GROUNDS[card[0]], [bg, ink, acc] = set[k % set.length];
        x.fillStyle = bg; x.fillRect(0, 0, W, H);
        const photo = k % 4 === 2 ? pics["ph" + ((k >> 2) % 15)] : null;
        if (photo) {
          // a picture card: the photo on top, the line below it
          x.save(); x.beginPath(); x.rect(0, 0, W, 214); x.clip();
          const s = Math.max(W / photo.width, 214 / photo.height); x.drawImage(photo, (W - photo.width * s) / 2, (214 - photo.height * s) / 2, photo.width * s, photo.height * s); x.restore();
          x.font = `650 22px "Mona Sans"`; x.fontStretch = "normal"; const tw = x.measureText(card[1]).width;
          x.fillStyle = bg; tunRound(x, 30, 166, tw + 30, 34, 17); x.fill(); x.fillStyle = acc; x.fillText(card[1], 45, 190);
          let px = 34, lines;
          for (;;) { x.font = `650 ${px}px "Mona Sans"`; lines = tunWrap(x, card[2], W - 80); if (lines.length <= 3 || px < 24) break; px -= 3; }
          x.fillStyle = ink; lines.forEach((ln, i) => x.fillText(ln, 36, 214 + 22 + px + i * px * 1.14));
          return c;
        }
        x.fillStyle = acc; x.beginPath(); x.arc(52, 58, 10, 0, 7); x.fill();
        x.font = `650 26px "Mona Sans"`; x.fontStretch = "normal"; x.fillText(card[1], 74, 67);
        const st = ["normal", "semi-condensed", "condensed", "semi-expanded"][k % 4], wt = [650, 700, 800, 560][(k >> 1) % 4];
        let px = 48, lines;
        for (;;) { x.font = `${wt} ${px}px "Mona Sans"`; x.fontStretch = st; lines = tunWrap(x, card[2], W - 92); if (lines.length <= 4 || px < 30) break; px -= 4; }
        x.fillStyle = ink;
        if (k % 3 === 0) { const im = pics["i" + ((k / 3) % 20)]; x.drawImage(im, W - 150, 26, 116, 116); }
        lines.forEach((ln, i) => x.fillText(ln, 42, H - 44 - (lines.length - 1 - i) * px * 1.12));
        return c;
      }

      // Cards sharpen near the camera and soften with distance: the texture is sampled with a mip bias that grows with depth.
      function dofMat(tex) {
        const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
        m.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vDepth;").replace("#include <project_vertex>", "#include <project_vertex>\nvDepth = -mvPosition.z;");
          sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vDepth;")
            .replace("#include <map_fragment>", "diffuseColor *= texture2D( map, vMapUv, clamp( ( vDepth - 7.5 ) / 3.5, 0.0, 3.5 ) );");
        };
        m.customProgramCacheKey = () => "vd-dof";
        return m;
      }
      function makeTunnel(S, pics) {
        const { THREE, scene, camera, renderer } = S, { clamp, mix, rng } = KIT, E = (n) => gsap.parseEase(n);
        const { T0, VMAX, D0 } = TUN;
        const easeIn = E("power2.in"), easeSine = E("sine.inOut"), p3in = E("power3.in"), p2in = E("power2.in");
        const speed = (f) => (f < T0 ? 0 : f < T0 + 0.6 ? VMAX * easeIn((f - T0) / 0.6) : f < 52 ? VMAX : f < 54.6 ? VMAX * (1 - easeSine((f - 52) / 2.6)) : 0);
        const DT = 1 / 1200, ZT = [];
        for (let i = 0, z = D0; i <= 1200 * 8; i++) { ZT.push(z); z -= ((speed(T0 + i * DT) + speed(T0 + (i + 1) * DT)) / 2) * DT; }
        const camZ = (f) => { const u = clamp((f - T0) / DT, 0, ZT.length - 1.001), i = Math.floor(u); return mix(ZT[i], ZT[i + 1], u - i); };
        // entry: the camera turns ~32 degrees off axis to look along the wall through the opening page, then swings square onto the axis
        // as the first count lands (49.5); small banks between the counts; the collapse spins it
        const yaw = KIT.track([[T0, 0], [49.2, 28, "power2.inOut"], [49.55, 0, "power2.inOut"]]);
        const pitch = KIT.track([[T0, 0], [49.2, -5, "power2.inOut"], [49.55, 0, "power2.inOut"]]);
        const camX = KIT.track([[T0, 0], [49.26, -1.15, "power2.inOut"], [49.6, 0, "power2.inOut"]]);
        const roll = KIT.track([[T0, 0], [49.26, -7, "power2.inOut"], [49.55, 0, "power2.inOut"], [49.95, 3.5], [50.65, -3.5], [51.4, 3], [52, 0], [55.2, -32, "power2.in"]]);
        const ZP = camZ(56) - 7.5; // where everything is pulled to
        const ground = new THREE.Color("#141f9c"), groundEnd = new THREE.Color("#2b3ff2");
        scene.background = ground.clone();
        scene.fog = new THREE.Fog(ground.clone(), 7, 26);
        const world = new THREE.Group(); scene.add(world); scene.add(camera);

        // Rings of six cards that twist into a helix; textures: the ten posters first, then the 122 glossary cards, repeating down the tunnel.
        const R = rng(7), items = [], N = POSTERS.length + CARDS.length, SLOTS = 252, PER = 6, GAP = 1.3;
        const order = []; let pi = 0;
        for (let i = 0, ci = 0; i < N; i++) order.push(i % 3 === 1 && pi < POSTERS.length ? ["p", pi++] : ci < CARDS.length ? ["c", ci++] : ["p", pi++]);
        const geoP = KIT.card(1.92 * 0.82, 1.08 * 0.82, { r: 0.05, depth: 0.03, bevel: 0 }), geoC = KIT.card(1.6, 1.0, { r: 0.05, depth: 0.03, bevel: 0 });
        const side = new THREE.MeshBasicMaterial({ color: "#c9d0ff", toneMapped: false });
        const mats = order.map(([kind, j]) => {
          const tex = new THREE.CanvasTexture(kind === "p" ? tunPoster(POSTERS[j], pics) : tunCard(CARDS[j], j, pics)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
          return [kind, [dofMat(tex), side]];
        });
        for (let i = 0; i < SLOTS; i++) {
          const [kind, mat] = mats[i % N], ring = Math.floor(i / PER);
          const m = new THREE.Mesh(kind === "p" ? geoP : geoC, mat);
          m.rotation.order = "YXZ";
          const close = i % 11 === 4, th = ((i % PER) / PER) * 2 * Math.PI + ring * 0.34 + (R() - 0.5) * 0.12, r = close ? 2.35 : 3.25 + (R() - 0.5) * 0.3, z = 1.0 - ring * GAP - (R() - 0.5) * 0.3;
          items.push({ m, th, r, z, d: R() * 0.7, tilt: close ? 0.45 : 0.95 });
          world.add(m);
        }

        // the page that opens the tunnel: poster 10, hinged on its right edge at the tunnel mouth (its HTML is pinned on it by s8)
        const hinge = new THREE.Object3D(); hinge.position.set(0.96, 0, 0); world.add(hinge);
        const open = KIT.track([[T0, 0], [49.38, -100, "power2.in"]]);

        // motion blur: average sub-frames across a 180 degree shutter
        const rt = new THREE.WebGLRenderTarget(1920, 1080, { type: THREE.HalfFloatType, samples: 4 });
        const acc = new THREE.WebGLRenderTarget(1920, 1080, { type: THREE.HalfFloatType });
        const qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const qMat = new THREE.MeshBasicMaterial({ map: rt.texture, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
        qScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qMat));
        const th14 = Math.tan((14 * Math.PI) / 180);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(2 * th14 * (16 / 9), 2 * th14), new THREE.MeshBasicMaterial({ map: acc.texture, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
        screen.position.z = -1; screen.renderOrder = 999; camera.add(screen);

        function pose(f) {
          camera.fov = 28; camera.near = 0.05; camera.far = 200; camera.aspect = 16 / 9;
          const cx = camX(f), rad = Math.PI / 180;
          camera.position.set(cx, 0, camZ(f)); camera.up.set(0, 1, 0); camera.lookAt(cx, 0, camZ(f) - 10);
          camera.rotateY(yaw(f) * rad); camera.rotateX(pitch(f) * rad); camera.rotateZ(roll(f) * rad);
          camera.updateProjectionMatrix(); camera.updateMatrixWorld();
          hinge.rotation.y = (open(f) * Math.PI) / 180; hinge.visible = f < 49.6;
          const cz = camZ(52) - 0.5; // what is still in front at the cut takes part in the pull
          const su = clamp((f - 52) / 3.2), spin = 2.4 * su * su * su;
          for (const it of items) {
            let k = 0;
            if (f > 52) k = p2in(clamp((f - 52 - it.d * 0.6) / (3.1 - it.d * 0.6)));
            const a = it.th + spin + k * k * 3, r = it.r * (1 - k), z = mix(it.z, ZP, Math.pow(k, 0.85)), s = Math.pow(1 - k, 1.7);
            it.m.visible = (f <= 52 || it.z < cz) && s > 0.004;
            it.m.position.set(r * Math.cos(a), r * Math.sin(a), z);
            it.m.rotation.set(Math.sin(a) * it.tilt * (1 - k), -Math.cos(a) * it.tilt * (1 - k), k * 4);
            it.m.scale.setScalar(Math.max(s, 0.001));
          }
          const g = E("power2.inOut")(clamp((f - 53.6) / 1.6));
          scene.background.copy(ground).lerp(groundEnd, g); scene.fog.color.copy(scene.background);
          scene.fog.far = mix(26, 60, g);
        }
        const blurOn = (f) => f > T0 + 0.05 && f < 55.3;
        function frame(f) {
          if (blurOn(f)) {
            const n = 12;
            world.visible = true; screen.visible = false;
            renderer.autoClear = false; qMat.opacity = 1 / n;
            renderer.setRenderTarget(acc); renderer.setClearColor(0x000000, 0); renderer.clear();
            for (let k = 0; k < n; k++) {
              pose(f + (k / (n - 1) - 0.5) / 60);
              renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
              renderer.setRenderTarget(acc); renderer.render(qScene, qCam);
            }
            renderer.setRenderTarget(null); renderer.autoClear = true;
            world.visible = false; screen.visible = true;
          } else { world.visible = true; screen.visible = false; }
          pose(f);
        }
        return { frame, hinge, camZ, ZP, D0, items, open };
      }
      // ===== end shared tunnel =====
