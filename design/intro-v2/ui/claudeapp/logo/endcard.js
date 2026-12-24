// The film's end card lock-up, shared by e1-end (builds it up) and e2-loop (starts from it, held): mark, word, tagline, an "Add marketplace" field with the repo typed in and a dark Add button,
// "Miễn phí, mã nguồn mở", the GitHub address. Needs brand.js and ui/claudeapp/claudeapp.css (font "CA Inter"). Plain script, defines window.ENDCARD.
(() => {
  const { LG, P } = BRAND;
  const markCss = (m) => `translate(${m.cx.toFixed(2)}px, ${m.cy.toFixed(2)}px) rotate(${(m.rot || 0).toFixed(3)}deg) scale(${m.s.toFixed(5)}) translate(${-LG.pvx}px, ${-LG.pvy}px)`;
  const markPt = (m, u, v) => { const a = ((m.rot || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = (u - LG.pvx) * m.s, y = (v - LG.pvy) * m.s; return [m.cx + x * c - y * s, m.cy + x * s + y * c]; };
  function splitLetters(el, cls) {
    const node = el.firstChild, text = node.textContent, box = el.getBoundingClientRect(), out = [], r = document.createRange(), pos = [];
    for (let i = 0; i < text.length; i++) { r.setStart(node, i); r.setEnd(node, i + 1); pos.push(r.getBoundingClientRect().left - box.left); }
    const w = box.width, h = box.height; el.textContent = ""; el.style.width = w + "px"; el.style.height = h + "px";
    for (let i = 0; i < text.length; i++) {
      if (text[i] === " ") continue;
      const s = document.createElement("span"); s.className = cls; s.textContent = text[i]; s.style.left = pos[i].toFixed(2) + "px"; el.appendChild(s); out.push(s);
    }
    return out;
  }
  const CSS = (I) => `
    #${I}-lock { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; font-family: "Mona Sans"; color: #fff; }
    #${I}-lock .r { position: absolute; left: 0; top: 0; white-space: nowrap; }
    #${I}-word { font-size: 136px; font-weight: 800; font-stretch: 100%; letter-spacing: -.04em; line-height: 160px; }
    #${I}-tag { font-size: 54px; font-weight: 540; letter-spacing: -.015em; line-height: 70px; color: rgba(255, 255, 255, .88); }
    #${I}-free { font-size: 52px; font-weight: 700; letter-spacing: -.02em; line-height: 64px; color: #fff; }
    #${I}-url { font-size: 46px; font-weight: 560; letter-spacing: -.01em; line-height: 60px; color: rgba(255, 255, 255, .94); }
    .${I}-wl, .${I}-tl { position: absolute; top: 0; opacity: 0; transform-origin: 50% 80%; }
    #${I}-title { font: 500 38px/48px "CA Inter", sans-serif; letter-spacing: -.015em; color: rgba(255, 255, 255, .94); }
    #${I}-field { position: absolute; left: 0; top: 0; box-sizing: border-box; background: #fff; border: 3.5px solid #5b8def; border-radius: 30px; box-shadow: 0 0 0 8px rgba(160, 190, 255, .38), 0 30px 60px -24px rgba(8, 10, 90, .55);
      display: flex; align-items: center; padding: 0 38px; font: 500 52px/64px "CA Inter", sans-serif; letter-spacing: -.02em; color: #141413; white-space: pre; overflow: hidden; }
    #${I}-fc { display: inline-block; width: 3.5px; height: 62px; margin-left: 2px; background: #141413; }
    #${I}-btn { position: absolute; left: 0; top: 0; box-sizing: border-box; background: #141413; color: #fff; border-radius: 30px; display: flex; align-items: center; justify-content: center; font: 500 52px/64px "CA Inter", sans-serif; letter-spacing: -.02em;
      box-shadow: 0 30px 60px -24px rgba(8, 10, 90, .6); transform-origin: 50% 50%; }
    #${I}-cur { position: absolute; left: 0; top: 0; width: 26px; height: 34px; transform-origin: 3px 2.5px; filter: drop-shadow(0 3px 4px rgba(0, 0, 40, .35)); }
    .${I}-svg { position: absolute; left: 0; top: 0; width: 241px; height: 475px; overflow: visible; transform-origin: 0 0; }`;
  async function build(host, I, { clip = true } = {}) {
    const st = document.createElement("style"); st.textContent = CSS(I); document.head.appendChild(st);
    await Promise.all([document.fonts.load('800 136px "Mona Sans"', "vietnamese-drill"), document.fonts.load('540 54px "Mona Sans"', "Skill tiếng Việt cho AI agent"), document.fonts.load('700 52px "Mona Sans"', "Miễn phí, mã nguồn mở"), document.fonts.load('560 46px "Mona Sans"', "github.com/zt-hky/vietnamese-drill"), document.fonts.load('500 52px "CA Inter"', "zt-hky/vietnamese-drill Add Add marketplace")]);
    host.insertAdjacentHTML("beforeend", `<div id="${I}-lock" data-layout-allow-overflow data-layout-allow-overlap>
      <div class="r" id="${I}-word">vietnamese-drill</div><div class="r" id="${I}-tag">Skill tiếng Việt cho AI agent</div>
      <div class="r" id="${I}-title">Add marketplace</div>
      <div id="${I}-field"><span id="${I}-ft"></span><i id="${I}-fc"></i></div><div id="${I}-btn">Add</div>
      <div class="r" id="${I}-free">Miễn phí, mã nguồn mở</div><div class="r" id="${I}-url">github.com/zt-hky/vietnamese-drill</div>
      <svg id="${I}-body" class="${I}-svg" viewBox="0 0 241 475"><path d="${P.body}" fill="#fff"/></svg>
      <svg id="${I}-hat" class="${I}-svg" viewBox="0 0 241 475"><defs>${BRAND.filter(I + "gl")}<linearGradient id="${I}-sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="${I}-hclip"><path d="${P.hat}"/></clipPath></defs>
        <path d="${P.hat}" fill="#ff7aa8" filter="url(#${I}gl)"/><g clip-path="url(#${I}-hclip)" style="mix-blend-mode: screen"><rect id="${I}-sw-h" x="-10" y="60" width="90" height="140" fill="url(#${I}-sw)" transform="skewX(-24)"/></g></svg>
      <svg id="${I}-cur" viewBox="0 0 26 34"><path d="M3 2.5v23.3l5.6-5.1 3.7 8.9 4.3-1.8-3.7-8.7h7.7z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div>`);
    const $ = (s) => host.querySelector("#" + I + "-" + s), el = {};
    for (const k of ["lock", "word", "tag", "title", "field", "ft", "fc", "btn", "free", "url", "body", "hat", "cur", "sw-h"]) el[k] = $(k);
    const wl = splitLetters(el.word, I + "-wl"), tl = splitLetters(el.tag, I + "-tl");
    const FULL = "zt-hky/vietnamese-drill", S0 = 1.153, S1 = 0.95, GAP = 60;
    const markW = (LG.right - LG.left) * S1, markH = (LG.bot - LG.top) * S1, colW = Math.max(el.word.offsetWidth, el.tag.offsetWidth);
    const rowL = Math.round((1920 - (markW + GAP + colW)) / 2), colX = rowL + markW + GAP;
    const FH = 116, FW = 940, BW = 214, GF = 24, TH = 48, GT = 14, g1 = 52, g2 = 50, HF = 64, HU = 60, g3 = 6;
    const stackH = markH + g1 + TH + GT + FH + g2 + HF + g3 + HU, top0 = Math.round((1080 - stackH) / 2);
    const Ymark = top0, YT = Ymark + markH + g1, YF = YT + TH + GT, FL = Math.round((1920 - (FW + GF + BW)) / 2);
    const Y = { word: Ymark + markH / 2 - 118, tag: Ymark + markH / 2 - 118 + 166, free: YF + FH + g2, url: YF + FH + g2 + HF + g3 };
    Object.assign(el.word.style, { left: colX - 7 + "px", top: Y.word + "px" }); Object.assign(el.tag.style, { left: colX + "px", top: Y.tag + "px" });
    Object.assign(el.title.style, { left: FL + 6 + "px", top: YT + "px" });
    Object.assign(el.field.style, { left: FL + "px", top: YF + "px", width: FW + "px", height: FH + "px" });
    Object.assign(el.btn.style, { left: FL + FW + GF + "px", top: YF + "px", width: BW + "px", height: FH + "px" });
    Object.assign(el.free.style, { left: Math.round(960 - el.free.offsetWidth / 2) + "px", top: Y.free + "px" });
    Object.assign(el.url.style, { left: Math.round(960 - el.url.offsetWidth / 2) + "px", top: Y.url + "px" });
    const P0 = { s: S0, rot: 0 }; { const o = markPt({ cx: 0, cy: 0, s: S0, rot: 0 }, LG.dx, LG.dy); P0.cx = 960 - o[0]; P0.cy = 540 - o[1]; }
    const P1 = { s: S1, rot: 0, cx: rowL - LG.left * S1 + LG.pvx * S1, cy: Ymark + (LG.pvy - LG.top) * S1 };
    const geo = { P0, P1, S0, S1, rowL, colX, Y, FL, FW, FH, YF, YT, BW, BX: FL + FW + GF, FULL, markH, Ymark };
    // cursor: resting spot on the button (tip of the arrow), and where it comes from
    geo.CUR = { rest: [geo.BX + BW * 0.72, YF + FH * 0.8], from: [geo.BX + BW + 420, YF + FH + 330] };
    const setText = (n) => { if (el.ft.dataset.n !== String(n)) { el.ft.dataset.n = n; el.ft.textContent = FULL.slice(0, n); } };
    // the held end state: everything in place, field and button at rest, cursor on the button
    function still() {
      el.body.style.transform = markCss(P1); el.hat.style.transform = markCss(P1); el["sw-h"].setAttribute("x", "340");
      for (const e of [...wl, ...tl]) e.style.opacity = "1";
      setText(FULL.length); el.fc.style.visibility = "hidden"; el.body.style.opacity = "1"; el.hat.style.opacity = "1";
      el.field.style.borderColor = "rgb(220,218,212)"; el.field.style.boxShadow = "0 0 0 0px rgba(160, 190, 255, 0), 0 30px 60px -24px rgba(8, 10, 90, .55)";
      el.cur.style.transform = `translate(${geo.CUR.rest[0] - 3}px, ${geo.CUR.rest[1] - 2.5}px)`;
    }
    return { el, wl, tl, geo, markCss, markPt, setText, still, splitLetters };
  }
  window.ENDCARD = { build, markCss, markPt };
})();
