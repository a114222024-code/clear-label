/* =========================================================================
 * 安心成分 — 分享避開清單（D，Claude）
 *   清單內容放在網址的 # 後面：瀏覽器不會把 # 後面送到伺服器，所以不經過任何主機。
 *   打開連結的人要先看過內容、按下確認才會套用。
 * ========================================================================= */
const ShareList = (() => {
  const toB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  const clean = (s, max) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);

  // 名字預設不放進連結，使用者勾選才放
  function encode(profile, name) {
    const o = { v: 1, c: [...new Set(profile.conds || [])] };
    const custom = clean(profile.custom, 200), n = clean(name, 24);
    if (custom) o.x = custom;
    if (n) o.n = n;
    return toB64(JSON.stringify(o));
  }
  // 只接受已知的項目；格式不對、內容是空的都當作沒有分享
  function decode(hash, known) {
    try {
      const m = /^#?share=([A-Za-z0-9_-]{4,2000})$/.exec(hash || "");
      if (!m) return null;
      const o = JSON.parse(fromB64(m[1]));
      if (!o || o.v !== 1 || !Array.isArray(o.c)) return null;
      const conds = [...new Set(o.c.filter((k) => typeof k === "string" && known.includes(k)))].slice(0, 40);
      const custom = clean(o.x, 200), name = clean(o.n, 24);
      return conds.length || custom ? { conds, custom, name } : null;
    } catch { return null; }
  }
  const link = (href, code) => href.replace(/#.*$/, "") + "#share=" + code;

  // QR 產生器用到才載入（純 JavaScript，非深度學習）；離線時改用複製連結
  let lib = null;
  function qr() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    return lib || (lib = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
      s.onload = () => (window.qrcode ? ok(window.qrcode) : no(new Error("qr")));
      s.onerror = () => { lib = null; no(new Error("qr")); };
      document.head.append(s);
    }));
  }
  return { encode, decode, link, qr };
})();
