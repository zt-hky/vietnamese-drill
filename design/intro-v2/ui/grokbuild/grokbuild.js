/* UI.grokbuild: Grok Build desktop app (ex Cursor), new Agents Window, light theme, macOS 27 frame. 1000x620 CSS px.
   API: UI.grokbuild.mount(el, opts) -> {width,height,root,set(state),seek(t),rect(key)}
   state: typed 0..1 (composer), sent (bool|0..1), step 0..3 (float, tool rows), diff 0..1 (five lines change in turn),
          keep (bool, accept the diff: red lines drop out), ok (bool, only the header check turns blue, diff rows stay), done (bool|0..1, final message scrolls in)
   state also: lift 0..1 (the kept English words build/log/merge/push fade out of the lines)
   rect keys: kw:<build|log|merge|push> (word in the green line), rm:<key> (the quoted string of the red line, while diff shows it), composer, caret, line:<buildFailed|sessionExpired|retrying|mergeConflict|deployed>, step:<0..2>, diff, msg, user, chat, panel
   Positions come from offset geometry, so they stay valid while the root carries a 3D/CSS transform. */
(function () {
  var W = 1000, H = 620;
  var CONTENT = {
    title: "Dịch thông báo sang tiếng Việt",
    prompt: "Dịch các thông báo trong src/messages.ts sang tiếng Việt cho dev trong team.",
    keys: [
      { key: "buildFailed", before: "Build failed. Check the logs.", after: "Không build được. Xem log để biết chi tiết." },
      { key: "sessionExpired", before: "Your session has expired. Please log in again.", after: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." },
      { key: "retrying", before: "Failed to fetch. Retrying in 5 seconds...", after: "Không tải được dữ liệu. Thử lại sau 5 giây…" },
      { key: "mergeConflict", before: "Merge conflict in 3 files. Resolve them before you push.", after: "Có xung đột merge ở 3 tệp. Xử lý xong rồi hãy push." },
      { key: "deployed", before: "Your deployment has been completed successfully!", after: "Đã triển khai xong." }
    ],
    msgHTML: '<p>Mình đã dịch xong 5 thông báo trong <code>src/messages.ts</code>, chỉ đổi giá trị, giữ nguyên các key.</p>' +
      '<ul><li><b>Từ tiếng Anh:</b> "build", "log", "merge" và "push" để nguyên vì dev quen dùng như vậy, đúng theo bảng thuật ngữ dev. "Deployment" dịch là "triển khai".</li>' +
      '<li><b>Thông báo thành công:</b> bỏ "successfully" và dấu "!" để câu gọn và tự nhiên hơn.</li></ul>'
  };
  var CI = { search: 60013, 'layout-sidebar-left': 60403, 'layout-sidebar-right': 60404, 'chevron-right': 60086, 'chevron-down': 60084, 'chevron-left': 60085,
    ellipsis: 60028, check: 60082, add: 60000, 'arrow-up': 60065, 'git-branch': 60008, terminal: 60037, globe: 60161, 'device-desktop': 60026,
    discard: 60130, mic: 60444, list: 60292 };
  function gi(n) { return '<i class="gi">' + String.fromCodePoint(CI[n]) + '</i>'; }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function cp(s) { return Array.from(s); }
  var KEYS = CONTENT.keys;
  var STEPS = [
    { run: 'Reading', done: 'Read', obj: 'skill vietnamese' },
    { run: 'Running', done: 'Ran', obj: 'vi_lookup', mono: 1, srv: ' in vietnamese-drill' },
    { run: 'Running', done: 'Ran', obj: 'vi_check', mono: 1, srv: ' in vietnamese-drill' }
  ];
  // the dev words kept in English are wrapped so a scene can lift them off the line
  function kw(t) { return t.replace(/\b(build|log|merge|push)\b/g, '<span class="kw" data-w="$1">$1</span>'); }
  function lineHTML(k, text, hl, cls, after) {
    var t = esc(text); if (after) t = kw(t);
    return '<span class="p">  </span><span class="o">' + k + '</span><span class="p">: </span><span class="s">"' + (hl ? '<span class="' + cls + '">' + t + '</span>' : t) + '"</span><span class="p">,</span>';
  }

  function mount(el, opts) {
    opts = opts || {};
    var root = document.createElement('div');
    root.className = 'grokbuild-root frame-mac';
    root.innerHTML =
      '<div class="grokbuild-chatcol">' +
        '<div class="grokbuild-bar">' + UI.frame.lights() + '<span class="ic" style="left:96px">' + gi('layout-sidebar-left') + '</span><span class="ic" style="left:130px">' + gi('search') + '</span></div>' +
        '<div class="grokbuild-title"><span class="t">' + esc(CONTENT.title) + '</span>' + gi('chevron-left') + '</div>' +
        '<div class="grokbuild-chat"><div class="grokbuild-flow"><div class="grokbuild-user"></div><div class="grokbuild-rows"></div><div class="grokbuild-msg"></div></div></div>' +
        '<div class="grokbuild-stack">' +
          '<div class="grokbuild-pills"><span>Review <b class="a" style="font-weight:500">+5</b> <b class="d" style="font-weight:500">\u22125</b></span><span>Commit &amp; Push</span></div>' +
          '<div class="grokbuild-composer"><div class="grokbuild-input"></div>' +
            '<div class="grokbuild-ctools"><span class="plus">' + gi('add') + '</span><span class="sp"></span><span class="mdl">' + esc(opts.model || 'Composer 2.5 Fast') + gi('chevron-down') + '</span><span class="grokbuild-send">' + gi('arrow-up') + '</span></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="grokbuild-panel">' +
        '<div class="grokbuild-tabs"><span class="tb on">' + gi('git-branch') + '</span><span class="tb">' + gi('terminal') + '</span><span class="tb">' + gi('globe') + '</span><span class="tb"><span class="sicon">\ue099</span></span><span class="tb">' + gi('add') + '</span><span class="sp"></span><span class="tb">' + gi('ellipsis') + '</span><span class="tb">' + gi('layout-sidebar-right') + '</span></div>' +
        '<div class="grokbuild-tool"><span class="loc">' + gi('device-desktop') + 'Local</span><span class="br">dich-thong-bao ' + gi('chevron-down') + '</span><span class="sp"></span><span class="btn">Create PR</span><span class="btn split"><span>Commit &amp; Push</span><span>' + gi('chevron-down') + '</span></span></div>' +
        '<div class="grokbuild-sum">' + gi('list') + '<span class="n">1 File Uncommitted</span>' + gi('chevron-down') + '<span class="a" style="margin-left:6px">+5</span><span class="d">\u22125</span></div>' +
        '<div class="grokbuild-file">' + gi('chevron-down') + '<span>src/messages.ts</span><span class="a">+5</span><span class="d">\u22125</span><span class="sp"></span><span class="undo">' + gi('discard') + '</span><span class="chk">' + gi('check') + '</span></div>' +
        '<div class="grokbuild-code"></div>' +
      '</div>';
    el.appendChild(root);

    var $ = function (s) { return root.querySelector(s); };
    var E = { code: $('.grokbuild-code'), panel: $('.grokbuild-panel'), chat: $('.grokbuild-chat'), flow: $('.grokbuild-flow'), user: $('.grokbuild-user'), rows: $('.grokbuild-rows'),
      msg: $('.grokbuild-msg'), composer: $('.grokbuild-composer'), input: $('.grokbuild-input'), send: $('.grokbuild-send'), stack: $('.grokbuild-stack'),
      pills: $('.grokbuild-pills'), file: $('.grokbuild-file'), sum: $('.grokbuild-sum') };
    E.user.textContent = CONTENT.prompt;
    E.msg.innerHTML = CONTENT.msgHTML;
    var promptCp = cp(CONTENT.prompt);
    var state = { typed: 0, sent: 0, step: 0, diff: 0, keep: false, ok: false, done: false, lift: 0 };
    var lineEls = {}, flowY = 0;

    var h = '<div class="grokbuild-ln" data-k="_open"><span class="no">1</span><span class="tx"><span class="k">export</span> <span class="k">const</span> <span class="v">messages</span> <span class="o">=</span> <span class="p">{</span></span></div>';
    KEYS.forEach(function (k) { h += '<div class="grokbuild-blk" data-k="' + k.key + '"></div>'; });
    h += '<div class="grokbuild-ln" data-k="_close"><span class="no">7</span><span class="tx"><span class="p">};</span></span></div>';
    E.code.innerHTML = h;
    KEYS.forEach(function (k) { lineEls[k.key] = E.code.querySelector('[data-k="' + k.key + '"]'); });

    // offset geometry in root px (independent of transforms on root); inside the chat flow add its scroll shift
    function relRect(node) {
      var x = 0, y = 0, n = node, inFlow = false;
      while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; if (n === E.flow) inFlow = true; n = n.offsetParent; }
      if (inFlow) y += flowY;
      return { x: x, y: y, w: node.offsetWidth, h: node.offsetHeight };
    }

    function paintLines() {
      var s = state, p = s.keep ? 5 : clamp(s.diff, 0, 1) * 5;
      KEYS.forEach(function (k, i) {
        var f = s.keep ? 1 : clamp(p - i, 0, 1), html;
        if (s.keep) html = '<div class="grokbuild-ln"><span class="no"></span><span class="tx">' + lineHTML(k.key, k.after, false, '', true) + '</span></div>';
        else if (f <= 0) html = '<div class="grokbuild-ln"><span class="no"></span><span class="tx">' + lineHTML(k.key, k.before) + '</span></div>';
        else {
          var ac = cp(k.after), m = f >= 1 ? ac.length : Math.round(f * ac.length);
          html = '<div class="grokbuild-ln rm"><span class="no"></span><span class="tx">' + lineHTML(k.key, k.before, true, 'hl-r') + '</span></div>' +
            '<div class="grokbuild-ln add"><span class="no"></span><span class="tx">' + lineHTML(k.key, ac.slice(0, m).join(''), true, 'hl-a', true) + '</span></div>';
        }
        lineEls[k.key].innerHTML = html;
      });
      var num = 0, lns = E.code.querySelectorAll('.grokbuild-ln');
      for (var i = 0; i < lns.length; i++) { if (!lns[i].classList.contains('rm')) num++; lns[i].querySelector('.no').textContent = lns[i].classList.contains('rm') ? '' : String(num); }
      E.file.classList.toggle('kept', !!(s.keep || s.ok));
      E.sum.querySelector('.n').textContent = (s.keep || s.ok) ? '1 File Kept' : '1 File Uncommitted';
      var kws = E.code.querySelectorAll('.kw'), ko = String(1 - clamp(s.lift, 0, 1));
      for (var q = 0; q < kws.length; q++) kws[q].style.opacity = ko;
      E.pills.style.display = (s.diff > 0 || s.keep) ? '' : 'none';
    }

    function paintChat() {
      var s = state, sent = s.sent === true ? 1 : (+s.sent || 0);
      var n = Math.round(clamp(s.typed, 0, 1) * promptCp.length);
      if (sent >= 1) { E.input.innerHTML = '<span class="ph">Send follow-up</span>'; E.send.className = 'grokbuild-send'; }
      else if (n > 0) { E.input.innerHTML = esc(promptCp.slice(0, n).join('')) + '<span class="grokbuild-caret"></span>'; E.send.className = 'grokbuild-send on'; }
      else { E.input.innerHTML = '<span class="grokbuild-caret"></span><span class="ph" style="margin-left:-2px">Plan, search, build anything</span>'; E.send.className = 'grokbuild-send'; }
      E.user.style.display = sent > 0 ? '' : 'none';
      E.rows.style.display = sent > 0 ? '' : 'none';
      E.user.style.opacity = String(clamp(sent * 2, 0, 1));
      var out = '';
      STEPS.forEach(function (st, i) {
        var q = s.step - i;
        if (q > 0) {
          var dn = q >= 1;
          out += '<div class="grokbuild-row"><span class="vb' + (dn ? '' : ' run') + '">' + (dn ? st.done : st.run) + '</span><span class="ob' + (st.mono ? ' mono' : '') + (dn ? '' : ' run') + '">' + st.obj + '</span>' + (st.srv ? '<span class="ob srv' + (dn ? '' : ' run') + '">' + st.srv + '</span>' : '') + '</div>';
        } else out += '<div class="grokbuild-row hide"></div>';
      });
      E.rows.innerHTML = out;
      var dk = clamp(+s.done || 0, 0, 1), y0 = 0; dk = dk * dk * (3 - 2 * dk); E.msg.style.opacity = String(clamp(dk * 2 - 1, 0, 1));
      // keep the tail visible: shift the flow up when it outgrows the space above the composer
      flowY = 0; E.flow.style.transform = 'none';
      var avail = E.stack.offsetTop - E.chat.offsetTop - 8, up = function (d) { E.msg.style.display = d; return Math.min(0, avail - E.flow.offsetHeight); };
      if (dk < 1) y0 = up('none');
      flowY = dk > 0 ? y0 + (up('') - y0) * dk : y0;
      E.flow.style.transform = 'translateY(' + flowY + 'px)';
    }

    function set(patch) {
      if (patch) for (var k in patch) state[k] = patch[k];
      paintLines(); paintChat();
      return api;
    }
    function seek(t) {
      return set({ typed: clamp(t / 2.6, 0, 1), sent: clamp((t - 3) / .5, 0, 1), step: clamp((t - 3.8) / 1.2, 0, 3),
        diff: clamp((t - 6.2) / 4, 0, 1), done: t > 11.5, keep: false });
    }
    function rect(key) {
      var m;
      if (key === 'composer') return relRect(E.composer);
      if (key === 'chat') return relRect(E.chat);
      if (key === 'panel') return relRect(E.panel);
      if (key === 'user') return relRect(E.user);
      if (key === 'msg') return relRect(E.msg);
      if (key === 'diff') return relRect(E.code);
      if (key === 'file') return relRect(root.querySelector('.grokbuild-file'));
      if (key === 'caret') { var c = E.input.querySelector('.grokbuild-caret'), q = relRect(c); return { x: q.x, y: q.y, w: 2, h: q.h }; }
      if ((m = /^rm:(\w+)$/.exec(key))) { var rn = lineEls[m[1]] && lineEls[m[1]].querySelector('.grokbuild-ln.rm .s'); return rn ? relRect(rn) : null; }
      if ((m = /^kw:(\w+)$/.exec(key))) { var kn = E.code.querySelector('.grokbuild-ln:not(.rm) .kw[data-w="' + m[1] + '"]'); return kn ? relRect(kn) : null; }
      if ((m = /^line:(\w+)$/.exec(key))) {
        var b = lineEls[m[1]]; if (!b) return null;
        var r = relRect(b), pr = relRect(E.panel); r.x = pr.x; r.w = pr.w; return r;
      }
      if ((m = /^step:(\d+)$/.exec(key))) {
        var node = E.rows.children[+m[1]]; if (!node || node.className.indexOf('hide') >= 0) return null;
        return relRect(node);
      }
      return null;
    }
    var api = { width: W, height: H, root: root, state: state, set: set, seek: seek, rect: rect };
    set({});
    return api;
  }
  window.UI = window.UI || {};
  window.UI.grokbuild = { mount: mount, width: W, height: H };
})();
