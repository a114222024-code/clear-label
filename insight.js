/* =========================================================================
 * 安心成分 — 進階判讀（全部是規則與字串處理，不使用深度學習）
 *   1. 「可能含有／同一生產線」交叉污染句偵測（中英日韓）
 *   2. 否定句排除：「不含麩質」「gluten-free」不算含有
 *   3. 營養標示解析與紅綠燈（英國 FSA 每 100 g 標準＋台灣每日參考值）
 *   4. 成分說明（點一下成分就知道它是什麼）
 *   5. 旅行過敏卡（中英日韓）
 * ========================================================================= */
const Insight = (() => {
  /* ---------- 1. 交叉污染句 ---------- */
  const MAYBE_RE = /(與(?=[^。；;\n]{1,40}相同(?:設備|產線|生產線|機台))|同廠(?:亦|也)?(?:生產|製造)|(?:本產線|本生產線)(?:亦|也|有)?(?:生產|處理)|可能接觸|本產品(?:之)?(?:生產線|工廠|製造|與)|生產線(?:亦|也|同時)|同一(?:條)?(?:生產線|工廠|設備|產線|廠房)|(?:生產管線|生產設備|該產線)(?:亦|也|有|同時)(?:處理|生產|加工)|(?:設備|產線|管線|製程).{0,6}有處[理埋]|(?:plant|facility|equipment) (?:also )?(?:handles|processes)|(?:本廠|工廠|廠房|廠區)(?:亦|也|同時)(?:有)?(?:處理|生產|製造|加工)|(?:plant|facility|factory|equipment|lines?) (?:that|which) (?:also )?(?:handles?|process(?:es)?|uses?|produces?|packs?)|共通の(?:設備|ライン)|共用(?:設備|生產線)|可能(?:含有|殘留|混入|含)|may\s+(?:also\s+)?contain|produced (?:in|on)|manufactured (?:in|on)|made (?:in|on) (?:a )?(?:facility|factory|shared|equipment)|processed in a|shared (?:equipment|facility)|traces? of|同じ(?:工場|製造ライン|ライン)|同一工場|製造工場では|製造ラインでは|含む製品を(?:製造|生産)|같은\s?(?:제조)?\s?시설|동일\s?(?:제조)?\s?(?:시설|공정|라인)|혼입)/gi;
  const SENT_END = /[。！？!?；;\n]|\.(?=\s|$)/g;
  function sentenceAround(text, idx) {
    let start = 0, end = text.length, m;
    SENT_END.lastIndex = 0;
    while ((m = SENT_END.exec(text))) {
      if (m.index < idx) start = m.index + 1;
      else { end = m.index + 1; break; }
    }
    return [start, end];
  }
  function maybeRanges(text) {
    const out = [];
    for (const m of text.matchAll(MAYBE_RE)) {
      const [s, e] = sentenceAround(text, m.index);
      // 韓文的過敏原寫在觸發詞前面，所以整句都算；其他語言從觸發詞開始算
      const korean = /[\uac00-\ud7af]/.test(m[0]);
      const from = m.index + m[0].length;
      // 警語標題獨占一行或列舉未完時，續讀下一行，遇到新的宣告就停止。
      let end = e;
      if (text[e-1] === "\n" && (/^\s*[:：]?\s*$/.test(text.slice(from,e)) || /[、,，]\s*$/.test(text.slice(from,e)) ||
        (/[、,，]/.test(text.slice(from,e)) && /^[^\s、,，]{1,8}[、,，]/.test(text.slice(e,e+10))))) {
        end = sentenceAround(text, e)[1];
      }
      const rest = text.slice(from, end);
      const stop = rest.search(/(?:但|另|仍|確實)含|(?:成分|原料|配料)[:：]|(?:本產品|本品)含|\b(?:ingredients|contains)\b/i);
      // 日文「本製品は卵・乳を含む製品と共通の設備で…」過敏原寫在前面，從「本製品」起算；找不到就不往前降級
      if (/^(?:共通の|同じ|同一工場|含む製品を)/.test(m[0])) {
        const at = Math.max(...["本製品", "本品", "この製品", "本工場", "当工場"].map((w) => text.slice(s, m.index).lastIndexOf(w)));
        if (at >= 0) { out.push([s + at, stop < 0 ? end : from + stop]); continue; }
      }
      out.push([korean ? s : m.index, stop < 0 ? end : from + stop]);
    }
    return out;
  }

  /* ---------- 2. 否定句 ---------- */
  const NEG_RE = /(無(?=乳糖|麩質|麸质|蛋(?!白)|奶(?!精)|牛奶|花生|堅果|大豆)|不含(?:有)?|未添加|不添加|無添加|不使用|零添加|free from|does not contain|contains no|no added|使用していません|不使用|무첨가|없음|미함유)\s*[:：]?\s*([^，,。；;\n]{1,24})|([a-z]+)[\s-]free\b/gi;
  // 「不含」只作用在每一段列舉的第一個成分。
  // 包裝常用空白分隔、辨識後空白會消失，「無添加防腐劑 花生」不能把花生也當成不含。
  function negParts(body, at) {
    if (typeof Lexicon === "undefined") return [[at, at + body.length]];
    const out = [];
    for (const m of body.matchAll(/(?:^|[、/・&]|或|及|和|與|\bor\b|\band\b)(?:(?![、/・&]|或|及|和|與|\bor\b|\band\b)[\s\S])*/gi)) {
      const join = m[0].match(/^(?:[、/・&]|或|及|和|與|or\b|and\b)?/i)[0].length;
      const seg = m[0].slice(join), toks = Lexicon.tokenize(seg).tokens;
      let end = seg.length;
      if (toks.length) {
        const first = Math.min(...toks.map((x) => x.start));
        const lead = /^\s*(?:有|任何|過敏原|添加|額外|人工|化學|合成|動物性|植物性|added|any|artificial)*\s*$/i.test(seg.slice(0, first));
        end = lead ? Math.max(...toks.filter((x) => x.start === first).map((x) => x.end)) : first;
        if (lead) end += (seg.slice(end).match(/^(?:蛋白質?|成分|製品|類|粉|及其製品)+/) || [""])[0].length;
      }
      out.push([at + m.index, at + m.index + join + end]);
    }
    return out;
  }
  function negRanges(text) {
    const out = [];
    for (const m of text.matchAll(NEG_RE)) {
      if (m[3]) { const s = m.index; out.push([s, s + m[3].length]); }
      else { const s = m.index + m[0].length - m[2].length; const body = m[2].split(/但|然而|可能|同一|共用|本產品|含|成分[:：]|原料[:：]|配料[:：]|\b(?:but|may contain|contains|ingredients)\b|[.!?！？]/i)[0]; out.push(...negParts(body, s)); }
    }
    return out;
  }
  const inRanges = (pos, ranges) => ranges.some(([s, e]) => pos >= s && pos < e);

  /* ---------- 3. 營養標示 ---------- */
  const NUM = String.raw`(\d+(?:,\d{3})?(?:\.\d+)?)\s*(公克|克|毫克|大卡|千卡|kcal|mg|g)?`;
  const NUTRIENTS = [
    { key: "energy", re: /(熱量|エネルギー|열량|energy|calories)/gi },
    { key: "fat", re: /(脂肪|脂質|지방|total fat)/gi, not: /(飽和|反式|트랜스|포화|トランス)$/ },
    { key: "sat", re: /(飽和脂肪酸?|saturated fat|포화지방)/gi },
    { key: "trans", re: /(反式脂肪酸?|trans fat|トランス脂肪酸|트랜스지방)/gi },
    { key: "sugar", re: /(糖類|糖|sugars?|당류)/gi, not: /(砂|果|葡萄|麥芽|蔗|乳|轉化|黑|紅|冰|代|木|醇|無|減)$/ },
    { key: "sodium", re: /(鈉|ナトリウム|나트륨|sodium)/gi, not: /(氯化|麩胺酸|苯甲酸|亞硝酸|碳酸氫|亞硫酸|焦亞硫酸)$/ },
    { key: "salt", re: /(食塩相当量)/gi },
  ];
  const DV = { energy: 2000, fat: 60, sat: 18, sugar: 50, sodium: 2000, trans: 2 };       // 糖與反式脂肪僅沿用舊版分級基準，不顯示每日百分比
  const P100 = {                                                                           // 英國 FSA 紅綠燈（每 100 g）
    fat: [3, 17.5], sat: [1.5, 5], sugar: [5, 22.5], sodium: [120, 600], trans: [0, 0.3],
  };
  function toUnit(key, v, unit) {
    unit = (unit || "").toLowerCase();
    if (key === "sodium") return unit === "g" || unit === "公克" || unit === "克" ? v * 1000 : v;   // 一律換成 mg
    if (key === "energy") return v;
    return unit === "mg" || unit === "毫克" ? v / 1000 : v;                                         // 其他換成 g
  }
  // 營養表可能同時有每份、每百公克或重複列。不能只採用第一個數字。
  function zeroTransFat(raw) {
    const text = raw.normalize("NFKC");
    const labels = NUTRIENTS.find(n => n.key === "trans").re;
    let seen = false;
    for (const m of text.matchAll(labels)) {
      const rest = text.slice(m.index + m[0].length);
      const row = rest.match(/^\s*:?\s*0+(?:\.0+)?\s*(?:公克|克|g)(?![a-z])/i);
      if (!row) return false;
      const tail = rest.slice(row[0].length);
      const second = tail.match(/^\s*[/|]?\s*(\d+(?:\.\d+)?)\s*(公克|克|g)(?![a-z])/i);
      if (second ? Number(second[1]) !== 0 : /^\s*[/|]?\s*[<>≤≥+\d.-]/.test(tail)) return false;
      seen = true;
    }
    return seen;
  }
  function parseNutrition(raw) {
    const text = (raw || "").normalize("NFKC").replace(/(\d)[‧·](?=\d)/g,"$1.").split(/每日參考值\s*:/)[0];
    const column100 = /(每\s*100\s*(公克|克|毫升|g|ml)|per\s*100\s*(g|ml)|100\s*(g|ml)\s*(当たり|あたり|당))/i.exec(text);
    const has100 = !!column100;
    const columnServing = /每(?:一|1)?\s*份(?!量)|per serving/i.exec(text);
    const hasServ = /(每份|每一份|每\s*1\s*份|per serving|1食|1袋|1個|1本|1회|1 ?serving)/i.test(text);
    const found = {};
    for (const n of NUTRIENTS) {
      for (const m of text.matchAll(n.re)) {
        if (n.not && n.not.test(text.slice(Math.max(0, m.index - 4), m.index))) continue;
        const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
        const mm = rest.match(new RegExp(String.raw`^\s*[:：]?\s*${NUM}(?:\s*[／/|]?\s*${NUM})?`, "i"));
        if (!mm) continue;
        // OCR 容易把 14g 讀成 149。營養素必須有重量單位，百分比欄不能當成另一份重量。
        const validUnit = u => n.key === "energy" ? /^(大卡|千卡|kcal)$/i.test(u) : /^(毫克|公克|克|mg|g)$/i.test(u);
        if (!validUnit(mm[2])) continue;
        const key = n.key === "salt" ? "sodium" : n.key;
        if (found[key]) continue;
        const conv = (v, u) => {
          const amount = Number(v.replace(",", ""));
          return n.key === "salt" ? toUnit("salt", amount, u) * 393 : toUnit(key, amount, u);
        };
        const v1 = conv(mm[1], mm[2]), v2 = mm[3] != null && validUnit(mm[4]) ? conv(mm[3], mm[4]) : null;
        let per100 = null, serving = null;
        if (v2 != null && (!columnServing || !has100)) continue;
        if (v2 != null && has100) {
          const reverse = columnServing && column100.index < columnServing.index;
          serving = reverse ? v2 : v1;
          per100 = reverse ? v1 : v2;
        } else if (has100 && columnServing) continue;
        else if (has100) per100 = v1;
        else serving = v1;
        found[key] = { per100, serving };
        break;
      }
    }
    const keys = Object.keys(found);
    if (!keys.length) return null;
    const rows = keys.map((key) => {
      const f = found[key];
      let level = null, basis = null;
      if (key === "energy") { /* 熱量只顯示數值，不打紅綠燈 */ }
      else if (f.per100 != null && P100[key]) {
        const [lo, hi] = P100[key];
        level = key === "trans" ? (f.per100 > hi ? "high" : f.per100 > 0 ? "mid" : "low") : f.per100 > hi ? "high" : f.per100 > lo ? "mid" : "low";
        basis = "per100";
      } else if (f.serving != null && DV[key]) {
        const pct = (f.serving / DV[key]) * 100;
        level = key === "trans" ? (f.serving > 0 ? "high" : "low") : pct >= 25 ? "high" : pct >= 10 ? "mid" : "low";
        basis = "serving";
      }
      const pct = key !== "sugar" && key !== "trans" && f.serving != null && DV[key] ? Math.round((f.serving / DV[key]) * 100) : null;
      return { key, per100: f.per100, serving: f.serving, level, basis, pct };
    });
    const order = ["energy", "fat", "sat", "trans", "sugar", "sodium"];
    rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return { rows, has100, hasServ };
  }
  // 三高對應的營養素
  const NUTRI_FOR = { hypertension: ["sodium"], hyperglycemia: ["sugar"], hyperlipidemia: ["trans", "sat", "fat"] };

  /* ---------- 4. 成分說明 ---------- */
  const INFO = {
    sugar: ["糖類（砂糖、果糖、糖漿等），會讓血糖快速上升。世界衛生組織建議每天添加糖少於 50 公克。", "Added sugars raise blood sugar quickly. WHO advises under 50 g of added sugar a day."],
    dextrose: ["葡萄糖，升糖速度最快的糖之一。", "Glucose, one of the fastest-acting sugars on blood sugar."],
    honey: ["蜂蜜，主要成分是果糖與葡萄糖；一歲以下嬰兒不可食用。", "Mostly fructose and glucose. Not for infants under one."],
    maltodextrin: ["麥芽糊精，由澱粉分解而來的增稠劑，升糖指數比砂糖還高。", "Starch-derived thickener with a higher glycemic index than sugar."],
    dextrin: ["糊精，澱粉分解物，會被消化成葡萄糖。", "Starch breakdown product, digested into glucose."],
    starch: ["澱粉，會被分解成葡萄糖，精製澱粉升糖較快。", "Starch is digested into glucose; refined starch acts fast."],
    sweetener: ["甜味劑或代糖，熱量低，大多不直接影響血糖；糖醇吃多可能腹瀉。", "Low-calorie sweeteners; sugar alcohols can cause diarrhea in large amounts."],
    salt: ["食鹽（氯化鈉），飲食中鈉的主要來源，高血壓的人要控制。", "Table salt, the main source of sodium."],
    sodium: ["鈉，攝取過多會讓血壓上升；台灣每日參考值為 2,000 毫克。", "Too much raises blood pressure; reference intake is 2,000 mg a day."],
    msg: ["味精（麩胺酸鈉），增加鮮味，同時含有鈉。", "Monosodium glutamate, a flavor enhancer that also contains sodium."],
    soy_sauce: ["醬油，鈉含量高，而且通常含有小麥與大豆。", "High in sodium; usually contains wheat and soy."],
    sodium_nitrite: ["亞硝酸鈉，加工肉品的保色防腐劑，含鈉。", "Curing agent in processed meat; contains sodium."],
    sodium_benzoate: ["苯甲酸鈉，常見防腐劑，少數人會過敏。", "A common preservative; a few people react to it."],
    baking_soda: ["碳酸氫鈉（小蘇打），讓食物膨鬆，含鈉。", "Baking soda, a leavening agent that contains sodium."],
    trans_fat: ["氫化油、人造奶油、酥油等，可能含反式脂肪，會提高壞膽固醇，最好完全避免。", "Hydrogenated oil, margarine or shortening may contain trans fat, which raises LDL cholesterol."],
    palm_oil: ["棕櫚油，飽和脂肪約佔一半，高血脂的人要留意。", "About half saturated fat."],
    lard: ["豬油，飽和脂肪高。", "Pork fat, high in saturated fat."],
    butter: ["奶油（乳製品），飽和脂肪高，也是牛奶過敏原。", "Dairy fat, high in saturated fat and a milk allergen."],
    cream: ["鮮奶油，乳製品，飽和脂肪高。", "Dairy, high in saturated fat."],
    cheese: ["起司，乳製品，鈉與飽和脂肪都偏高。", "Dairy, often high in salt and saturated fat."],
    coconut_oil: ["椰子油，飽和脂肪比例很高（約九成）。", "About 90% saturated fat."],
    milk: ["牛奶或奶粉，含乳蛋白與乳糖。", "Contains milk protein and lactose."],
    skim_milk: ["脫脂奶粉，脂肪少但仍含乳蛋白與乳糖。", "Low fat but still has milk protein and lactose."],
    whey: ["乳清，牛奶過敏原；乳糖不耐者通常也要留意。", "A milk protein; often contains lactose."],
    casein: ["酪蛋白，主要的牛奶過敏蛋白。", "The main allergenic milk protein."],
    lactose: ["乳糖，乳糖不耐者無法完全消化。", "Milk sugar that lactose-intolerant people can't fully digest."],
    vegetable_protein: ["植物蛋白，沒寫來源時多半是大豆或小麥，過敏者要問清楚。", "Usually soy or wheat when the source isn't stated."],
    bean_paste: ["豆瓣醬，可能用黃豆或蠶豆製作，也常加小麥。", "Bean paste made from soy or fava beans, often with wheat."],
    lactose_free_milk: ["無乳糖牛奶，乳糖已分解，但仍有牛奶蛋白，牛奶過敏者不能喝。", "Lactose is removed, but milk protein remains."],
    crab_stick: ["蟹肉棒，主要是魚漿，也可能加蟹萃取物。", "Mostly fish paste, sometimes with crab extract."],
    egg: ["雞蛋或蛋製品，常見過敏原。", "Egg or egg products, a common allergen."],
    lecithin: ["卵磷脂，乳化劑，可能來自大豆或蛋。", "An emulsifier that may come from soy or egg."],
    soy_lecithin: ["大豆卵磷脂，乳化劑，大豆過敏者要留意。", "A soy-based emulsifier."],
    wheat: ["小麥或麵粉，含麩質，也是常見過敏原。", "Contains gluten and is a common allergen."],
    gluten: ["麩質，小麥、大麥、黑麥中的蛋白質，乳糜瀉患者必須避免。", "A protein in wheat, barley and rye."],
    barley_malt: ["大麥或麥芽，含麩質。", "Contains gluten."],
    soy: ["大豆或其製品，常見過敏原。", "Soy, a common allergen."],
    peanut: ["花生，過敏反應可能很嚴重，甚至危及生命。", "Reactions can be severe or life-threatening."],
    shrimp: ["蝦，甲殼類過敏原；蝦粉、蝦米常藏在調味料裡。", "A crustacean allergen often hidden in seasonings."],
    crab: ["蟹，甲殼類過敏原。", "A crustacean allergen."],
    fish: ["魚或魚製品（魚露、柴魚等），常見過敏原。", "Fish or fish products such as fish sauce."],
    almond: ["杏仁，堅果過敏原。", "A tree nut allergen."], walnut: ["核桃，堅果過敏原。", "A tree nut allergen."],
    cashew: ["腰果，堅果過敏原。", "A tree nut allergen."], hazelnut: ["榛果，堅果過敏原。", "A tree nut allergen."],
    sesame: ["芝麻，台灣法定標示的過敏原。", "A regulated allergen."], sesame_oil: ["芝麻油，可能含微量芝麻蛋白。", "May contain traces of sesame protein."],
    fava_bean: ["蠶豆，蠶豆症（G6PD 缺乏）的人吃了可能溶血。", "Can trigger hemolysis in G6PD deficiency."],
    menthol: ["薄荷腦，蠶豆症患者應避免。", "Avoid with G6PD deficiency."],
    camphor: ["樟腦，蠶豆症患者應避免。", "Avoid with G6PD deficiency."],
    flavor: ["香料，可能是天然或人工合成，通常不會標示細項。", "Natural or artificial flavoring; details are rarely listed."],
    yeast_extract: ["酵母萃取，提供鮮味，常用來取代味精，也含鈉。", "Adds savory taste, often replacing MSG; contains sodium."],
    citric_acid: ["檸檬酸，常見酸味劑與防腐劑。", "A common acidulant and preservative."],
    caramel_color: ["焦糖色素，用來上色。", "Used for coloring."],
    carrageenan: ["鹿角菜膠，增稠劑，部分人腸胃敏感。", "A thickener; some people find it hard on the gut."],
    gelatin: ["明膠，多半來自豬或牛的膠原蛋白。", "Usually from pork or beef collagen."],
    emulsifier: ["乳化劑，讓油水混合；名稱裡的「乳」不代表含牛奶。", "Mixes oil and water; despite the name it isn't dairy."],
    lactic_acid: ["乳酸或乳酸菌，名稱有「乳」但通常不含牛奶蛋白。", "Despite the name, usually contains no milk protein."],
    water: ["水。", "Water."],
    vegetable_oil: ["植物油，種類沒寫清楚時可能是大豆油、棕櫚油或混合油。", "Unspecified vegetable oil; may be soy, palm or a blend."],
    soybean_oil: ["大豆油，精製後過敏蛋白很少，但極敏感的人仍要留意。", "Refined soy oil has little allergenic protein, but very sensitive people should still check."],
    peanut_oil: ["花生油，冷壓或未精製的可能含花生蛋白。", "Cold-pressed or unrefined peanut oil may contain peanut protein."],
    erythritol: ["赤藻糖醇，幾乎不影響血糖的糖醇。", "A sugar alcohol with almost no effect on blood sugar."],
    sucralose: ["蔗糖素，人工甜味劑，不含熱量。", "A zero-calorie artificial sweetener."],
    condensed_milk: ["煉乳，含大量糖與乳製品。", "Very sugary and contains milk."],
    albumen: ["蛋白（蛋清），雞蛋過敏原。", "Egg white, an egg allergen."],
    oat: ["燕麥本身不含麩質，但常在加工時混到小麥。", "Oats are gluten-free but often cross-contaminated with wheat."],
    rye: ["黑麥，含麩質。", "Contains gluten."],
    lobster: ["龍蝦，甲殼類過敏原。", "A crustacean allergen."],
    shellfish: ["甲殼類或貝類海鮮。", "Crustaceans or other shellfish."],
    nut: ["堅果（種類未標明）。", "Tree nuts, type not specified."],
    pistachio: ["開心果，堅果過敏原。", "A tree nut allergen."],
    mint: ["薄荷，蠶豆症患者建議少碰。", "People with G6PD deficiency are advised to limit it."],
    xanthan_gum: ["三仙膠，微生物發酵做成的增稠劑。", "A thickener made by fermentation."],
    potassium_sorbate: ["己二烯酸鉀，常見防腐劑。", "A common preservative."],
    tocopherols: ["維生素 E，當作抗氧化劑。", "Vitamin E, used as an antioxidant."],
    cocoa: ["可可，含少量咖啡因。", "Contains a little caffeine."],
    vinegar: ["醋，酸味調味料。", "Vinegar, a sour seasoning."],
    spice: ["辛香料，很少標出細項，對特定香料過敏的人要問清楚。", "Spices are rarely itemized; ask if you react to a specific one."],
    phosphate: ["磷酸鹽，品質改良劑，腎臟病患要控制。", "Texture improver; limited for kidney patients."],
    starch_mod: ["修飾澱粉，增稠用，升糖。", "Thickener; raises blood sugar."],
    garlic: ["大蒜。", "Garlic."], onion: ["洋蔥。", "Onion."], chili: ["辣椒。", "Chili."],
    seasoning_salt: ["調味鹽，鈉含量高。", "Seasoned salt, high in sodium."],
    cured_ham: ["火腿等醃製肉品，鈉高且常含亞硝酸鹽。", "Cured meat, high in sodium and often nitrites."],
    bacon: ["培根，鈉與飽和脂肪都高。", "High in sodium and saturated fat."],
    pickled: ["醃漬食品，鈉含量高。", "Pickled foods are high in sodium."],
  };
  // 補充名稱（lexicon.js 的 OTHER_NAMES）依類別說明
  const GROUP_INFO = {
    vitamin: ["維生素或營養添加物。", "A vitamin or added nutrient."], mineral: ["礦物質或加工用的鹽類，不是食鹽。", "A mineral or processing salt, not table salt."],
    gum: ["增稠劑或膳食纖維，讓口感濃稠；吃多可能脹氣。", "Thickener or fibre; large amounts may cause gas."], emulsifier: ["乳化劑，讓油水混合，也有保濕、防沾的用途。", "Emulsifier that blends oil and water."],
    acid: ["調整酸度或讓麵糰膨脹的添加物。", "Adjusts acidity or helps dough rise."], preserve: ["延長保存或防止氧化的添加物。", "Preservative or antioxidant."],
    color: ["色素或表面光亮劑。", "Colouring or glazing agent."], amino: ["胺基酸或機能性成分。", "Amino acid or functional ingredient."],
    enzyme: ["酵素、菌種或加工助劑。名稱裡的「蛋白」指它分解的對象，不是蛋。", "Enzyme, culture or processing aid."], flavoring: ["香料成分。", "Flavouring."],
    grain: ["穀類或粉類，含澱粉。", "Grain or flour; contains starch."], bean: ["豆類（不是大豆、花生）。", "Beans other than soy or peanut."], vegetable: ["蔬菜或藻類。", "Vegetable or seaweed."],
    fruit: ["水果。", "Fruit."], spice: ["香草或辛香料。", "Herb or spice."], liquor: ["含酒精的調味料。", "Seasoning that contains alcohol."], drink: ["茶飲或植物萃取。", "Drink or plant extract."],
    herb: ["草本或中藥材；正在服藥的人可先問藥師。", "Herbal ingredient; ask a pharmacist if you take medicine."], omega: ["油脂類營養成分。", "Fatty-acid supplement."], meat: ["肉類或肉類萃取。", "Meat or meat extract."], name: ["複合調味料，成分依品牌不同。", "Mixed seasoning; contents vary by brand."],
  };
  Object.assign(INFO, {
    g6pd_herb: ["蠶豆症衛教常列為避免的中藥（黃連、牛黃、金銀花、臘梅花、珍珠末），使用前請先問醫師或藥師。", "Chinese herbs commonly listed as ones to avoid with G6PD deficiency. Ask a doctor or pharmacist first."],
    vermicelli: ["多數用綠豆或馬鈴薯做，但有些含蠶豆澱粉，蠶豆症請確認原料。", "Usually mung bean or potato, but some contain fava bean starch."],
    custard: ["卡士達通常用蛋、奶製作，也有只用香料與澱粉的，請看後面括號裡的細項。", "Custard is usually made with egg and milk. Check the detailed list."],
    batter_mix: ["裹粉、炸粉多半含小麥，也有米製的，請確認細項。", "Batter mixes often contain wheat. Check the details."],
    shacha: ["沙茶醬、XO 醬常含蝦、魚、花生、芝麻、大豆，各品牌不同。", "Often contains shrimp, fish, peanut, sesame or soy; varies by brand."],
    worcester: ["伍斯特醬類可能含鯷魚、大豆或小麥。", "May contain anchovy, soy or wheat."],
    nougat: ["牛軋糖常含花生或堅果、奶粉、蛋白。", "Often contains nuts, milk and egg white."],
    chitin: ["多半由蝦蟹殼製成，也有真菌來源的，甲殼類過敏者請先確認。", "Often made from shrimp or crab shells; some are fungal."],
    astaxanthin: ["可能來自藻類或蝦殼，甲殼類過敏者請先確認來源。", "May come from algae or shrimp shells."],
    animal_fat: ["動物性油脂，飽和脂肪較高。", "Animal fat, high in saturated fat."],
  });
  function info(token, lang) {
    if (token.startsWith("k_")) { const g = GROUP_INFO[token.slice(2).split(":")[0]]; return g ? (lang === "zh" ? g[0] : g[1]) : null; }
    const i = INFO[token];
    if (i) return lang === "zh" ? i[0] : i[1];
    if (token.startsWith("x_") && typeof DB_BY_ID !== "undefined") {
      const e = DB_BY_ID[token.slice(2)];
      if (e) return lang === "zh" ? `屬於「${e.zh}」類，對${e.zh}過敏或需要避開的人請注意。` : `Belongs to “${e.en}”.`;
    }
    return null;
  }

  /* ---------- 5. 旅行過敏卡 ---------- */
  const CARD_NAMES = {
    egg: ["雞蛋", "Eggs", "卵", "달걀"], milk: ["牛奶・乳製品", "Milk & dairy", "乳・乳製品", "우유・유제품"],
    gluten: ["小麥・麩質", "Wheat & gluten", "小麦", "밀(글루텐)"], soy: ["大豆", "Soy", "大豆", "대두(콩)"],
    peanut: ["花生", "Peanuts", "落花生（ピーナッツ）", "땅콩"], shellfish: ["蝦、蟹等甲殼類", "Shellfish (shrimp, crab)", "えび・かに", "새우・게"],
    fish: ["魚類", "Fish", "魚", "생선"], tree_nut: ["堅果", "Tree nuts", "ナッツ類", "견과류"], sesame: ["芝麻", "Sesame", "ごま", "참깨"],
    mango: ["芒果", "Mango", "マンゴー", "망고"], sulfite: ["亞硫酸鹽", "Sulfites", "亜硫酸塩", "아황산염"], bee: ["蜂蜜、蜂產品", "Honey & bee products", "はちみつ", "꿀"],
    g6pd: ["蠶豆、薄荷（蠶豆症）", "Fava beans & menthol (G6PD deficiency)", "そら豆・ミント（G6PD欠乏症）", "잠두・박하(G6PD 결핍증)"],
    lactose_intolerance: ["乳糖（乳糖不耐）", "Lactose (intolerant)", "乳糖（乳糖不耐症）", "유당(유당불내증)"],
  };
  const CARD_REQ = {
    hypertension: ["請少鹽、不要加味精", "Less salt and no MSG, please", "塩分控えめ、うま味調味料なしでお願いします", "싱겁게, MSG 없이 부탁드려요"],
    hyperglycemia: ["請不要加糖", "No added sugar, please", "砂糖は入れないでください", "설탕은 넣지 말아 주세요"],
    hyperlipidemia: ["請少油、避免油炸", "Less oil and nothing deep-fried, please", "油控えめで、揚げ物は避けたいです", "기름은 적게, 튀김은 피하고 싶어요"],
  };
  const CARD_TEXT = {
    title: ["我有食物過敏", "I have food allergies", "食物アレルギーがあります", "음식 알레르기가 있어요"],
    lead: ["以下食物我不能吃，包含少量、醬料或湯底裡的成分：", "I can't eat the following, even in small amounts, sauces or broth:",
      "次の食材は、少量でも、ソースやだしに入っている場合も食べられません：", "아래 음식은 소량이나 소스・육수에 들어간 것도 먹을 수 없어요:"],
    also: ["另外：", "Also:", "また：", "그리고:"],
    thanks: ["謝謝您的幫忙！", "Thank you for your help!", "ご協力ありがとうございます。", "도와주셔서 감사합니다!"],
  };
  const LANGS = ["zh", "en", "ja", "ko"];
  function dbNameIn(e, li) {
    if (li === 0) return e.zh;
    if (li === 1) return e.en;
    const re = li === 2 ? /[\u3040-\u30ff]/ : /[\uac00-\ud7af]/;
    return e.aliases.find((a) => re.test(a)) || e.en;
  }
  function card(lang, conds, custom) {
    const li = LANGS.indexOf(lang);
    const items = [], reqs = [];
    for (const k of conds) {
      if (CARD_REQ[k]) reqs.push(CARD_REQ[k][li]);
      else if (CARD_NAMES[k]) items.push(CARD_NAMES[k][li]);
      else if (typeof DB_BY_ID !== "undefined" && DB_BY_ID[k]) items.push(dbNameIn(DB_BY_ID[k], li));
    }
    // 自訂的成分：如果資料庫認得，就換成對應語言的寫法
    for (const term of custom) {
      let name = term;
      if (li > 0 && typeof Lexicon !== "undefined" && typeof DB_BY_ID !== "undefined") {
        const tk = Lexicon.tokenize(term).tokens.find((x) => x.token.startsWith("x_") && DB_BY_ID[x.token.slice(2)]);
        if (tk && tk.end - tk.start >= term.length - 1) name = dbNameIn(DB_BY_ID[tk.token.slice(2)], li);
      }
      if (!items.includes(name)) items.push(name);
    }
    return { title: CARD_TEXT.title[li], lead: CARD_TEXT.lead[li], items, also: CARD_TEXT.also[li], reqs, thanks: CARD_TEXT.thanks[li] };
  }

  return { maybeRanges, negRanges, inRanges, parseNutrition, zeroTransFat, NUTRI_FOR, info, card, LANGS };
})();
