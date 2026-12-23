// 進階判讀測試：node tests/test_insight.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.window = global;
eval(["allergens.js", "lexicon.js", "insight.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n") + ";global.Lexicon=Lexicon;global.Insight=Insight;global.CONDS=CONDITIONS;");
let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log("✗", msg); } else console.log("✓", msg); };
function ctxOf(raw, word) {
  const { text, tokens } = Lexicon.tokenize(raw);
  const neg = Insight.negRanges(text), may = Insight.maybeRanges(text);
  const tk = tokens.find((t) => t.text.toLowerCase() === word.toLowerCase());
  if (!tk) return "missing";
  return Insight.inRanges(tk.start, neg) ? "neg" : Insight.inRanges(tk.start, may) ? "maybe" : "";
}
// 可能含有
ok(ctxOf("小麥粉、砂糖。本產品生產線也處理含有花生、牛奶之產品。", "花生") === "maybe", "中文：同一生產線 → 可能含有");
ok(ctxOf("小麥粉、砂糖。本產品生產線也處理含有花生、牛奶之產品。", "砂糖") === "", "中文：主成分不受影響");
ok(ctxOf("Wheat flour, sugar. May contain traces of peanuts and milk.", "peanuts") === "maybe", "英文：may contain");
ok(ctxOf("Sugar, cocoa butter. Manufactured in a facility that also processes tree nuts and egg.", "egg") === "maybe", "英文：facility");
ok(ctxOf("小麦粉、砂糖。本品製造工場では卵、えびを含む製品を生産しています。", "えび") === "maybe", "日文：製造工場");
ok(ctxOf("밀가루, 설탕. 이 제품은 땅콩, 새우를 사용한 제품과 같은 제조시설에서 제조하고 있습니다.", "땅콩") === "maybe", "韓文：같은 제조시설");
// 不含
ok(ctxOf("米粉、砂糖、奶油。不含麩質。", "麩質") === "neg", "中文：不含麩質");
ok(ctxOf("Rice flour, sugar. Gluten-free.", "gluten") === "neg", "英文：gluten-free");
ok(ctxOf("Rice, salt. Contains no milk.", "milk") === "neg", "英文：contains no");
ok(ctxOf("米粉、牛奶、砂糖", "牛奶") === "", "一般成分不被誤判為不含");
// 營養標示
const zh = Insight.parseNutrition("營養標示 每一份量30公克 本包裝含4份\n每份 每100公克\n熱量 160大卡 533大卡\n脂肪 10.2公克 34.0公克\n飽和脂肪 4.8公克 16.0公克\n反式脂肪 0公克 0公克\n糖 0.6公克 2.0公克\n鈉 186毫克 620毫克");
const g = (n, k) => n.rows.find((r) => r.key === k);
ok(g(zh, "sodium").per100 === 620 && g(zh, "sodium").level === "high", "中文：鈉 620 mg/100g 偏高");
ok(g(zh, "sat").per100 === 16 && g(zh, "sat").level === "high", "中文：飽和脂肪 16 g 偏高");
ok(g(zh, "sugar").per100 === 2 && g(zh, "sugar").level === "low", "中文：糖 2 g 低");
ok(g(zh, "fat").per100 === 34, "中文：脂肪不會抓到飽和脂肪");
ok(g(zh, "trans").level === "low", "中文：反式脂肪 0");
const en = Insight.parseNutrition("Nutrition Facts Serving size 1 cup (240ml) Total Fat 8g Saturated Fat 5g Trans Fat 0g Sodium 460mg Total Sugars 24g");
ok(g(en, "sodium").serving === 460 && g(en, "sodium").level === "mid", "英文：每份鈉 460 mg（23%）中等");
ok(g(en, "sugar").serving === 24 && g(en, "sugar").level === "high", "英文：每份糖 24 g（48%）偏高");
ok(g(en, "sat").serving === 5 && g(en, "sat").level === "high", "英文：每份飽和脂肪 5 g（28%）偏高");
const ja = Insight.parseNutrition("栄養成分表示（1袋当たり） エネルギー 520kcal たんぱく質 6.1g 脂質 33.2g 炭水化物 50.1g 食塩相当量 1.2g");
ok(Math.round(g(ja, "sodium").serving) === 472, "日文：食塩相当量 1.2 g → 鈉 472 mg");
ok(g(ja, "fat").serving === 33.2, "日文：脂質");
const ko = Insight.parseNutrition("영양정보 총 내용량 120g 나트륨 1790mg 탄수화물 79g 당류 4g 지방 16g 트랜스지방 0g 포화지방 8g");
ok(g(ko, "sodium").serving === 1790 && g(ko, "sodium").level === "high", "韓文：나트륨 1790 mg 偏高");
ok(g(ko, "sat").serving === 8, "韓文：포화지방不被當成지방");
ok(Insight.parseNutrition("小麥粉、砂糖、食鹽") === null, "沒有營養標示就不解析");
// 過敏卡
const c = Insight.card("ja", ["peanut", "kiwi", "hypertension"], ["香菜"]);
ok(c.items.includes("落花生（ピーナッツ）") && c.items.includes("パクチー") && c.reqs.length === 1, "日文過敏卡（自訂的香菜自動翻成パクチー）");
ok(/[\uac00-\ud7af]/.test(Insight.card("ko", ["kiwi"], []).items[0]), "韓文過敏卡：資料庫項目有韓文名");
// 藥妝：曼秀雷敦護唇膏（日文）的有效成分，蠶豆症要能抓到
const lip = Lexicon.tokenize("有効成分 ℓ-メントール、dℓ-カンフル その他の成分 黄色ワセリン、流動パラフィン、精製ラノリン、香料").tokens.map((x) => x.token);
ok(lip.includes("menthol") && lip.includes("camphor"), "日文：ℓ-メントール、dℓ-カンフル → 薄荷腦、樟腦（蠶豆症）");
ok(Lexicon.fuzzyFind("有効成分 ℓ-メントール", ["milk"], []).length === 0, "「有効成分」不會被模糊比對成「乳成分」");
ok(Lexicon.tokenize("サリチル酸メチル、ハッカ油").tokens.map((x) => x.token).join() === "methyl_salicylate,peppermint_oil", "日文：サリチル酸メチル、ハッカ油");
// 反式脂肪的每一個明示數值都必須是零，缺單位或互相矛盾則不降級。
for(const row of ["反式脂肪：0 g","反式脂肪 ０．０公克","反式脂肪 0克 0公克","Trans fat: 0 g","反式脂肪 0公克 / 0.0g"])
  ok(Insight.zeroTransFat(row),row);
for(const row of ["脂肪 0 g","反式脂肪 0","反式脂肪 0.1g","反式脂肪 0 g 0.2g","反式脂肪 0公克\n反式脂肪 1 g","反式脂肪 <0.5g","反式脂肪 0 mg","反式脂肪 0 g / 1g"])
  ok(!Insight.zeroTransFat(row),"維持原判讀 "+row);
// 折行不應改變警語範圍。原文位置仍包含換行。
const wrapped=Lexicon.tokenize("水、花\n生醬、小\n麥、牛\n奶");
for(const label of ["花生醬","小麥","牛奶"]){
  ok(wrapped.tokens.some(t=>t.text===label && wrapped.text.slice(t.start,t.end).replace("\n","")===label),"折行成分 "+label);
}
const daily=eval(fs.readFileSync(path.join(root,"label-data.js"),"utf8")+";LabelData.daily");
const meal=daily("營養標示 每一份量30公克 本包裝含4份\n每份 每100公克\n飽和脂肪 4.8公克 16公克\n糖 0.6公克 2公克\n鈉 186毫克 620毫克");
const row=k=>meal.find(r=>r.key===k);
ok(row("sodium")?.amount===744 && row("sodium").pct===37.2 && row("sodium").basis==="package","整包鈉以每份乘份數");
ok(row("sat")?.ref===18 && row("sat").pct===106.7,"飽和脂肪百分比不封頂");
ok(row("sugar")?.amount===2.4 && row("sugar").pct===null && row("sugar").ref===null,"糖未訂定參考值");
ok(daily("每份 鈉 0.4 g")[0]?.amount===400,"鈉公克轉毫克");
ok(daily("淨重 50 g 每100公克 鈉 620 mg")[0]?.amount===310,"淨重換算每百克");
ok(daily("淨重 50 g 每100毫升 鈉 620 mg")[0]?.basis==="per100ml","重量不可直接換體積");
ok(daily("每份 每100公克 鈉 200 mg").length===0,"缺欄不推估");
ok(daily("每份 鈉 200").length===0 && daily("鈉 200 mg").length===0,"缺單位或基準不換算");
ok(daily("每份 鈉 0 mg")[0]?.pct===0,"明確為零不當作缺值");
ok(daily("3 servings per container Serving size 30 g Sodium 220 mg")[0]?.amount===660,"英文份數");
ok(daily("每份 鈉 180 mg 鈉 30 mg").length===0,"多筆不明鈉值不換算");
ok(daily("每100公克 每份 鈉 800mg 100mg")[0]?.amount===100,"倒序雙欄");
ok(daily("成分：水、糖、鹽。營養標示 每份 糖 8 g")[0]?.amount===8,"略過成分表同名的糖");
ok(daily("每100公克 鈉 10mg 120mg").length===0,"不推測無標題第二欄");
const flipped=g(Insight.parseNutrition("每100公克 每份 鈉 1,200mg 100mg"),"sodium");
ok(flipped.per100===1200 && flipped.serving===100,"舊營養卡依欄序及千分位解析");
ok(Insight.parseNutrition("每份 每100公克 鈉 620毫克")===null,"舊營養卡不猜缺欄");
ok(g(en,"sugar").pct===null && g(zh,"trans").pct===null,"不顯示未訂定的每日百分比");
ok(daily("每份 每100公克 鈉 300毫克\n1,200毫克")[0]?.amount===300,"雙欄被換行分隔");
// 公開包裝樣本的最小重現文字，保留原始換行位置。
for(const [input,id] of [["COCOA\nBUTTER","cocoa_butter"],["PEANUT \n BUTTER","peanut"],["SOY\nMILK","soy_milk"],["MILKFAT","milk_fat"],["奶類","milk"]]){
  const t=Lexicon.tokenize(input).tokens;
  ok(t.some(x=>x.token===id && x.start===0 && x.end===input.length) && !t.some(x=>x.token==="butter"),"複合原料 "+id);
}
ok(ctxOf("May contain:\nPEANUT BUTTER, milk","milk")==="maybe","警語標題後換行");
ok(ctxOf("可能含有牛奶、\n花生。","花生")==="maybe","列舉後換行");
ok(ctxOf("可能含有牛奶、\n成分：花生","花生")==="","新成分欄結束警語");
ok(ctxOf("不含牛奶 含花生","花生")==="","不含之後的新含有宣告");
ok(ctxOf("Baked in a peanut free facility.","peanut")==="neg","英文無花生廠房");
const missing="Nutrition Facts\nSaturated Fat 59\nTotal Sugars 149\nSodium 100mg 4%";
ok(Insight.parseNutrition(missing).rows.length===1 && !Lexicon.tokenize(missing).tokens.length,"數值缺少單位不能參與營養評分或食材比對");
ok(g(Insight.parseNutrition("每100公克 鈉 180mg 9%"),"sodium").per100===180,"百分比不是第二筆重量");
ok(Insight.parseNutrition("每份 鈉 20 kcal")===null,"單位不相容");
ok(daily("Per 2 cookies (29 g)\nSodium 85 mg 4 %")[0]?.basis==="serving","英文每份餅乾標示");
ok(daily("Serving size 10g\nTotal Sugars 7g\nIncludes 5g Added Sugars")[0]?.amount===7,"添加糖不是另一列總糖");
ok(daily("每份 糖 4‧5公克")[0]?.amount===4.5,"數字內的 OCR 小數點");
ok(ctxOf("本產品含有蛋，但生產製程其設備有處理花生、芝麻、牛\n奶、大豆。","大豆")==="maybe","跨行生產警語仍是可能含有");
ok(ctxOf("The production plant also handles\npeanuts, sesame, milk.","peanuts")==="maybe","英文廠房警語續行");
ok(ctxOf("管線有處埋花生、芝麻、大豆","大豆")==="maybe","產線處理的 OCR 誤字保留交叉接觸語意");
ok(!Lexicon.fuzzyFind("含麩質及其製品、豆製品",["milk"],[]).length,"其製品、豆製品不推測為奶製品");
// v14.12 判讀案例：順序與 app.js evaluate 相同（直接成分 > 可能含有 > 近似）
{
  const conds = global.CONDS, cases = require("./judge-cases.js");
  const judge = (raw, key) => {
    const { text, tokens } = Lexicon.tokenize(raw), neg = Insight.negRanges(text), may = Insight.maybeRanges(text);
    const P = new Set(), M = new Set(), N = new Set(), r = conds[key];
    for (const t of tokens) (Insight.inRanges(t.start, neg) ? N : Insight.inRanges(t.start, may) ? M : P).add(t.token);
    const near = Lexicon.fuzzyFind(raw, [...r.danger, ...r.caution], [...P, ...M, ...N]);
    if (r.danger.some((t) => P.has(t)) || near.some((g) => r.danger.includes(g.token))) return "D";
    if (r.caution.some((t) => P.has(t)) || near.length) return "C";
    return r.group !== "health" && [...r.danger, ...r.caution].some((t) => M.has(t)) ? "M" : "-";
  };
  const wrong = cases.filter(([raw, key, want]) => !want.split("|").includes(judge(raw, key)));
  ok(!wrong.length, `判讀案例 ${cases.length} 條` + wrong.map(([raw, key, want]) => `\n   ${key} 應 ${want} 得 ${judge(raw, key)}：${raw}`).join(""));
}

// v14.17 修飾詞延伸：顯示完整名稱，但不吃掉「含、不含」，也不把相鄰成分黏在一起
{
  const names = (raw) => Lexicon.tokenize(raw).tokens.map((t) => t.text).join("|");
  ok(/脫水青蔥/.test(names("脫水青蔥、鹽")) && /胡蘿蔔抽出物/.test(names("胡蘿蔔抽出物")), "處理方式與形狀算同一項成分");
  ok(!/含/.test(names("含牛奶、不含花生")) && ctxOf("不含牛奶粉、糖", "牛奶粉") !== "", "含、不含不併入成分名稱");
  ok(names("芝麻醬油、糖").includes("醬油") || names("芝麻醬油、糖").includes("芝麻醬"), "相鄰成分不被整串吃掉");
  ok(Lexicon.fuzzyFind("芝痲醬、美乃茲", ["sesame", "x_egg_more"], []).length === 2, "真正的錯字仍會提示");
}

// v14.17 風險模型：網頁推論要和訓練程式一致；重複與延伸詞不影響結果
{
  eval(["model.js", "ml.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n") + ";global.RiskModel=RiskModel;");
  const rows = fs.readFileSync(path.join(root, "python/store_products.csv"), "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const LIM = { food: [[5, 22.5], [1.5, 5], [3, 17.5], [120, 600]], drink: [[2.5, 11.25], [0.75, 2.5], [1.5, 8.75], [120, 300]] };
  const real = (r) => { const v = r.slice(4, 8).map(Number), L = LIM[r[3]]; return v.some((x, i) => x > L[i][1]) ? "high_risk" : v.every((x, i) => x <= L[i][0]) ? "safe" : "moderate_risk"; };
  const test = rows.filter((r) => r[2] === "test"), hit = test.filter((r) => RiskModel.predict(r[8].trim()).label === real(r)).length;
  ok(rows.length === 420 && Math.abs(hit / test.length - RiskModel.meta.metrics.LogisticRegression.accuracy) < 0.001, `風險模型驗收組 ${hit}/${test.length}，與 Python 結果相同`);
  ok(RiskModel.doc(["sugar", "x_fish_more", "k_gum:果膠", "sugar", "milk"]) === "sugar milk", "模型只看標準成分");
}

console.log(fail ? `\n${fail} 項失敗` : "\n全部通過");
process.exit(fail ? 1 : 0);
