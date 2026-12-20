const { test } = require("node:test");
const assert = require("node:assert/strict");
const { associate } = require("../docs/javascripts/math-playground.js");
const dot = (p, q) => p.reduce((s, v, i) => s + v * q[i], 0);
const close = (x, y) => assert.ok(Math.abs(x-y) < 1e-7);

test("the waist becomes a straight line", () => {
  for (const u of [-Math.PI, -1, 0, .86, Math.PI]) {
    const a = associate(u, 0, 0), b = associate(u, 0, Math.PI/2);
    close(Math.hypot(...a), 1); close(a[2], 0);
    close(Math.hypot(b[0], b[1]), 0); close(b[2], u);
  }
});

test("all intermediate patches have the same first fundamental form", () => {
  const h = .00001;
  for (const a of [0, .24, .81, 1.41, Math.PI/2]) {
    for (const [u, v] of [[-Math.PI, 0], [.86, 0], [Math.PI, 0], [.32, 1.34], [-.82, -1.2], [-2.43, .04]]) {
      const diff = (p, q) => p.map((x, i) => (x-q[i])/(2*h));
      const du = diff(associate(u+h,v,a), associate(u-h,v,a));
      const dv = diff(associate(u,v+h,a), associate(u,v-h,a));
      close(dot(du,dv), 0);
      close(dot(du,du), Math.cosh(v)**2);
      close(dot(dv,dv), Math.cosh(v)**2);
    }
  }
});
