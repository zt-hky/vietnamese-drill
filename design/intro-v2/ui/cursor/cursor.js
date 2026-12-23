/* UI.cursor: Cursor 3.36 classic editor + agent side panel, shipped "Cursor Dark" theme. 1600x1000 CSS px.
   API: UI.cursor.mount(el, opts) -> {width,height,set(state),seek(t),rect(key)}
   state: typed 0..1 (composer), sent (bool|0..1), step 0..3 (float, tool rows), diff 0..1 (five lines change in turn),
          keep (bool, accept the diff), done (bool, final message)
   rect keys: editor, line:<buildFailed|sessionExpired|retrying|mergeConflict|deployed>, composer, caret, step:<0..2>, diffbar, user, agent, msg */
(function () {
  var W = 1600, H = 1000;
  var CONTENT={"project":"app","title":"Dịch thông báo sang tiếng Việt","prompt":"Dịch các thông báo trong src/messages.ts sang tiếng Việt cho dev trong team.","keys":[{"key":"buildFailed","before":"Build failed. Check the logs.","after":"Không build được. Xem log để biết chi tiết."},{"key":"sessionExpired","before":"Your session has expired. Please log in again.","after":"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."},{"key":"retrying","before":"Failed to fetch. Retrying in 5 seconds...","after":"Không tải được dữ liệu. Thử lại sau 5 giây…"},{"key":"mergeConflict","before":"Merge conflict in 3 files. Resolve them before you push.","after":"Có xung đột merge ở 3 tệp. Xử lý xong rồi hãy push."},{"key":"deployed","before":"Your deployment has been completed successfully!","after":"Đã triển khai xong."}],"msgHTML":"<p>Mình đã dịch xong 5 thông báo trong <code>src/messages.ts</code>, chỉ đổi giá trị, giữ nguyên các key:</p><ul><li><b>Từ tiếng Anh:</b> \"build\", \"log\", \"merge\" và \"push\" để nguyên vì dev quen dùng như vậy, đúng theo bảng thuật ngữ dev. \"Deployment\" dịch là \"triển khai\".</li><li><b>Thông báo thành công:</b> bỏ \"successfully\" và dấu \"!\" để câu gọn và tự nhiên hơn.</li></ul>"};
  var CI = { files: 60144, search: 60013, 'source-control': 60008, 'debug-alt': 60305, extensions: 60134, 'layout-sidebar-left': 60403, 'layout-panel': 60402,
    'layout-sidebar-right': 60404, 'chevron-right': 60086, 'chevron-down': 60084, account: 60313, 'settings-gear': 60241, bell: 60066, error: 60039,
    warning: 60012, 'git-branch': 60008, sync: 60023, check: 60082, close: 60022, add: 60000, 'arrow-up': 60065, ellipsis: 60028, history: 60034,
    attach: 60468, image: 60502, 'at-sign': 60501, infinity: 60814, 'chevron-up': 60087 };
  function ci(n, st) { return '<i class="ci"' + (st ? ' style="' + st + '"' : '') + '>' + String.fromCodePoint(CI[n]) + '</i>'; }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function cp(s) { return Array.from(s); }

  var KEYS = CONTENT.keys;                    // [{key, before, after}]
  var STEPS = [
    { run: 'Reading', done: 'Read', obj: 'SKILL.md' },
    { run: 'Running', done: 'Ran', obj: 'vi_lookup in vietnamese-drill' },
    { run: 'Running', done: 'Ran', obj: 'vi_check in vietnamese-drill' }
  ];

  function strHTML(s, hl, cls) {
    var q = '<span class="s">"' + (hl ? '<span class="' + cls + '">' + esc(s) + '</span>' : esc(s)) + '"</span>';
    return q;
  }
  function lineHTML(k, text, hl, cls) {
    return '<span class="p">  </span><span class="o">' + k + '</span><span class="p">: </span>' + strHTML(text, hl, cls) + '<span class="p">,</span>';
  }

  function mount(el, opts) {
    opts = opts || {};
    var root = document.createElement('div');
    root.className = 'cursor-root';
    root.innerHTML =
      '<div class="cursor-title"><div class="cursor-lights"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>' +
        '<div class="ttl">messages.ts \u2014 ' + esc(CONTENT.project) + '</div>' +
        '<div class="tgl">' + ci('layout-sidebar-left') + ci('layout-panel') + ci('layout-sidebar-right') + '</div></div>' +
      '<div class="cursor-act"><div class="it on">' + ci('files') + '</div><div class="it">' + ci('search') + '</div><div class="it">' + ci('source-control') + '</div><div class="it">' + ci('debug-alt') + '</div><div class="it">' + ci('extensions') + '</div>' +
        '<div class="bot"><div class="it">' + ci('account') + '</div><div class="it">' + ci('settings-gear') + '</div></div></div>' +
      '<div class="cursor-side"><div class="hd"><span>Explorer</span><span class="sp"></span>' + ci('ellipsis') + '</div>' +
        '<div class="sec">' + ci('chevron-down') + '<span>' + esc(CONTENT.project) + '</span></div>' +
        '<div class="cursor-tree">' +
          '<div class="r" style="padding-left:6px">' + ci('chevron-down') + '<span>src</span></div>' +
          '<div class="r sel" style="padding-left:28px"><span class="sicon" style="color:#519aba">' + '\ue099' + '</span><span>messages.ts</span></div>' +
          '<div class="r" style="padding-left:12px"><span class="sicon" style="color:#cbcb41">\ue055</span><span>package.json</span></div>' +
          '<div class="r" style="padding-left:12px"><span class="sicon" style="color:#519aba">\ue097</span><span>tsconfig.json</span></div>' +
        '</div></div>' +
      '<div class="cursor-edgrp">' +
        '<div class="cursor-tabs"><div class="cursor-tab"><span class="sicon">\ue099</span><span>messages.ts</span><span class="x">' + ci('close') + '</span></div></div>' +
        '<div class="cursor-crumbs"><span>src</span>' + ci('chevron-right') + '<b>messages.ts</b>' + ci('chevron-right') + '<span>messages</span></div>' +
        '<div class="cursor-code"></div>' +
        '<div class="cursor-diffbar"><span class="cnt">' + ci('chevron-up') + ci('chevron-down') + '<span class="n"></span></span><span class="sp"></span><span class="b u">Undo All</span><span class="b k">Keep All</span></div>' +
      '</div>' +
      '<div class="cursor-agent"><div class="hd"><span class="t">' + esc(CONTENT.title) + '</span>' + ci('add') + ci('history') + ci('ellipsis') + '</div>' +
        '<div class="cursor-chat"><div class="cursor-flow">' +
          '<div class="cursor-user"></div>' +
          '<div class="cursor-rows"></div>' +
          '<div class="cursor-msg"></div>' +
        '</div></div>' +
        '<div class="cursor-composer"><div class="cursor-input"></div>' +
          '<div class="cursor-ctools"><span class="pill">' + ci('infinity') + 'Agent' + ci('chevron-down') + '</span><span class="pill">' + esc(opts.model || 'Opus 5.5') + ci('chevron-down') + '</span><span class="sp"></span>' +
          '<span class="ic">' + ci('at-sign') + '</span><span class="ic">' + ci('image') + '</span><span class="cursor-send">' + ci('arrow-up') + '</span></div></div>' +
      '</div>' +
      '<div class="cursor-status"><span>' + ci('git-branch') + 'main</span><span>' + ci('sync') + '</span><span>' + ci('error') + '0 ' + ci('warning') + '0</span><span class="sp"></span>' +
        '<span>Ln 7, Col 3</span><span>Spaces: 2</span><span>UTF-8</span><span>LF</span><span>{ } TypeScript</span><span>' + ci('bell') + '</span></div>';
    el.appendChild(root);

    var $ = function (s) { return root.querySelector(s); };
    var E = { code: $('.cursor-code'), edgrp: $('.cursor-edgrp'), diffbar: $('.cursor-diffbar'), chat: $('.cursor-chat'), flow: $('.cursor-flow'),
      user: $('.cursor-user'), rows: $('.cursor-rows'), msg: $('.cursor-msg'), composer: $('.cursor-composer'), input: $('.cursor-input'),
      send: $('.cursor-send'), agent: $('.cursor-agent'), n: $('.cursor-diffbar .n') };
    E.user.textContent = CONTENT.prompt;
    E.msg.innerHTML = CONTENT.msgHTML;
    var promptCp = cp(CONTENT.prompt);
    var state = { typed: 0, sent: 0, step: 0, diff: 0, keep: false, done: false };
    var lineEls = {};

    function build() {
      var h = '';
      var no = 1;
      h += '<div class="cursor-ln" data-k="_open"><span class="no">1</span><span class="tx"><span class="k st">export</span> <span class="k st">const</span> <span class="v">messages</span> <span class="o">=</span> <span class="p">{</span></span></div>';
      KEYS.forEach(function (k, i) { h += '<div class="cursor-blk" data-k="' + k.key + '"></div>'; });
      h += '<div class="cursor-ln" data-k="_close"><span class="no">7</span><span class="tx"><span class="p">};</span></span></div>';
      E.code.innerHTML = h;
      KEYS.forEach(function (k) { lineEls[k.key] = E.code.querySelector('[data-k="' + k.key + '"]'); });
    }
    build();

    function paintLines() {
      var s = state, p = s.keep ? 5 : clamp(s.diff, 0, 1) * 5, shown = 0, completed = 0;
      KEYS.forEach(function (k, i) {
        var f = s.keep ? 1 : clamp(p - i, 0, 1), n = i + 2, html;
        var blk = lineEls[k.key];
        if (s.keep) {
          html = '<div class="cursor-ln"><span class="no">' + n + '</span><span class="tx">' + lineHTML(k.key, k.after) + '</span></div>';
        } else if (f <= 0) {
          html = '<div class="cursor-ln"><span class="no">' + n + '</span><span class="tx">' + lineHTML(k.key, k.before) + '</span></div>';
        } else {
          var ac = cp(k.after), m = f >= 1 ? ac.length : Math.round(f * ac.length);
          var a = ac.slice(0, m).join('');
          html = '<div class="cursor-ln rm"><span class="no">' + n + '</span><span class="tx">' + lineHTML(k.key, k.before, true, 'hl-r') + '</span></div>' +
            '<div class="cursor-ln add"><span class="no">' + n + '</span><span class="tx">' + lineHTML(k.key, a, true, 'hl-a') +
            (f >= 1 ? '<span class="cursor-hunk"><span class="u">Undo</span><span class="kp">Keep</span></span>' : '') + '</span></div>';
          shown++; if (f >= 1) completed++;
        }
        blk.innerHTML = html;
      });
      E.diffbar.style.display = (!s.keep && s.diff > 0) ? '' : 'none';
      E.n.textContent = '5 edits';
      E.n.textContent = (Math.min(5, Math.floor(p) + (p % 1 > 0 ? 1 : 0))) + ' of 5';
      // line numbers: removed rows share the number of the new row
      var cnt = 2;
      var lns = E.code.querySelectorAll('.cursor-ln');
      var num = 0;
      for (var i = 0; i < lns.length; i++) {
        var l = lns[i], nn = l.querySelector('.no');
        if (l.classList.contains('rm')) continue;
        num++; nn.textContent = String(num);
      }
      var rmn = E.code.querySelectorAll('.cursor-ln.rm');
      for (var j = 0; j < rmn.length; j++) rmn[j].querySelector('.no').textContent = '';
    }

    function relRect(node) {
      var a = node.getBoundingClientRect(), r = root.getBoundingClientRect(), k = r.width / W || 1;
      return { x: (a.left - r.left) / k, y: (a.top - r.top) / k, w: a.width / k, h: a.height / k };
    }

    function paintChat() {
      var s = state, sent = s.sent === true ? 1 : (+s.sent || 0);
      var n = Math.round(clamp(s.typed, 0, 1) * promptCp.length);
      if (sent >= 1) {
        E.input.innerHTML = '<span class="ph">Send follow-up</span>';
        E.send.className = 'cursor-send';
      } else if (n > 0) {
        E.input.innerHTML = esc(promptCp.slice(0, n).join('')) + '<span class="cursor-caret"></span>';
        E.send.className = 'cursor-send on';
      } else {
        E.input.innerHTML = '<span class="cursor-caret"></span><span class="ph" style="margin-left:-1px">Plan, search, build anything</span>';
        E.send.className = 'cursor-send';
      }
      E.user.style.display = sent > 0 ? '' : 'none';
      E.rows.style.display = sent > 0 ? '' : 'none';
      E.user.style.opacity = String(clamp(sent * 2, 0, 1));
      // rows
      var h = '';
      if (s.step > 0) h += '<div class="cursor-row"><span class="vb">Thought</span><span class="ob">4s</span></div>';
      var card = '<div class="cursor-card' + (s.diff > 0 ? '' : ' hide') + '"><span class="sicon">\ue099</span><span>messages.ts</span><span class="a">+5</span><span class="d">-5</span></div>';
      STEPS.forEach(function (st, i) {
        var q = s.step - i;
        if (q > 0) {
          var dn = q >= 1;
          h += '<div class="cursor-row"><span class="vb' + (dn ? '' : ' run') + '">' + (dn ? st.done : st.run) + '</span><span class="ob' + (dn ? '' : ' run') + '">' + st.obj + '</span></div>';
        } else h += '<div class="cursor-row hide"></div>';
        if (i === 1) h += card;
      });
      E.rows.innerHTML = h;
      E.msg.style.display = s.done ? '' : 'none';
      // keep the tail visible
      E.flow.style.transform = 'translateY(0)';
      var avail = relRect(E.composer).y - relRect(E.chat).y - 10;
      var fh = relRect(E.flow).h;
      E.flow.style.transform = 'translateY(' + (fh > avail ? avail - fh : 0) + 'px)';
    }

    function set(patch) {
      if (patch) for (var k in patch) state[k] = patch[k];
      paintLines(); paintChat();
      return api;
    }
    function seek(t) {
      return set({ typed: clamp(t / 2.6, 0, 1), sent: clamp((t - 3) / .5, 0, 1), step: clamp((t - 3.8) / 1.2, 0, 3) > 0 ? clamp((t - 3.8) / 1.2, 0, 2) : 0,
        diff: clamp((t - 6.2) / 4, 0, 1), done: t > 11.5, keep: false });
    }

    function rect(key) {
      var m;
      if (key === 'editor') return relRect(E.edgrp);
      if (key === 'composer') return relRect(E.composer);
      if (key === 'agent') return relRect(E.agent);
      if (key === 'user') return relRect(E.user);
      if (key === 'msg') return relRect(E.msg);
      if (key === 'diffbar') return relRect(E.diffbar);
      if (key === 'caret') {
        var c = E.input.querySelector('.cursor-caret');
        var q = relRect(c); return { x: q.x, y: q.y, w: 2, h: q.h };
      }
      if ((m = /^line:(\w+)$/.exec(key))) {
        var b = lineEls[m[1]]; if (!b) return null;
        var r = relRect(b); var ln = b.children[0] ? relRect(b.children[0]) : r; r.x = relRect(E.edgrp).x; r.w = relRect(E.edgrp).w;
        return r;
      }
      if ((m = /^step:(\d+)$/.exec(key))) {
        var i = +m[1], rows = E.rows.querySelectorAll('.cursor-row:not(.hide)');
        // rows: optional Thought + visible step rows; step i = i-th step row
        var all = E.rows.children, idx = -1, cntS = -1;
        for (var j = 0; j < all.length; j++) { var cl = all[j].className; if (cl.indexOf('cursor-card') >= 0) continue; if (all[j].textContent === '' || all[j].children.length === 0 || all[j].querySelector('.vb').textContent === 'Thought') continue; cntS++; if (cntS === i) { idx = j; break; } }
        var node = all[idx]; if (idx < 0 || node.className.indexOf('hide') >= 0) return null;
        return relRect(node);
      }
      return null;
    }

    var api = { width: W, height: H, root: root, state: state, set: set, seek: seek, rect: rect };
    set({});
    return api;
  }

  window.UI = window.UI || {};
  window.UI.cursor = { mount: mount, width: W, height: H };
})();
