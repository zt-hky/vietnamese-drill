// Cameras shared across cuts: the film's first/last frame and the hand-off to the install scene.
// The window (UI.claudeapp, 1000x620 CSS px) is pinned on a plane of OPEN.W x OPEN.H world units centred on its object's origin (100 px = 1 unit), no rotation.
window.OPEN = {
  W: 10, H: 6.2, FOV: 28, SCALE: 4.6, BG: "#e6e9f0", WORLD: "radial-gradient(90% 80% at 50% 35%, #f6f7fa 0%, #e6e9f0 55%, #d3d8e3 100%)",
  at(x, y) { return [x / 100 - this.W / 2, this.H / 2 - y / 100, 0]; },
  dist(scale) { return 540 / (scale * 100 * Math.tan((this.FOV * Math.PI) / 360)); },
  // S.look() arguments that put component px (x, y) on screen px (sx, sy) at `scale` screen px per component px.
  frame(x, y, scale, sx = 960, sy = 540) {
    const p = this.at(x, y), u = scale * 100;
    return { target: [p[0] + (960 - sx) / u, p[1] - (540 - sy) / u, 0], yaw: 0, pitch: 0, roll: 0, dist: this.dist(scale), fov: this.FOV };
  },
  // Opening macro: home view, empty composer (w.set({ caret: 1 })), its top-left corner in the left third.
  STATE: { caret: 1 },
  shot() { return this.frame(130, 262, this.SCALE, 250, 330); },
  // Install hand-off: whole window, 1760 px wide, centred. State: w.set({ view: "plugins" }).
  windowShot() { return this.frame(500, 310, 1.76); },
};
