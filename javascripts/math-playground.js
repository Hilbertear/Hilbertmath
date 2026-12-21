/* A patch of the associate family of the catenoid and helicoid. */
(function () {
  "use strict";

  // H_u = C_v, H_v = -C_u. Every patch has metric cosh(v)^2 (du^2 + dv^2).
  function associate(u, v, angle) {
    const r = Math.cosh(v) * Math.cos(angle);
    const s = Math.sinh(v) * Math.sin(angle);
    return [
      r * Math.cos(u) + s * Math.sin(u),
      r * Math.sin(u) - s * Math.cos(u),
      v * Math.cos(angle) + u * Math.sin(angle)
    ];
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { associate };
  if (typeof document === "undefined") return;
  const root = document.querySelector("[data-minimal]");
  if (!root) return;
  // Existing links to searches on the old homepage now open the full archive.
  if (new URLSearchParams(location.search).has("filter")) {
    location.replace(new URL("explore/" + location.search, location.href));
    return;
  }

  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const buttons = root.querySelectorAll("button");
  const slider = root.querySelector("input");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const steps = 64, rings = 32;
  const start = { yaw: .45, pitch: .39, roll: .99 };
  let view = { ...start };
  let amount = Number(slider.value), motion = 0, frame = 0, drag;
  const clip = (x, low, high) => Math.min(high, Math.max(low, x));

  function draw() {
    frame = 0;
    const { yaw, pitch, roll } = view;
    const az = Math.cos(yaw), bz = Math.sin(yaw);
    const el = Math.cos(pitch), bl = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const angle = Math.PI * amount / 200;
    const dark = document.body.dataset.mdColorScheme === "slate";
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = clip(window.devicePixelRatio * 1.4, 1.5, 3);
    const pixels = Math.round(w * dpr);
    if (canvas.width !== pixels || canvas.height !== Math.round(h * dpr)) {
      canvas.width = pixels;
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w + 1, h + 1);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;

    function project([x, y, z]) {
      const u = x * az - y * bz;
      const v = x * bz + y * az;
      const sy = v * bl - z * el;
      return [cr * u - sr * sy, sr * u + cr * sy, el * v + bl * z];
    }
    const grid = [];
    for (let i = 0; i <= steps; i++) {
      const u = Math.PI * (i * 2 / steps - 1);
      const row = [];
      for (let j = 0; j <= rings; j++) {
        const v = 1.76 * (j * 2 / rings - 1);
        const p = project(associate(u, v, angle));
        left = Math.min(left, p[0]); right = Math.max(right, p[0]);
        top = Math.min(top, p[1]); bottom = Math.max(bottom, p[1]);
        row.push(p);
      }
      grid.push(row);
    }
    const scale = Math.min((w - 20) / (right - left), (h - 16) / (bottom - top));
    const sx = (w - (left + right) * scale) / 2, sy = (h - (top + bottom) * scale) / 2;
    grid.forEach(row => row.forEach(p => { p[0] = p[0] * scale + sx; p[1] = p[1] * scale + sy; }));

    const faces = [];
    for (let i = 0; i < steps; i++) {
      const u = Math.PI * ((2 * i + 1) / steps - 1);
      for (let j = 0; j < rings; j++) {
        const v = 1.76 * ((2 * j + 1) / rings - 1);
        const points = [grid[i][j], grid[i+1][j], grid[i+1][j+1], grid[i][j+1]];
        const depth = points.reduce((s, p) => s + p[2], 0) / 4;
        const r = 1 / Math.cosh(v);
        const n = project([Math.cos(u) * r, Math.sin(u) * r, -Math.tanh(v)]);
        const light = (.7 * n[2] - .42 * n[0] - .54 * n[1]) * Math.sign(n[2]);
        faces.push({ points, i, j, depth, light });
      }
    }
    faces.sort((a, b) => a.depth - b.depth);
    ctx.lineJoin = ctx.lineCap = "round";
    const border = dark ? "#b4dacf" : "#133f35";
    function line(p, q, color, width) {
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
    }
    for (const { points: [p, q, r, s], i, j, light, depth } of faces) {
      const value = Math.round((dark ? 29 : 73) + light * (dark ? 17 : 20) + depth * 1.9);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      ctx.lineTo(r[0], r[1]); ctx.lineTo(s[0], s[1]); ctx.closePath();
      ctx.fillStyle = "hsl(159 22% " + value + "%)";
      ctx.fill();
      ctx.lineWidth = .54;
      ctx.strokeStyle = dark ? "rgba(174,222,203,.55)" : "rgba(11,63,52,.63)";
      ctx.stroke();
      if (j === 0) line(p, q, border, 1.3);
      if (j === rings - 1) line(s, r, border, 1.3);
      if (i === 0) line(p, s, border, 1.1);
      if (i === steps - 1) line(q, r, border, 1.1);
      // Trace the waist circle as it unrolls into the straight axis.
      if (j === rings/2) line(p, q, dark ? "#ffb195" : "#a03a21", 1.8);
      if (j === rings/2 - 1) line(s, r, dark ? "#ffb195" : "#a03a21", 1.8);
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }

  function select(value) {
    amount = value;
    slider.value = String(Math.round(value));
    const name = value === 0 ? "悬链面，红线为圆"
      : value === 100 ? "螺旋面，红线为直线段"
      : "等距变形 " + Math.round(value) + "%，红线为螺旋线";
    slider.setAttribute("aria-valuetext", name);
    buttons.forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.surface) === value)));
    schedule();
  }
  function change(target) {
    cancelAnimationFrame(motion);
    const from = amount;
    if (from === target || reduced.matches || document.documentElement.dataset.hmMotion === "off") {
      select(target);
      return;
    }
    const begin = performance.now();
    function step(time) {
      const t = clip((time - begin) / 1050, 0, 1);
      select(t === 1 ? target : from + (target - from) * (.5 - .5 * Math.cos(Math.PI * t)));
      if (t < 1) motion = requestAnimationFrame(step);
    }
    motion = requestAnimationFrame(step);
  }
  slider.addEventListener("input", () => { cancelAnimationFrame(motion); select(Number(slider.value)); });
  buttons.forEach(b => b.addEventListener("click", () => change(Number(b.dataset.surface))));
  canvas.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, ...view };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    view.yaw = drag.yaw + (e.clientX - drag.x) * 6 / canvas.clientWidth;
    view.pitch = clip(drag.pitch + (e.clientY - drag.y) * 3 / canvas.clientHeight, -1.48, 1.48);
    schedule();
  });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });
  canvas.addEventListener("dblclick", () => { view = { ...start }; schedule(); });
  canvas.addEventListener("keydown", e => {
    if (e.key === "Home") view = { ...start };
    else if (e.key === "ArrowRight") view.yaw += .13;
    else if (e.key === "ArrowLeft") view.yaw -= .13;
    else if (e.key === "ArrowUp") view.pitch = Math.min(1.48, view.pitch + .13);
    else if (e.key === "ArrowDown") view.pitch = Math.max(-1.48, view.pitch - .13);
    else return;
    e.preventDefault(); schedule();
  });
  root.hidden = false;
  if (typeof ResizeObserver === "function") new ResizeObserver(schedule).observe(canvas);
  else window.addEventListener("resize", schedule);
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
  select(amount);
})();
