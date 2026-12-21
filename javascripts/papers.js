// AIMPL 2.5 · local models of a weak Kähler geodesic, arXiv:2611.07451
(() => {
  "use strict";
  let activePage = null,
    dispose;
  function boot() {
    const root = document.querySelector("[data-aimpl]");
    if (root === activePage) return;
    if (dispose) dispose();
    activePage = root;
    dispose = root ? mount(root) : null;
  }
  if (typeof document$ !== "undefined") document$.subscribe(boot);
  else if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();

  function mount(root) {
    const parts = new Map(
      Array.from(root.querySelectorAll("[data-part]"), (el) => [el.dataset.part, el])
    );
    const $ = (key) => parts.get(key);
    const { sin, cos, sqrt, exp, abs, PI, min, max } = Math,
      TAU = 2 * PI;
    const stops = root.querySelectorAll("[data-time]");
    let tick, t, follow, inf, copyTimer;
    const init = { earth: -0.97, leaf: 0.53, bowl: 0.58 };
    let angle = { ...init },
      tilt = -0.32;
    let dark, paper, red, ink, green;

    // Reuse the backing store for the rasterized sphere when changing its orientation.
    const N = 440,
      off = document.createElement("canvas");
    off.width = off.height = N;
    const buf = off.getContext("2d"),
      data = buf.createImageData(N, N);

    function lambda(x, y, u) {
      // Write |1 ± ξ²|² as 1 + r² ± d.
      const q = exp(2 * u),
        r = x * x + y * y,
        d = 2 * (x * x - y * y);
      return (8 * q * r * (1 + r) ** 2) / ((1 + q) * (1 + r * r) + (1 - q) * d) ** 2;
    }
    // Endpoint correction on the real slice, divided by the background metric.
    function bump(x) {
      const s = 100 * x * x;
      if (s >= 1) return 0;
      const k = (exp(-s / (1 - s)) * (1 - 7 * s + 11 * s * s - 5 * s ** 3 + s ** 4)) / (1 - s) ** 4;
      return 0.5e-6 * k * (1 + x * x) ** 2;
    }
    function height(x, y) {
      // -log |F(x + iy)| in the local coordinates at either branch point.
      const d = (2 * (x * x - y * y)) / (1 + (x * x + y * y) ** 2);
      return Math.atanh(d);
    }
    function setup(id, w, h) {
      const c = $(id),
        d = c.getBoundingClientRect(),
        r = max(1.5, min(3, window.devicePixelRatio || 1.5));
      const W = max(1, Math.round(d.width * r)),
        H = max(1, Math.round(d.height * r));
      if (c.width !== W) c.width = W;
      if (c.height !== H) c.height = H;
      const k = min(W / w, H / h),
        dx = (W - w * k) / 2,
        dy = (H - h * k) / 2;
      const a = c.getContext("2d");
      a.setTransform(k, 0, 0, k, dx, dy);
      a.clearRect(-dx / k, -dy / k, W / k + 2, H / k + 2);
      a.lineJoin = "round";
      a.lineCap = "round";
      return a;
    }
    function shape(a, pts, fill, stroke, width = 1, close = false) {
      if (pts.length < 2) return;
      a.beginPath();
      a.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) a.lineTo(...pts[i]);
      if (close) a.closePath();
      if (fill) {
        a.fillStyle = fill;
        a.fill();
      }
      if (stroke) {
        a.strokeStyle = stroke;
        a.lineWidth = width;
        a.stroke();
      }
    }
    function point(a, p, r, fill = red, edge = paper, b = 1.5) {
      a.beginPath();
      a.arc(p[0], p[1], r, 0, TAU);
      if (fill) {
        a.fillStyle = fill;
        a.fill();
      }
      if (edge) {
        a.strokeStyle = edge;
        a.lineWidth = b;
        a.stroke();
      }
    }
    function label(a, s, x, y, size = 15, color = ink, align = "center", normal = false) {
      a.font = (normal ? "" : "italic ") + size + 'px Georgia, "Times New Roman",serif';
      a.fillStyle = color;
      a.textAlign = align;
      a.textBaseline = "middle";
      a.fillText(s, x, y);
    }
    const sequence = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const mix = (a, b, u) => a + (b - a) * u;
    function proj(az, el, k, cx, cy) {
      const sa = sin(az),
        ca = cos(az),
        se = sin(el),
        ce = cos(el);
      return (x, y, z) => [cx + k * (x * ca - y * sa), cy + k * ((x * sa + y * ca) * se - z * ce)];
    }
    function saddle() {
      const id = "leaf";
      const a = setup(id, 424, 288),
        A = angle[id],
        b = 0.375,
        scale = 116,
        sz = 0.344,
        s = follow ? t : 0.5;
      const P = proj(A, b, scale, 212, 144),
        z0 = (t - s) * 2.5;
      const plane = (x, y) => P(x, y, z0),
        P0 = (x, y) => P(x, y, 2.5 * height(x * sz, y * sz));
      const edge = 1.035,
        pp = [plane(-edge, -edge), plane(edge, -edge), plane(edge, edge), plane(-edge, edge)];
      const n = 36;
      // Orthographic projection of the graph of log|tau| along the selected null leaf.
      const V = (i, j) => {
        let x = (2 * i) / n - 1,
          y = (2 * j) / n - 1;
        return [x, y, 2.5 * height(sz * x, sz * y)];
      };
      const grid = Array.from({ length: n + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, j) => V(i, j))
      );
      const tiles = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const f = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]],
            x = (2 * i + 1) / n - 1,
            y = (2 * j + 1) / n - 1;
          tiles.push({ f, depth: x * sin(A) + y * cos(A), x, y });
        }
      tiles.sort((p, q) => p.depth - q.depth);
      function trim(f, sign) {
        const out = [];
        for (let i = 0; i < 4; i++) {
          let p = f[i],
            q = f[(i + 1) % 4],
            m = (p[2] - z0) * sign >= 0,
            l = (q[2] - z0) * sign >= 0;
          if (m) out.push(p);
          if (m !== l) {
            let u = (z0 - p[2]) / (q[2] - p[2]);
            out.push([mix(p[0], q[0], u), mix(p[1], q[1], u), z0]);
          }
        }
        return out;
      }
      function drawSide(sign) {
        for (const { f, x, y } of tiles) {
          const poly = trim(f, sign);
          if (poly.length < 3) continue;
          const L = (dark ? 65 : 78) + 10 * x + 4.5 * y - 8 * y * y + 1.5 * Math.sin(A);
          const pts = poly.map((pt) => P(...pt));
          const fill = "hsl(158 23% " + L + "%)";
          shape(a, pts, fill, fill, 0.7, true);
          shape(a, pts, null, "rgba(17,66,55,.74)", 0.53, true);
        }
        for (const dir of [-1, 1])
          for (const v of [true, false]) {
            const path = [];
            for (let i = 0; i <= 150; i++) {
              const r = i / 75 - 1,
                x = v ? dir : r,
                y = v ? r : dir;
              if ((height(sz * x, sz * y) * 2.5 - z0) * sign >= 0) path.push(P0(x, y));
              else if (path.length) {
                shape(a, path, null, ink, 1.25);
                path.length = 0;
              }
            }
            shape(a, path, null, ink, 1.25);
          }
      }
      drawSide(-1);
      shape(a, pp, "rgba(241,220,178,.38)", dark ? "#e9b88e" : "rgba(148,96,51,.74)", 0.95, true);
      a.setLineDash([3, 4]);
      for (let i of [-0.5, 0, 0.5]) {
        shape(
          a,
          [plane(-edge, i), plane(edge, i)],
          null,
          dark ? "#b1936a" : "rgba(157,100,52,.4)",
          0.7
        );
        shape(a, [plane(i, -edge), plane(i, edge)], null, dark ? "#b1936a" : "rgba(157,100,52,.4)", 0.7);
      }
      a.setLineDash([]);
      drawSide(1);
      const diff = t - s,
        dd = abs(diff);
      function segment(path) {
        shape(a, path, null, dark ? paper : "rgba(255,249,229,.84)", 3.85);
        shape(a, path, null, red, 2.16);
      }
      if (dd < 0.00001) {
        for (const sign of [-1, 1]) segment([plane(-1, -sign), plane(1, sign)]);
      } else if (dd < height(sz, 0)) {
        let p = 0,
          q = 1;
        for (let i = 0; i < 32; i++) {
          let v = (p + q) / 2;
          if (height(sz, v * sz) > dd) p = v;
          else q = v;
        }
        const vm = (p + q) / 2;
        for (const sign of [-1, 1])
          segment(
            sequence(88, (u) => {
              let v = (2 * u - 1) * vm,
                l = abs(v),
                h = 1;
              for (let i = 0; i < 28; i++) {
                let m = (l + h) / 2;
                if (height(m * sz, v * sz) > dd) h = m;
                else l = m;
              }
              let r = (sign * (l + h)) / 2;
              return diff > 0 ? plane(r, v) : plane(v, r);
            })
          );
      }
      const c = P(0, 0, 0);
      if (dd > 0.001) {
        a.setLineDash([2, 3]);
        shape(a, [c, plane(0, 0)], null, dark ? red : "#885544", 0.95);
        a.setLineDash([]);
        point(a, plane(0, 0), 2.4, paper, dark ? red : "#975734", 1);
      }
      point(a, c, 4.3, red);
      const right = pp.reduce((p, q) => (p[0] > q[0] ? p : q));
      label(a, "t", right[0] + 9, right[1], 18, dark ? red : "#834126", "left");
    }
    function globe() {
      const a = setup("earth", 318, 266),
        R = 103,
        C = 159,
        D = 133,
        A = angle.earth,
        B = tilt,
        G = 0.39;
      const ca = cos(A),
        sa = sin(A),
        cb = cos(B),
        sb = sin(B),
        cg = cos(G),
        sg = sin(G);
      const world = (x, y, z) => {
        let u = -x * sa + y * ca,
          v = sb * (x * ca + y * sa) - z * cb;
        return [C + R * (cg * u - sg * v), D + R * (sg * u + cg * v), cb * (x * ca + y * sa) + sb * z];
      };
      const q = exp(2 * t),
        lo = 1.05,
        hi = exp(2) * 0.95;
      const px = data.data;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          let sx = ((i + 0.5) * 2) / N - 1,
            sy = ((j + 0.5) * 2) / N - 1,
            vv = sx * sx + sy * sy;
          if (vv > 1) continue;
          let u = cg * sx + sg * sy,
            v = -sg * sx + cg * sy,
            d = sqrt(1 - vv);
          let X = -sa * u + ca * (sb * v + cb * d),
            Y = ca * u + sa * (sb * v + cb * d),
            Z = sb * d - cb * v;
          let rat = (q * (1 - X * X)) / (1 - Y * Y);
          let light = 1 - 0.32 * sx - 0.49 * sy + 0.7 * d;
          let nz = rat > lo && rat < hi;
          let p = 4 * (j * N + i);
          let f = 0.29 + light * 0.26;
          px[p] = nz ? 54 + 129 * f : 201 + light * 20;
          px[p + 1] = nz ? 116 + 100 * f : 206 + light * 18;
          px[p + 2] = nz ? 101 + 91 * f : 193 + light * 20;
          px[p + 3] = 255;
        }
      buf.putImageData(data, 0, 0);
      a.drawImage(off, C - R, D - R, 2 * R, 2 * R);
      function line(fn, n, col, width) {
        let buf = [];
        for (let i = 0; i <= n; i++) {
          const p = world(...fn(i / n));
          if (p[2] > -0.002) buf.push(p.slice(0, 2));
          else if (buf.length) {
            shape(a, buf, null, col, width);
            buf = [];
          }
        }
        shape(a, buf, null, col, width);
      }
      for (let i = 1; i < 12; i++) {
        let b = (PI * i) / 12;
        line(
          (u) => [sin(b) * cos(TAU * u), sin(b) * sin(TAU * u), cos(b)],
          120,
          "rgba(44,73,63,.33)",
          0.65
        );
      }
      for (let i = 0; i < 24; i++) {
        const b = (i * PI) / 12;
        line(
          (u) => [sin(PI * u) * cos(b), sin(PI * u) * sin(b), cos(PI * u)],
          90,
          "rgba(35,72,58,.36)",
          0.64
        );
      }
      // The two boundaries have |F|^2=(1-X^2)/(1-Y^2) in spherical coordinates.
      for (const k of [lo / q, hi / q])
        for (const s of [1, -1]) {
          const L = sqrt(k > 1 ? 1 / k : k);
          const cap = (u) => {
            const y = (L * cos(TAU * u)) / sqrt(1 + L * L),
              z = L * sin(TAU * u),
              x = s * sqrt(max(0, 1 - y * y - z * z));
            return k > 1 ? [y, x, z] : [x, y, z];
          };
          line(cap, 208, "#1e493e", 1.15);
        }
      point(a, [C, D], R, null, dark ? ink : "#25493f", 1.03);
      const poles = [world(0, 0, -1), world(0, 0, 1)];
      a.setLineDash([2, 4]);
      shape(
        a,
        poles.map((p) => p.slice(0, 2)),
        null,
        "rgba(53,82,68,.55)",
        0.85
      );
      a.setLineDash([]);
      for (let i = 0; i < 2; i++) {
        const p = poles[i],
          s = i ? 1 : -1;
        if (Boolean(i) === inf) point(a, p, 8.5, null, dark ? "#742f0e" : red, 1.35);
        point(a, p, 4, red, paper, 1.3);
        const e = [p[0] + s * 18, p[1] - s * 14];
        shape(
          a,
          [[p[0] + s * 6, p[1] - s * 5], e, [e[0] + s * 12, e[1]]],
          null,
          dark ? red : "#934626",
          0.72
        );
        label(a, i ? "∞" : "0", e[0] + s * 23, e[1], i ? 21 : 16, ink, "center", true);
      }
    }
    function bowl() {
      const a = setup("bowl", 354, 266),
        A = angle.bowl,
        P = proj(A, 0.67, 123, 177, 166),
        Z = (x, y) => lambda(0.32 * x, 0.32 * y, t) * 2.8;
      const surf = (r, b) => {
        let x = r * cos(b),
          y = r * sin(b);
        return P(x, y, Z(x, y));
      };
      const base = sequence(150, (u) => P(cos(TAU * u), sin(TAU * u), 0));
      shape(a, base, "rgba(216,222,207,.22)", "#92a49a", 0.86, true);
      a.setLineDash([2, 4]);
      for (const v of [0, PI / 2])
        shape(a, [P(-cos(v), -sin(v), 0), P(cos(v), sin(v), 0)], null, "#638271", 0.81);
      a.setLineDash([]);
      a.setLineDash([2.5, 3.5]);
      for (let i = 0; i < 8; i++) {
        const b = (i * PI) / 4;
        shape(a, [P(cos(b), sin(b), 0), surf(1, b)], null, "#839e91", 0.77);
      }
      a.setLineDash([]);
      let cells = [];
      for (let j = 0; j < 18; j++)
        for (let i = 0; i < 64; i++) {
          const b1 = (i * TAU) / 64,
            b2 = ((i + 1) * TAU) / 64,
            r1 = j / 18,
            r2 = (j + 1) / 18,
            v = (b1 + b2) / 2;
          const f = [surf(r1, b1), surf(r1, b2), surf(r2, b2), surf(r2, b1)];
          cells.push({ f, depth: (r1 + r2) * sin(v + A), r: r2, v, i, j });
        }
      cells.sort((p, q) => p.depth - q.depth);
      for (const { f, r, v, i, j } of cells) {
        let l = (dark ? 81 : 93) - 16 * r * r - 12 * r * cos(v + A) + 1 * r * sin(v + A);
        const fill = "hsl(161 21% " + l + "%)";
        shape(a, f, fill, fill, 0.92, true);
        shape(a, [f[2], f[3]], null, "rgba(17,60,46,.74)", 0.7);
        if ((i % 2 === 0 && j > 2) || i % 4 === 0)
          shape(a, [f[0], f[3]], null, "rgba(20,64,54,.54)", 0.64);
      }
      shape(
        a,
        sequence(202, (u) => surf(1, u * TAU)),
        null,
        ink,
        1.22
      );
      const cut = sequence(130, (u) => P(2 * u - 1, 0, Z(2 * u - 1, 0)));
      shape(a, cut, null, paper, 3.2);
      shape(a, cut, null, red, 1.8);
      point(a, P(0, 0, 0), 4.15);
      label(a, "0", 177, 182, 15, ink, "center", true);
      const h = surf(1, 0);
      label(a, "x", h[0] + (cos(A) > 0 ? 12 : -12), h[1] - 1, 17, dark ? red : "#7f3521");
    }
    function profile() {
      const a = setup("profile", 460, 248);
      const X = (x) => 225 + 192 * x,
        Y = (y) => 207 - 68 * y;
      for (let k = 1; k <= 5; k++) {
        a.setLineDash([2, 4]);
        shape(
          a,
          [
            [33, Y(k / 2)],
            [417, Y(k / 2)],
          ],
          null,
          dark ? "#425b56" : "#bfcbc1",
          0.83
        );
        a.setLineDash([]);
        label(a, String(k / 2), 24, Y(k / 2), 13, green, "right", true);
      }
      shape(
        a,
        [
          [19, 207],
          [433, 207],
        ],
        null,
        "#819788",
        0.96
      );
      shape(
        a,
        [
          [225, 36],
          [225, 218],
        ],
        null,
        "#819788",
        0.9
      );
      label(a, "x", 444, 208, 16);
      label(a, "−0.001", 33, 225, 13, green, "center", true);
      label(a, "0", 225, 225, 14, green, "center", true);
      label(a, "0.001", 417, 225, 13, green, "center", true);
      for (const [u, col, name] of [
        [0, ink, "0"],
        [1, dark ? "#74b7a9" : "#57857b", "1"],
        [t, red, t.toFixed(2)],
      ]) {
        let f = (x) => 1e6 * (lambda(x / 1000, 0, u) + (u === t ? 0 : bump(x / 1000)));
        if (u === 1) a.setLineDash([6, 3]);
        shape(
          a,
          sequence(210, (v) => [X(2 * v - 1), Y(f(2 * v - 1))]),
          null,
          col,
          u === t ? 2.25 : 1.65
        );
        a.setLineDash([]);
        const start = u === 0 ? 65 : u === 1 ? 193 : 308;
        if (u === 1) a.setLineDash([5, 3]);
        shape(
          a,
          [
            [start, 12],
            [start + 23, 12],
          ],
          null,
          col,
          1.9
        );
        a.setLineDash([]);
        label(a, "t = " + name, start + 32, 12, 15.8, col, "left");
      }
      point(a, [225, Y(0.5)], 3.8, ink);
      point(a, [225, Y(0)], 4.1, red);
    }

    function refreshLegend() {
      t = tick / 100;
      $("value").textContent = "t = " + t.toFixed(2);
      $("time").value = tick;
      $("stops").hidden = follow;
      stops.forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.time) === tick)));
      $("url").hidden = true;
      $("copy").textContent = "复制链接";
      $("time").setAttribute("aria-valuetext", "t = " + t.toFixed(2));
      $("point").textContent = inf ? "看 0 处" : "看 ∞ 处";
      $("chooseLeaf").setAttribute("aria-pressed", String(follow));
      $("chooseLeaf").textContent = follow ? "换回固定零叶" : "让零叶跟随切片";
      let readout;
      if (follow) readout = "每次取经过当前分歧点的零叶，切片始终与它相切。";
      else if (tick === 50) readout = "t = ½　切片经过鞍点，两条交线在这里相交。";
      else if (abs(t - 0.5) > height(0.344, 0)) readout = "切片已移出图中截取的这块零叶。";
      else
        readout =
          tick < 50 ? "切片在鞍点下方，交线向虚轴两侧张开。" : "切片在鞍点上方，交线向实轴两侧张开。";
      if ($("readout").textContent !== readout) $("readout").textContent = readout;
      $("leafNote").textContent = follow
        ? "每次在 H = τF(z) = c 中取 |c| = eᵗ。切片随时间移动，经过分歧点的零叶也随之改变。"
        : "固定一张零叶 H = τF(z) = c，取 |c| = √e。移动时间切片，观察朱色交线在 t = ½ 两侧怎样换向。";
      $("where").textContent = inf ? "w = 1/z = 0" : "z = 0";
      $("real").textContent = inf ? "1/z = x" : "z = x";
      $("leading").textContent =
        ((8 * exp(2 * t)) / (1 + exp(2 * t)) ** 2).toFixed(3) + " |" + (inf ? "w" : "z") + "|²";
    }

    const render = { earth: globe, leaf: saddle, bowl, profile };
    let frame = 0;
    const pending = new Set();
    function draw() {
      frame = 0;
      for (const part of pending) render[part]();
      pending.clear();
    }
    function redraw(part) {
      if (part) pending.add(part);
      else Object.keys(render).forEach((key) => pending.add(key));
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function palette() {
      const style = getComputedStyle(root);
      dark = !!root.closest('[data-md-color-scheme="slate"]');
      paper = style.getPropertyValue("--hm-paper").trim() || (dark ? "#161e23" : "#faf9f3");
      red = style.getPropertyValue("--figure-red").trim() || (dark ? "#ffac8c" : "#a43f23");
      ink = style.getPropertyValue("--figure-ink").trim() || (dark ? "#d4e7df" : "#11392f");
      green = style.getPropertyValue("--figure-muted").trim() || (dark ? "#a5c7bc" : "#46665d");
      redraw();
    }
    function setTime(value) {
      tick = min(75, max(25, Math.round(value)));
      refreshLegend();
      redraw();
    }
    const controller = new AbortController();
    const listen = (target, event, handler) =>
      target.addEventListener(event, handler, { signal: controller.signal });
    // Use integer hundredths for backwards compatibility with existing ?t=36 links.
    function restore() {
      const query = new URLSearchParams(location.search);
      inf = query.get("point") === "inf";
      follow = query.get("leaf") === "follow";
      tilt = inf ? 0.32 : -0.32;
      setTime(Number(query.get("t")) || 50);
    }
    function syncURL() {
      const url = new URL(location.href);
      url.searchParams.set("t", tick);
      url.searchParams.set("point", inf ? "inf" : "0");
      url.searchParams.set("leaf", follow ? "follow" : "fixed");
      if (url.href !== location.href) history.replaceState(history.state, "", url.href);
      return url.href;
    }
    listen($("copy"), "click", async () => {
      const url = syncURL();
      clearTimeout(copyTimer);
      try {
        await navigator.clipboard.writeText(url);
        if (location.href !== url) return;
        $("copy").textContent = "已复制";
        copyTimer = setTimeout(() => { $("copy").textContent = "复制链接"; }, 2100);
      } catch {
        $("copy").textContent = "手动复制";
        $("url").value = url;
        $("url").hidden = false;
        $("url").select();
      }
    });
    listen($("time"), "input", (event) => setTime(event.target.valueAsNumber));
    listen($("time"), "change", syncURL);
    stops.forEach((b) => listen(b, "click", () => {
      setTime(Number(b.dataset.time));
      syncURL();
    }));
    listen($("reset"), "click", () => {
      follow = false;
      inf = false;
      tilt = -0.32;
      angle = { ...init };
      setTime(50);
      syncURL();
    });
    listen($("point"), "click", () => {
      inf = !inf;
      tilt = inf ? 0.32 : -0.32;
      refreshLegend();
      redraw("earth");
      syncURL();
    });
    listen($("chooseLeaf"), "click", () => {
      follow = !follow;
      refreshLegend();
      redraw("leaf");
      syncURL();
    });

    for (const id of Object.keys(init)) {
      const el = $(id);
      let drag = null;
      listen(el, "pointerdown", (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: angle[id], b: tilt };
        el.setPointerCapture(e.pointerId);
      });
      listen(el, "pointermove", (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = (e.clientX - drag.x) / el.clientWidth,
          dy = (e.clientY - drag.y) / el.clientHeight;
        angle[id] = drag.a + dx * 4.8;
        if (id === "earth") tilt = max(-0.87, min(0.87, drag.b + dy * 1.8));
        redraw(id);
      });
      for (const event of ["lostpointercapture", "pointercancel", "pointerup"])
        listen(el, event, (e) => {
          if (drag?.id === e.pointerId) drag = null;
        });
      listen(el, "keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(e.key)) return;
        e.preventDefault();
        const s = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 1;
        if (e.key === "Home") {
          angle[id] = init[id];
          if (id === "earth") tilt = inf ? 0.32 : -0.32;
        } else if (id === "earth" && ["ArrowUp", "ArrowDown"].includes(e.key))
          tilt = max(-0.87, min(0.87, tilt + s * 0.1));
        else angle[id] += s * 0.1;
        redraw(id);
      });
    }

    root.querySelector(".paper-controls").hidden = false;
    root.querySelector(".paper-status").hidden = false;
    root.dataset.ready = "";
    restore();
    palette();
    listen(window, "popstate", restore);
    // Open the derivation before navigating to a cited formula inside it.
    const derivation = root.querySelector(".paper-derivation");
    const reveal = () => {
      if (location.hash === "#model-domain" || location.hash === "#fibre-formula") {
        derivation.open = true;
        document.getElementById(location.hash.slice(1)).scrollIntoView();
      }
    };
    listen(window, "hashchange", reveal);
    root.querySelectorAll('a[href="#model-domain"], a[href="#fibre-formula"]').forEach(link => {
      listen(link, "click", () => { derivation.open = true; });
    });
    reveal();
    const schemes = new MutationObserver(palette);
    schemes.observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
    schemes.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-md-color-scheme"],
    });
    const sizes = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => redraw()) : null;
    for (const id of Object.keys(render)) sizes?.observe($(id));
    listen(window, "resize", () => redraw());
    listen(window, "pageshow", palette);
    return () => {
      clearTimeout(copyTimer);
      controller.abort();
      schemes.disconnect();
      sizes?.disconnect();
      cancelAnimationFrame(frame);
    };
  }
})();
