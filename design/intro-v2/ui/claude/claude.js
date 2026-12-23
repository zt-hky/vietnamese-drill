/* UI.claude: replays recorded terminal sessions (real tmux captures, raw ANSI rows) as DOM text rows
   inside a macOS-style window. Plain script, defines window.UI.claude. Data: data/<session>.js (UI.claudeData). */
(function () {
  'use strict';
  var UI = (window.UI = window.UI || {});
  var CW = 9, LH = 20, PADX = 10, PADT = 8, PADB = 8, BAR = 28;
  var DEF_FG = [236, 236, 236], DEF_BG = [30, 30, 30];

  /* ---------- ANSI -> cells ---------- */
  var BASIC = [[0,0,0],[153,0,1],[0,166,0],[153,153,0],[0,0,178],[178,0,178],[0,165,178],[191,191,191],
               [102,102,102],[230,0,0],[0,217,0],[230,230,0],[0,0,255],[230,0,230],[0,230,230],[230,230,230]];
  function c256(n) {
    if (n < 16) return BASIC[n];
    if (n < 232) { n -= 16; var v = [0,95,135,175,215,255]; return [v[(n / 36) | 0], v[((n / 6) | 0) % 6], v[n % 6]]; }
    var g = 8 + (n - 232) * 10; return [g, g, g];
  }
  function blend(a, b, t) { return [Math.round(a[0]*t+b[0]*(1-t)), Math.round(a[1]*t+b[1]*(1-t)), Math.round(a[2]*t+b[2]*(1-t))]; }
  var SGR = /\x1b\[([0-9;:]*)m|([\s\S])/gu;
  var parseCache = {};
  /* returns array of cells {c:char, fg:[r,g,b]|null, bg:[r,g,b]|null, b,i,u,s,r} where fg/bg are the *effective* colours
     (reverse and dim already applied); r marks reverse-video cells. */
  function parseRow(raw) {
    if (parseCache[raw]) return parseCache[raw];
    var fg = null, bg = null, bold = 0, dim = 0, it = 0, ul = 0, rev = 0, st = 0, cells = [], m;
    SGR.lastIndex = 0;
    while ((m = SGR.exec(raw))) {
      if (m[2] === undefined) {
        var ps = m[1] === '' ? ['0'] : m[1].split(/[;:]/), k = 0;
        while (k < ps.length) {
          var p = +ps[k];
          if (p === 0) { fg = bg = null; bold = dim = it = ul = rev = st = 0; }
          else if (p === 1) bold = 1; else if (p === 2) dim = 1; else if (p === 3) it = 1; else if (p === 4) ul = 1;
          else if (p === 7) rev = 1; else if (p === 9) st = 1;
          else if (p === 22) bold = dim = 0; else if (p === 23) it = 0; else if (p === 24) ul = 0; else if (p === 27) rev = 0; else if (p === 29) st = 0;
          else if (p >= 30 && p <= 37) fg = BASIC[p - 30]; else if (p === 39) fg = null;
          else if (p >= 40 && p <= 47) bg = BASIC[p - 40]; else if (p === 49) bg = null;
          else if (p >= 90 && p <= 97) fg = BASIC[p - 90 + 8]; else if (p >= 100 && p <= 107) bg = BASIC[p - 100 + 8];
          else if (p === 38 || p === 48) {
            var col;
            if (+ps[k + 1] === 2) { col = [+ps[k + 2], +ps[k + 3], +ps[k + 4]]; k += 4; }
            else { col = c256(+ps[k + 2]); k += 2; }
            if (p === 38) fg = col; else bg = col;
          }
          k++;
        }
      } else {
        var f = fg, b = bg;
        if (rev) { var t = f; f = b || DEF_BG; b = t || DEF_FG; }
        if (dim) f = blend(f || DEF_FG, b || DEF_BG, 0.6);
        cells.push({ c: m[2], fg: f, bg: b, b: bold, i: it, u: ul, s: st, r: rev });
      }
    }
    return (parseCache[raw] = cells);
  }

  /* ---------- procedurally drawn glyphs ---------- */
  var FALL = '⎿⏵◐◑◒◓✢✳✶✻✽⠀⠁⠂⠃⠄⠅⠆⠇⠈⠉⠊⠋⠌⠍⠎⠏⠐⠑⠒⠓⠔⠕⠖⠗⠘⠙⠚⠛⠜⠝⠞⠟⠠⠡⠢⠣⠤⠥⠦⠧⠨⠩⠪⠫⠬⠭⠮⠯⠰⠱⠲⠳⠴⠵⠶⠷⠸⠹⠺⠻⠼⠽⠾⠿';
  var BLOCK = { // rects as [x0,y0,x1,y1] fractions of the cell
    '▀':[[0,0,1,.5]],'▁':[[0,7/8,1,1]],'▂':[[0,6/8,1,1]],'▃':[[0,5/8,1,1]],'▄':[[0,.5,1,1]],'▅':[[0,3/8,1,1]],'▆':[[0,2/8,1,1]],'▇':[[0,1/8,1,1]],
    '█':[[0,0,1,1]],'▉':[[0,0,7/8,1]],'▊':[[0,0,6/8,1]],'▋':[[0,0,5/8,1]],'▌':[[0,0,.5,1]],'▍':[[0,0,3/8,1]],'▎':[[0,0,2/8,1]],'▏':[[0,0,1/8,1]],
    '▐':[[.5,0,1,1]],'▔':[[0,0,1,1/8]],'▕':[[7/8,0,1,1]],
    '▖':[[0,.5,.5,1]],'▗':[[.5,.5,1,1]],'▘':[[0,0,.5,.5]],'▝':[[.5,0,1,.5]],
    '▙':[[0,0,.5,.5],[0,.5,1,1]],'▚':[[0,0,.5,.5],[.5,.5,1,1]],'▛':[[0,0,1,.5],[0,.5,.5,1]],'▜':[[0,0,1,.5],[.5,.5,1,1]],'▞':[[.5,0,1,.5],[0,.5,.5,1]],'▟':[[.5,0,1,.5],[0,.5,1,1]]
  };
  var SHADE = { '░': .25, '▒': .5, '▓': .75 };
  // box drawing: [up,down,left,right] weights 0/1/2
  var BOX = {
    '─':[0,0,1,1],'━':[0,0,2,2],'│':[1,1,0,0],'┃':[2,2,0,0],
    '┌':[0,1,0,1],'┐':[0,1,1,0],'└':[1,0,0,1],'┘':[1,0,1,0],'╭':[0,1,0,1],'╮':[0,1,1,0],'╰':[1,0,0,1],'╯':[1,0,1,0],
    '┏':[0,2,0,2],'┓':[0,2,2,0],'┗':[2,0,0,2],'┛':[2,0,2,0],
    '├':[1,1,0,1],'┤':[1,1,1,0],'┬':[0,1,1,1],'┴':[1,0,1,1],'┼':[1,1,1,1],
    '┣':[2,2,0,2],'┫':[2,2,2,0],'┳':[0,2,2,2],'┻':[2,0,2,2],'╋':[2,2,2,2]
  };
  var DBL = { // double-line box characters as pixel rects [x,y,w,h]; c = cell centre
    '═': function () { var yt = LH / 2 - 2, yb = LH / 2 + 1; return [[0, yt, CW, 1], [0, yb, CW, 1]]; },
    '║': function () { var xl = CW / 2 - 2, xr = CW / 2 + 1; return [[xl, 0, 1, LH], [xr, 0, 1, LH]]; },
    '╔': function () { var xl = CW / 2 - 2, xr = CW / 2 + 1, yt = LH / 2 - 2, yb = LH / 2 + 1; return [[xl, yt, 1, LH - yt], [xl, yt, CW - xl, 1], [xr, yb, 1, LH - yb], [xr, yb, CW - xr, 1]]; },
    '╗': function () { var xl = CW / 2 - 2, xr = CW / 2 + 1, yt = LH / 2 - 2, yb = LH / 2 + 1; return [[xr, yt, 1, LH - yt], [0, yt, xr + 1, 1], [xl, yb, 1, LH - yb], [0, yb, xl + 1, 1]]; },
    '╚': function () { var xl = CW / 2 - 2, xr = CW / 2 + 1, yt = LH / 2 - 2, yb = LH / 2 + 1; return [[xl, 0, 1, yb + 1], [xl, yb, CW - xl, 1], [xr, 0, 1, yt + 1], [xr, yt, CW - xr, 1]]; },
    '╝': function () { var xl = CW / 2 - 2, xr = CW / 2 + 1, yt = LH / 2 - 2, yb = LH / 2 + 1; return [[xr, 0, 1, yb + 1], [0, yb, xr + 1, 1], [xl, 0, 1, yt + 1], [0, yt, xl + 1, 1]]; }
  };
  function rgb(c, a) { return a == null || a === 1 ? 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')' : 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function boxRects(w) { // rects in px
    var out = [], t = [0, 1, 2], u = w[0], d = w[1], l = w[2], r = w[3];
    var th = function (n) { return n === 2 ? 2 : 1; };
    var mx = CW / 2, my = LH / 2;
    var hv = Math.max(th(u), th(d)), hh = Math.max(th(l), th(r));
    var tv = Math.max(u ? th(u) : 0, d ? th(d) : 0, 1), thh = Math.max(l ? th(l) : 0, r ? th(r) : 0, 1);
    if (u) out.push([mx - th(u) / 2, 0, th(u), my + (l || r ? thh / 2 : 0)]);
    if (d) out.push([mx - th(d) / 2, my - (l || r ? thh / 2 : 0), th(d), LH - my + (l || r ? thh / 2 : 0)]);
    if (l) out.push([0, my - th(l) / 2, mx + (u || d ? tv / 2 : 0), th(l)]);
    if (r) out.push([mx - (u || d ? tv / 2 : 0), my - th(r) / 2, CW - mx + (u || d ? tv / 2 : 0), th(r)]);
    return out;
  }
  function paint(rects, col, bg, alpha) { // rects [x,y,w,h] px -> inline style
    var im = [], sz = [], ps = [];
    rects.forEach(function (q) {
      im.push('linear-gradient(' + rgb(col, alpha) + ',' + rgb(col, alpha) + ')');
      sz.push(q[2] + 'px ' + q[3] + 'px'); ps.push(q[0] + 'px ' + q[1] + 'px');
    });
    return 'background-image:' + im.join(',') + ';background-size:' + sz.join(',') + ';background-position:' + ps.join(',') +
      (bg ? ';background-color:' + rgb(bg) : '');
  }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function drawn(ch) { return BLOCK[ch] || SHADE[ch] != null || BOX[ch] || DBL[ch]; }
  function sameStyle(a, b) {
    return a.fg === b.fg && a.bg === b.bg && a.b === b.b && a.i === b.i && a.u === b.u && a.s === b.s;
  }
  function fgOf(c) { return c.fg || DEF_FG; }

  /* cells -> HTML. hideRev: render reverse-video cells as plain (caret off). */
  var htmlCache = {};
  function rowHTML(raw, hideRev, cur) {
    cur = cur == null ? -1 : cur;
    var key = (hideRev ? '1' : '0') + cur + '|' + raw;
    if (htmlCache[key] !== undefined) return htmlCache[key];
    var cells = parseRow(raw), out = '', i = 0, n = cells.length;
    if (cur >= 0) { // terminal cursor: block, inverse of the cell under it
      cells = cells.slice(); while (cells.length <= cur) cells.push({ c: ' ', fg: null, bg: null, b: 0, i: 0, u: 0, s: 0, r: 0 });
      var u0 = cells[cur]; cells[cur] = { c: u0.c, fg: u0.bg || DEF_BG, bg: u0.fg || DEF_FG, b: u0.b, i: u0.i, u: 0, s: 0, r: 1 };
      n = cells.length;
    }
    // trailing plain spaces carry nothing
    while (i < n) {
      var c = cells[i];
      if (hideRev && c.r) { c = { c: c.c, fg: null, bg: null, b: 0, i: 0, u: 0, s: 0, r: 0 }; }
      var ch = c.c;
      if (drawn(ch)) {
        if (ch === '═') {
          var jj = i + 1; while (jj < n && cells[jj].c === ch && sameStyle(cells[jj], c)) jj++;
          var ln = jj - i, r2 = DBL['═']().map(function (q) { return [0, q[1], ln * CW, q[3]]; });
          out += '<i class="g" style="width:' + ln * CW + 'px;' + paint(r2, fgOf(c), c.bg) + '">' + esc(new Array(ln + 1).join(ch)) + '</i>';
          i = jj; continue;
        }
        if (BOX[ch] && (ch === '─' || ch === '━')) { // merge horizontal runs
          var j = i + 1;
          while (j < n && cells[j].c === ch && sameStyle(cells[j], c)) j++;
          var len = j - i, rs = boxRects(BOX[ch]);
          rs = rs.map(function (q) { return [0, q[1], len * CW, q[3]]; });
          out += '<i class="g" style="width:' + len * CW + 'px;' + paint(rs, fgOf(c), c.bg) + '">' + esc(new Array(len + 1).join(ch)) + '</i>';
          i = j; continue;
        }
        var st;
        if (BLOCK[ch]) st = paint(BLOCK[ch].map(function (q) { return [q[0] * CW, q[1] * LH, (q[2] - q[0]) * CW, (q[3] - q[1]) * LH]; }), fgOf(c), c.bg);
        else if (SHADE[ch] != null) st = paint([[0, 0, CW, LH]], fgOf(c), c.bg, SHADE[ch]);
        else if (DBL[ch]) st = paint(DBL[ch](), fgOf(c), c.bg);
        else st = paint(boxRects(BOX[ch]), fgOf(c), c.bg);
        out += '<i class="g" style="width:' + CW + 'px;' + st + '">' + esc(ch) + '</i>';
        i++; continue;
      }
      if (FALL.indexOf(ch) >= 0) {
        out += '<span class="k u' + (c.b ? ' b' : '') + '" style="' + (c.fg ? 'color:' + rgb(c.fg) + ';' : '') + (c.bg ? 'background:' + rgb(c.bg) : '') + '">' + ch + '</span>';
        i++; continue;
      }
      var j2 = i + 1, txt = ch;
      while (j2 < n) {
        var d = cells[j2];
        if (hideRev && d.r) d = { c: d.c, fg: null, bg: null, b: 0, i: 0, u: 0, s: 0, r: 0 };
        if (drawn(d.c) || FALL.indexOf(d.c) >= 0 || !sameStyle(d, c)) break;
        txt += d.c; j2++;
      }
      var cls = 'k' + (c.b ? ' b' : '') + (c.i ? ' i' : '') + (c.u ? ' l' : '') + (c.s ? ' s' : '');
      var sty = (c.fg ? 'color:' + rgb(c.fg) : '') + (c.bg ? (c.fg ? ';' : '') + 'background:' + rgb(c.bg) : '');
      var onlySp = !c.bg && !c.u && !c.s && /^ +$/.test(txt);
      out += '<span class="' + cls + '"' + (sty ? ' style="' + sty + '"' : '') + '>' + esc(txt) + '</span>';
      i = j2;
    }
    return (htmlCache[key] = out);
  }
  function plainOf(raw) { return parseRow(raw).map(function (c) { return c.c; }).join('').replace(/\s+$/, ''); }
  function isDiv(p) { return p.length >= 10 && /^─+$/.test(p.trim()); }

  /* ---------- mount ---------- */
  function mount(el, opts) {
    opts = opts || {};
    var name = opts.session || 'idle';
    var D = (UI.claudeData || {})[name];
    if (!D) throw new Error('UI.claude: session "' + name + '" not loaded (include data/' + name + '.js)');
    var tab = D.tab, frames = D.frames, NREAL = frames.filter(function (f) { return f.ri >= 0; }).length, FT = frames.map(function (f) { return f.t; });
    var Rrec = D.rows, cols = D.cols;
    var S = { t: 0, fi: 0, typed: null, caret: true, scroll: null, tall: false, rows: opts.rows || Rrec };

    var root = document.createElement('div'); root.className = 'claude-root';
    var win = document.createElement('div'); win.className = 'claude-win';
    var bar = document.createElement('div'); bar.className = 'claude-bar';
    bar.innerHTML = '<div class="claude-lights"><i></i><i></i><i></i></div><div class="claude-title"></div>';
    var term = document.createElement('div'); term.className = 'claude-term';
    var view = document.createElement('div'); view.className = 'claude-view';
    var rowsEl = document.createElement('div'); rowsEl.className = 'claude-rows';
    view.appendChild(rowsEl);
    var foot = document.createElement('div'); foot.className = 'claude-foot';
    term.appendChild(view); term.appendChild(foot);
    win.appendChild(bar); win.appendChild(term); root.appendChild(win); el.appendChild(root);
    var titleEl = bar.querySelector('.claude-title');
    var rowPool = [], footPool = [];

    var w = {
      session: name, duration: D.dur, marks: D.marks, cols: cols, recordedRows: Rrec, root: root,
      width: cols * CW + 2 * PADX, height: 0
    };
    var layout = null;

    function blank() { return ''; }
    function rawOf(id) { return tab[id]; }
    // virtual screen for the current frame: {virt:[raw], foot:[raw], bottom}
    function build(rows) {
      var F = frames[S.fi], virt, footRaw, bottom, ids;
      if (F.s === 1) {
        footRaw = D.foot1.map(rawOf);
        virt = D.hist1.map(rawOf);
        bottom = F.h + (Rrec - footRaw.length);
        while (virt.length < bottom) virt.push('');
      } else {
        var fs = F.f;
        virt = D.hist.slice(0, F.h).map(rawOf).concat(F.r.slice(0, fs).map(rawOf));
        footRaw = F.r.slice(fs).map(rawOf);
        bottom = virt.length;
        if (F.fl) {
          // Claude Code: header on top, input box at the bottom, the blank filler in between absorbs the size difference
          // (verified against real 24-row captures); a window too short for the transcript scrolls from the top like the app
          var d = rows - Rrec, a = F.h + F.fl[0];
          if (d < 0 && F.fl[1] > 1) virt.splice(a, Math.min(-d, F.fl[1] - 1));
          else if (d > 0 && F.fl[1] > 0) { var ins = new Array(d); for (var q = 0; q < d; q++) ins[q] = ''; virt.splice.apply(virt, [a, 0].concat(ins)); }
          bottom = virt.length;
        } else if (name === 'install' && rows !== Rrec) {
          // plain shell: rows are top-anchored until the output (or the cursor) reaches the last row
          var n = virt.length; while (n > 0 && plainOf(virt[n - 1]) === '') n--;
          if (F.cu) n = Math.max(n, F.h + F.cu[1] + 1);
          bottom = Math.max(n, rows);
        }
      }
      return { F: F, virt: virt, foot: footRaw, bottom: bottom };
    }
    function trimmedLen(virt) {
      var n = virt.length;
      while (n > 0 && plainOf(virt[n - 1]) === '') n--;
      return n;
    }
    function render() {
      var B = build(S.tall ? Rrec : S.rows), F = B.F, nf = B.foot.length, total = S.rows;
      var Vh = total - nf, start, show;
      if (S.tall) { var tl = trimmedLen(B.virt); Vh = Math.max(tl, 1); total = Vh + nf; start = 0; }
      else if (S.scroll == null) start = B.bottom - Vh;
      else start = S.scroll;
      var i0 = Math.floor(start), frac = start - i0, nShow = Vh + (frac > 1e-6 ? 1 : 0);
      var disp = [], k, curs = {};
      for (k = 0; k < nShow; k++) { var vi = i0 + k; disp.push(vi >= 0 && vi < B.virt.length ? B.virt[vi] : ''); }
      if (F.cu && F.s === 0 && S.caret) { var ck = F.h + F.cu[1] - i0; if (ck >= 0 && ck < nShow) curs[ck] = F.cu[0]; }
      // geometry
      w.height = BAR + PADT + total * LH + PADB;
      root.style.width = w.width + 'px'; root.style.height = w.height + 'px';
      view.style.width = cols * CW + 'px'; view.style.height = Vh * LH + 'px';
      rowsEl.style.width = cols * CW + 'px'; rowsEl.style.transform = frac > 1e-6 ? 'translateY(' + (-frac * LH) + 'px)' : 'none';
      foot.style.top = (PADT + Vh * LH) + 'px'; foot.style.width = cols * CW + 'px';
      view.style.top = PADT + 'px';
      // rows
      syncPool(rowsEl, rowPool, disp, false, null, curs);
      var fdisp = B.foot, inInput = false, fh = [];
      var fp = fdisp.map(plainOf);
      var caretRow = -1;
      for (k = 0; k < fdisp.length; k++) { if (isDiv(fp[k])) inInput = !inInput && k < fdisp.length - 1 ? true : false; else if (inInput) caretRow = caretRow < 0 ? k : caretRow; }
      syncPool(foot, footPool, fdisp, !S.caret, fp);
      titleEl.textContent = F.ti || '';
      layout = { B: B, start: start, Vh: Vh, nf: nf, fp: fp, total: total };
      w.rowCount = total;
    }
    // rows of the input box (between the footer dividers) get hideRev when caret is off
    function syncPool(parent, pool, list, hideCaret, fp, curs) {
      var inputRows = {};
      if (hideCaret && fp) {
        var open = false;
        for (var k = 0; k < fp.length; k++) { if (isDiv(fp[k])) open = !open; else if (open) inputRows[k] = 1; }
      }
      while (pool.length < list.length) { var d = document.createElement('div'); d.className = 'claude-row'; parent.appendChild(d); pool.push(d); }
      while (pool.length > list.length) { parent.removeChild(pool.pop()); }
      for (var j = 0; j < list.length; j++) {
        var cc = curs && curs[j] != null ? curs[j] : -1, key = (inputRows[j] ? '1' : '0') + cc + '|' + list[j];
        if (pool[j].__k !== key) { pool[j].innerHTML = rowHTML(list[j], !!inputRows[j], cc); pool[j].__k = key; }
      }
    }

    function frameAt(t) {
      var lo = 0, hi = NREAL - 1;
      if (t <= FT[0]) return 0;
      while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (FT[mid] <= t) lo = mid; else hi = mid - 1; }
      return lo;
    }
    /* ---- API ---- */
    w.seek = function (t) { S.t = t; S.fi = frameAt(t); S.typed = null; render(); return w; };
    w.type = function (k, turn) {
      var tn = D.turns[(turn || 1) - 1];
      if (!tn) { S.fi = 0; render(); return w; }
      var N = tn.pick.length - 1, n = Math.round(Math.max(0, Math.min(1, k)) * N);
      S.fi = tn.pick[n]; S.t = FT[S.fi]; S.typed = { k: k, turn: turn || 1, n: n }; render(); return w;
    };
    w.showFrame = function (i) { if (!(i >= 0 && i < frames.length)) throw new Error('no frame ' + i); S.fi = i; S.t = FT[i]; S.typed = null; render(); return w; };
    // ri >= 0: the frame recorded as raw capture ri; ri < 0: the (-1-ri)-th synthesized typing frame
    w.showRaw = function (ri) { var i; if (ri < 0) i = NREAL + (-1 - ri); else for (i = 0; i < NREAL; i++) if (frames[i].ri === ri) break; if (i >= frames.length || (ri >= 0 && i >= NREAL)) throw new Error('no frame for raw index ' + ri); return w.showFrame(i); };
    w.caret = function (on) { S.caret = !!on; render(); return w; };
    w.scroll = function (r) { S.scroll = r == null ? null : r; render(); return w; };
    w.tall = function (on) { S.tall = on == null ? true : !!on; render(); return w; };
    w.setRows = function (n) { S.rows = n; render(); return w; };
    w.set = function (st) {
      st = st || {};
      if (st.rows != null) S.rows = st.rows;
      if ('caret' in st) S.caret = !!st.caret;
      if ('scroll' in st) S.scroll = st.scroll == null ? null : st.scroll;
      if ('tall' in st) S.tall = !!st.tall;
      if (st.type != null) { var tt = st.type; return w.type(typeof tt === 'object' ? tt.k : tt, typeof tt === 'object' ? tt.turn : st.turn); }
      return w.seek(st.t != null ? st.t : S.t);
    };
    w.state = function () { return { t: S.t, frame: S.fi, typed: S.typed, caret: S.caret, scroll: S.scroll, tall: S.tall, rows: S.rows }; };
    w.title = function () { return titleEl.textContent; };
    /* displayed text rows (plain) and the whole virtual screen, for tests and layout */
    w.text = function () { var a = layout.B.virt, o = []; for (var i = 0; i < layout.Vh; i++) { var vi = Math.floor(layout.start) + i; o.push(plainOf(vi >= 0 && vi < a.length ? a[vi] : '')); } return o.concat(layout.fp); };
    w.virtual = function () { return { rows: layout.B.virt.map(plainOf), footer: layout.fp.slice(), bottom: layout.B.bottom }; };
    w.frame = function () { return S.fi; };
    w.destroy = function () { el.removeChild(root); };

    /* ---- rects (component px) ---- */
    function cellX(col) { return PADX + col * CW; }
    function rowY(vi) { return BAR + PADT + (vi - layout.start) * LH; } // virtual transcript row index
    function footY(k) { return BAR + PADT + layout.Vh * LH + k * LH; }
    function rr(x, y, wd, h) { return { x: x, y: y, w: wd, h: h }; }
    function textSpan(p) { var a = p.search(/\S/); return a < 0 ? null : [a, p.replace(/\s+$/, '').length]; }
    function findRow(pred, from) {
      var v = layout.B.virt; for (var i = from || 0; i < v.length; i++) if (pred(plainOf(v[i]), i)) return i; return -1;
    }
    function findLast(pred) {
      var v = layout.B.virt; for (var i = v.length - 1; i >= 0; i--) if (pred(plainOf(v[i]), i)) return i; return -1;
    }
    function blockEnd(i) { // block starting at bullet row i: until a row starting in col 0 (after a blank) or trailing blanks
      var v = layout.B.virt, e = i, j = i + 1;
      for (; j < v.length; j++) {
        var p = plainOf(v[j]);
        if (p !== '' && !/^ /.test(p)) break;
        if (p !== '') e = j;
      }
      return e;
    }
    function inputBox() {
      var fp = layout.fp, a = -1, b = -1;
      for (var k = 0; k < fp.length; k++) if (isDiv(fp[k])) { if (a < 0) a = k; else { b = k; break; } }
      return a >= 0 && b > a ? [a, b] : null;
    }
    function caretCell() {
      var ib = inputBox(); if (!ib) return null; var fr = layout.B.foot;
      for (var k = ib[0] + 1; k < ib[1]; k++) {
        var cells = parseRow(fr[k]);
        for (var c = 0; c < cells.length; c++) if (cells[c].r) return { row: k, col: c };
      }
      return null;
    }
    function userBlocks() { // rows with the prompt bullet in the transcript
      var out = [], v = layout.B.virt;
      for (var i = 0; i < v.length; i++) {
        var p = plainOf(v[i]);
        if (/^❯[\s\u00a0]/.test(p)) { var e = i; while (e + 1 < v.length && /^ {2}\S/.test(plainOf(v[e + 1])) ) e++; out.push([i, e]); i = e; }
      }
      return out;
    }
    function answers() {
      var out = [], v = layout.B.virt;
      for (var i = 0; i < v.length; i++) {
        var p = plainOf(v[i]);
        if (/^● /.test(p) && !/^● (Skill\(|vietnamese-drill|Calling|Called)/.test(p)) out.push([i, blockEnd(i)]);
      }
      return out;
    }
    function vrect(r0, r1, c0, c1) { return rr(cellX(c0), rowY(r0), (c1 - c0) * CW, (r1 - r0 + 1) * LH); }
    w.rect = function (key) {
      if (!layout) return null; var m;
      if (key === 'win') return rr(0, 0, w.width, w.height);
      if (key === 'bar') return rr(0, 0, w.width, BAR);
      if (key === 'term') return rr(0, BAR, w.width, w.height - BAR);
      if (key === 'caret') {
        var Fc = layout.B.F;
        if (Fc.cu && Fc.s === 0) return rr(cellX(Fc.cu[0]), rowY(Fc.h + Fc.cu[1]), CW, LH);
        var cc = caretCell(); if (!cc) return null; return rr(cellX(cc.col), footY(cc.row), CW, LH);
      }
      if (key === 'input') { var ib = inputBox(); return ib ? rr(PADX, footY(ib[0]), cols * CW, (ib[1] - ib[0] + 1) * LH) : null; }
      if (key === 'prompt' || (m = /^prompt:(\d+)$/.exec(key))) {
        var ib2 = inputBox();
        if (key === 'prompt' && ib2) {
          var rowsTxt = [], mxc = 0, first = -1, last = -1;
          for (var k = ib2[0] + 1; k < ib2[1]; k++) {
            var p = layout.fp[k], ts = textSpan(k === ib2[0] + 1 ? p.replace(/^❯[\s\u00a0]*/, '  ') : p);
            if (ts && ts[1] > 2) { if (first < 0) first = k; last = k; mxc = Math.max(mxc, ts[1]); }
          }
          if (first >= 0) return rr(cellX(2), footY(first), (mxc - 2) * CW, (last - first + 1) * LH);
        }
        var ub = userBlocks(); if (!ub.length) return null;
        var bi = m ? +m[1] - 1 : ub.length - 1, bl = ub[bi]; if (!bl) return null;
        var mx2 = 0; for (var q = bl[0]; q <= bl[1]; q++) mx2 = Math.max(mx2, plainOf(layout.B.virt[q]).length);
        return vrect(bl[0], bl[1], 0, Math.min(cols, mx2));
      }
      if (key === 'header') {
        var hr = findRow(function (p) { return /Claude Code v\d/.test(p); }); if (hr < 0) return null;
        var mx3 = 0; for (var q2 = hr; q2 < hr + 3; q2++) mx3 = Math.max(mx3, plainOf(layout.B.virt[q2] || '').length);
        return vrect(hr, hr + 2, 0, mx3);
      }
      if (key === 'answer' || (m = /^answer:(\d+)$/.exec(key))) {
        var as = answers(); if (!as.length) return null; var a = as[m ? +m[1] - 1 : as.length - 1]; if (!a) return null;
        var mx4 = 0; for (var q3 = a[0]; q3 <= a[1]; q3++) mx4 = Math.max(mx4, plainOf(layout.B.virt[q3]).length);
        return vrect(a[0], a[1], 0, mx4);
      }
      if ((m = /^tool:(.+)$/.exec(key))) {
        var tn = m[1], r0, r1;
        if (tn === 'Skill') {
          r0 = findRow(function (p) { return /^● Skill\(/.test(p); }); if (r0 < 0) return null; r1 = r0;
          if (/^\s*⎿/.test(plainOf(layout.B.virt[r0 + 1] || ''))) r1 = r0 + 1;
        } else {
          r0 = findRow(function (p) { return p.indexOf('● vietnamese-drill - ' + tn) === 0; });
          if (r0 >= 0) { r1 = r0; var j = r0 + 1, v = layout.B.virt; while (j < v.length) { var pj = plainOf(v[j]); if (pj === '' && /^● /.test(plainOf(v[j + 1] || '')) ) break; if (pj === '' && j + 1 >= v.length) break; if (/^● /.test(pj)) break; if (pj !== '') r1 = j; j++; } }
          else { r0 = findRow(function (p) { return /^\s*(Calling|Called) vietnamese-drill/.test(p); }); if (r0 < 0) return null; r1 = r0; }
        }
        var mx5 = 0; for (var q4 = r0; q4 <= r1; q4++) mx5 = Math.max(mx5, plainOf(layout.B.virt[q4]).length);
        return vrect(r0, r1, 0, Math.min(cols, mx5));
      }
      if ((m = /^line:(.*)$/.exec(key))) {
        var pre = m[1].trim(), vv = layout.B.virt, hit = -1, hitFoot = -1;
        for (var z = 0; z < vv.length; z++) if (plainOf(vv[z]).trim().indexOf(pre) === 0) { hit = z; break; }
        if (hit >= 0) { var pp = plainOf(vv[hit]), s2 = textSpan(pp); return vrect(hit, hit, s2[0], s2[1]); }
        for (var f2 = 0; f2 < layout.fp.length; f2++) if (layout.fp[f2].trim().indexOf(pre) === 0) { var s3 = textSpan(layout.fp[f2]); return rr(cellX(s3[0]), footY(f2), (s3[1] - s3[0]) * CW, LH); }
        return null;
      }
      return null;
    };
    w.seek(0);
    return w;
  }
  UI.claude = { mount: mount, metrics: { cw: CW, lh: LH, padX: PADX, padTop: PADT, bar: BAR }, _parseRow: parseRow, _plain: plainOf };
})();
