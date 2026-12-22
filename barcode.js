/* =========================================================================
 * 條碼強化 — 只用傳統影像處理（梯度方向、旋轉裁切、平均與銳化），解碼仍由 ZXing 負責
 *   1. 先看整張，再找「很多平行線」的區塊，任何角度都能轉正
 *   2. 沿著線條方向平均，壓掉雜訊、反光與皺褶
 *   3. 一律驗證檢查碼，寧可說讀不到，也不要查錯商品
 * ========================================================================= */
const BarcodeTool = (() => {
  /* GTIN 檢查碼（EAN-8、UPC-A、EAN-13、GTIN-14 共用） */
  function valid(code) {
    if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
    let sum = 0;
    for (let i = code.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += +code[i] * w;
    return (10 - (sum % 10)) % 10 === +code.at(-1);
  }
  /* UPC-E（8 碼縮短版）還原成 UPC-A，資料庫多半只收完整條碼 */
  function expandUpcE(code) {
    if (!/^[01]\d{7}$/.test(code)) return null;
    const [n, a, b, c, d, e, f, check] = code;
    const body = f <= "2" ? a + b + f + "0000" + c + d + e : f === "3" ? a + b + c + "00000" + d + e : f === "4" ? a + b + c + d + "00000" + e : a + b + c + d + e + "0000" + f;
    const full = n + body + check;
    return valid(full) ? full : null;
  }
  function variants(code) {
    const v = new Set([code]);
    if (code.length === 14) v.add(code.slice(1));                       // GTIN-14 → EAN-13
    if (code.length === 8) { const u = expandUpcE(code); if (u) { v.add(u); v.add("0" + u); } }
    if (code.length === 12) v.add("0" + code);                          // UPC-A → EAN-13
    if (code.length === 13 && code[0] === "0") v.add(code.slice(1));    // EAN-13 → UPC-A
    return [...v];
  }
  /* ZXing 的結果：商品條碼要過檢查碼；CODE-128 只收內容剛好是 GTIN 的 */
  const accept = (text) => {
    const t = String(text || "").replace(/^\]C1|^\(?01\)?(?=\d{14}$)/, "").trim();
    return valid(t) || (t.length === 8 && expandUpcE(t)) ? t : null;
  };

  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  /* 找平行線密集的區塊：每格算梯度的主方向與一致程度 */
  function regions(img, side = 720) {
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = canvas(img.width * k, img.height * k), W = c.width, H = c.height;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, S = 8, cw = Math.floor(W / S), ch = Math.floor(H / S);
    if (cw < 4 || ch < 3) return [];
    const L = new Float32Array(W * H); for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const A = new Float32Array(cw * ch), B = new Float32Array(cw * ch), C = new Float32Array(cw * ch), M = new Float32Array(cw * ch);
    for (let y = 1; y < ch * S - 1; y++) for (let x = 1; x < cw * S - 1; x++) {
      const i = y * W + x, gx = L[i + 1] - L[i - 1], gy = L[i + W] - L[i - W], q = Math.floor(y / S) * cw + Math.floor(x / S);
      A[q] += gx * gx; B[q] += gy * gy; C[q] += gx * gy; M[q] += L[i];
    }
    const best = [];
    const ang = new Float32Array(cw * ch), pow = new Float32Array(cw * ch); let top = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      let a = 0, b = 0, m = 0, n = 0, l = 0;
      for (let j = Math.max(0, y - 1); j <= Math.min(ch - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(cw - 1, x + 1); i++) { const q = j * cw + i; a += A[q]; b += B[q]; m += C[q]; l += M[q]; n++; }
      const sum = a + b, coh = sum ? Math.hypot(a - b, 2 * m) / sum : 0, q = y * cw + x;
      ang[q] = 0.5 * Math.atan2(2 * m, a - b);
      // 除以當地亮度，陰影裡的條碼才不會被亮處蓋過去
      const lum = l / n / S / S; pow[q] = coh > 0.55 && sum / n / S / S > 40 ? (sum / n / S / S) / (lum * lum + 900) * coh * coh : 0; top = Math.max(top, pow[q]);
    }
    const seen = new Uint8Array(cw * ch);
    for (let s = 0; s < pow.length; s++) {
      if (seen[s] || pow[s] < top * 0.09 ) continue;
      const cells = [], stack = [s]; seen[s] = 1; let c2 = 0, s2 = 0, score = 0;
      while (stack.length) {
        const q = stack.pop(), x = q % cw, y = (q - x) / cw; cells.push([x, y]); c2 += Math.cos(2 * ang[q]) * pow[q]; s2 += Math.sin(2 * ang[q]) * pow[q]; score += pow[q];
        for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (i < 0 || j < 0 || i >= cw || j >= ch) continue; const n = j * cw + i;
          if (seen[n] || pow[n] < top * 0.09) continue;
          if (Math.cos(2 * (ang[n] - ang[q])) < 0.8) continue;
          seen[n] = 1; stack.push(n);
        }
      }
      if (cells.length < 8) continue;
      const a = 0.5 * Math.atan2(s2, c2), ux = Math.cos(a), uy = Math.sin(a);
      let p0 = 1e9, p1 = -1e9, r0 = 1e9, r1 = -1e9;
      for (const [x, y] of cells) { const X = (x + 0.5) * S, Y = (y + 0.5) * S, p = X * ux + Y * uy, r = -X * uy + Y * ux; p0 = Math.min(p0, p); p1 = Math.max(p1, p); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
      const w = (p1 - p0 + S) / k, h = (r1 - r0 + S) / k, pm = (p0 + p1) / 2, rm = (r0 + r1) / 2;
      best.push({ x: (pm * ux - rm * uy) / k, y: (pm * uy + rm * ux) / k, w, h, a, score: score * Math.sqrt(cells.length) });
    }
    return best.sort((p, q) => q.score - p.score).slice(0, 4);
  }

  /* 把區塊轉正裁出來，左右留空白邊 */
  function crop(img, r, turn = 0) {
    const w = r.w * 1.32 + 24, h = Math.max(24, r.h * 0.8), k = Math.min(4, Math.max(0.2, 1100 / w)), c = canvas(w * k, Math.min(420, h * k)), g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.rotate(-(r.a + turn)); g.drawImage(img, -r.x, -r.y);
    return c;
  }
  /* 微調角度：線條越直，直向平均後的明暗落差越大 */
  function straighten(img, r) {
    const w = r.w * 1.05, h = Math.max(16, r.h * 0.7), k = Math.min(2, 520 / w), c = canvas(w * k, Math.min(150, h * k)), g = c.getContext("2d", { willReadFrequently: true });
    const score = (t) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.rotate(-(r.a + t)); g.drawImage(img, -r.x, -r.y);
      const d = g.getImageData(0, 0, c.width, c.height).data, p = new Float32Array(c.width);
      for (let i = 0, x = 0; i < d.length; i += 4) { p[x] += d[i + 1]; if (++x === c.width) x = 0; }
      let e = 0; for (let x = 2; x < p.length; x++) e += (p[x] - p[x - 2]) ** 2; return e;
    };
    let best = 0, top = score(0);
    for (const [span, step] of [[0.21, 0.03], [0.02, 0.007]]) { const mid = best; for (let t = -span; t <= span + 1e-6; t += step) { const e = score(mid + t); if (e > top) { top = e; best = mid + t; } } }
    return best;
  }
  /* 沿線條方向平均成一條亮度曲線，再銳化、拉對比，畫成乾淨的條碼 */
  function profile(c, from, to) {
    const W = c.width, y0 = Math.floor(c.height * from), n = Math.max(1, Math.floor(c.height * (to - from))), d = c.getContext("2d").getImageData(0, y0, W, n).data, p = new Float32Array(W);
    for (let y = 0; y < n; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; p[x] += d[i + 3] ? (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / n : 255 / n; }
    return p;
  }
  function flatten(c, from, to, sharp) {
    const W = c.width, p = profile(c, from, to);
    let q = p;
    if (sharp) { q = new Float32Array(W); const R = sharp; for (let x = 0; x < W; x++) { let s = 0, m = 0; for (let j = -R; j <= R; j++) { const v = p[x + j]; if (v !== undefined) { s += v; m++; } } q[x] = p[x] + 2.2 * (p[x] - s / m); } }
    // 每一小段各自拉對比，處理一半亮一半暗
    const out = canvas(W, 48), g = out.getContext("2d"), im = g.createImageData(W, 48), R = Math.round(W / 9);
    for (let x = 0; x < W; x++) {
      let lo = 1e9, hi = -1e9; for (let j = Math.max(0, x - R); j <= Math.min(W - 1, x + R); j += 2) { lo = Math.min(lo, q[j]); hi = Math.max(hi, q[j]); }
      const v = hi - lo < 14 ? 255 : Math.max(0, Math.min(255, ((q[x] - lo) / (hi - lo)) * 255));
      for (let y = 0; y < 48; y++) { const i = (y * W + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    }
    g.putImageData(im, 0, 0); return out;
  }

  /* 模糊條碼：ZXing 量線寬，線條糊在一起就量不準。這裡改用「整段像不像」比對 EAN-13 的 95 格樣板。 */
  const LC = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"].map((x) => [...x].map(Number));
  const RC = LC.map((x) => x.map((v) => 1 - v)), GC = RC.map((x) => [...x].reverse());
  const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  function encode(code) {
    const o = [1, 0, 1], par = PARITY[+code[0]];
    for (let i = 1; i < 7; i++) o.push(...(par[i - 1] === "L" ? LC : GC)[+code[i]]);
    o.push(0, 1, 0, 1, 0); for (let i = 7; i < 13; i++) o.push(...RC[+code[i]]); o.push(1, 0, 1); return o;
  }
  const corr = (a, b, from = 0, n = b.length) => {
    let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
    for (let i = 0; i < n; i++) { const x = a[from + i], y = b[i]; sa += x; sb += y; aa += x * x; bb += y * y; ab += x * y; }
    return (ab - (sa * sb) / n) / Math.sqrt(Math.max(1e-9, (aa - (sa * sa) / n) * (bb - (sb * sb) / n)));
  };
  const soft = (bits, b) => bits.map((v, i) => v * (1 - 2 * b) + ((bits[i - 1] ?? 0) + (bits[i + 1] ?? 0)) * b);
  // 樣板先算好並正規化，比對時只要做內積
  const unit = (a) => { let m = 0; for (const v of a) m += v / a.length; let n = 0; const o = a.map((v) => { const x = v - m; n += x * x; return x; }); n = Math.sqrt(n) || 1; return Float32Array.from(o, (v) => v / n); };
  const near = (v, from, tpl) => { let m = 0, q = 0, s = 0; const n = tpl.length; for (let i = 0; i < n; i++) { const x = v[from + i]; m += x; q += x * x; s += x * tpl[i]; } return s / Math.sqrt(Math.max(1e-9, q - (m * m) / n)); };
  const GUARD = unit(soft([1, 0, 1], 0.2)), MID = unit(soft([0, 1, 0, 1, 0], 0.2));
  const LT = LC.map((x) => unit(soft(x, 0.15))), GT = GC.map((x) => unit(soft(x, 0.15))), RT = RC.map((x) => unit(soft(x, 0.15)));
  /* 取樣：起點 x0、格寬 m 時，95 格各自的深淺 */
  const sample = (dark, x0, m) => { const v = new Float32Array(95); for (let i = 0; i < 95; i++) { const x = x0 + (i + 0.5) * m, a = Math.floor(x), f = x - a; v[i] = (dark[a] ?? 0) * (1 - f) + (dark[a + 1] ?? 0) * f; } return v; };
  function match(c, from, to) {
    const im = flatten(c, from, to, 9), W = im.width, d = im.getContext("2d").getImageData(0, 0, W, 1).data, dark = new Float32Array(W);
    for (let x = 0; x < W; x++) dark[x] = 1 - d[x * 4] / 255;
    const inner = W / 1.32, at = (x) => dark[Math.round(x)] ?? 0;
    // 先用左、中、右三組固定線找起點與格寬
    const spots = [];
    for (let w = inner * 0.76; w <= inner * 1.08; w += 2.2) { const m = w / 95; for (let x0 = 0; x0 + w < W; x0 += m / 4) {
      if (at(x0 + 0.5 * m) <= at(x0 + 1.5 * m) || at(x0 + 94.5 * m) <= at(x0 + 93.5 * m) || at(x0 - 3 * m) + at(x0 + w + 3 * m) >= 0.7) continue;
      const v = sample(dark, x0, m), g = near(v, 0, GUARD) + near(v, 45, MID) + near(v, 92, GUARD); if (g > 1.7) spots.push([g, v]);
    } }
    spots.sort((p, q) => q[0] - p[0]);
    let best = null;
    for (const [, v] of spots.slice(0, 260)) {
      let left = "", par = "", right = "";
      for (let i = 0; i < 6; i++) {
        let e = -9, n = 0, k = "L"; for (let q = 0; q < 10; q++) { const l = near(v, 3 + i * 7, LT[q]), g = near(v, 3 + i * 7, GT[q]); if (l > e) { e = l; n = q; k = "L"; } if (g > e) { e = g; n = q; k = "G"; } }
        left += n; par += k;
        e = -9; for (let q = 0; q < 10; q++) { const r = near(v, 50 + i * 7, RT[q]); if (r > e) { e = r; n = q; } } right += n;
      }
      const first = PARITY.indexOf(par); if (first < 0) continue;
      const code = first + left + right; if (!valid(code)) continue;
      const bits = encode(code), e = Math.max(...[0.05, 0.15, 0.25].map((b) => corr(v, soft(bits, b))));
      if (!best || e > best.e) best = { code, e };
    }
    return best && best.e > 0.86 ? best.code : null;
  }

  /* 糊到相鄰線條混在一起：不看單一線條，改成「假設一組號碼 → 模擬它糊掉的樣子 → 跟照片比」，逐碼調整到最像 */
  const blurred = (bits, s) => {
    const R = Math.ceil(s * 3), k = []; let t = 0; for (let i = -R; i <= R; i++) { const v = Math.exp(-(i * i) / (2 * s * s)); k.push(v); t += v; }
    const o = new Float32Array(95); for (let i = 0; i < 95; i++) { let v = 0; for (let j = -R; j <= R; j++) v += (bits[i + j] ?? 0) * k[j + R]; o[i] = v / t; } return o;
  };
  const flat = (v) => { const o = new Float32Array(95); for (let i = 0; i < 95; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - 10); j <= Math.min(94, i + 10); j++) { s += v[j]; n++; } o[i] = v[i] - s / n; } return unit(o); };
  const dot = (a, b) => { let s = 0; for (let i = 0; i < 95; i++) s += a[i] * b[i]; return s; };
  const ALL = Array.from({ length: 95 }, () => null), BASE = (() => { const b = new Array(95).fill(0); [0, 2, 46, 48, 92, 94].forEach((i) => (b[i] = 1)); return b; })();
  // 模糊、去平均都是線性的：先算好每一碼在每個位置的貢獻，加總就是整條
  function parts(s) {
    const hp = (bits) => { const v = blurred(bits, s), o = new Float32Array(95); for (let i = 0; i < 95; i++) { let q = 0, n = 0; for (let j = Math.max(0, i - 10); j <= Math.min(94, i + 10); j++) { q += v[j]; n++; } o[i] = v[i] - q / n; } return o; };
    const put = (seg, at) => { const b = ALL.map(() => 0); seg.forEach((v, i) => (b[at + i] = v)); return hp(b); };
    return { base: hp(BASE), left: Array.from({ length: 6 }, (_, i) => [...LC, ...GC].map((x) => put(x, 3 + i * 7))), right: Array.from({ length: 6 }, (_, i) => RC.map((x) => put(x, 50 + i * 7))) };
  }
  const SIG = [0.6, 0.8, 1, 1.2]; let PT = null;
  const cosine = (v, sum) => { let m = 0, q = 0, s = 0; for (let i = 0; i < 95; i++) { m += sum[i]; q += sum[i] * sum[i]; s += sum[i] * v[i]; } return s / Math.sqrt(Math.max(1e-9, q - (m * m) / 95)); };
  // 從中間往外找：連續空白超過幾格就是條碼的左右邊
  function edges(c, from, to, modules = 95) {
    const W = c.width, dark = profile(c, from, to).map((v) => 255 - v), g = W / 1.32 / modules;
    let base = 255, hi = 0; for (let x = Math.round(W * 0.08); x < W * 0.92; x++) { base = Math.min(base, dark[x]); if (x > W * 0.3 && x < W * 0.7) hi = Math.max(hi, dark[x]); }
    const cut = base + (hi - base) * 0.32;
    const edge = (dir) => { let last = W >> 1; for (let x = W >> 1; x >= 0 && x < W && Math.abs(x - last) < g * 6; x += dir) if (dark[x] > cut) last = x; return last; };
    const L0 = edge(-1), R0 = edge(1), m0 = (R0 - L0) / modules; return m0 < g * 0.7 ? null : { dark, L0, R0, m0 };
  }
  /* 8 碼短條碼：13 碼條碼的一小段有時會湊成合法的 8 碼，所以要整條 67 格都對得上才算 */
  const encode8 = (code) => [1, 0, 1, ...[0, 1, 2, 3].flatMap((i) => LC[+code[i]]), 0, 1, 0, 1, 0, ...[4, 5, 6, 7].flatMap((i) => RC[+code[i]]), 1, 0, 1];
  function whole(c, code) {
    if (!valid(code) || code.length > 13) return false;
    const bits = code.length === 8 ? encode8(code) : encode(code.padStart(13, "0")), n = bits.length, soft3 = [0.05, 0.15, 0.25].map((k) => soft(bits, k));
    let best = 0;
    for (const [from, to] of [[0.3, 0.7], [0.12, 0.45], [0.55, 0.88]]) {
      const E = edges(c, from, to, n); if (!E) continue;
      for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) for (const turn of [0, 1]) {
        const x0 = E.L0 + a * E.m0, m = (E.R0 + b * E.m0 - x0) / n, v = []; for (let i = 0; i < n; i++) v.push(E.dark[Math.round(x0 + (i + 0.5) * m)] ?? 0);
        if (turn) v.reverse(); for (const t of soft3) best = Math.max(best, corr(v, t));
      }
    }
    return best > 0.85;
  }
  function fit(c, from, to) {
    PT ||= SIG.map(parts);
    const E = edges(c, from, to); if (!E) return null;
    const { dark, L0, R0, m0 } = E, tries = [];
    for (let a = -1.5; a <= 1.5; a += 0.3) for (let b = -1.5; b <= 1.5; b += 0.3) { const x0 = L0 + a * m0, m = (R0 + b * m0 - x0) / 95, v = flat(sample(dark, x0, m)); tries.push([cosine(v, PT[1].base), v]); }
    const found = new Map();
    for (const [, v] of tries) for (const P of PT) {
      const pickd = Array(12).fill(0), sum = Float32Array.from(P.base);
      const add = (a, k) => { for (let i = 0; i < 95; i++) sum[i] += a[i] * k; };
      for (let i = 0; i < 12; i++) add((i < 6 ? P.left[i] : P.right[i - 6])[0], 1);
      let e = -1;
      for (let round = 0; round < 5; round++) {
        let moved = false;
        for (let i = 0; i < 12; i++) {
          const set = i < 6 ? P.left[i] : P.right[i - 6]; add(set[pickd[i]], -1);
          let b = -9, w = 0; for (let n = 0; n < set.length; n++) { add(set[n], 1); const q = cosine(v, sum); if (q > b) { b = q; w = n; } add(set[n], -1); }
          if (w !== pickd[i]) moved = true; pickd[i] = w; add(set[w], 1); e = b;
        }
        if (!moved) break;
      }
      const first = PARITY.indexOf(pickd.slice(0, 6).map((n) => (n > 9 ? "G" : "L")).join("")); if (first < 0) continue;
      const code = first + pickd.map((n) => n % 10).join(""); if (!valid(code)) continue;
      if (e > (found.get(code) || 0)) found.set(code, e);
    }
    const rank = [...found].sort((a, b) => b[1] - a[1]);
    // 要非常像，而且明顯贏過其他合理號碼
    return rank.length && rank[0][1] > 0.95 && (!rank[1] || rank[0][1] - rank[1][1] > 0.03) ? rank[0][0] : null;
  }

  function reader(ZX) {
    const F = ZX.BarcodeFormat, T = ZX.DecodeHintType, hints = new Map([[T.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128]], [T.TRY_HARDER, true]]);
    const r = new ZX.MultiFormatReader();
    return (c) => {
      for (const B of [ZX.HybridBinarizer, ZX.GlobalHistogramBinarizer]) {
        try { const t = accept(r.decode(new ZX.BinaryBitmap(new B(new ZX.HTMLCanvasElementLuminanceSource(c))), hints).getText()); if (t) return t; } catch { /* 這個方法讀不到 */ }
      }
      return null;
    };
  }

  /* 從照片找條碼。alive() 回傳 false 就停止（使用者已換別的照片） */
  async function find(ZX, img, alive = () => true, hint = null) {
    if (!ZX.MultiFormatReader) return hint;
    const read = reader(ZX), started = performance.now(), seen = new Map(), crops = [];
    const pause = () => new Promise((r) => setTimeout(r)), late = () => !alive() || performance.now() - started > 12000;
    // 採用的條件：跟照片上整條線條吻合，或兩次獨立讀到同一組（短碼容易是長碼的一小段，一定要吻合）
    const check = (t, c) => {
      if (!t) return null;
      const n = (seen.get(t) || 0) + 1; seen.set(t, n);
      if (c ? whole(c, t) : crops.some((k) => whole(k, t))) return t;
      return n > 1 && t.length > 8 ? t : null;
    };
    check(hint);
    for (const side of [1400, 900]) {
      const k = Math.min(1, side / Math.max(img.width, img.height)), c = canvas(img.width * k, img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const t = check(read(c)); if (t) return t;
      await pause(); if (!alive()) return null;
      if (k === 1) break;
    }
    // 縮小看找得快；條碼很小時線條會糊在一起，再用較大的圖找一次
    const fine = Math.max(img.width, img.height) > 900 ? regions(img, 1700) : [], coarse = regions(img), spots = [];
    for (let i = 0; i < 4; i++) for (const r of [coarse[i], fine[i]]) if (r && !spots.some((q) => Math.hypot(q.x - r.x, q.y - r.y) < r.w * 0.12 && Math.abs(q.w / r.w - 1) < 0.15)) spots.push(r);
    // 由快到慢：先把每個候選區塊都試過簡單的，再回頭用比較花時間的方法
    for (const r of spots) {
      if (late()) return null;
      const c = crop(img, r, straighten(img, r)); crops.push(c);
      for (const t of seen.keys()) if (whole(c, t)) return t;
      const raw = read(c), t = check(raw, c); if (t) return t;
      // 袋子彎曲時整條對不上：在不同高度、角度各讀一次，有兩次相同才算（短碼不適用）
      if (raw && raw.length > 8) {
        const strip = (a, b) => { const k = canvas(c.width, c.height * (b - a)); k.getContext("2d").drawImage(c, 0, -c.height * a); return k; };
        for (const again of [() => strip(0, 0.36), () => strip(0.32, 0.68), () => strip(0.64, 1), () => crop(img, r, 0.06), () => crop(img, r, -0.06)]) {
          const u = check(read(again()), c); if (u) return u;
        }
      }
      await pause();
    }
    const agree = (fn, bands) => { const v = new Map(); for (const [a, b] of bands) { const t = fn(a, b); if (!t) continue; v.set(t, (v.get(t) || 0) + 1); if (v.get(t) > 1) return t; } return null; };
    const BANDS = [[0.25, 0.75], [0.12, 0.5], [0.5, 0.88]];
    for (const c of crops) { if (late()) return null; const t = agree((a, b) => match(c, a, b), BANDS); if (t) return t; await pause(); }
    for (const c of crops) { if (late()) return null; const t = agree((a, b) => fit(c, a, b), BANDS); if (t) return t; await pause(); }
    for (const c of crops) for (const [a, b] of [[0.3, 0.7], [0.1, 0.5], [0.5, 0.9]]) for (const s of [0, 5, 9, 14]) {
      if (late()) return null;
      const t = check(read(flatten(c, a, b, s)), c); if (t) return t;
    }
    // UPC-E 格數不同，兩次讀到同一組才採用
    return [...seen].find(([t, n]) => n > 1 && !valid(t) && expandUpcE(t))?.[0] || null;
  }
  return { valid, variants, expandUpcE, accept, find, regions, encode, encode8 };
})();
