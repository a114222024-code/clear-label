/* =========================================================================
 * 開場：3D 旋轉的病毒（Canvas 2D，自己做投影，不用 3D 引擎）
 *   - 棘突分布在球面上（費波那契球面取點），每幀旋轉後投影，依前後順序繪製 → 有遮擋
 *   - 效能：棘突頭、桿菌、光暈都先畫成「貼圖」（離屏 canvas），每幀只用 drawImage 貼上
 *   - Opening.update(op)：op = 0~1 的潛入進度，病毒放大、曲速光線、衝擊波
 * ========================================================================= */
const Opening = (() => {
  const cv = document.getElementById("openCanvas");
  const ctx = cv.getContext("2d");
  const root = document.getElementById("opening");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, S = 0, dpr = 1, dive = 0, born = performance.now(), mx = 0, my = 0, visible = true;
  let knobFront, knobBack, glow, bugs = [];

  const N = 60;
  const pts = Array.from({ length: N }, (_, i) => {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const spots = Array.from({ length: 36 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 36) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + 1.1;
    return [Math.cos(a) * r, y, Math.sin(a) * r, 0.05 + ((i * 7) % 5) * 0.012];
  });
  const BAC = [
    { x: -.42, y: -.32, z: .2, rot: 0.2, len: 1.6, hue: 185 }, { x: .4, y: -.36, z: .9, rot: 1.3, len: 2.1, hue: 330 },
    { x: -.3, y: .38, z: .5, rot: 2.6, len: 2.6, hue: 200 }, { x: .46, y: .3, z: .15, rot: 3.9, len: 1.6, hue: 20 },
    { x: .1, y: .46, z: .8, rot: 5.2, len: 2.1, hue: 175 }, { x: -.48, y: .05, z: .6, rot: 0.5, len: 2.6, hue: 300 },
  ];
  const dust = Array.from({ length: 90 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), ph: Math.random() * 6.3 }));
  const rays = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.283, r: 0.15 + Math.random() * 0.9, l: 0.1 + Math.random() * 0.35 }));

  const sprite = (w, h, draw) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); draw(c.getContext("2d"), c.width, c.height); return c; };
  function buildSprites() {
    const k = 64;
    knobFront = sprite(k * 2, k * 2, (g, w) => {
      const r = w / 2;
      const halo = g.createRadialGradient(r, r, 0, r, r, r); halo.addColorStop(0, "rgba(255,110,160,.55)"); halo.addColorStop(1, "rgba(255,110,160,0)");
      g.fillStyle = halo; g.fillRect(0, 0, w, w);
      const b = g.createRadialGradient(r * 0.82, r * 0.82, 2, r, r, r * 0.5);
      b.addColorStop(0, "#ffe7cc"); b.addColorStop(0.45, "#ff7aa0"); b.addColorStop(1, "#7b1d4b");
      g.fillStyle = b; g.beginPath(); g.arc(r, r, r * 0.5, 0, 6.29); g.fill();
    });
    knobBack = sprite(k, k, (g, w) => {
      const r = w / 2, b = g.createRadialGradient(r * 0.8, r * 0.8, 1, r, r, r);
      b.addColorStop(0, "#b56886"); b.addColorStop(0.5, "#6a2443"); b.addColorStop(1, "#2a0c1c");
      g.fillStyle = b; g.beginPath(); g.arc(r, r, r, 0, 6.29); g.fill();
    });
    glow = sprite(256, 256, (g, w) => {
      const r = w / 2, b = g.createRadialGradient(r, r, r * 0.3, r, r, r);
      b.addColorStop(0, "rgba(80,220,240,.5)"); b.addColorStop(0.6, "rgba(80,220,240,.12)"); b.addColorStop(1, "rgba(80,220,240,0)");
      g.fillStyle = b; g.fillRect(0, 0, w, w);
    });
    // 桿菌貼圖（模糊只在這裡算一次）
    bugs = BAC.map((b) => {
      const len = S * 0.1 * b.len, w = S * 0.05, blur = b.z >= 0.5 ? (b.z - 0.5) * 16 + 2 : (0.5 - b.z) * 9, pad = blur * 3 + w * 2;
      return sprite(len + w * 5 + pad * 2, w + pad * 2, (g, cw, ch) => {
        g.translate(pad, ch / 2);
        if (blur > 0.5 && "filter" in g) g.filter = `blur(${blur}px)`;
        const gr = g.createLinearGradient(0, -w / 2, 0, w / 2);
        gr.addColorStop(0, `hsla(${b.hue},90%,78%,.9)`); gr.addColorStop(0.5, `hsla(${b.hue + 20},70%,38%,.75)`); gr.addColorStop(1, `hsla(${b.hue + 60},90%,60%,.9)`);
        g.fillStyle = gr; g.beginPath(); g.roundRect(0, -w / 2, len, w, w / 2); g.fill();
        g.strokeStyle = `hsla(${b.hue},100%,85%,.5)`; g.lineWidth = Math.max(1, w * 0.05); g.stroke();
        g.beginPath(); g.moveTo(len, 0);
        for (let i = 1; i <= 14; i++) g.lineTo(len + i * w * 0.32, Math.sin(i * 0.9) * w * 0.25);
        g.strokeStyle = `hsla(${b.hue},100%,80%,.4)`; g.stroke();
      });
    });
  }
  function resize() {
    dpr = Math.min(1.75, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight; S = Math.min(W, H);
    cv.width = W * dpr; cv.height = H * dpr;
    buildSprites();
  }
  addEventListener("resize", resize);
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const rot = (p, ax, ay) => {
    let [x, y, z] = p, c = Math.cos(ay), s = Math.sin(ay);
    [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(ax); s = Math.sin(ax);
    [y, z] = [y * c - z * s, y * s + z * c];
    return [x, y, z];
  };

  function drawBug(i, cx, cy, t, front) {
    const b = BAC[i], img = bugs[i];
    const k = (0.5 + b.z) * (1 + dive * (front ? 3 : 2));
    const x = cx + b.x * W * k * (front ? 1.1 : 1) + Math.sin(t * 0.3 + b.rot) * 14, y = cy + b.y * H * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(b.rot + t * (front ? -0.04 : 0.05)); ctx.scale(k, k);
    ctx.globalAlpha = front ? 0.8 : 0.6;
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function draw(now) {
    const t = (now - born) / 1000;
    const intro = reduce ? 1 : Math.min(1, t / 2.2), e = 1 - Math.pow(1 - intro, 3);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const land = W > H;
    const cx = W * (land ? 0.6 : 0.5) * (1 - dive) + W * 0.5 * dive + mx * 30 * (1 - dive);
    const cy = H * (land ? 0.5 : 0.42) * (1 - dive) + H * 0.5 * dive + my * 20 * (1 - dive);

    // 微粒
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgb(140,240,255)";
    for (const d of dust) {
      const z = (d.z + dive * 0.8) % 1, k = 0.3 + z * 1.6;
      ctx.globalAlpha = 0.28 * z * e;
      ctx.fillRect(cx + (d.x * W * 0.7 + Math.sin(t * 0.2 + d.ph) * 10) * k, cy + (d.y * H * 0.7 + Math.cos(t * 0.17 + d.ph) * 10) * k, 1 + z * 2.4, 1 + z * 2.4);
    }
    // 潛入時的曲速光線
    if (dive > 0.02) {
      ctx.lineCap = "round";
      for (const r of rays) {
        const R0 = (r.r + dive * 0.6) * S, R1 = R0 + r.l * S * dive * 2.2;
        ctx.globalAlpha = Math.min(1, dive * 1.6) * 0.75;
        ctx.strokeStyle = r.a % 1 < 0.5 ? "rgb(120,240,255)" : "rgb(255,120,180)";
        ctx.lineWidth = 1 + dive * 2.5;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(r.a) * R0, cy + Math.sin(r.a) * R0); ctx.lineTo(cx + Math.cos(r.a) * R1, cy + Math.sin(r.a) * R1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    BAC.forEach((b, i) => b.z < 0.5 && drawBug(i, cx, cy, t, false));

    // 病毒本體
    const R = S * (land ? 0.27 : 0.31) * (0.75 + 0.25 * e) * (1 + Math.sin(t * 0.7) * 0.015) * (1 + dive * dive * 9);
    const ay = t * 0.2 + mx * 0.6, ax = 0.35 + Math.sin(t * 0.13) * 0.12 + my * 0.4;
    const P = pts.map((p) => rot(p, ax, ay));
    ctx.globalAlpha = e;
    ctx.drawImage(glow, cx - R * 1.9, cy - R * 1.9, R * 3.8, R * 3.8);
    ctx.lineCap = "round";
    const spike = (p, front) => {
      const f = 1 / (1 - p[2] * 0.12);
      ctx.strokeStyle = front ? "rgba(255,140,185,.95)" : "rgba(110,60,95,.7)";
      ctx.lineWidth = R * 0.042 * f;
      ctx.beginPath(); ctx.moveTo(cx + p[0] * R * 0.97 * f, cy + p[1] * R * 0.97 * f); ctx.lineTo(cx + p[0] * R * 1.31 * f, cy + p[1] * R * 1.31 * f); ctx.stroke();
      const kr = R * 0.085 * f, kx = cx + p[0] * R * 1.38 * f, ky = cy + p[1] * R * 1.38 * f;
      if (front) ctx.drawImage(knobFront, kx - kr * 2, ky - kr * 2, kr * 4, kr * 4);
      else ctx.drawImage(knobBack, kx - kr, ky - kr, kr * 2, kr * 2);
    };
    for (const p of P) if (p[2] < 0) spike(p, false);
    const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
    body.addColorStop(0, "#c9fbff"); body.addColorStop(0.25, "#4fc4d6"); body.addColorStop(0.65, "#13586a"); body.addColorStop(1, "#061e26");
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgb(160,245,255)";
    for (const sp of spots) {
      const p = rot(sp, ax, ay);
      if (p[2] < 0.05) continue;
      const r = R * sp[3] * (0.4 + p[2] * 0.6);
      ctx.globalAlpha = 0.18 * p[2] * e;
      ctx.beginPath(); ctx.ellipse(cx + p[0] * R, cy + p[1] * R, r, r * (0.5 + 0.5 * p[2]), Math.atan2(p[1], p[0]), 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = e;
    const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rim.addColorStop(0, "rgba(120,240,255,.95)"); rim.addColorStop(0.5, "rgba(255,90,160,.9)"); rim.addColorStop(1, "rgba(255,170,80,.95)");
    ctx.strokeStyle = rim; ctx.lineWidth = R * 0.028;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.99, 0, 6.29); ctx.stroke();
    for (const p of P) if (p[2] >= 0) spike(p, true);
    ctx.globalAlpha = 1;

    BAC.forEach((b, i) => b.z >= 0.5 && drawBug(i, cx, cy, t, true));
  }

  function loop(now) {
    if (visible && !document.hidden) draw(now);
    requestAnimationFrame(loop);
  }
  resize();
  requestAnimationFrame(loop);

  return {
    update(op) {
      if (op === dive && op !== 0) return;
      dive = op;
      visible = op < 0.999;
      root.style.setProperty("--op", op.toFixed(4));
      root.style.visibility = visible ? "visible" : "hidden";
    },
  };
})();
