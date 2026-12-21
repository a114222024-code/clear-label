// 進階檢查測試：node tests/test_checkup.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.window = global;
eval(["allergens.js", "lexicon.js", "insight.js", "checkup.js", "share.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n") + ";global.ShareList=ShareList;global.Lexicon=Lexicon;global.Insight=Insight;global.Checkup=Checkup;global.CONDITIONS=CONDITIONS;");
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("✗", m); } else console.log("✓", m); };
function make(raw) {
  const { text, tokens } = Lexicon.tokenize(raw);
  const negR = Insight.negRanges(text), maybeR = Insight.maybeRanges(text);
  for (const tk of tokens) tk.ctx = Insight.inRanges(tk.start, negR) ? "neg" : Insight.inRanges(tk.start, maybeR) ? "maybe" : "";
  return { text, tokens, maybeR };
}
const lc = (raw) => Checkup.labelCheck(make(raw), CONDITIONS, Lexicon.tokenize, Insight.inRanges);
// P01 同一列的其他成分仍須比對，保留原文座標。
const uv="パラジメチルアミノ安息香酸オクチル", salt="安息香酸ナトリウム";
for(const word of ["麥芽糊精","maltodextrin"]){
  ok(make(word).tokens.map(t=>t.token).join()==="maltodextrin",word+" 保留原詞，不延伸成大麥");
  ok(!lc("成分：飲用水、食鹽、"+word).found.has("gluten"),word+" 不誤報麩質");
  ok(lc("成分：飲用水、食鹽、"+word+"、大麥").found.get("gluten")?.join()==="大麥",word+" 不遮蔽大麥");
}
ok(!make(uv).tokens.some(t=>t.token==="x_benzoate"),"防曬成分內嵌字串不算防腐劑");
for(const text of [uv+"、"+salt,salt+"、"+uv]){
  const marks=make(text).tokens.filter(t=>t.token==="x_benzoate");
  ok(marks.length===1 && marks[0].start===text.indexOf(salt) && marks[0].end===text.indexOf(salt)+salt.length,"只標出獨立的安息香酸ナトリウム");
}
// F19 標示健檢
let c = lc("成分：小麥粉、砂糖、奶油、雞蛋。本產品含有小麥、牛奶、蛋。");
ok(c.applies && !c.missing.length && c.ok.length === 3, "警語完整：小麥、牛奶、蛋都有列");
c = lc("成分：小麥粉、砂糖、奶油、雞蛋。本產品含有小麥、蛋。");
ok(c.missing.map((m) => m.key).join() === "milk", "警語漏列牛奶");
c = lc("成分：小麥粉、砂糖、花生。");
ok(c.noStatement && c.found.has("peanut") && c.found.has("gluten"), "沒有警語：花生、小麥");
c = lc("成分：米、砂糖、食鹽、水。");
ok(c.applies && c.found.size === 0, "沒有 11 類過敏原");
c = lc("成分：砂糖、大豆油、麥芽糊精、葡萄糖。");
ok(c.found.size === 0, "豁免品（大豆油、麥芽糊精）不算");
c = lc("成分：麵粉、奶油、砂糖。本產品生產線也處理含有花生之產品。");
ok(c.noStatement && !c.found.has("peanut"), "「同一生產線」不是警語，花生也不算加入");
c = lc("原材料名：小麦粉、砂糖、バター、卵");
ok(!c.applies, "日文標示不套用台灣規定");
c = lc("成分：蝦仁、鹽、亞硫酸鈉。過敏原資訊：甲殼類。");
ok(!c.missing.length && c.sulfite, "過敏原資訊寫法；亞硫酸鹽只提醒");
// F16 配方變更
const a = Checkup.fingerprint(make("成分：小麥粉、砂糖、奶油。"));
const b = Checkup.fingerprint(make("成分：小麥粉、砂糖、奶油、大豆卵磷脂。"));
const d = Checkup.diff(a, b);
ok(d.changed && d.added.length === 1 && /大豆/.test(d.added[0].text) && !d.removed.length, "配方變更：新增大豆卵磷脂");
ok(!Checkup.diff(a, Checkup.fingerprint(make("成分：砂糖、小麥粉、奶油"))).changed, "順序不同不算變更");
// F18 每月報告
const now = new Date(2026, 11, 20).getTime(), day = 864e5;
const log = [
  { ts: now - day, v: "danger", names: ["花生"], title: "A" }, { ts: now - 2 * day, v: "danger", names: ["花生", "牛奶"], title: "B" },
  { ts: now - 3 * day, v: "safe", names: [], title: "C" }, { ts: now - 4 * day, v: "safe", names: [], title: "C" },
  { ts: new Date(2026, 10, 10).getTime(), v: "caution", names: ["鈉"], title: "D" },
];
const rp = Checkup.report(log, now);
ok(rp.checks === 4 && rp.danger === 2 && rp.safe === 2 && rp.lastChecks === 1, "本月 4 次、擋下 2 次、上月 1 次");
ok(rp.top[0][0] === "花生" && rp.top[0][1] === 2, "最常遇到：花生 ×2");
ok(rp.dex.length === 1 && rp.dex[0].title === "C", "安心圖鑑同名只留一筆");
// F17 證據
const sn = Checkup.snippets(make("成分：小麥粉、砂糖、奶油、全脂奶粉。"), "milk");
ok(sn.length === 1 && sn[0].hit === "全脂奶粉" && sn[0].pre.includes("奶油"), "證據片段含前後文");
// v14.1 自我檢查補的情況
c = lc("成分：小麥粉、牛奶。不含有過敏原花生。本產品含有小麥。");
ok(!c.declared.has("peanut") && c.missing.map((m) => m.key).join() === "milk", "「不含有過敏原…」是否定句，不算警語");
c = lc("成分：小麥粉、牛奶。本產品不含花生。");
ok(c.noStatement, "「本產品不含…」不算警語");
c = lc("品名：花生牛奶糖。成分：花生、奶粉、砂糖。");
ok(c.byName && !c.noStatement && !c.missing.length, "品名已列出花生、牛奶：規定接受");
c = lc("品名：牛奶糖。成分：花生、奶粉、砂糖。");
ok(!c.byName && c.noStatement, "品名只列牛奶、漏了花生：仍提醒");
c = lc("成分：椰奶、乳化劑、砂糖、米。");
ok(c.found.size === 0, "椰奶、乳化劑不算奶類");
// 實拍標籤（統一花生夾心麵包，2026-12-20 負責人提供，人工轉寫）
c = lc("原料：麵粉(小麥、小麥蛋白)、花生醬(花生、食用烤酥油、棕櫚油、蔗糖、脂肪酸甘油酯、大豆卵磷脂、食鹽)、水、食用烤酥油、蔗糖、乳粉、食鹽、酵母、乳酸硬脂酸鈉、小麥蛋白、脂肪酸甘油酯。過敏原資訊：本產品含有含麩質之穀物、花生製品、牛奶製品");
ok(c.missing.map((m) => m.key).join() === "soy" && c.ok.length === 3, "實拍麵包：警語有麩質、花生、牛奶，提醒大豆卵磷脂");
ok(Checkup.catName("milk", "zh") === "牛奶或羊奶", "類別名稱不會讓人以為警語寫了羊奶");
// v14.7 分享避開清單
{
  const known = Object.keys(CONDITIONS);
  const code = ShareList.encode({ conds: ["peanut", "g6pd", "peanut"], custom: "洋蔥、酒精" }, "");
  let d = ShareList.decode("#share=" + code, known);
  ok(d && d.conds.join() === "peanut,g6pd" && d.custom === "洋蔥、酒精" && d.name === "", "分享清單：來回轉換一致、去重、預設不帶名字");
  d = ShareList.decode("#share=" + ShareList.encode({ conds: ["milk"], custom: "" }, "小明"), known);
  ok(d && d.name === "小明", "勾選後才帶名字");
  d = ShareList.decode("#share=" + Buffer.from(JSON.stringify({ v: 1, c: ["milk", "rm -rf", 5], x: "<img src=x onerror=alert(1)>", n: "a\u0000b" })).toString("base64url"), known);
  ok(d && d.conds.join() === "milk" && !/[<>]/.test(d.custom) && d.name === "ab", "未知項目丟掉、去掉 < > 與控制字元");
  ok(ShareList.decode("#share=!!!", known) === null && ShareList.decode("#share=" + Buffer.from("{bad").toString("base64url"), known) === null, "壞掉的連結不套用");
  ok(ShareList.decode("#share=" + Buffer.from(JSON.stringify({ v: 1, c: ["zzz"] })).toString("base64url"), known) === null, "沒有有效內容不套用");
  ok(ShareList.link("https://x.io/app/#profile", "abc") === "https://x.io/app/#share=abc", "連結換掉原本的 #");
}
console.log(fail ? `\n${fail} 項失敗` : "\n全部通過");
process.exit(fail ? 1 : 0);
