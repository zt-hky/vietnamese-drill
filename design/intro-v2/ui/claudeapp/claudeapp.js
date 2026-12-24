/* UI.claudeapp: the Claude desktop app (Code tab), light theme, macOS 27 frame, 1000x620 CSS px.
   Load ui/frame/frame.css + frame.js first.

   const w = UI.claudeapp.mount(el, { prompt, prompt2, title, url, pane: 590, items: [...] })
     w.width, w.height, w.root, w.browserEl (host for the web page: w.browserW x w.browserH CSS px)
   w.set(state): exact and order-free; keys left out fall back to the defaults below, never to the last call.
     view      "code" (home + session, default) | "plugins"
     open      0..1  home (Welcome, large composer) -> session (composer docks at the bottom)
     lines     height of the docked composer in lines of text, may be a fraction (default: as many as the text takes)
     typed     0..1  text in the composer: `prompt` while open < .5, `prompt2` afterwards (or `text`: explicit string)
     caret     0..1  caret opacity
     press     0..1  send button pressed;  running 0|1: send button is the black stop square
     pane      0..1  Browser pane slides in from the right, chat narrows
     items     { id: amount }  amount 0..1: reveals (height eases in); for type "text" also streams the words
     done      { id: 0|1 }     rows: running wording -> done wording;  add/del: { id: number } live counters
     time      seconds, only drives the three little working dots and the spinner
     plug      { page: "list"|"market"|"plugin", next: 0..1 slide to the following page, menu 0..1, hot: "market"|null, dialog 0..1, url: 0..1 typed,
                 will: 0..1, sync: 0|1, press: {add,sync,item,install}: 0..1, added: 0..1, toast: 0..1, scroll: px }
     cursor    [x, y, press 0..1] or null: the macOS pointer, in component px
   items: { id, type: "user", text } { id, type: "text", html } { id, type: "row", run: [verb, object], done: [verb, object], add, del, first, last }
          { id, type: "card", file, add, del, undo } { id, type: "work", label } { id, type: "gap" }
   w.rect(key) -> {x, y, w, h} in component px for the current state. Keys: composer, caret, send, chips, pane, page, url, tab, item:<id>, row:<id>, count:<id>,
          welcome, addBtn, menuMarket, dialog, field, syncBtn, marketItem, installBtn, toast, comp:<0..2>, title */
(function () {
  var UI = (window.UI = window.UI || {}), W = 1000, H = 620;
  var P = {
    side: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M9 4.5v15"/>', back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', fwd: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    pane: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M15 4.5v15"/>', list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    folder: '<path d="M3.5 7A2.5 2.5 0 0 1 6 4.5h3.2l2.3 2.6H18A2.5 2.5 0 0 1 20.500 9.600V17a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 17z"/>', laptop: '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M3 19h18"/>',
    globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.600 2.400 3.800 5.200 3.800 8.500s-1.200 6.100-3.800 8.500c-2.600-2.400-3.800-5.200-3.800-8.500S9.400 5.900 12 3.500z"/>', reload: '<path d="M19.500 5v5h-5"/><path d="M19 10a7.500 7.500 0 1 0 .5 4"/>',
    more: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="2.400"/>', grow: '<path d="M14 4h6v6M20 4l-6.500 6.500M10 20H4v-6M4 20l6.500-6.500"/>', search: '<circle cx="11" cy="11" r="6.500"/><path d="m20 20-4.300-4.300"/>',
    plug: '<path d="M14.500 3.500 11 7M20.500 9.500 17 13M8.500 8.500l7 7-1.700 1.700a4.950 4.950 0 0 1-7-7zM6.700 17.300 3.500 20.500"/>', upload: '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M4 19.500h16"/>', pen: '<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z"/>', chat: '<path d="M4 20l1.300-3.900A8 8 0 1 1 8.300 19z"/>',
    info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>', check: '<path d="m5 12.500 4.500 4.500L19 7"/>', blocks: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500" transform="rotate(12 17 7)"/>',
    scroll: '<path d="M7 4h10v13a3 3 0 0 0 3 3H9a3 3 0 0 1-3-3V6a2 2 0 0 0-3 0v2h3M10 8.500h4M10 12.500h4"/>', bot: '<rect x="4.500" y="8" width="15" height="11" rx="3.500"/><path d="M12 8V4.500M9.500 13v1.500M14.500 13v1.500"/>', code: '<path d="m8.500 7-5 5 5 5M15.500 7l5 5-5 5"/>'
  };
  function ic(n, a) { return '<svg class="cld-i" viewBox="0 0 24 24"' + (a || '') + '>' + P[n] + '</svg>'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(k) { k = cl(k); return k * k * (3 - 2 * k); }
  function el(cls, html, parent) { var e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
  var CRIT = '<svg class="cld-critter" viewBox="0 0 70 47" shape-rendering="crispEdges"><path fill="#d97757" d="M12 0h47v12h11v11H59v24h-6V35h-6v12h-6V35H29v12h-6V35h-6v12h-6V23H0V12h12z"/><path fill="#141413" d="M18 6h6v6h-6zM47 6h6v6h-6z"/></svg>';

  UI.claudeapp = { mount: function (host, opts) {
    opts = Object.assign({ title: 'Web đặt lịch khám', url: 'localhost:3000', pane: 590, prompt: '', prompt2: '', items: [], folder: 'phong-kham' }, opts || {});
    var root = el('claudeapp-root frame-mac', '', host); root.style.width = W + 'px'; root.style.height = H + 'px';
    var bar = el('cld-bar', UI.frame.lights() + '<div class="cld-nav">' + ic('side') + ic('back') + ic('fwd', ' style="color:#b5b3ab"') + '</div><div class="cld-title"></div>', root);
    var title = bar.querySelector('.cld-title');
    var line = el('cld-line', '', root);
    /* code view */
    var code = el('', '', root); code.style.cssText = 'position:absolute;inset:0;';
    var welcome = el('cld-welcome', 'Welcome', code);
    var critBox = el('', CRIT, code); critBox.style.cssText = 'position:absolute;left:0;top:0;';
    var chat = el('cld-chat', '', code), flow = el('cld-flow', '', chat);
    var comp = el('cld-composer', '<div class="t"><span></span><i class="cld-caret"></i></div><div class="ph"></div><span class="plus">' + ic('plus') + '</span><span class="send"><b></b>' + ic('up') + '<i class="stop"></i></span>', code);
    var ct = comp.querySelector('.t'), cts = ct.firstChild, caret = ct.lastChild, ph = comp.querySelector('.ph'), plus = comp.querySelector('.plus'), send = comp.querySelector('.send'), sendBg = send.querySelector('b'), sendI = send.querySelector('svg'), stop = send.querySelector('.stop');
    var chips = el('cld-chips', '<span>' + ic('folder') + esc(opts.folder) + '</span><span>' + ic('laptop') + 'Local</span><span class="sp"></span><span>Opus 5.5 <span class="m">Medium</span></span>', code);
    var pane = el('cld-pane', '<div class="cld-tabs"><div class="cld-tab">' + ic('globe') + 'Browser' + ic('x') + '</div><div class="r">' + ic('grow') + ic('pane') + '</div></div><div class="cld-url"><span>' + esc(opts.url) + '</span><span class="r">' + ic('reload') + ic('more') + '</span></div><div class="cld-page"></div>', code);
    pane.style.width = opts.pane + 'px';
    var page = pane.querySelector('.cld-page'); page.style.width = opts.pane + 'px'; page.style.height = (H - 92) + 'px';
    var items = opts.items.map(function (d) {
      var it = el('cld-it', '', flow), b = el('', '', it), R = { d: d, it: it, b: b };
      if (d.type === 'user') { b.className = 'cld-user'; b.innerHTML = '<p>' + esc(d.text) + '</p>'; }
      else if (d.type === 'text') {
        b.className = 'cld-text'; b.innerHTML = d.html || '<p>' + esc(d.text) + '</p>'; R.words = [];
        (function walk(n) { Array.prototype.slice.call(n.childNodes).forEach(function (c) {
          if (c.nodeType !== 3) return walk(c);
          var f = document.createDocumentFragment();
          c.data.split(/(\s+)/).forEach(function (s) { if (!s) return; if (/^\s+$/.test(s)) return f.appendChild(document.createTextNode(s)); var i = document.createElement('i'); i.textContent = s; R.words.push(i); f.appendChild(i); });
          n.replaceChild(f, c);
        }); })(b);
      } else if (d.type === 'row') {
        b.className = 'cld-row' + (d.first ? ' first' : '') + (d.last ? ' last' : '');
        b.innerHTML = '<p><span class="v"></span><span class="o"></span>' + (d.add != null ? '<span class="a"></span><span class="d"></span>' : '') + '<span class="c">' + ic('right') + '</span></p>';
      } else if (d.type === 'card') { b.className = 'cld-card'; b.innerHTML = '<p>' + ic('code') + '<span>' + esc(d.file) + '</span><span class="a"></span><span class="d"></span>' + (d.undo === false ? '' : '<span class="u">Undo</span>') + '</p>'; }
      else if (d.type === 'work') { b.className = 'cld-work'; b.innerHTML = '<p><span class="cld-dots"><i></i><i></i><i></i></span><span>' + esc(d.label || 'Working') + '</span></p>'; }
      else b.className = 'cld-gap';
      return R;
    });
    /* plugins view */
    var plug = el('cld-plug', '', root);
    var logo = '<span class="cld-logo">' + ic('plug') + '</span>';
    var s1 = document.createElement('section'), s2 = document.createElement('section'), s3 = document.createElement('section');
    s1.innerHTML = '<div style="height:34px"></div><div class="cld-h">Plugins</div><div class="cld-tools"><div class="cld-search">' + ic('search') + 'Search</div><div class="cld-seg"><span class="on">All</span><span>Connectors</span><span>Skills</span></div><div class="cld-btn" data-k="addBtn">Add ' + ic('down') + '</div></div><div class="cld-empty">' + ic('plug') + 'No plugins yet</div>';
    s2.innerHTML = '<div style="height:34px"></div><div class="cld-h">Plugins</div><div class="cld-sub">vietnamese-drill <small>On this computer</small></div><div class="cld-item" data-k="marketItem">' + logo + '<div><b>Vietnamese drill</b><p>One Vietnamese skill: UI/UX copy with surface/length limits, 70 document formats in 5 sizes…</p><p>By zt-hky</p></div></div>';
    s3.innerHTML = '<div style="height:16px"></div><div class="cld-ph">' + logo + '<div><b>Vietnamese drill</b><p>On this computer · by zt-hky</p></div><div class="slot"><div class="cld-btn" data-k="installBtn">Add</div><div class="cld-btn ok">' + ic('check') + 'Added</div></div></div><div class="cld-tab2"><span class="on">Overview</span><span>Files</span></div>' +
      [['Local MCP servers', 'blocks', 'vietnamese-drill', 'Runs on your computer'], ['Skills', 'scroll', 'vietnamese', 'Vietnamese (tiếng Việt): write, translate or review UI strings, errors, notifications'], ['Agents', 'bot', 'vietnamese-reviewer', 'Translate, review or rewrite ONE bounded batch of Vietnamese software strings']].map(function (r, i) { return '<div class="cld-comp" data-k="comp:' + i + '"><span>' + r[0] + '</span><div>' + ic(r[1]) + r[2] + '<em>' + r[3] + '</em>' + ic('right') + '</div></div>'; }).join('');
    plug.appendChild(s1); plug.appendChild(s2); plug.appendChild(s3);
    var slots = s3.querySelectorAll('.slot .cld-btn'), comps = s3.querySelectorAll('.cld-comp');
    var menu = el('cld-menu', '<div>' + ic('upload') + 'Upload plugin</div><hr><div>' + ic('pen') + 'Create a plugin</div><div>' + ic('chat') + 'Create with Claude</div><hr><div data-k="menuMarket">' + ic('globe') + 'Add marketplace</div>', plug);
    var scrim = el('cld-scrim', '', root);
    var dialog = el('cld-dialog', '<h4>Add marketplace</h4><span class="x">' + ic('x') + '</span><div class="cld-note">' + ic('info') + '<span>Only add marketplaces you trust, because Anthropic doesn’t control their plugins and their owners can change them later.</span></div><label>URL</label><div class="cld-field" data-k="field"><span></span><i class="cld-caret"></i></div><div class="cld-hint will">Will add <code>https://github.com/zt-hky/vietnamese-drill</code></div><div class="cld-acts"><span class="cld-btn alt">Cancel</span><span class="cld-btn" data-k="syncBtn"><i class="cld-spin"></i>Sync</span></div>', root);
    var field = dialog.querySelector('.cld-field span'), will = dialog.querySelector('.will'), spin = dialog.querySelector('.cld-spin'), fcaret = dialog.querySelector('.cld-caret');
    var toast = el('cld-toast', '<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#0a8a2c"/><path d="m7 12.500 3.300 3.300L17 9" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>Vietnamese drill is added and ready to use.', root);
    var cur = el('cld-cursor', '<svg width="26" height="34" viewBox="0 0 26 34"><path d="M3 2.500v23.300l5.600-5.100 3.700 8.900 4.300-1.800-3.700-8.700h7.700z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>', root);
    var K = {}; [].forEach.call(root.querySelectorAll('[data-k]'), function (e) { K[e.dataset.k] = e; });
    var F = { ty: 0, chatX: 0 };
    function show(e, k) { e.style.opacity = k; e.style.visibility = k > .001 ? 'inherit' : 'hidden'; }
    function chars(s, k) { var a = Array.from(s); return a.slice(0, Math.round(a.length * cl(k))).join(''); }

    function set(s) {
      s = s || {};
      var plugins = s.view === 'plugins', o = ease(s.open || 0), pn = s.pane || 0, pw = opts.pane * pn;
      code.style.visibility = plugins ? 'hidden' : 'inherit'; plug.style.visibility = plugins ? 'inherit' : 'hidden';
      show(cur, s.cursor ? 1 : 0); if (s.cursor) cur.style.transform = 'translate(' + s.cursor[0] + 'px,' + s.cursor[1] + 'px) scale(' + (1 - .14 * (s.cursor[2] || 0)) + ')';
      title.textContent = plugins ? '' : opts.title; title.style.opacity = o; title.style.width = Math.max(0, W - pw - 236) + 'px'; line.style.opacity = plugins ? 0 : o;
      if (!plugins) {
        /* one composer, two homes */
        var second = (s.open || 0) >= .5, txt = s.text != null ? s.text : chars(second ? opts.prompt2 : opts.prompt, s.typed || 0);
        var cw = W - pw, colW = Math.min(cw - 36, 640), hx = 130, hw = 740, bx = (cw - colW) / 2;
        cts.textContent = txt; var fs = mix(23, 18, o), lh = mix(33, 26, o);
        ct.style.fontSize = ph.style.fontSize = fs + 'px'; ct.style.lineHeight = ph.style.lineHeight = lh + 'px';
        var x = mix(hx, bx, o), w = mix(hw, colW, o), tx = mix(22, 50, o), tw = w - tx - mix(22, 56, o);
        ct.style.width = tw + 'px';
        var lines = Math.max(1, Math.round(ct.offsetHeight / lh)), hh = 20 + Math.max(2, lines) * 33 + 54, ch = 26 * Math.max(1, s.lines || (second ? lines : 1)) + 32;
        var h = mix(hh, ch, o), y = mix(262, H - 48 - ch, o), ty = mix(20, 15, o);
        comp.style.left = x + 'px'; comp.style.top = y + 'px'; comp.style.width = w + 'px'; comp.style.height = h + 'px';
        ct.style.left = ph.style.left = tx + 'px'; ct.style.top = ph.style.top = ty + 'px';
        ph.textContent = second ? 'Type / for commands' : 'Describe something to build, change, or fix'; ph.style.opacity = txt ? 0 : (second ? cl((o - .75) * 4) : cl(1 - o * 4));
        ct.style.opacity = second ? cl((o - .75) * 4) : cl(1 - o * 5);
        caret.style.opacity = s.caret == null ? 1 : s.caret; caret.style.width = mix(2.2, 2, o) + 'px';
        plus.style.left = mix(20, 17, o) + 'px'; plus.style.top = (h - mix(38, 39, o)) + 'px';
        send.style.left = (w - mix(48, 45, o)) + 'px'; send.style.top = (h - mix(48, 46, o)) + 'px'; send.style.transform = 'scale(' + (1 - .1 * (s.press || 0)) + ')';
        var on = txt && !s.running ? 1 : 0; sendBg.style.opacity = on; sendI.style.color = on ? '#fff' : '#8a8880'; sendI.style.opacity = s.running ? 0 : 1; stop.style.opacity = s.running ? 1 : 0;
        chips.style.left = (x + mix(16, 14, o)) + 'px'; chips.style.width = (w - mix(32, 28, o)) + 'px'; chips.style.top = (y + h + 13) + 'px';
        welcome.style.top = (184 - 46 * o) + 'px'; show(welcome, cl(1 - o * 2.6));
        critBox.style.transform = 'translate(' + (x + w - 108) + 'px,' + (y - 35 + 30 * cl(o * 2)) + 'px)'; show(critBox, cl(1 - o * 3));
        pane.style.left = (W - pw) + 'px'; pane.style.visibility = pn > .001 ? 'inherit' : 'hidden';
        /* transcript */
        F.chatX = bx; chat.style.left = bx + 'px'; chat.style.width = colW + 'px'; chat.style.height = (y - 53) + 'px'; chat.style.opacity = cl(o * 2 - 1);
        var tot = 14, amt = s.items || {}, dn = s.done || {}, ad = s.add || {}, de = s.del || {};
        flow.style.paddingTop = '14px';
        items.forEach(function (R) {
          var d = R.d, a = cl(amt[d.id] || 0), k = ease(d.type === 'text' ? a * 6 : a);
          if (d.type === 'row') { var q = dn[d.id] ? d.done : d.run, v = R.b.querySelector('.v'), ob = R.b.querySelector('.o'); if (v.textContent !== q[0]) v.textContent = q[0]; if (ob.textContent !== q[1]) ob.textContent = q[1]; v.style.color = dn[d.id] ? '' : '#c6613f'; }
          if (d.add != null) { var n = Math.round(ad[d.id] == null ? d.add : ad[d.id]), m = Math.round(de[d.id] == null ? d.del || 0 : de[d.id]); R.b.querySelector('.a').textContent = n ? '+' + n : ''; R.b.querySelector('.d').textContent = m ? '\u2212' + m : ''; }
          var h2 = R.b.offsetHeight;
          if (R.words) { var N = R.words.length, z = a * (N + 6), last = 0; R.words.forEach(function (i, j) { var p = cl((z - j) / 6); i.style.opacity = p; if (p > 0) last = Math.max(last, i.offsetTop + i.offsetHeight); }); }
          R.it.style.height = h2 * k + 'px'; R.b.style.opacity = d.type === 'text' ? 1 : cl(k * 1.6 - .6); R.it.style.visibility = a > 0 ? 'inherit' : 'hidden';
          if (d.type === 'work') [].forEach.call(R.b.querySelectorAll('.cld-dots i'), function (i, j) { i.style.opacity = .35 + .65 * Math.pow(.5 + .5 * Math.sin((s.time || 0) * 6 - j * 1.1), 2); });
          tot += h2 * k;
        });
        F.ty = Math.min(0, y - 53 - 14 - tot); if (s.scroll != null) F.ty = -s.scroll;
        flow.style.transform = 'translateY(' + F.ty + 'px)';
      } else { cts.textContent = ''; }
      var g = plugins ? s.plug || {} : {}, idx = { list: 0, market: 1, plugin: 2 }[g.page || 'list'] + (g.next || 0), pr = g.press || {};
      [s1, s2, s3].forEach(function (e, i) { var q = i - idx; e.style.transform = 'translate(' + q * 460 + 'px,' + (i === 2 ? -(g.scroll || 0) : 0) + 'px)'; show(e, plugins ? cl(1 - Math.abs(q) * 2.1) : 0); });
      var mk = g.menu || 0; show(menu, cl(mk * 1.5)); menu.style.transform = 'scale(' + mix(.9, 1, mk) + ')'; K.menuMarket.style.background = g.hot === 'market' ? '#f0eee8' : '';
      var dk = g.dialog || 0; show(scrim, dk); show(dialog, cl(dk * 1.5)); dialog.style.transform = 'translateY(' + mix(26, 0, dk) + 'px) scale(' + mix(.96, 1, dk) + ')';
      field.textContent = chars('zt-hky/vietnamese-drill', g.url || 0); fcaret.style.opacity = g.sync ? 0 : 1; will.style.opacity = g.will || 0;
      spin.style.display = g.sync ? 'block' : 'none'; spin.style.transform = 'rotate(' + (s.time || 0) * 400 + 'deg)';
      K.addBtn.style.transform = 'scale(' + (1 - .06 * (pr.add || 0)) + ')'; K.syncBtn.style.transform = 'scale(' + (1 - .06 * (pr.sync || 0)) + ')'; K.marketItem.style.transform = 'scale(' + (1 - .02 * (pr.item || 0)) + ')'; K.marketItem.style.background = pr.item ? '#f8f7f4' : '#fff'; K.installBtn.style.transform = 'scale(' + (1 - .06 * (pr.install || 0)) + ')';
      var ak = g.added || 0; show(slots[0], cl(1 - ak * 2)); show(slots[1], cl(ak * 2 - 1)); [].forEach.call(comps, function (c, i) { var q = ease(ak * 2 - i * .4 - .2); c.style.opacity = q; c.style.transform = 'translateY(' + (1 - q) * 16 + 'px)'; });
      var tk = g.toast || 0; show(toast, cl(tk * 2)); toast.style.transform = 'translateX(' + (1 - tk) * 60 + 'px)';
    }
    function box(e) { var x = 0, y = 0, n = e; while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; if (n === flow) y += F.ty; n = n.offsetParent; } return { x: x, y: y, w: e.offsetWidth, h: e.offsetHeight }; }
    function rect(k) {
      var m = k.split(':');
      if (K[k]) return box(K[k]);
      if (m[0] === 'item' || m[0] === 'row') return box(items.filter(function (R) { return R.d.id === m[1]; })[0].b.firstElementChild);
      if (m[0] === 'count') return box(items.filter(function (R) { return R.d.id === m[1]; })[0].b.querySelector('.a'));
      return box({ composer: comp, caret: caret, send: send, chips: chips, pane: pane, page: page, url: pane.querySelector('.cld-url'), tab: pane.querySelector('.cld-tab'), welcome: welcome, dialog: dialog, toast: toast, title: title }[k]);
    }
    set({});
    return { width: W, height: H, root: root, browserEl: page, browserW: opts.pane, browserH: H - 92, set: set, rect: rect, ready: document.fonts.ready };
  } };
})();
