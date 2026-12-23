/* UI.antigravity: Antigravity App 2.43 (agent-first desktop window), dark default theme. 1600x1000 CSS px.
   API: UI.antigravity.mount(el, opts) -> {width,height,set(state),seek(t),rect(key),state}
   state: typed 0..1, sent 0..1 (0 = new-conversation screen, 1 = conversation), step 0..2 (float), answer 0..1,
          variant 'without'|'with', expanded true|false (steps list)
   rect keys: composer, caret, step:<n> (0-based), steps, answer, answer:<n>, bubble, sidebar, surface */
(function () {
  var W = 1600, H = 1000;
  var LUCIDE={"panel-left":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M9 3v18\" />","arrow-left":"<path d=\"m12 19-7-7 7-7\" /> <path d=\"M19 12H5\" />","arrow-right":"<path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" />","search":"<path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" />","plus":"<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 6v6l4 2\" />","briefcase":"<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\" /> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\" />","folder":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />","folder-plus":"<path d=\"M12 10v6\" /> <path d=\"M9 13h6\" /> <path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />","list-filter":"<path d=\"M2 5h20\" /> <path d=\"M6 12h12\" /> <path d=\"M9 19h6\" />","settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />","git-branch":"<path d=\"M15 6a9 9 0 0 0-9 9V3\" /> <circle cx=\"18\" cy=\"6\" r=\"3\" /> <circle cx=\"6\" cy=\"18\" r=\"3\" />","chevron-right":"<path d=\"m9 18 6-6-6-6\" />","chevron-down":"<path d=\"m6 9 6 6 6-6\" />","chevron-up":"<path d=\"m18 15-6-6-6 6\" />","copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" /> <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />","thumbs-up":"<path d=\"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88\" /> <path d=\"M7 10v12\" />","thumbs-down":"<path d=\"M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88\" /> <path d=\"M17 14V2\" />","lock":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />","mic":"<path d=\"M12 19v3\" /> <path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" /> <rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\" />","audio-lines":"<path d=\"M2 10v3\" /> <path d=\"M6 6v11\" /> <path d=\"M10 3v18\" /> <path d=\"M14 8v7\" /> <path d=\"M18 5v13\" /> <path d=\"M22 10v3\" />","arrow-up":"<path d=\"m5 12 7-7 7 7\" /> <path d=\"M12 19V5\" />","ellipsis-vertical":"<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"12\" cy=\"5\" r=\"1\" /> <circle cx=\"12\" cy=\"19\" r=\"1\" />","notebook-text":"<path d=\"M2 6h4\" /> <path d=\"M2 10h4\" /> <path d=\"M2 14h4\" /> <path d=\"M2 18h4\" /> <rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" /> <path d=\"M9.5 8h5\" /> <path d=\"M9.5 12H16\" /> <path d=\"M9.5 16H14\" />","panel-right":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M15 3v18\" />","loader-circle":"<path d=\"M21 12a9 9 0 1 1-6.219-8.56\" />","check":"<path d=\"M20 6 9 17l-5-5\" />","circle-check":"<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"m16 9-5.5 5.5L8 12\" />","puzzle":"<path d=\"M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z\" />","file-text":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\" /> <path d=\"M10 9H8\" /> <path d=\"M16 13H8\" /> <path d=\"M16 17H8\" />","file-diff":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /> <path d=\"M9 10h6\" /> <path d=\"M12 13V7\" /> <path d=\"M9 17h6\" />","square-terminal":"<path d=\"m7 11 2-2-2-2\" /> <path d=\"M11 13h4\" /> <rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" />","book-open-text":"<path d=\"M12 5v16\" /> <path d=\"M16 13h2\" /> <path d=\"M16 9h2\" /> <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\" /> <path d=\"M6 13h2\" /> <path d=\"M6 9h2\" />","x":"<path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" />","plug-zap":"<path d=\"M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z\" /> <path d=\"m2 22 3-3\" /> <path d=\"M7.5 13.5 10 11\" /> <path d=\"M10.5 16.5 13 14\" /> <path d=\"m18 3-4 4h6l-4 4\" />"};

  var CONTENT={"title":"Bài Facebook mở lớp vẽ cho bé","prompt":"Viết bài Facebook mở lớp vẽ cho bé 6 tuổi, sáng thứ Bảy, lớp 8 bé, 150.000 đồng một buổi.","variants":{"without":"🎨✨ **MỞ LỚP VẼ CHO BÉ 6 TUỔI, SÁNG THỨ BẢY** ✨🎨\n\nBé nhà mình thích vẽ lên tường, lên vở, lên cả tay chân? 😄\nVậy thì bé đã sẵn sàng cho một lớp vẽ thật sự rồi đó!\n\n🖍️ **Ở lớp, bé sẽ được:**\n✅ Làm quen với màu sắc, đường nét và hình khối qua các trò chơi\n✅ Thử nhiều chất liệu: bút sáp, màu nước, đất nặn, cắt dán\n✅ Tự kể chuyện bằng tranh để phát triển trí tưởng tượng\n✅ Rèn sự tập trung, khéo léo của đôi tay và sự tự tin\n✅ Mang về nhà một tác phẩm \"của riêng mình\" sau mỗi buổi 🖼️\n\n👧👦 **Lớp nhỏ, chỉ 8 bé**, nên cô theo sát và hướng dẫn được từng bé.\n\n📌 **THÔNG TIN LỚP HỌC**\n🎯 Độ tuổi: bé 6 tuổi\n📅 Thời gian: sáng thứ Bảy hằng tuần, từ [giờ bắt đầu] đến [giờ kết thúc]\n📍 Địa điểm: [địa chỉ]\n💰 Học phí: **150.000đ/buổi**\n🎁 Lớp có sẵn dụng cụ vẽ cho bé: [có/không]\n\n⏳ **Lớp chỉ nhận 8 bé**, ba mẹ đăng ký sớm để giữ chỗ cho con nhé!\n\n📞 **Đăng ký:** inbox page hoặc gọi/Zalo [số điện thoại]\n\n💛 *Ở lớp mình, bé không cần vẽ đẹp, chỉ cần vẽ vui!* 💛\n\n#LopVeChoBe #HocVeThieuNhi #VeSangThuBay #MiThuatChoBe","with":"Bé nhà bạn mê tô tô vẽ vẽ? Sáng thứ Bảy này, cho bé đến lớp vẽ nhé!\n\nLớp dành cho bé 6 tuổi, mỗi lớp chỉ 8 bé để cô kèm sát từng con.\nBé được tự chọn màu, tự kể chuyện bằng tranh và vui chơi cùng bạn mới.\n\nHọc phí 150.000 đồng một buổi.\n\nLớp ít chỗ, bạn nhắn tin cho chúng tôi để giữ chỗ cho bé nhé!\n\n#lopvethieunhi #vechobe"}};
  function ic(n, cls) { return '<svg class="antigravity-ic ' + (cls || '') + '" viewBox="0 0 24 24">' + LUCIDE[n] + '</svg>'; }

  var STEPS = [
    { name: 'vi_brief', server: 'vietnamese-drill' },
    { name: 'vi_check', server: 'vietnamese-drill' }
  ];

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function cp(s) { return Array.from(s); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function mount(el, opts) {
    opts = opts || {};
    var root = document.createElement('div');
    root.className = 'antigravity-root';
    root.innerHTML =
      '<div class="antigravity-topbar">' +
        '<div class="antigravity-wordmark">Antigravity</div>' +
        '<div class="antigravity-tbtn" style="left:113px">' + ic('panel-left') + '</div>' +
        '<div class="antigravity-tbtn dim" style="left:146px">' + ic('arrow-left') + '</div>' +
        '<div class="antigravity-tbtn dim" style="left:178px">' + ic('arrow-right') + '</div>' +
        '<div class="antigravity-tbtn" style="left:210px">' + ic('search') + '</div>' +
        '<div class="antigravity-crumb"></div>' +
        '<div class="antigravity-tbtn" style="left:1514px">' + ic('ellipsis-vertical') + '</div>' +
        '<div class="antigravity-tbtn" style="left:1545px">' + ic('notebook-text') + '</div>' +
        '<div class="antigravity-tbtn" style="left:1577px">' + ic('panel-right') + '</div>' +
      '</div>' +
      '<div class="antigravity-sidebar">' +
        '<div class="antigravity-newconv">' + ic('plus') + '<span>New Conversation</span></div>' +
        '<div class="antigravity-navrow first">' + ic('clock') + '<span>Automations</span></div>' +
        '<div class="antigravity-navrow">' + ic('briefcase') + '<span>Customizations</span></div>' +
        '<div class="antigravity-sechead"><span>Projects</span><span class="sp"></span>' + ic('list-filter') + ic('folder-plus') + '</div>' +
        '<div class="antigravity-navrow" style="height:32px;margin-top:2px;color:#d0d0d6">' + ic('folder') + '<span>lop-ve-cho-be</span></div>' +
        '<div class="antigravity-convrow sel antigravity-cur" style="margin-left:0"><span class="t"></span><span class="when">now</span></div>' +
        '<div class="antigravity-convrow mute antigravity-o1"><span class="t">Lịch đăng bài tuần này</span><span class="when">1d</span></div>' +
        '<div class="antigravity-settings">' + ic('settings') + '<span>Settings</span></div>' +
      '</div>' +
      '<div class="antigravity-surface">' +
        '<div class="antigravity-scroll"><div class="antigravity-flow"><div class="antigravity-col">' +
          '<div class="antigravity-bubble"></div>' +
          '<div class="antigravity-agent">' +
            '<div class="antigravity-steps"><div class="antigravity-stephead"></div><div class="antigravity-steplist"></div></div>' +
            '<div class="antigravity-answer"></div>' +
            '<div class="antigravity-actions">' + ic('copy') + ic('thumbs-up') + ic('thumbs-down') + '<span class="ago">now</span></div>' +
          '</div>' +
        '</div></div></div>' +
        '<div class="antigravity-project">' + ic('folder') + '<span>lop-ve-cho-be</span>' + ic('chevron-down', 'cv') + '</div>' +
        '<div class="antigravity-composer"><div class="antigravity-cbox">' +
          '<div class="antigravity-input"></div>' +
          '<div class="antigravity-ctool">' +
            '<div class="plus">' + ic('plus') + '</div>' +
            '<div class="antigravity-model"><span>' + esc(opts.model || 'Claude Opus 5.5') + ' <span class="md">' + esc(opts.effort || 'High') + '</span></span>' + ic('chevron-down', 'cv') + '</div>' +
            '<div class="sp"></div>' +
            '<div class="antigravity-perm">' + ic('lock') + '<span>Request Review</span>' + ic('chevron-down', 'cv') + '</div>' +
            '<div class="antigravity-mic">' + ic('mic') + '</div>' +
            '<div class="antigravity-send"></div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    el.appendChild(root);

    var $ = function (s) { return root.querySelector(s); };
    var E = {
      crumb: $('.antigravity-crumb'), surface: $('.antigravity-surface'), scroll: $('.antigravity-scroll'),
      flow: $('.antigravity-flow'), col: $('.antigravity-col'), bubble: $('.antigravity-bubble'),
      agent: $('.antigravity-agent'), steps: $('.antigravity-steps'), head: $('.antigravity-stephead'),
      list: $('.antigravity-steplist'), answer: $('.antigravity-answer'), actions: $('.antigravity-actions'),
      project: $('.antigravity-project'), composer: $('.antigravity-composer'), cbox: $('.antigravity-cbox'),
      input: $('.antigravity-input'), send: $('.antigravity-send'), cur: $('.antigravity-cur'), sidebar: $('.antigravity-sidebar')
    };
    E.cur.querySelector('.t').textContent = CONTENT.title;
    E.bubble.textContent = CONTENT.prompt;
    var promptCp = cp(CONTENT.prompt);

    var state = { typed: 0, sent: 0, step: 0, answer: 0, variant: 'with', expanded: true, hashtags: opts.hashtags !== false };
    var built = null, builtKey = '', leaves = [], paras = [], total = 0;

    function buildAnswer(variant) {
      var md = CONTENT.variants[variant];
      if (variant === 'with' && !state.hashtags) { var bl = md.split(/\n{2,}/); if (/^(#\S+\s*)+$/.test(bl[bl.length - 1].trim())) { bl.pop(); md = bl.join('\n\n'); } }
      E.answer.innerHTML = '';
      leaves = []; paras = []; total = 0;
      var blocks = md.split(/\n{2,}/);
      var lastP = null;
      blocks.forEach(function (b) {
        if (/^-{3,}$/.test(b.trim())) { E.answer.appendChild(document.createElement('hr')); return; }
        var p = document.createElement('p');
        var re = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/g, parts = b.split(re);
        parts.forEach(function (part) {
          if (!part) return;
          var host = p, text = part;
          if (/^\*\*[^*]+\*\*$/.test(part)) { host = document.createElement('b'); p.appendChild(host); text = part.slice(2, -2); }
          else if (/^\*[^*\n]+\*$/.test(part)) { host = document.createElement('i'); p.appendChild(host); text = part.slice(1, -1); }
          text.split('\n').forEach(function (line, i) {
            if (i > 0) host.appendChild(document.createElement('br'));
            if (!line) return;
            var v = document.createElement('span'), h = document.createElement('span');
            h.className = 'h';
            host.appendChild(v); host.appendChild(h);
            var chars = cp(line);
            leaves.push({ v: v, h: h, chars: chars, start: total });
            total += chars.length;
          });
        });
        E.answer.appendChild(p); paras.push(p); lastP = p;
      });
      if (lastP) lastP.className = 'last';
      built = variant + (state.hashtags ? '1' : '0');
    }

    function paintAnswer(n) {
      for (var i = 0; i < leaves.length; i++) {
        var L = leaves[i], k = clamp(n - L.start, 0, L.chars.length);
        L.v.textContent = L.chars.slice(0, k).join('');
        L.h.textContent = L.chars.slice(k).join('');
      }
    }

    function stepsHTML(step) {
      var html = '';
      STEPS.forEach(function (s, i) {
        var st = step - i;                       // >=1 done, (0,1) running, <=0 pending
        var cls = 'antigravity-step' + (st <= 0 ? ' pending' : '');
        var done = st >= 1;
        html += '<div class="' + cls + '"><span class="ico">' + (done ? ic('check') : ic('loader-circle')) + '</span>' +
          '<span class="verb">' + (done ? 'Ran MCP tool' : 'Running MCP tool') + '</span>' +
          '<span class="obj">' + s.name + '</span><span class="sfx">' + s.server + '</span></div>';
      });
      return html;
    }

    function relRect(node) {
      var a = node.getBoundingClientRect(), r = root.getBoundingClientRect(), k = r.width / W || 1;
      return { x: (a.left - r.left) / k, y: (a.top - r.top) / k, w: a.width / k, h: a.height / k };
    }

    function layout() {
      var s = state, sent = clamp(s.sent, 0, 1);
      var sh = H - 48;                           // surface height incl. borders
      // composer: centred while empty, docked at the bottom once sent
      var cH = 81 + 12, topEmpty = Math.round(sh * 0.43 - cH / 2), topDock = sh - cH - 16;
      var top = lerp(topEmpty, topDock, sent);
      E.composer.style.top = top + 'px';
      E.project.style.top = (topEmpty - 40) + 'px';
      E.project.style.opacity = String(1 - clamp(sent * 3, 0, 1));
      E.crumb.innerHTML = sent > 0 ? 'lop-ve-cho-be<i>/</i>' + esc(CONTENT.title) : 'lop-ve-cho-be<i>/</i>New Conversation';
      E.cur.style.display = sent > 0 ? '' : 'none';
      // composer content
      var n = Math.round(clamp(s.typed, 0, 1) * promptCp.length);
      if (sent >= 1) {
        E.input.innerHTML = '<span class="ph">Ask anything, @ to mention, / for actions</span>';
        var busy = s.step > 0 && s.answer < 1;
        E.send.className = 'antigravity-send ' + (busy ? 'wait' : 'idle');
        E.send.innerHTML = busy ? ic('loader-circle') : ic('arrow-right');
      } else if (n > 0) {
        E.input.innerHTML = esc(promptCp.slice(0, n).join('')) + '<span class="antigravity-caret"></span>';
        E.send.className = 'antigravity-send go'; E.send.innerHTML = ic('arrow-up');
      } else {
        E.input.innerHTML = '<span class="antigravity-caret"></span><span class="ph">Ask anything, @ to mention, / for actions</span>';
        E.send.className = 'antigravity-send'; E.send.innerHTML = ic('audio-lines');
      }
      // conversation
      var vis = clamp(sent * 1.6 - 0.1, 0, 1);
      E.scroll.style.opacity = String(vis);
      E.bubble.style.transform = 'translateY(' + ((1 - vis) * 14) + 'px)';
      var showSteps = s.step > 0;
      E.steps.style.display = showSteps ? '' : 'none';
      if (showSteps) {
        var withTools = s.variant === 'with', allDone = s.step >= (withTools ? STEPS.length : 1);
        E.head.className = 'antigravity-stephead' + (allDone ? '' : ' work');
        E.head.innerHTML = (allDone ? (withTools ? 'Worked for 14s ' : 'Worked for 9s ') : 'Working ') + (withTools && s.expanded ? ic('chevron-down') : ic('chevron-right'));
        E.list.style.display = withTools && s.expanded ? '' : 'none';
        E.list.innerHTML = withTools ? stepsHTML(s.step) : '';
      }
      if (built !== s.variant + (s.hashtags ? '1' : '0')) buildAnswer(s.variant);
      E.answer.style.display = s.answer > 0 ? '' : 'none';
      E.actions.style.display = s.answer >= 1 ? '' : 'none';
      paintAnswer(Math.round(clamp(s.answer, 0, 1) * total));
      // streaming scroll: keep the tail 150px above the composer line
      E.flow.style.transform = 'translateY(0px)';
      var scrollY = 0;
      if (s.answer > 0 || s.step > 0) {
        var viewH = top - 24;
        var tail;
        if (s.answer > 0) {
          var k = Math.round(clamp(s.answer, 0, 1) * total), li = 0;
          for (var i = 0; i < leaves.length; i++) { if (leaves[i].start < k) li = i; }
          var node = leaves[li] ? leaves[li].h.textContent ? leaves[li].h : leaves[li].v : null;
          var r0 = relRect(E.surface).y;
          tail = node ? relRect(node).y + relRect(node).h - r0 : 0;
          if (s.answer >= 1) tail = relRect(E.actions).y + relRect(E.actions).h - r0;
        } else tail = relRect(E.list).y + relRect(E.list).h - relRect(E.surface).y;
        scrollY = Math.max(0, tail - viewH);
      }
      E.flow.style.transform = 'translateY(' + (-scrollY) + 'px)';
    }

    function set(patch) {
      if (patch) for (var k in patch) state[k] = patch[k];
      layout();
      return api;
    }

    function seek(t) {
      return set({ typed: clamp(t / 2.4, 0, 1), sent: clamp((t - 2.8) / 0.8, 0, 1),
        step: clamp((t - 3.8) / 0.9, 0, 2), answer: clamp((t - 5.6) / 7, 0, 1) });
    }

    function rect(key) {
      var m;
      if (key === 'composer') return relRect(E.composer);
      if (key === 'caret') {
        var c = E.input.querySelector('.antigravity-caret');
        if (!c) { var r = relRect(E.input); return { x: r.x, y: r.y, w: 2, h: 17 }; }
        var q = relRect(c); return { x: q.x, y: q.y, w: Math.max(q.w, 2), h: q.h };
      }
      if (key === 'bubble') return relRect(E.bubble);
      if (key === 'sidebar') return relRect(E.sidebar);
      if (key === 'surface') return relRect(E.surface);
      if (key === 'steps') return relRect(E.steps);
      if (key === 'answer') return relRect(E.answer);
      if ((m = /^step:(\d+)$/.exec(key))) { var node = E.list.children[+m[1]]; return node ? relRect(node) : null; }
      if ((m = /^answer:(\d+)$/.exec(key))) { var p = paras[+m[1]]; return p ? relRect(p) : null; }
      return null;
    }

    var api = { width: W, height: H, root: root, state: state, set: set, seek: seek, rect: rect,
      info: { paragraphs: function () { return paras.length; }, chars: function () { return total; } } };
    set({});
    return api;
  }

  window.UI = window.UI || {};
  window.UI.antigravity = { mount: mount, width: W, height: H };
})();
