// Interactive hero grid (ported from the previous dark homepage, recoloured for light mode)
(function () {
  var cv = document.querySelector(".hero-mesh");
  if (!cv) return;
  var self = { _cv: cv, _motionOn: true };
  function drawMesh(t) {
    const cv = self._cv;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > (window.innerHeight || 2000)) { self._lastT = t; return; }
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = self._ctx && self._ctx.canvas === cv ? self._ctx : (self._ctx = cv.getContext('2d'));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const dt = Math.min(50, Math.max(1, t - (self._lastT || t - 16)));
    self._lastT = t;
    const f = dt / 16.667; // 1 at 60fps
    const follow = (tau) => 1 - Math.exp(-dt / tau);

    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    const physics = self._motionOn && !reduce;

    // ---- pointer -------------------------------------------------------
    // Until the visitor first moves the mouse, the light is parked on the right.
    const parked = !self._touched;
    const raw = parked ? { x: w * 0.74, y: (w < 700 ? h * 0.24 : h * 0.5) } : (self._target || { x: w * 0.74, y: (w < 700 ? h * 0.24 : h * 0.5) });
    const on = parked || self._hover;
    const prevPresence = self._pr || 0;
    self._pr = prevPresence + ((on ? 1 : 0) - prevPresence) * follow(on ? 180 : 380);
    const presence = self._pr;

    if (!self._p) { self._p = { x: raw.x, y: raw.y }; self._s = { x: raw.x, y: raw.y }; self._d = { x: raw.x, y: raw.y }; self._ring = { x: raw.x, y: raw.y }; self._pv = { x: 0, y: 0 }; }
    if (on && prevPresence < 0.04) { // re-entering: start where the cursor is, don't glide across the page
      self._p.x = self._s.x = self._d.x = self._ring.x = raw.x;
      self._p.y = self._s.y = self._d.y = self._ring.y = raw.y;
    }
    const lpx = self._p.x, lpy = self._p.y;
    if (on) { self._p.x = raw.x; self._p.y = raw.y; }
    // pointer velocity (px per 60fps frame), lightly smoothed
    const vx = (self._p.x - lpx) / f, vy = (self._p.y - lpy) / f;
    self._pv.x += (vx - self._pv.x) * 0.5; self._pv.y += (vy - self._pv.y) * 0.5;
    const pvx = Math.max(-60, Math.min(60, self._pv.x)), pvy = Math.max(-60, Math.min(60, self._pv.y));

    // light, dot and ring each trail the cursor a bit more than the last
    const fs = follow(170), fd = follow(70), fr = follow(320);
    self._s.x += (self._p.x - self._s.x) * fs; self._s.y += (self._p.y - self._s.y) * fs;
    self._d.x += (self._p.x - self._d.x) * fd; self._d.y += (self._p.y - self._d.y) * fd;
    self._ring.x += (self._p.x - self._ring.x) * fr; self._ring.y += (self._p.y - self._ring.y) * fr;
    const sx = self._s.x, sy = self._s.y, ppx = self._p.x, ppy = self._p.y;

    // ---- grid ----------------------------------------------------------
    const S = 36;
    const cols = Math.ceil(w / S) + 3, rows = Math.ceil(h / S) + 3;
    const gx0 = (w - (cols - 1) * S) / 2, gy0 = (h - (rows - 1) * S) / 2;
    const N = cols * rows;
    if (!self._ox || self._ox.length !== N) {
      self._ox = new Float32Array(N); self._oy = new Float32Array(N);
      self._vx = new Float32Array(N); self._vy = new Float32Array(N);
      self._X = new Float32Array(N); self._Y = new Float32Array(N); self._I = new Float32Array(N);
    }
    const ox = self._ox, oy = self._oy, nvx = self._vx, nvy = self._vy, X = self._X, Y = self._Y, I = self._I;

    const SIG = 118;            // size of the light
    const inv2s = 1 / (2 * SIG * SIG);
    const PSIG = 105;           // reach of the cursor's push
    const invP = 1 / (2 * PSIG * PSIG);
    const K = 0.07, DAMP = Math.pow(0.885, f), BULGE = 13, DRAG = 0.05;
    const maxOff = S * 0.85;

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const n = j * cols + i;
        const rx = gx0 + i * S, ry = gy0 + j * S;
        // spring-mass node: the cursor drags it along and bulges it outward, then it wobbles back
        const dx = rx - ppx, dy = ry - ppy;
        const d2 = dx * dx + dy * dy;
        let txo = 0, tyo = 0;
        if (d2 < 160000 && presence > 0.01) {
          const infl = Math.exp(-d2 * invP) * presence;
          const d = Math.sqrt(d2) + 0.0001;
          const b = BULGE * infl * (d / (d + 46));
          txo = (dx / d) * b; tyo = (dy / d) * b;
          if (physics) { nvx[n] += pvx * infl * DRAG * f; nvy[n] += pvy * infl * DRAG * f; }
        }
        if (physics) {
          nvx[n] += (txo - ox[n]) * K * f; nvy[n] += (tyo - oy[n]) * K * f;
          nvx[n] *= DAMP; nvy[n] *= DAMP;
          ox[n] += nvx[n] * f; oy[n] += nvy[n] * f;
          const m2 = ox[n] * ox[n] + oy[n] * oy[n];
          if (m2 > maxOff * maxOff) { const m = maxOff / Math.sqrt(m2); ox[n] *= m; oy[n] *= m; }
        } else { ox[n] = txo; oy[n] = tyo; }
        const x = rx + ox[n], y = ry + oy[n];
        X[n] = x; Y[n] = y;
        const ex = x - sx, ey = y - sy;
        I[n] = Math.exp(-(ex * ex + ey * ey) * inv2s) * presence;
      }
    }

    // ---- lines: grid + one diagonal, barely there until the light hits them
    const BK = 12;
    const paths = self._paths || (self._paths = []);
    for (let b = 0; b < BK; b++) paths[b] = null;
    const base = new Path2D();
    const add = (a, c) => {
      const k = (I[a] + I[c]) * 0.5;
      if (k < 0.02) { base.moveTo(X[a], Y[a]); base.lineTo(X[c], Y[c]); return; }
      const bi = Math.min(BK - 1, (k * BK) | 0);
      const p = paths[bi] || (paths[bi] = new Path2D());
      p.moveTo(X[a], Y[a]); p.lineTo(X[c], Y[c]);
    };
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const n = j * cols + i;
        add(n, n + 1); add(n, n + cols); add(n, n + cols + 1);
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(17,19,18,0.05)';
    ctx.stroke(base);
    for (let b = 0; b < BK; b++) {
      if (!paths[b]) continue;
      const k = (b + 0.5) / BK;
      ctx.strokeStyle = 'rgba(196,164,122,' + (0.03 + 0.5 * Math.pow(k, 1.15)).toFixed(3) + ')';
      ctx.stroke(paths[b]);
    }

    // ---- nodes: tiny dim dots; inside the light they become soft glowing points
    if (!self._glow) {
      const gc = document.createElement('canvas'); gc.width = gc.height = 64;
      const g2 = gc.getContext('2d');
      const gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(196,164,122,1)');
      gr.addColorStop(0.18, 'rgba(196,164,122,0.75)');
      gr.addColorStop(0.45, 'rgba(196,164,122,0.16)');
      gr.addColorStop(1, 'rgba(196,164,122,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      self._glow = gc;
    }
    ctx.fillStyle = 'rgba(17,19,18,0.14)';
    for (let n = 0; n < N; n++) {
      if (I[n] < 0.03) ctx.fillRect(X[n] - 0.6, Y[n] - 0.6, 1.2, 1.2);
    }
    for (let n = 0; n < N; n++) {
      const k = I[n];
      if (k < 0.03) continue;
      ctx.globalAlpha = Math.min(1, 0.12 + k * 0.95);
      ctx.fillStyle = '#C4A47A';
      ctx.beginPath(); ctx.arc(X[n], Y[n], 0.7 + k * 1.5, 0, 6.2832); ctx.fill();
      if (k > 0.22) {
        const r = 4 + k * 9;
        ctx.globalAlpha = Math.min(1, (k - 0.22) * 1.15);
        ctx.drawImage(self._glow, X[n] - r, Y[n] - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;

    // ---- cursor companions: a small dot close behind, a thin ring further behind
    if (presence > 0.02) {
      ctx.strokeStyle = 'rgba(196,164,122,' + (0.2 * presence).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(self._ring.x, self._ring.y, 16, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = 'rgba(196,164,122,' + (0.95 * presence).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(self._d.x, self._d.y, 2.6, 0, 6.2832); ctx.fill();
    }
  }
  var hero = cv.parentElement;
  hero.addEventListener("pointermove", function (e) { var r = cv.getBoundingClientRect(); self._target = { x: e.clientX - r.left, y: e.clientY - r.top }; self._hover = true; self._touched = true; });
  hero.addEventListener("pointerleave", function () { self._hover = false; self._touched = true; });
  var loop = function (t) { requestAnimationFrame(loop); drawMesh(t); };
  requestAnimationFrame(loop);
})();
