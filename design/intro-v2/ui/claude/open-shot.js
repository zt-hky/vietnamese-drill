// The film's first frame, shared by a1-ask (t=0), b2-install (end), c1-skill (start) and e2-loop (end): a macro of Claude Code's empty prompt.
// The window (UI.claude mounted with rows: OPEN.ROWS, 884 x 524 px) sits on a plane of OPEN.W x OPEN.H world units centred on its object's origin: 100 px = 1 unit.
// At the shot itself the object is at the origin with no rotation, UI state is type(0) with a solid caret, and nothing else is visible.
window.OPEN = {
  ROWS: 24, W: 8.84, H: 5.24, FOV: 28, SCALE: 10, CARET_X: 276, BG: "#1e1e1e",
  // Component px -> world units on the plane.
  at(x, y) { return [x / 100 - this.W / 2, this.H / 2 - y / 100, 0]; },
  // Camera distance at which one component px covers `scale` screen px (head-on).
  dist(scale) { return 540 / (scale * 100 * Math.tan((this.FOV * Math.PI) / 360)); },
  // Arguments for S.look() so that component px (x, y) lands on screen px (sx, sy) at this scale.
  frame(x, y, scale, sx = 960, sy = 540) {
    const p = this.at(x, y), u = scale * 100;
    return { target: [p[0] + (960 - sx) / u, p[1] - (540 - sy) / u, 0], yaw: 0, pitch: 0, roll: 0, dist: this.dist(scale), fov: this.FOV };
  },
  // The open shot: caret's left edge at x=276, vertically centred, 10x.
  shot(w) { const c = w.rect("caret"); return this.frame(c.x, c.y + c.h / 2, this.SCALE, this.CARET_X, 540); },
};
