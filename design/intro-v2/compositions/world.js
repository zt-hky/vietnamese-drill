// The colour world behind the windows: a light base and big soft blobs far away, seen through the scene's own camera.
//   const W = WORLD.mount(host, WORLD.CLAUDE);   host: an empty absolute layer that fills the frame
//   W.set(filmTime, camera, amount = 1)          every frame, after the camera moved; the blobs drift with film time,
//                                                so two scenes with the same camera match at a cut
// blob: [x, y, z, radius, colour, opacity], world units with y up; a 1000 px window is 10 units wide at z = 0.
(function () {
  if (window.WORLD) return;
  const C = "#2b3ff2", P = "#ff7aa8", L = "#0b7a5e", O = "#ffb08a";
  const BASE = "radial-gradient(70% 80% at 30% 18%, #ffffff 0%, rgba(255, 255, 255, 0) 60%), radial-gradient(60% 70% at 86% 92%, #dfe2fb 0%, rgba(223, 226, 251, 0) 70%), #eef0fb";
  const FRESH = { base: BASE, blobs: [[-19, -3, -30, 13, C, 0.62], [17, 5, -34, 14, P, 0.6], [-13, 13, -30, 9, P, 0.5], [14, -12, -28, 11, C, 0.6], [-3, -16, -30, 11, L, 0.34], [28, -6, -32, 10, L, 0.3], [-31, 12, -34, 12, C, 0.5]] };
  const CLAUDE = { base: BASE, blobs: [[-18, 6, -32, 14, C, 0.58], [18, 6, -34, 13, P, 0.6], [-16, -13, -30, 11, O, 0.62], [15, -11, -28, 12, C, 0.6], [1, -17, -32, 11, P, 0.5], [30, -4, -34, 11, O, 0.55], [-31, -4, -34, 12, P, 0.45]] };

  function mount(host, { base = BASE, blobs }) {
    host.style.background = base; host.style.overflow = "hidden";
    const els = blobs.map(([, , , , c]) => {
      const e = document.createElement("i"), m = (p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
      e.style.cssText = `position:absolute;left:0;top:0;width:400px;height:400px;border-radius:50%;transform-origin:0 0;background:radial-gradient(closest-side, ${c} 0%, ${m(78)} 26%, ${m(50)} 46%, ${m(20)} 70%, ${m(5)} 88%, transparent 100%)`;
      host.appendChild(e); return e;
    });
    let v;
    return {
      set(t, camera, amount = 1) {
        camera.updateMatrixWorld(); v = v || camera.position.clone();
        const F = 540 * camera.projectionMatrix.elements[5];
        blobs.forEach(([x, y, z, r, , o], i) => {
          v.set(x + 2.4 * Math.sin(t * 0.42 + i * 2.1), y + 1.7 * Math.sin(t * 0.35 + i * 1.3), z).applyMatrix4(camera.matrixWorldInverse);
          const d = Math.max(1, -v.z), R = (r * F) / d;
          els[i].style.opacity = (o * amount).toFixed(4);
          els[i].style.transform = `translate(${(960 + (v.x * F) / d - R).toFixed(2)}px,${(540 - (v.y * F) / d - R).toFixed(2)}px) scale(${(R / 200).toFixed(4)})`;
        });
      },
    };
  }
  window.WORLD = { mount, BASE, FRESH, CLAUDE };
})();
