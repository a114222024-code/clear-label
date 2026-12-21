// 進階判讀測試：node tests/test_insight.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.window = global;
eval(["allergens.js", "lexicon.js", "insight.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n") + ";global.Lexicon=Lexicon;global.Insight=Insight;");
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
console.log(fail ? `\n${fail} 項失敗` : "\n全部通過");
process.exit(fail ? 1 : 0);
