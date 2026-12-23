/* =========================================================================
 * 安心成分 CLEAR LABEL — 成分詞庫與規則
 * -------------------------------------------------------------------------
 * 1. ALIASES：把中英文成分寫法統一成「標準詞」(canonical token)。
 *    例如「砂糖、Cane Sugar、蔗糖」都變成 sugar。
 *    這些標準詞同時是 Python 訓練資料 preprocessed_ingredients.csv 的詞彙，
 *    所以規則比對與機器學習模型共用同一套前處理。
 *    token 為 null 代表「吃掉這段字但不產生成分」，用來處理「無糖」「無鹽」這類否定詞。
 * 2. CONDITIONS：每個健康狀況／過敏原要注意哪些標準詞，分成 danger（避免）與 caution（留意）。
 * ========================================================================= */

const ALIASES = {
  // ---------- 糖類 ----------
  sugar: ["糖", "蔗糖", "砂糖", "細砂糖", "白砂糖", "二砂", "二號砂糖", "黑糖", "紅糖", "冰糖", "果糖", "麥芽糖",
    "糖漿", "果糖糖漿", "高果糖糖漿", "玉米糖漿", "葡萄糖漿", "轉化糖", "轉化糖漿", "糖粉", "蔗糖液", "黃砂糖",
    "sugar", "cane sugar", "brown sugar", "sucrose", "fructose", "maltose", "glucose syrup", "corn syrup",
    "high fructose corn syrup", "invert sugar", "syrup", "icing sugar", "powdered sugar"],
  dextrose: ["葡萄糖", "dextrose", "glucose"],
  honey: ["蜂蜜", "honey"],
  maple_syrup: ["楓糖漿", "楓糖", "maple syrup"],
  maltodextrin: ["麥芽糊精", "maltodextrin"],
  dextrin: ["糊精", "dextrin"],
  starch: ["澱粉", "玉米澱粉", "修飾澱粉", "馬鈴薯澱粉", "starch", "corn starch", "modified corn starch", "modified starch"],
  tapioca_starch: ["樹薯澱粉", "木薯澱粉", "樹薯粉", "tapioca starch"],
  sweet_potato_starch: ["地瓜粉", "地瓜澱粉", "番薯粉", "sweet potato starch"],
  tapioca_pearl: ["粉圓", "珍珠", "tapioca pearl"],
  glutinous_rice: ["糯米", "糯米粉", "glutinous rice", "glutinous rice flour"],
  fruit_juice_concentrate: ["濃縮果汁", "fruit juice concentrate"],
  condensed_milk: ["煉乳", "煉奶", "condensed milk"],
  erythritol: ["赤藻糖醇", "erythritol"],
  sucralose: ["蔗糖素", "sucralose"],
  sweetener: ["甜味劑", "代糖", "木糖醇", "麥芽糖醇", "山梨糖醇", "甜菊", "sweetener", "xylitol", "maltitol", "sorbitol", "stevia"],

  // ---------- 鈉／鹽 ----------
  salt: ["鹽", "食鹽", "精鹽", "海鹽", "岩鹽", "玫瑰鹽", "salt", "sea salt", "table salt", "roasted salt"],
  sodium: ["鈉", "氯化鈉", "sodium", "sodium chloride"],
  msg: ["味精", "麩胺酸鈉", "麩酸鈉", "l-麩酸鈉", "msg", "monosodium glutamate"],
  soy_sauce: ["醬油", "醬油膏", "soy sauce"],
  sodium_nitrite: ["亞硝酸鈉", "sodium nitrite"],
  sodium_benzoate: ["苯甲酸鈉", "sodium benzoate"],
  baking_soda: ["碳酸氫鈉", "小蘇打", "baking soda", "sodium bicarbonate"],
  seasoning_salt: ["調味鹽", "seasoning salt"],
  cured_ham: ["火腿", "燻製火腿", "ham", "cured ham"],
  cured_pork: ["臘肉", "醃肉", "香腸", "cured pork", "sausage"],
  bacon: ["培根", "bacon"],
  pickled: ["醃漬", "醃製", "pickled"],

  // ---------- 油脂 ----------
  trans_fat: ["反式脂肪", "氫化", "氫化油", "氫化植物油", "部分氫化", "部分氫化油", "部分氫化植物油", "人造奶油", "乳瑪琳",
    "瑪琪琳", "酥油", "烤酥油", "起酥油", "trans fat", "hydrogenated", "partially hydrogenated",
    "hydrogenated oil", "margarine", "shortening"],
  palm_oil: ["棕櫚油", "棕櫚仁油", "棕櫚油脂", "palm oil", "palm kernel oil"],
  lard: ["豬油", "lard"],
  butter: ["奶油", "無鹽奶油", "有鹽奶油", "發酵奶油", "黃油", "butter", "drawn butter"],
  cream: ["鮮奶油", "動物性鮮奶油", "cream", "whipping cream"],
  cheese: ["起司", "乳酪", "乾酪", "乾酪粉", "起士", "起士粉", "起司粉", "馬茲瑞拉", "莫札瑞拉", "帕瑪森", "切達", "芝士", "cheese"],
  coconut_oil: ["椰子油", "coconut oil"],
  coconut_milk: ["椰奶", "椰漿", "coconut milk"],
  cocoa_butter: ["可可脂", "cocoa butter"],
  milk_fat: ["乳脂", "乳脂肪", "milk fat", "milkfat"],
  vegetable_oil: ["植物油", "vegetable oil"],
  soybean_oil: ["大豆油", "黃豆油", "沙拉油", "soybean oil"],
  rapeseed_oil: ["菜籽油", "芥花油", "芥花籽油", "rapeseed oil", "canola oil"],
  sunflower_oil: ["葵花油", "葵花籽油", "sunflower oil"],
  olive_oil: ["橄欖油", "olive oil"],

  // ---------- 乳製品 ----------
  milk: ["乳等", "乳固形物", "乳固體", "脫脂乳", "低脂乳", "全脂乳", "奶黃", "牛奶蛋白", "乳鐵蛋白", "lactoferrin", "保久乳", "調味乳", "發酵乳", "濃縮乳", "還原乳", "牛奶", "鮮奶", "鮮乳", "牛乳", "全脂奶粉", "奶粉", "乳粉", "全脂乳粉", "乳成分", "奶精", "奶類", "乳類", "奶製品", "milk", "whole milk",
    "milk powder", "whole milk powder"],
  skim_milk: ["脫脂奶粉", "脫脂乳粉", "脫脂牛奶", "skim milk", "skim milk powder"],
  whey: ["乳清", "乳清粉", "乳清蛋白", "whey", "whey protein", "whey protein isolate"],
  casein: ["酪蛋白", "酪蛋白鈉", "casein", "sodium caseinate"],
  lactose: ["乳糖", "lactose"],

  // ---------- 蛋、穀物、豆 ----------
  egg: ["蛋", "雞蛋", "全蛋", "蛋黃", "蛋白", "蛋粉", "全蛋液", "egg", "eggs", "egg yolk", "egg white", "whole egg"],
  albumen: ["蛋白粉", "albumen", "albumin"],
  wheat: ["麵線", "麵包", "小麥", "麵粉", "小麥麵粉", "低筋麵粉", "中筋麵粉", "高筋麵粉", "全麥", "全麥麵粉", "小麥澱粉", "麵包粉",
    "wheat", "flour", "wheat flour", "enriched wheat flour", "wheat starch", "whole wheat"],
  gluten: ["麩質", "小麥蛋白", "麵筋", "gluten"],
  barley_malt: ["大麥", "麥芽", "麥芽萃取", "barley", "barley malt", "malt", "malt extract"],
  rye: ["黑麥", "裸麥", "rye", "rye flour"],
  oat: ["燕麥", "燕麥片", "麥片", "oat", "oats", "rolled oats"],
  oat_milk: ["燕麥奶", "oat milk"],
  buckwheat: ["蕎麥", "buckwheat"],
  soy: ["黃豆蛋白", "黃豆分離蛋白", "大豆", "黃豆", "豆腐", "非基改大豆", "大豆蛋白", "soy", "soya", "soybean", "soybeans", "soybean meal", "tofu",
    "soy protein"],
  soy_lecithin: ["大豆卵磷脂", "soy lecithin", "soya lecithin"],
  lecithin: ["卵磷脂", "lecithin"],
  soy_milk: ["豆漿", "豆奶", "soy milk"],
  fava_bean: ["蠶豆", "蠶豆粉", "fava", "fava bean", "fava beans", "faba", "faba bean", "broad bean", "broad beans",
    "broad bean flour", "faba bean starch"],

  // ---------- 堅果、種子 ----------
  peanut: ["花生蛋白", "花生", "花生醬", "花生粉", "花生仁", "peanut", "peanuts", "peanut butter", "groundnut", "peanut powder"],
  peanut_oil: ["花生油", "peanut oil"],
  almond: ["杏仁", "杏仁粉", "杏仁片", "almond", "almonds", "almond flour", "almond butter"],
  almond_milk: ["杏仁奶", "almond milk"],
  walnut: ["核桃", "胡桃", "walnut", "walnuts", "walnut halves"],
  cashew: ["cashew butter", "腰果", "cashew", "cashews"],
  hazelnut: ["榛果", "榛子", "hazelnut", "hazelnut paste"],
  pistachio: ["開心果", "pistachio", "pistachios"],
  pistachio_oil: ["開心果油", "pistachio oil"],
  nut: ["nut butter", "堅果", "綜合堅果", "nut", "nuts", "tree nut", "tree nuts", "macadamia", "夏威夷豆", "pecan", "胡桃仁"],
  sesame: ["芝麻", "白芝麻", "黑芝麻", "芝麻醬", "sesame", "sesame seeds", "white sesame", "tahini"],
  sesame_oil: ["芝麻油", "麻油", "香油", "胡麻油", "sesame oil"],

  // ---------- 海鮮 ----------
  shrimp: ["蝦", "蝦仁", "蝦米", "蝦粉", "蝦皮", "蝦醬", "shrimp", "prawn", "prawns", "shrimp extract"],
  lobster: ["龍蝦", "lobster", "lobster tail"],
  shellfish: ["甲殼類", "貝類", "shellfish"],
  crab: ["蟹", "螃蟹", "蟹肉", "蟹黃", "crab", "crab meat"],
  fish: ["魚", "魚肉", "魚漿", "魚露", "鮪魚", "鮭魚", "鯖魚", "柴魚", "鰹魚", "魚油", "fish", "tuna", "salmon",
    "fish sauce", "anchovy", "bonito", "fish oil"],

  // ---------- 蜂產品 ----------
  propolis: ["蜂膠", "propolis"],
  royal_jelly: ["蜂王乳", "royal jelly"],

  // ---------- 蠶豆症（G6PD）相關 ----------
  menthol: ["薄荷腦", "薄荷醇", "menthol"],
  mint: ["薄荷", "薄荷葉", "mint", "mint leaf"],
  peppermint_oil: ["薄荷油", "peppermint oil"],
  peppermint_tea: ["薄荷茶", "peppermint tea"],
  camphor: ["樟腦", "camphor"],
  // 來源不明的植物蛋白多半是大豆或小麥；豆瓣醬可能用黃豆或蠶豆，並常加小麥
  vegetable_protein: ["植物蛋白", "植物性蛋白", "水解植物蛋白", "水解植物性蛋白", "組織狀植物蛋白", "組織植物蛋白", "分離植物蛋白", "hydrolyzed vegetable protein", "hydrolysed vegetable protein", "vegetable protein"],
  bean_paste: ["豆瓣醬", "辣豆瓣醬", "豆瓣"],
  lactose_free_milk: ["無乳糖牛奶", "無乳糖鮮乳", "零乳糖牛奶", "零乳糖鮮乳", "lactose-free milk", "lactose free milk"],
  crab_stick: ["蟹肉棒", "蟹味棒", "蟹棒", "crab stick", "crab sticks", "imitation crab"],
  naphthalene: ["萘", "naphthalene"],
  methyl_salicylate: ["水楊酸甲酯", "冬青油", "methyl salicylate", "wintergreen oil"],

  // ---------- 其他常見（主要給機器學習模型用） ----------
  water: ["水", "飲用水", "純水", "礦泉水", "water", "filtered water", "purified water", "mineral water", "distilled water"],
  sparkling: ["氣泡水", "二氧化碳", "sparkling", "sparkling water", "co2"],
  green_tea: ["綠茶", "green tea"],
  jasmine_tea: ["茉莉花茶", "茉莉綠茶", "jasmine tea"],
  rooibos_tea: ["南非國寶茶", "rooibos", "rooibos tea"],
  chamomile: ["洋甘菊", "chamomile"],
  hibiscus: ["洛神花", "hibiscus"],
  rosehip: ["玫瑰果", "rosehip"],
  licorice: ["甘草", "licorice", "licorice root"],
  extract: ["萃取", "萃取物", "萃取液", "extract"],
  yeast_extract: ["酵母萃取", "酵母抽出物", "yeast extract"],
  yeast: ["酵母", "酵母粉", "yeast"],
  citric_acid: ["檸檬酸", "citric acid"],
  ascorbic_acid: ["抗壞血酸", "維生素c", "維他命c", "ascorbic acid"],
  vitamin_c: ["vitamin c"],
  phosphoric_acid: ["磷酸", "phosphoric acid"],
  phosphate: ["磷酸鹽", "phosphate"],
  tricalcium_phosphate: ["磷酸三鈣", "tricalcium phosphate"],
  calcium_carbonate: ["碳酸鈣", "calcium carbonate"],
  calcium_chloride: ["氯化鈣", "calcium chloride"],
  magnesium_sulfate: ["硫酸鎂", "magnesium sulfate"],
  potassium_sorbate: ["己二烯酸鉀", "山梨酸鉀", "potassium sorbate"],
  cellulose_gum: ["羧甲基纖維素鈉", "纖維素膠", "cellulose gum"],
  xanthan_gum: ["三仙膠", "玉米糖膠", "xanthan gum"],
  carrageenan: ["卡拉膠", "鹿角菜膠", "carrageenan"],
  gelatin: ["明膠", "吉利丁", "gelatin"],
  caramel_color: ["焦糖色素", "焦糖色", "caramel color"],
  caffeine: ["咖啡因", "caffeine"],
  fragrance: ["香精", "香氛", "fragrance", "parfum"],
  flavor: ["香料", "香精", "天然香料", "調味劑", "flavor", "flavour", "natural flavor", "artificial flavor"],
  smoke_flavor: ["煙燻液", "smoke flavor"],
  baking_powder: ["泡打粉", "發粉", "baking powder"],
  tocopherols: ["維生素e", "生育醇", "tocopherols", "tocopherol"],
  vanilla: ["香草", "香草莢", "vanilla", "vanilla bean"],
  cinnamon: ["肉桂", "肉桂粉", "cinnamon"],
  cocoa: ["可可", "可可粉", "cocoa", "cocoa powder"],
  chili: ["辣椒", "辣椒粉", "chili", "chili pepper", "chilli"],
  chili_oil: ["辣油", "辣椒油", "chili oil"],
  garlic: ["大蒜", "蒜", "蒜頭", "蒜粉", "garlic", "garlic powder"],
  ginger: ["薑", "生薑", "薑粉", "ginger", "ginger root"],
  scallion: ["蔥", "青蔥", "scallion", "green onion"],
  onion: ["洋蔥", "onion"],
  carrot: ["紅蘿蔔", "胡蘿蔔", "carrot"],
  celery: ["芹菜", "celery"],
  rice_wine: ["米酒", "料理米酒", "rice wine"],
  vinegar: ["醋", "白醋", "vinegar", "white vinegar"],
  black_pepper: ["黑胡椒", "胡椒", "black pepper"],
  five_spice: ["五香", "五香粉", "five spice"],
  spice: ["香辛料", "辛香料", "spice", "spices"],
  cumin: ["孜然", "cumin"],
  coriander: ["香菜", "芫荽", "coriander"],
  rosemary: ["迷迭香", "rosemary"],
  thyme: ["百里香", "thyme"],
  parsley: ["巴西里", "parsley"],
  caraway: ["葛縷子", "caraway"],
  lemon: ["檸檬", "檸檬汁", "lemon", "lemon juice"],
  lime: ["萊姆", "lime", "lime juice"],
  orange_peel: ["橘皮", "柳橙皮", "orange peel"],
  cucumber: ["小黃瓜", "cucumber"],
  seaweed: ["海苔", "海藻", "紫菜", "seaweed", "nori"],
  white_rice: ["白米", "米", "white rice", "rice"],
  brown_rice: ["糙米", "brown rice"],
  quinoa: ["藜麥", "quinoa"],
  flaxseed: ["亞麻籽", "flaxseed"],
  chia: ["奇亞籽", "chia", "chia seeds"],
  chicken: ["雞肉", "雞胸肉", "chicken", "chicken breast"],
  chicken_broth: ["雞高湯", "雞湯", "chicken broth"],
  aloe_vera: ["蘆薈", "aloe vera"],
  hops: ["啤酒花", "hops"],
};


/* 日文、韓文寫法（同樣對應到標準詞，所以規則與機器學習模型都能直接用） */
const ALIASES_JA_KO = {
  sugar: ["砂糖", "上白糖", "グラニュー糖", "果糖ぶどう糖液糖", "ぶどう糖果糖液糖", "異性化液糖", "水あめ", "水飴", "糖類", "黒糖", "てんさい糖",
    "설탕", "백설탕", "황설탕", "물엿", "올리고당", "액상과당", "과당", "기타과당", "당류가공품", "시럽"],
  dextrose: ["ぶどう糖", "포도당"],
  honey: ["はちみつ", "蜂蜜", "벌꿀", "꿀"],
  maltodextrin: ["マルトデキストリン", "말토덱스트린"],
  dextrin: ["デキストリン", "덱스트린"],
  starch: ["でん粉", "でんぷん", "澱粉", "加工でん粉", "コーンスターチ", "전분", "변성전분", "옥수수전분"],
  sweetener: ["甘味料", "スクラロース", "アセスルファムk", "ステビア", "감미료", "수크랄로스"],
  salt: ["食塩", "塩", "天日塩", "소금", "정제소금", "천일염", "식염"],
  sodium: ["ナトリウム", "나트륨"],
  msg: ["調味料(アミノ酸等)", "調味料（アミノ酸等）", "調味料(アミノ酸)", "グルタミン酸ナトリウム", "l-글루탐산나트륨", "글루탐산나트륨", "msg"],
  soy_sauce: ["しょうゆ", "醤油", "しょう油", "간장", "양조간장", "진간장"],
  sodium_nitrite: ["亜硝酸ナトリウム", "아질산나트륨"],
  trans_fat: ["ショートニング", "マーガリン", "硬化油", "쇼트닝", "마가린", "경화유"],
  palm_oil: ["パーム油", "팜유", "팜올레인유"],
  lard: ["ラード", "豚脂", "돈지", "라드"],
  butter: ["バター", "버터"],
  cream: ["クリーム", "生クリーム", "크림", "생크림"],
  cheese: ["チーズ", "치즈"],
  vegetable_oil: ["植物油脂", "植物油", "식물성유지", "식물성기름"],
  soybean_oil: ["大豆油", "대두유", "콩기름"],
  milk: ["乳成分", "牛乳", "全粉乳", "乳製品", "ミルク", "粉乳", "우유", "전지분유", "유가공품", "우유함유"],
  skim_milk: ["脱脂粉乳", "탈지분유"],
  whey: ["ホエイ", "乳清", "ホエイパウダー", "유청", "유청분말"],
  casein: ["カゼイン", "카제인", "카세인"],
  lactose: ["乳糖", "유당"],
  egg: ["卵", "鶏卵", "卵黄", "卵白", "全卵", "たまご", "계란", "달걀", "난류", "전란", "난황", "난백"],
  wheat: ["小麦", "小麦粉", "強力粉", "薄力粉", "밀", "밀가루", "소맥분", "소맥"],
  gluten: ["グルテン", "글루텐"],
  barley_malt: ["大麦", "麦芽", "보리", "맥아"],
  buckwheat: ["そば", "蕎麦", "메밀"],
  soy: ["大豆", "大豆たん白", "大豆たんぱく", "豆乳", "대두", "콩", "대두단백"],
  soy_lecithin: ["大豆レシチン", "대두레시틴"],
  lecithin: ["レシチン", "乳化剤(大豆由来)", "레시틴"],
  peanut: ["落花生", "ピーナッツ", "땅콩", "피넛"],
  almond: ["アーモンド", "아몬드"],
  walnut: ["くるみ", "胡桃", "호두"],
  cashew: ["カシューナッツ", "캐슈넛"],
  hazelnut: ["ヘーゼルナッツ", "헤이즐넛"],
  nut: ["ナッツ", "マカダミアナッツ", "잣", "견과류", "피칸"],
  sesame: ["ごま", "胡麻", "ゴマ", "참깨", "깨"],
  sesame_oil: ["ごま油", "胡麻油", "참기름"],
  shrimp: ["えび", "海老", "エビ", "새우"],
  crab: ["かに", "カニ", "게살", "꽃게", "대게"],
  shellfish: ["甲殻類", "갑각류", "조개류"],
  fish: ["さけ", "さば", "かつお", "魚介類", "魚醤", "고등어", "연어", "참치", "멸치", "어육", "가다랑어", "액젓", "어간장"],
  fava_bean: ["そら豆", "空豆", "잠두"],
  menthol: ["メントール", "l-メントール", "dl-メントール", "メンソール", "ハッカ脳", "멘톨", "l-멘톨", "l-薄荷醇", "左旋薄荷醇", "薄荷精", "l-menthol", "dl-menthol", "levomenthol"],
  mint: ["ミント", "ペパーミント", "박하", "민트"],
  camphor: ["樟脳", "カンフル", "d-カンフル", "dl-カンフル", "장뇌", "캠퍼", "캄파", "d-camphor", "dl-camphor", "dl-樟腦"],
  peppermint_oil: ["ハッカ油", "ペパーミント油", "ペパーミントオイル", "박하유", "페퍼민트오일", "薄荷精油"],
  methyl_salicylate: ["サリチル酸メチル", "살리실산메틸"],
  naphthalene: ["ナフタレン", "나프탈렌"],
  water: ["정제수"],
  flavor: ["香料", "향료", "합성향료", "천연향료"],
  emulsifier: ["乳化剤", "유화제"],
  lactic_acid: ["乳酸", "乳酸菌", "젖산", "유산균"],
  chili: ["唐辛子", "고춧가루", "고추"],
  garlic: ["にんにく", "마늘"],
  onion: ["たまねぎ", "양파"],
  pork: ["豚肉", "돼지고기"],
  beef: ["牛肉", "쇠고기", "소고기"],
  chicken: ["鶏肉", "닭고기"],
};
for (const [k, v] of Object.entries(ALIASES_JA_KO)) ALIASES[k] = [...(ALIASES[k] || []), ...v];

/* 否定或不相關片語：比對時整段吃掉，不產生成分 */
const IGNORE_PHRASES = [
  "リップクリーム", "ハンドクリーム", "洗顔クリーム", "シェービングクリーム",
  // 名稱裡有過敏原的字，但不是那個東西
  "豌豆蛋白", "馬鈴薯蛋白", "米蛋白", "大米蛋白", "糙米蛋白", "玉米蛋白", "鷹嘴豆蛋白", "蠶絲蛋白", "彈力蛋白", "彈性蛋白", "角蛋白", "酵母蛋白",
  "麥芽糖醇", "蝦夷蔥", "apple butter", "sunflower butter", "seed butter", "coconut cream",
  "rice milk", "魚腥草", "魚針草", "鱷魚", "甲魚", "shea butter", "cream of tartar", "milk thistle",
  "たんぱく質", "炭水化物", "食塩相当量", "단백질", "탄수화물", "알레르기 유발물질", "같은 제조시설", "蛋白質", "無糖", "不含糖", "無添加糖", "無鹽", "不含", "無添加", "糖醇", "營養標示", "每份", "熱量",
  "碳水化合物", "sugar free", "no added sugar", "salt free", "may contain", "本產品", "生產線", "工廠"];

/* 健康狀況與過敏原規則。danger = 建議避免；caution = 留意攝取量或可能含有 */
const CONDITIONS = {
  hypertension: {
    group: "health",
    danger: ["salt", "sodium", "msg", "soy_sauce", "sodium_nitrite", "seasoning_salt", "cured_ham", "cured_pork",
      "bacon", "pickled"],
    caution: ["sodium_benzoate", "baking_soda", "yeast_extract"],
  },
  hyperglycemia: {
    group: "health",
    danger: ["sugar", "dextrose", "honey", "maple_syrup", "maltodextrin", "condensed_milk", "fruit_juice_concentrate"],
    caution: ["dextrin", "starch", "tapioca_starch", "sweet_potato_starch", "tapioca_pearl", "glutinous_rice", "lactose"],
  },
  hyperlipidemia: {
    group: "health",
    danger: ["trans_fat", "lard"],
    caution: ["shortening_zero", "palm_oil", "butter", "cream", "cheese", "coconut_oil", "coconut_milk", "cocoa_butter", "milk_fat",
      "condensed_milk", "bacon", "cured_pork", "animal_fat"],
  },
  g6pd: {
    group: "health",
    danger: ["fava_bean", "menthol", "camphor", "naphthalene", "methyl_salicylate"],
    caution: ["mint", "peppermint_oil", "peppermint_tea", "bean_paste", "g6pd_herb", "vermicelli"],
  },
  lactose_intolerance: {
    group: "health",
    danger: ["lactose", "milk", "skim_milk", "condensed_milk"],
    caution: ["whey", "butter", "cream", "cheese", "milk_fat", "custard"],
  },
  milk: {
    group: "allergen",
    danger: ["milk", "lactose_free_milk", "skim_milk", "condensed_milk", "whey", "casein", "lactose", "butter", "cream", "cheese", "milk_fat"],
    caution: ["custard", "nougat", "pesto"],
  },
  egg: { group: "allergen", danger: ["egg", "albumen"], caution: ["lecithin", "custard", "nougat"] },
  gluten: { group: "allergen", danger: ["wheat", "gluten", "barley_malt", "rye"], caution: ["oat", "soy_sauce", "vegetable_protein", "bean_paste", "batter_mix", "worcester"] },
  soy: {
    group: "allergen",
    danger: ["soy", "soy_lecithin", "soy_milk", "soy_sauce"],
    caution: ["soybean_oil", "lecithin", "vegetable_protein", "bean_paste", "shacha", "worcester"],
  },
  peanut: { group: "allergen", danger: ["peanut"], caution: ["peanut_oil", "shacha", "nougat"] },
  shellfish: { group: "allergen", danger: ["shrimp", "lobster", "shellfish", "crab", "crab_stick"], caution: ["shacha", "chitin", "astaxanthin"] },
  fish: { group: "allergen", danger: ["fish", "crab_stick"], caution: ["shacha", "worcester"] },
  tree_nut: {
    group: "allergen",
    danger: ["almond", "walnut", "cashew", "hazelnut", "pistachio", "almond_milk", "nut"],
    caution: ["pistachio_oil", "nougat", "pesto"],
  },
  sesame: { group: "allergen", danger: ["sesame", "sesame_oil"], caution: ["shacha"] },
  bee: { group: "allergen", danger: ["honey", "propolis", "royal_jelly"], caution: [] },
};

/* ------------------------------------------------------------------------
 * 補充名稱（v14.15）
 *   MORE_NAMES：會影響判斷的寫法，併入既有標準詞。
 *   OTHER_NAMES：常見但與過敏原、三高、蠶豆症無關的成分。認得它們，才不會把整段當成「讀不懂」，
 *   也避免從中間切出別的字（蛋白酶不是蛋、異麥芽寡糖不是麥、果寡糖不當砂糖）。
 * ---------------------------------------------------------------------- */
const MORE_NAMES = {
  sugar: "特砂|細砂|二號砂|特級砂糖|精製糖|金砂糖|赤砂糖|棕糖|椰糖|椰子花糖|糖蜜|糖霜|方糖|蔗糖漿|高果糖漿|高果糖玉米糖漿|麥芽糖漿|龍舌蘭糖漿|異麥芽酮糖|冬瓜糖|cane juice|evaporated cane juice|cane juice crystals|molasses|treacle|agave|agave nectar|date syrup|isomaltulose|엿기름물",
  milk: "植脂末|乳鈣|初乳|奶皮|奶皮子|淡奶|蒸發乳|蒸發奶|花奶|奶水|乳礦物鹽|乳清礦物質|濃縮牛奶蛋白|牛奶蛋白濃縮物|乳蛋白濃縮物|分離牛奶蛋白|half and half|curds|milk fat globule|はっ酵乳|発酵乳|乳等を主要原料とする食品",
  whey: "濃縮乳清蛋白|分離乳清蛋白|水解乳清蛋白|乳清蛋白濃縮物|乳清蛋白分離物|去礦物質乳清粉|脫鹽乳清粉",
  casein: "乾酪素|酪素|酪朊|酪朊酸鈉|酪蛋白酸鈉|酪蛋白鈣|recaldent",
  cheese: "馬斯卡彭|馬斯卡邦|高達乾酪|高達起司|高達乳酪|巧達|巧達起司|切達起司|切達乾酪|藍紋乳酪|再製乾酪|瑞可塔|mozzarella|ricotta|parmesan|cheddar|gouda|mascarpone|feta|brie|camembert|gruyere|paneer|cream cheese|quark",
  custard: "卡士達|卡士達粉|卡士達醬|卡士達餡|奶黃餡|custard powder|カスタード|カスタードクリーム",
  butter: "奶酥|奶酥餡|奶酥醬|無水奶油|澄清奶油",
  wheat: "小麥粉|義大利麵|義大利直麵|通心粉|通心麵|螺旋麵|杜蘭麥粉|杜蘭麥|杜蘭小麥粉|粗粒杜蘭小麥粉|麵皮|水餃皮|餃子皮|春捲皮|餛飩皮|油麵|意麵|麵糰|麵團|麵衣|麵漿|麵茶|吐司|饅頭|小麥纖維|活性小麥蛋白|水解小麥蛋白|小麥水解蛋白|麺|めん|中華めん|中華麺|そうめん|そば(小麦粉を含む)|パスタ|スパゲッティ|マカロニ|デュラム小麦|デュラム小麦のセモリナ",
  rye: "ライ麦|ライ麦粉",
  barley_malt: "麥仔茶|大麥茶|麥茶|麥芽抽出物|麥芽精|大麥若葉|大麥仁|大麥粉|啤酒|麦茶|엿기름",
  batter_mix: "裹粉|炸粉|酥炸粉|酥脆粉|脆漿粉|天婦羅粉|炸雞粉|麵包糠|てんぷら粉|唐揚げ粉|から揚げ粉|batter mix|tempura mix",
  soy: "黑豆|黑豆粉|黑豆漿|青仁黑豆|黃仁黑豆|豆花|豆包|千張|百頁|百頁豆腐|油豆腐|凍豆腐|大豆纖維|大豆寡糖|大豆胜肽|大豆異黃酮|水解大豆蛋白|水解黃豆蛋白|두유|黒大豆|黒豆",
  soybean_oil: "豆油|精製大豆油|精製黃豆油",
  soy_sauce: "蔭油|蔭油膏|蔭油清|壺底油|壺底油精|純釀醬油|釀造醬油|黑豆醬油|醬油粉|甜麵醬|tamari|たまり|たまりしょうゆ",
  vegetable_protein: "素肉|素火腿|植物肉|植物性肉品",
  shacha: "沙茶|沙茶醬|沙茶粉|xo醬|xo sauce",
  worcester: "伍斯特醬|辣醬油|梅林辣醬油|烏斯特醬|ウスターソース|中濃ソース|とんかつソース",
  peanut: "groundnuts|花生碎|花生粒|花生酥|ground nuts",
  nut: "夏威夷果|夏威夷果仁|昆士蘭果|鮑魚果|綜合果仁|綜合核果|marzipan|gianduja|praline|frangipane",
  pistachio: "開心果仁|開心果醬|ピスタチオ|피스타치오",
  almond: "南杏|北杏|南杏仁|北杏仁|杏仁角|杏仁粒|杏仁膏|杏仁醬",
  nougat: "牛軋糖|鳥結糖|nougat",
  fish: "柴魚粉|柴魚片|扁魚|扁魚粉|魚膠原蛋白|魚膠原蛋白胜肽|鯊魚軟骨|かつお|鰹節|가쓰오부시|가다랑어",
  g6pd_herb: "金銀花|忍冬花|黃連|川連|川蓮|珍珠粉|珍珠末|臘梅花|牛黃|保嬰丹",
  vermicelli: "冬粉|粉絲|雜錦豆|はるさめ|春雨",
  chitin: "葡萄糖胺|葡萄糖胺鹽酸鹽|葡萄糖胺硫酸鹽|n-乙醯葡萄糖胺|幾丁聚醣|幾丁寡醣|幾丁質|甲殼素|甲殼質|殼聚醣|glucosamine|glucosamine hydrochloride|chitosan|chitin|グルコサミン|キトサン|キチン",
  astaxanthin: "蝦紅素|蝦青素|astaxanthin|アスタキサンチン",
  trans_fat: "白油|雪白油|雪白乳化油|固態植物油|interesterified fat",
  palm_oil: "棕櫚硬脂|棕櫚液油|棕櫚仁硬脂|棕櫚油精|精製棕櫚油|精製棕櫚仁油|palm olein|palm stearin|palm kernel",
  animal_fat: "牛油|牛脂|羊脂|羊油|鴨油|鵝油|雞油|beef tallow|tallow|beef fat|duck fat|chicken fat|牛脂肪",
  vegetable_oil: "玄米油|米糠油|棉籽油|苦茶油|茶籽油|紅花籽油|玉米胚芽油|調合油|中鏈三酸甘油酯|mct oil",
  starch: "酸化製澱粉|甘薯澱粉|地瓜澱粉|太白粉|葛粉|日本太白粉|勾芡粉|蓮藕粉|綠豆澱粉|豌豆澱粉|小麥來源澱粉|醋酸澱粉|氧化澱粉|羥丙基澱粉|羥丙基磷酸二澱粉|乙醯化己二酸二澱粉|乙醯化磷酸二澱粉|磷酸二澱粉|辛烯基丁二酸鈉澱粉|預糊化澱粉|加工デンプン|でんぷん|デンプン|コーンスターチ",
  salt: "鹽麴|鹽巴|低鈉鹽|塩こうじ",
  sodium: "麩酸鈉|琥珀酸二鈉|5'-次黃嘌呤核苷磷酸二鈉|5'-鳥嘌呤核苷磷酸二鈉|5'-核糖核苷酸二鈉|5'-核糖核苷磷酸二鈉|disodium inosinate|disodium guanylate|disodium 5'-ribonucleotides",
  sweetener: "赤藻醣醇|木醣醇|山梨醇|d-山梨醇|d-山梨醇液|異麥芽酮糖醇|乳糖醇|麥芽糖醇漿|甘露醇|糖精|糖精鈉|紐甜|愛德萬甜|甜菊糖苷|甜菊醣苷|甜菊糖|羅漢果糖苷|羅漢果萃取|羅漢果萃取物|羅漢果糖|阿洛酮糖|塔格糖|醋磺內酯鉀|steviol glycosides|allulose|acesulfame potassium|acesulfame k|saccharin|sodium saccharin|sucralose|neotame|isomalt|lactitol|monk fruit|還元水飴|サッカリンNa|ステビア",
  yeast: "啤酒酵母|啤酒酵母粉",
  x_bivalve: "蠔|蠔汁|蠔油粉|北極貝|海瓜子|孔雀蛤|九孔|田螺|海參|蛤蠣|蜆精|干貝粉|干貝醬",
  x_pork: "豬絞肉|豬後腿肉|豬腿肉|豬里肌|豬肝|豬血|豬大骨|豬油渣|貢丸|熱狗",
  x_chicken: "雞絞肉|雞皮|雞肝|雞翅|雞腿肉|去骨雞腿肉",
};
const OTHER_NAMES = {
  vitamin: "維生素|維他命|維生素a|維生素b1|維生素b2|維生素b6|維生素b12|維生素d|維生素d3|維生素k|維生素k2|菸鹼醯胺|菸鹼素|菸鹼酸|葉酸|泛酸鈣|泛酸|生物素|β-胡蘿蔔素|胡蘿蔔素|類胡蘿蔔素|葉黃素|玉米黃素|茄紅素|左旋肉鹼|肉鹼|膽鹼|肌醇|牛磺酸|輔酵素q10|niacin|niacinamide|thiamine|thiamine mononitrate|thiamin mononitrate|riboflavin|folic acid|folate|biotin|pantothenic acid|calcium pantothenate|pyridoxine hydrochloride|cyanocobalamin|beta carotene|beta-carotene|vitamin a palmitate|vitamin d3|lutein|taurine|l-carnitine|ビタミンb1|ビタミンb2|ビタミンc|ビタミンe|v.c|v.e|葉酸(ja)|ナイアシン|비타민c|비타민e",
  mineral: "葡萄糖酸鈣|葡萄糖酸鋅|葡萄糖酸亞鐵|葡萄糖酸鎂|葡萄糖酸鉀|葡萄糖酸鹽|碳酸鎂|碳酸鉀|硫酸鈣|食用石膏|石膏|硫酸鋅|硫酸亞鐵|氧化鎂|氧化鋅|氧化鐵|氫氧化鈣|氯化鉀|氯化鎂|鹽滷|矽酸鈣|二氧化矽|二氧化硅|焦磷酸鐵|乳酸鈣|乳酸鋅|檸檬酸鈣|檸檬酸鉀|檸檬酸鐵|反丁烯二酸亞鐵|磷酸氫鈣|磷酸二氫鈣|酵母硒|酵母鋅|酵母鉻|鹽酸鹽|硫酸鹽|potassium chloride|calcium sulfate|calcium lactate|calcium gluconate|magnesium oxide|zinc oxide|zinc gluconate|ferrous sulfate|reduced iron|ferric orthophosphate|silicon dioxide|calcium silicate|炭酸ca|炭酸カルシウム|塩化k|塩化カリウム|ピロリン酸鉄|貝カルシウム",
  gum: "關華豆膠|刺槐豆膠|阿拉伯膠|果膠|結蘭膠|鹿角菜|洋菜|洋菜粉|寒天|蒟蒻|蒟蒻粉|甲基纖維素|羥丙基甲基纖維素|微結晶纖維素|微結晶狀纖維素|結晶纖維素|纖維素|羧甲基纖維素|膳食纖維|水溶性纖維|菊苣纖維|菊糖|菊苣根|聚葡萄糖|難消化性麥芽糊精|難消化性糊精|果寡糖|半乳寡糖|異麥芽寡糖|木寡糖|寡糖|低聚果糖|燕窩酸|黏稠劑|增稠劑|膠凝劑|guar gum|locust bean gum|carob bean gum|gellan gum|gum arabic|acacia gum|gum acacia|pectin|agar|agar agar|konjac|inulin|chicory root fiber|cellulose|microcrystalline cellulose|methylcellulose|polydextrose|fructooligosaccharide|soluble corn fiber|増粘剤|増粘多糖類|増粘剤(加工デンプン)|ゲル化剤|ペクチン|セルロース|グァーガム|キサンタンガム|ジェランガム|アラビアガム|タマリンドガム|安定剤|イヌリン|難消化性デキストリン|食物繊維|구아검|잔탄검|펙틴|한천|식이섬유",
  emulsifier: "脂肪酸甘油酯|單雙脂肪酸甘油酯|單及雙脂肪酸甘油酯|單酸甘油酯|脂肪酸蔗糖酯|蔗糖脂肪酸酯|脂肪酸山梨醇酐酯|脂肪酸聚合甘油酯|聚甘油脂肪酸酯|脂肪酸丙二醇酯|檸檬酸甘油酯|乳酸甘油酯|二乙醯酒石酸甘油酯|二乙醯酒石酸單雙甘油酯|聚山梨醇酯|聚山梨醇酯60|聚山梨醇酯80|硬脂酸|硬脂酸鎂|硬脂酸鈣|乳酸硬脂酸鈣|硬脂醯乳酸鈣|乳化劑|甘油|丙二醇|mono- and diglycerides|mono and diglycerides|monoglycerides|diglycerides|distilled monoglycerides|polysorbate 60|polysorbate 80|sorbitan monostearate|datem|magnesium stearate|stearic acid|glycerin|glycerol|propylene glycol|polyglycerol polyricinoleate|グリセリン|グリセリン脂肪酸エステル|ショ糖脂肪酸エステル|ソルビタン脂肪酸エステル",
  acid: "蘋果酸|dl-蘋果酸|酒石酸|酒石酸氫鉀|塔塔粉|反丁烯二酸|富馬酸|己二酸|琥珀酸|冰醋酸|醋酸|醋酸鈣|葡萄糖酸|葡萄糖酸-δ-內酯|葡萄糖酸內酯|碳酸氫銨|碳酸銨|酸度調節劑|ph調整劑|膨脹劑|膨鬆劑|malic acid|tartaric acid|fumaric acid|adipic acid|succinic acid|glucono delta lactone|ammonium bicarbonate|acetic acid|酸味料|ph調整剤|膨張剤|膨脹剤|ベーキングパウダー|イーストフード|かんすい|重曹|クエン酸|リンゴ酸|酢酸|산도조절제|구연산|사과산|팽창제",
  preserve: "抗氧化劑|防腐劑|保色劑|漂白劑|品質改良劑|結著劑|抗結塊劑|品質改良用|丙酸鈣|丙酸|丁基羥基甲氧苯|二丁基羥基甲苯|第三丁基氫醌|bha|bht|tbhq|抗壞血酸棕櫚酸酯|異抗壞血酸|混合濃縮生育醇|混合生育醇|去水醋酸|對羥苯甲酸乙酯|對羥苯甲酸丙酯|乳酸鏈球菌素|calcium propionate|propionic acid|ascorbyl palmitate|mixed tocopherols|natamycin|nisin|edta|calcium disodium edta|酸化防止剤|保存料|日持向上剤|しらこたん白|酸化防止剤(v.c)|酸化防止剤(v.e)",
  color: "著色劑|食用色素|天然色素|甜菜紅|紅麴|紅麴色素|紅麴米|梔子黃|梔子黃色素|梔子藍|梔子紅|食用藍色一號|食用藍色二號|食用綠色三號|藍色1號|藍色2號|藍色一號|綠色3號|二氧化鈦|銅葉綠素|銅葉綠素鈉|葉綠素|植物炭黑|竹炭粉|薑黃色素|葉黃素色素|蟲膠|蜂蠟|棕櫚蠟|巴西棕櫚蠟|石蠟|薑黃素|titanium dioxide|annatto|annatto extract|blue 1|blue 2|brilliant blue|beet juice color|carnauba wax|shellac|着色料|カラメル色素|カロチン色素|カロテノイド色素|クチナシ色素|紅麹色素|ベニコウジ色素|アナトー色素|青1|ウコン色素|光沢剤",
  amino: "l-麩酸|l-麩胺酸|麩胺酸|麩醯胺酸|l-麩醯胺酸|胺基乙酸|甘胺酸|dl-胺基丙酸|胺基丙酸|精胺酸|l-精胺酸|離胺酸|l-離胺酸|白胺酸|異白胺酸|纈胺酸|支鏈胺基酸|色胺酸|茶胺酸|l-茶胺酸|l-半胱胺酸|l-半胱氨酸鹽酸鹽|l-半胱胺酸鹽酸鹽|gaba|γ-胺基丁酸|肌酸|胺基酸|玻尿酸|軟骨素|硫酸軟骨素|glycine|l-cysteine|l-theanine|creatine monohydrate|アミノ酸等|アミノ酸|グリシン|ヒアルロン酸",
  enzyme: "酵素|酶|蛋白酶|蛋白酵素|木瓜蛋白酶|鳳梨蛋白酶|澱粉酶|α-澱粉酶|澱粉酵素|脂肪酶|凝乳酶|轉麩醯胺酶|轉麩胺醯胺酶|木瓜酵素|葡萄糖氧化酶|過氧化氫|氮氣|益生菌|比菲德氏菌|雙歧桿菌|嗜酸乳桿菌|嗜熱鏈球菌|濃縮乳酸菌|麴菌|麴|enzymes|rennet|microbial rennet|protease|lipase|bifidobacterium|lactobacillus acidophilus|酵素(ja)|ビフィズス菌|麹",
  flavoring: "香蘭素|香草醛|乙基香草醛|乙基麥芽醇|麥芽醇|食用香料|人工香料|煙燻香料|vanillin|ethyl vanillin|maltol|着香料|バニリン",
  grain: "芋圓|粉圓|湯圓|碗粿|河粉條|高粱|小米|黑米|紫米|米線|河粉|爆米花|在來米粉|蓬萊米粉|米穀粉|玄米|tapioca|millet|sorghum|amaranth|米粉(ja)",
  bean: "白瓜子|南瓜籽仁|豆粉|綠豆|綠豆粉|綠豆沙|紅豆|紅豆沙|紅豆餡|花豆|白鳳豆|豆沙|豆沙餡|小豆|いんげん豆|mung bean|red bean|kidney beans|black beans|pinto beans",
  vegetable: "冬筍|鮮筍|蘿蔔糕|蔬菜丸|香椿|刺蔥|馬告|荷葉|荷葉粉|艾草|艾草粉|甜菜|脫水蔬菜|乾燥蔬菜|蔬菜粉|蔬菜汁|地瓜|番薯|甘藷|芋頭|芋泥|芋頭粉|山藥|南瓜|南瓜粉|蓮子|蓮蓉|蓮藕|高麗菜|甘藍|白菜|大白菜|泡菜|酸菜|榨菜|雪裡紅|雪菜|菠菜|青江菜|小松菜|芥藍|羽衣甘藍|花椰菜|青花菜|萵苣|冬瓜|苦瓜|絲瓜|茄子|牛蒡|蘿蔔|白蘿蔔|蘿蔔乾|菜脯|竹筍|筍乾|筍絲|蘆筍|荸薺|木耳|黑木耳|白木耳|銀耳|松露|猴頭菇|靈芝|昆布|昆布粉|昆布萃取物|昆布抽出物|海帶|海帶芽|裙帶菜|海菜|藍藻|螺旋藻|綠藻|spinach|cabbage|kale|broccoli|pumpkin|sweet potato|beet|beetroot|spirulina|chlorella|kelp|キャベツ|ほうれん草|大根|ごぼう|昆布エキス|わかめ|こんぶ|かぼちゃ|さつまいも",
  fruit: "甜橙|橙|洋香瓜|金桔乾|蜜柑|佛手柑|柚皮|脆梅|蜜餞|黑醋栗|醋栗|鵝莓|藍莓|蔓越莓|蔓越莓乾|覆盆子|桑椹|桑葚|金桔|金棗|柚子|木瓜|李子|梅子|烏梅|話梅|梅精|紫蘇梅|荔枝|龍眼|龍眼乾|桂圓|桂圓肉|紅棗|黑棗|椰棗|百香果|火龍果|番石榴|芭樂|楊桃|水梨|梨子|梨|柿子|柿餅|無花果|石榴|枸杞|枸杞子|洛神|仙楂|山楂|羅望子|橄欖|銀杏|銀杏果|果汁粉|果乾|果醬|水果乾|果肉|blueberry|blueberries|cranberry|cranberries|raspberry|raspberries|blackcurrant|elderberry|acai|dates|date paste|plum|prune|pear|fig|figs|passion fruit|dragon fruit|guava|pomegranate|tamarind|梅|うめ|ゆず|ブルーベリー|ラズベリー|梨(ja)",
  spice: "辣味粉|椒鹽粉|紅麴醬|香椿醬|紫蘇|花椒|花椒粉|花椒油|八角|茴香|小茴香|丁香|肉豆蔻|豆蔻|荳蔻|月桂葉|陳皮|咖哩|咖哩粉|羅勒|九層塔|奧勒岡|鼠尾草|蒔蘿|香茅|番紅花|七味粉|十三香|薑黃|薑黃粉|咖喱|turmeric|oregano|basil|sage|dill|nutmeg|clove|cloves|star anise|fennel|bay leaf|cardamom|saffron|curry powder|カレー粉|ターメリック|ウコン|バジル|オレガノ|しそ|山椒",
  liquor: "紹興酒|高粱酒|味醂|みりん風調味料",
  drink: "普洱茶|兒茶素|可樂|決明子|仙草|仙草粉|愛玉|愛玉子|瓜拉那|guarana|green coffee",
  herb: "人參|西洋參|高麗參|黃耆|當歸|川芎|熟地|何首烏|杜仲|茯苓|白朮|黨參|紅景天|冬蟲夏草|牛樟芝|羅漢果|板藍根|蒲公英|薰衣草|玫瑰|玫瑰花瓣|玫瑰花|桂花|菊花|茉莉花|接骨木莓|紫錐菊|藤黃果|朝鮮薊|水飛薊|鋸棕櫚|銀杏葉|銀杏葉萃取物|火麻仁|花粉|ginseng|echinacea|ginkgo biloba|lavender|rose petals|高麗人参",
  omega: "藻油|dha|epa|共軛亞麻油酸|亞麻油酸|gla|algal oil",
  meat: "紅麴雞|麻油雞|滷肉|鹿肉|鱷魚肉|烏骨雞|海膽|鴨肉|鵝肉|肉乾|肉骨抽出物|肉類萃取物|高湯|高湯粉|duck",
  process: "脫水|無水|去水|水解|dehydrated|anhydrous",
  // 不是成分，但常被切出過敏原的字
  name: "滷包|滷汁|滷味|高溫|蒲燒醬|布丁粉|調味粉|蔬菜調味粉|海鮮醬",
};
for (const [k, v] of Object.entries(MORE_NAMES)) ALIASES[k] = [...(ALIASES[k] || []), ...v.split("|")];

/* v14.17 超商常買商品的原料寫法（依全家「食在購安心」公開原料整理，驗收用的另一半商品不參與）
 *   STORE_NAMES：會影響判斷；STORE_OTHER：與過敏原、三高無關，但不認得就會被誤切（蛋胺酸≠蛋、三氯蔗糖≠糖）。 */
const STORE_NAMES = {
  condensed_milk: "加糖煉乳|加糖脫脂煉乳|全脂煉乳",
  milk_fat: "無水乳脂肪|乳脂粉",
  salt: "藻鹽|喜馬拉雅鹽|沙漠湖鹽",
  whey: "去蛋白乳清|去鹽乳清粉|去鹽去蛋白乳清|脫鹽乳清",
  milk: "酪乳|酪乳粉|酪乳油|全脂牛奶|乳蛋白質|乳清滲透物|生乳|生鮮乳|生牛乳|生羊乳|鮮乳油|優酪乳粉|白醬|奶油白醬|奶蓋|奶霜",
  cheese: "起司紅醬|起司醬|起司餡|莫札瑞拉|馬茲瑞拉|馬自拉",
  custard: "克林姆|克林姆餡|克林姆醬",
  egg: "全雞蛋粉|雞蛋黃粉|玉子燒|厚蛋燒|溏心蛋|滷蛋|茶葉蛋|水煮蛋|白煮蛋|蛋皮|蛋絲|蛋酥|殺菌液蛋|液蛋|蛋液|千島醬|凱薩醬|塔塔醬|蛋糕粉",
  albumen: "雞蛋白粉|卵白粉",
  wheat: "餅乾|碎餅|餅乾碎|餅乾粉|餅乾脆粒|可可餅乾|威化餅|脆餅|麵糰混合粉|麵糰預拌粉|丹麥派司|湯種|麵種|麵種粉|老麵|杜蘭沙粒粉|杜蘭粗粒粉|彎管麵|貝殼麵|筆管麵|小麥來源|餅皮|派皮|塔皮|可頌|丹麥皮|鬆餅粉|蛋糕粉|漢堡皮|起酥皮",
  gluten: "小麥麩蛋白|小麥水解蛋白|小麥蛋白質水解物|小麥蛋白水解物|水解小麥麵筋",
  soy: "大豆水解蛋白|黃豆水解蛋白|大豆蛋白質水解物|大豆蛋白水解物|黃豆纖維|精離黃豆蛋白|分離黃豆蛋白|素雞|素肚|豆棗",
  soy_sauce: "照燒醬|燒肉醬|蒲燒醬|和風醬|烏龍麵醬汁|滷包汁",
  bean_paste: "辣瓣醬|韓式辣醬|韓式辣椒醬|苦椒醬|拌飯醬",
  vegetable_protein: "水解蛋白|蛋白質水解物|蛋白水解物|植物蛋白水解物",
  pesto: "青醬|羅勒青醬|pesto",
  fish: "鱈魚卵|圓花鰹|大眼鯛|金線魚|九母魚|正鰹|魚類蛋白質水解物|魚抽出物|黑輪|甜不辣|天婦羅片|關東煮",
  shrimp: "赤尾青|赤尾青蝦|蝦殼粉",
  sweetener: "d-木糖醇|還原水飴|三氯蔗糖",
  x_coriander: "胡荽|胡荽子|胡荽粉",
  tapioca_starch: "木薯|木薯粉",
  cinnamon: "油桂|油桂粉|玉桂|玉桂粉",
  palm_oil: "棕櫚脂|軟棕油|棕梠油|棕梠仁油|未氫化棕櫚油|棕油|硬質棕油|軟質棕油|食用軟質棕油|棕櫚核仁油|棕仁油",
  vegetable_oil: "牛油樹油|牛油樹脂|分餾牛油樹油|乳木果油|食用油|加工油脂|調製油脂|伊利伯脂|伊利柏脂|娑羅雙樹脂|印度鳳果脂|油菜籽油|精製油菜籽油|乳化油|脂肪抹醬",
  animal_fat: "動物油|動物油脂",
  lard: "豬脂",
  sodium: "乳酸硬酯酸鈉|多磷酸鈉|聚磷酸鈉|偏磷酸鈉|焦磷酸鈉|酸性焦磷酸鈉|磷酸二氫鈉|磷酸氫二鈉|碳酸鈉|天門冬酸鈉|l-天門冬酸鈉|海藻酸鈉|硬脂醯乳酸鈉|甘草酸鈉|羧甲基纖維素納",
  caramel_color: "醬色|普通焦糖|亞硫酸-銨鹽焦糖|銨鹽焦糖",
  sugar: "葡萄糖果糖液糖|雙目糖|玉米糖漿固形物|調整糖|d-木糖|木糖|甘蔗液糖|甘蔗糖液|焦糖糖漿|麥芽膏",
  x_pork: "豬腸衣|豬血糕|豬抽出物|豬肉抽出物|豬血漿蛋白|豬五花|豬排|豬腳|豬耳朵|肉燥",
  x_beef: "牛抽出物|牛肉抽出物|牛骨抽出物",
  x_chicken: "雞抽出物|雞肉抽出物|雞里肌",
  x_capsicum: "雞心椒|彩椒|油性椒抽出物",
};
const STORE_OTHER = {
  herb: "五加皮|枇杷葉|桔梗",
  preserve: "矽樹脂|聚氧化乙烯|離子交換樹脂|矽藻土|消泡劑|乙烯二胺四醋酸二鈉鈣|植酸|食品製造用劑",
  amino: "蛋胺酸|dl-蛋胺酸|甲硫胺酸|dl-甲硫胺酸|丙胺酸|dl-丙胺酸|氨基乙酸|氨基酸",
  enzyme: "木聚醣酶|脂酶|磷脂酶|纖維酵素|蔗糖轉化酶|轉化酶|甘露聚酸酶|植物性凝乳酵素|麩醯胺轉胺酶|消化蛋白|酵母消化蛋白|乳桿菌|植物乳桿菌|植物乳酸桿菌|嗜酸乳桿菌|副乾酪乳桿菌|聚木糖酵素|聚木醣酵素|木聚糖酵素|糖化酵素|澱粉液化酵素|澱粉水解酵素|脂肪分解酵素|半纖維素酵素|葡萄糖氧化酵素|凝乳酵素|轉麩醯胺酸酶|酵素製劑",
  gum: "塔拉膠|羅望子膠|諾華膠|阿拉伯樹膠|洋車前子|洋車前子纖維|膠質微結晶纖維素|木聚醣|聚木醣|聚糊精|聚葡萄糖|普魯蘭膠|異麥芽寡醣|異麥芽寡醣漿|麥芽寡糖|寡醣|海藻酸丙二醇|微結晶狀α-纖維素|膠基|口香糖膠|黃原膠|果粒",
  emulsifier: "複合乳化劑|乳化安定劑|山梨醇酐三硬脂酸酯|三乙酸甘油酯|脂酸蔗糖酯|交酯化篦麻酸聚合甘油酯|油菜籽卵磷脂|聚山梨醇酐脂肪酸酯|聚山梨醇酐脂肪酸酯六十|聚山梨醇酐脂肪酸酯八十|脂肪酸山梨醇酊酯|脂肪酸蔗糖脂|脂肪酸甘油脂|琥珀酸甘油酯|單及雙脂肪酸甘油二乙醯酒石酸酯|交酯化蓖麻酸聚合甘油酯|葵花卵磷脂|葵花籽卵磷脂",
  mineral: "礦物質|還原鐵|貝殼鈣|氧化鈣|未燒成鈣|本多酸鈣|多磷酸鉀|碳酸氫鉀|碳酸氫氨|磷脂酸銨|碳酸|磷酸鈣|偏磷酸鉀|磷酸二氫鉀|磷酸氫二鉀|鉀明礬|食用鉀明礬|滑石粉|碘化鉀|碘酸鉀",
  acid: "葡萄糖酸–δ–內酯|葡萄糖酸 –δ–內酯|葡萄糖酸-δ內酯|烘焙改良劑|品質改良用劑",
  color: "花青素|複合型花青素|紅甜菜色素|梔子紫|黃梔子|紫甘藍色素|植物胡蘿蔔素|色素|複方色素|婀娜多|婀娜多色素|胭脂樹|胭脂樹萃取物|胭脂樹紅|黃梔子色素|蟲漆酸|桃紅素",
  spice: "桂枝|俄力岡|披薩草|巴西利|朝天椒|大茴|小茴|多香果|苦豆|馬芹子|肉荳蔻|小荳蔻|南薑|檸檬草|甘草素|調味油|調味醬|香辣粉|小辣粉|山奈|三奈|草果|眾香|眾香子|馬郁蘭|洋香菜|香芹|砂仁|白芷|甜辣醬|紅醬|香莢蘭|香莢蘭醛",
  vegetable: "西芹|綠生菜|廣東a菜|櫛瓜|蕃薯|紅花櫻藻|酸黃瓜|蔬菜|筍尾|筍絲|芥菜|樹薯|四季豆|黃瓜|蘿蔓|蘿美|美生菜|紫高麗|紫高麗菜|豆芽|豆芽菜|結球萵苣|綜合蔬果汁|綜合蔬菜汁",
  fruit: "莓果|莓果泥|黑莓果泥|濃縮黑莓果泥|巴西莓|巴西莓果|巴西莓果泥|濃縮巴西莓果泥|覆盆苺|圓柚|橘柚|桃濃縮汁|椰果|覆盆莓|甘蔗|綜合果汁|綜合莓果|綜合莓|綜合蔬果|濃縮蔬果|濃縮蔬菜|紅山楸|紅山楸梅|接骨木果|紅花",
  drink: "博士茶|薰芬茶|雙茶|鐵觀音|鐵觀音茶|木柵鐵觀音茶|青茶|包種茶|四季春|四季春茶|金萱|金萱茶|高山烏龍|焙茶|茶枝|茶多酚|茶抽出物|瓜拿納",
  grain: "穀類|白飯|麻糬|洋芋|米餅",
  meat: "血清球蛋白|血漿蛋白|米血|米血糕|鴨血|米腸",
  // 只說明「怎麼處理」的字，單獨出現時不是成分
  process: "抽出物|萃取物|抽取物",
};
for (const [k, v] of Object.entries(STORE_NAMES)) ALIASES[k] = [...(ALIASES[k] || []), ...v.split("|")];
for (const [k, v] of Object.entries(STORE_OTHER)) OTHER_NAMES[k] = OTHER_NAMES[k] ? OTHER_NAMES[k] + "|" + v : v;

/* ------------------------------------------------------------------------
 * 合併擴充過敏原資料庫（allergens.js）：每一項變成標準詞 x_<id> 與一個可選的條件
 * ---------------------------------------------------------------------- */
const DB_TOKEN = (id) => "x_" + id;
const DB_BY_ID = {};
if (typeof ALLERGEN_DB !== "undefined") {
  for (const e of ALLERGEN_DB) {
    e.aliases = e.a.split("|").map((w) => w.replace(/\(ja\)$/, "").trim()).filter((w) => w && !/[()（）]/.test(w));
    e.notList = (e.not || "").split("|").filter(Boolean).map((w) => w.toLowerCase());
    ALIASES[DB_TOKEN(e.id)] = [...(ALIASES[DB_TOKEN(e.id)] || []), ...e.aliases];
    const extraTokens = (e.tokens || "").split(",").filter(Boolean);
    CONDITIONS[e.id] = { group: "allergen", extra: !e.main, danger: [DB_TOKEN(e.id), ...extraTokens], caution: (e.caution || "").split(",").filter(Boolean) };
    DB_BY_ID[e.id] = e;
  }
  // 主畫面大類也一起比對延伸項目（例如選「牛奶」也會抓羊奶、優格、日韓文寫法）
  for (const e of ALLERGEN_DB) if (e.parent && CONDITIONS[e.parent]) CONDITIONS[e.parent].danger.push(DB_TOKEN(e.id));
  CONDITIONS.lactose_intolerance.danger.push(DB_TOKEN("goat_milk"));
  CONDITIONS.lactose_intolerance.caution.push(DB_TOKEN("dairy_more"));
}

/* Open Food Facts 的過敏原標籤 → 本系統條件 */
const OFF_ALLERGEN_MAP = {
  "en:milk": "milk", "en:eggs": "egg", "en:gluten": "gluten", "en:soybeans": "soy", "en:peanuts": "peanut",
  "en:crustaceans": "shellfish", "en:fish": "fish", "en:nuts": "tree_nut",
  "en:sesame-seeds": "sesame", "en:sulphur-dioxide-and-sulphites": "sulfite", "en:celery": "celery", "en:mustard": "mustard",
  "en:lupin": "lupin", "en:molluscs": "bivalve",
  "en:wheat": "gluten", "en:barley": "gluten", "en:rye": "gluten", "en:almonds": "tree_nut", "en:hazelnuts": "tree_nut", "en:walnuts": "tree_nut",
  "en:cashew-nuts": "tree_nut", "en:pistachio-nuts": "tree_nut", "en:pecan-nuts": "tree_nut", "en:macadamia-nuts": "tree_nut", "en:brazil-nuts": "tree_nut",
  "en:beef": "beef", "en:pork": "pork", "en:chicken": "chicken", "en:gelatin": "gelatin", "en:kiwi": "kiwi", "en:banana": "banana", "en:orange": "orange",
  "en:peach": "peach", "en:apple": "apple", "en:avocado": "avocado", "en:mango": "mango", "en:red-caviar": "roe", "en:buckwheat": "buckwheat",
};

/* ------------------------------------------------------------------------
 * 斷詞器：最長比對 (longest match)。中文直接比對字串，英文要求前後是詞邊界。
 * 回傳 [{token, start, end, text}]
 * ---------------------------------------------------------------------- */
const Lexicon = (() => {
  // 同一個詞可以同時屬於好幾個標準詞（例如「玉米澱粉」＝澱粉＋玉米）
  const map = new Map();
  const add = (phrase, token) => { const k = phrase.toLowerCase(); if (!map.has(k)) map.set(k, new Set()); if (token) map.get(k).add(token); };
  for (const [token, words] of Object.entries(ALIASES)) {
    if (token === "null") continue;
    for (const w of words) add(w, token);
  }
  for (const w of IGNORE_PHRASES) add(w, null);
  const isLatinStr = (s) => /^[a-z0-9]/i.test(s);
  // 自動延伸：含有過敏原名稱的複合詞也算（「椰子油」含「椰子」），但排除資料庫標註的例外（「葡萄糖」不是葡萄）
  if (typeof ALLERGEN_DB !== "undefined") {
    // 完整防曬成分優先斷詞，避免從中間切出「安息香酸」。保留相鄰成分與原文座標。
    for (const phrase of DB_BY_ID.benzoate?.notList || []) add(phrase, null);
    const ignored = new Set(IGNORE_PHRASES.map((w) => w.toLowerCase()));
    const phrases = [...map.keys()].filter((p) => !ignored.has(p) || map.get(p).size);
    for (const e of ALLERGEN_DB) {
      const tok = DB_TOKEN(e.id);
      for (const raw of e.aliases) {
        const a = raw.toLowerCase();
        const latin = isLatinStr(a);
        if ((latin && a.length < 3) || (!latin && a.length < 2)) continue;
        const re = latin ? new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`) : null;
        for (const p of phrases) {
          if (p.length <= a.length || e.notList.includes(p)) continue;
          if (latin ? re.test(p) : p.includes(a)) {
            if (e.notList.some((n) => p.includes(n))) continue;
            map.get(p).add(tok);
          }
        }
      }
    }
  }
  // 無關成分最後才加：不做過敏原延伸，也不蓋掉前面已有的詞
  for (const [group, words] of Object.entries(OTHER_NAMES)) for (const raw of words.split("|")) {
    const w = raw.replace(/\(ja\)$/, "").toLowerCase();
    if (!map.has(w) || !map.get(w).size) add(w, group === "process" ? null : `k_${group}:${w}`);
  }
  const entries = [...map].map(([phrase, set]) => ({ phrase, tokens: [...set] }));

  const byFirst = new Map();
  for (const e of entries) {
    const c = e.phrase[0];
    if (!byFirst.has(c)) byFirst.set(c, []);
    byFirst.get(c).push(e);
  }
  for (const list of byFirst.values()) list.sort((a, b) => b.phrase.length - a.phrase.length);

  const isLatin = (ch) => !!ch && /[a-z0-9]/i.test(ch);

  /* 把全形字、OCR 常見雜訊、中文字之間的空白整理乾淨 */
  const NUTRITION_ROW = /(熱量|蛋白質|脂肪|飽和脂肪|反式脂肪|碳水化合物|糖|鈉|膳食纖維|エネルギー|たんぱく質|脂質|炭水化物|食塩相当量|糖質|열량|나트륨|탄수화물|당류|지방|트랜스지방|포화지방|단백질|sodium|sugars?|trans fat|protein|total fat|saturated fat)\s*[:：]?\s*\d+(?:,\d{3})?(?:[.‧·]\d+)?\s*(公克|克|毫克|大卡|千卡|g|mg|kcal)/gi;

  function normalize(text) {
    return (text || "")
      .normalize("NFKC")
      .replace(/[　]/g, " ")
      .replace(/(?<=[一-鿿])[^\S\r\n]+(?=[一-鿿])/g, "")
      .replace(/[|｜]/g, "、");
  }

  /* 短的假名詞（かに、いか、ラム）只有獨立出現才算，不從「すこやかに」「グラム」中間切出來 */
  function kanaInside(low, a, b, lastEnd) {
    const word = low.slice(a, b), set = /^[ぁ-ん]+$/.test(word) ? /[ぁ-ん]/ : /^[ァ-ヶー]+$/.test(word) ? /[ァ-ヶー]/ : null;
    if (!set || a === lastEnd) return false;
    const p = low[a - 1] || "", n = low[b] || "";
    if (set.test(p) && !(/[やとはの]/.test(p) && (a - 1 === lastEnd || !/[ぁ-ん]/.test(low[a - 2] || "")))) return true;
    return /[ぁ-ん]/.test(word) && /[ぁ-ん]/.test(n) && !/[をやとはのがも]/.test(n);
  }

  function tokenize(rawText) {
    const text = normalize(rawText);
    const low = text.toLowerCase();
    // 營養標示表格的「糖 20公克」「鈉 120毫克」是數值，不是成分：保留顯示，但不比對
    const blocked = new Uint8Array(low.length);
    for (const m of text.matchAll(NUTRITION_ROW)) blocked.fill(1, m.index, m.index + m[0].length);
    // OCR 可能把 g 讀成 9。表格中的殘缺數字不能再當作「添加了糖／鈉」。
    if (/營養標示|nutrition facts/i.test(text)) {
      for (const m of text.matchAll(/^[ \t]*(?:total |added )?(?:sugars?|sodium|trans fat|反式脂肪|糖|鈉)[ \t]*:?[ \t]*[\d,.]+(?=[ \t%]|$)/gim)) {
        blocked.fill(1,m.index,m.index+m[0].length);
      }
    }
    // 反式脂肪的「克」簡寫同樣是營養數值，不能當作另一筆油脂成分。
    for (const m of text.matchAll(/(?:反式脂肪酸?|trans fat)\s*:?\s*\d+(?:\.\d+)?\s*克/gi)) blocked.fill(1, m.index, m.index + m[0].length);
    const out = [];
    let i = 0;
    while (i < low.length) {
      if (blocked[i]) { i++; continue; }
      const cands = byFirst.get(low[i]);
      let hit = null, consumed = 0;
      // 英文多字詞可跨一個排版換行。實際消耗長度仍以原文為準。
      const latinWrap = cands && isLatin(low[i]) && low.slice(i,i+64).match(/^([a-z0-9-]+(?: [a-z0-9-]+)*)[ \t]*\r?\n[ \t]*(?=[a-z])/);
      const wrapped = cands && low.slice(i,i+20).includes("\n") ? low.slice(i,i+20).match(/^([一-鿿]+)[ \t]*\r?\n[ \t]*(?=[一-鿿])/) : null;
      if (cands) {
        for (const e of cands) {
          let length = e.phrase.length;
          if (!low.startsWith(e.phrase, i)) {
            // 只合併能還原為完整詞條的換行，避免「不含」影響下一行。
            const wrap = latinWrap || wrapped;
            if (!wrap || !e.tokens.length) continue;
            const prefix = wrap[1] + (latinWrap ? " " : "");
            if (prefix.length >= length || !e.phrase.startsWith(prefix)) continue;
            const tail = e.phrase.slice(prefix.length);
            if (!low.startsWith(tail, i + wrap[0].length)) continue;
            length = wrap[0].length + tail.length;
            if (blocked.subarray(i, i + length).some(Boolean)) continue;
          }
          if (isLatin(e.phrase[0]) && (isLatin(low[i-1]) || isLatin(low[i+length]))) continue;
          if (e.phrase.length <= 3 && kanaInside(low, i, i + length, out.length ? out[out.length - 1].end : -1)) continue;
          consumed = length;
          hit = e;
          break;
        }
      }
      if (hit) {
        const length=consumed;
        for (const tk of hit.tokens) out.push({ token: tk, start: i, end: i+length, text: text.slice(i,i+length).replace(/[ \t]*\r?\n[ \t]*/g, latinWrap ? " " : "") });
        i+=length;
      } else {
        // 獨立的「乳」「奶」（卵・乳を含む、蛋、奶、）前後都不是文字才算，避免從乳化劑、腐乳中切出
        if (/[乳奶]/.test(low[i]) && !/[一-鿿ぁ-んァ-ヶー]/.test(/[はやと]/.test(low[i-1] || "") ? "、" : low[i-1] || "、") && /^(?:[^一-鿿ぁ-んァ-ヶー]|を|$)/.test(low.slice(i+1)))
          out.push({ token: "milk", start: i, end: i+1, text: text[i] });
        i += 1;
      }
    }
    widen(low, out, text);
    return { text, tokens: out };
  }

  /* 「脫水青蔥」「胡蘿蔔抽出物」：前後只剩處理方式或形狀的字，就算同一項成分，顯示完整名稱。
   * 只有延伸後剛好是整個詞才算；不改變判斷，也不碰「含、不含」這類會影響語意的字。 */
  const PRE = /(?:^|[^一-鿿ぁ-んァ-ヶa-z0-9])((?:脫水|乾燥|冷凍|凍結|新鮮|濃縮|精製|精煉|精離|複方|食用|天然|無水|全粒|粗粒|細粒|細磨|即溶|低脂|高鈣|發酵|釀造|分離|殺菌|蒸餾|活性|硬質|軟質|完全|混合|混和|調合|臺灣|台灣|烤|烘焙|甜|紅|白|黑|烏|大|碘|湖|岩|海|錫蘭|阿薩姆|大吉嶺|伯爵)+)$/;
  const SUF = /^((?:濃縮|風味|調味|複方|發酵|細)?(?:抽出物|抽出液|抽出粉|抽取物|萃取物|萃取液|萃取粉|萃取汁|萃液|萃|原汁|汁|液|漿|粉|粒|片|絲|丁|末|碎|碎片|泥|糊|塊|仁|葉|籽|皮|肉|乾|醬|餡|膏|精|油|果粒|屑|纖維|色素|香粉|製品|製劑|料)){1,2}(?=$|[^一-鿿ぁ-んァ-ヶa-z0-9])/;
  function widen(low, out, text) {
    let last = 0;
    for (let k = 0; k < out.length;) {
      const { start, end } = out[k]; let n = k; while (n < out.length && out[n].start === start) n++;
      const p = low.slice(Math.max(last, start - 9), start).match(PRE), q = low.slice(end, end + 9).match(SUF);
      const cjk = /[一-鿿]/, a = p ? start - p[1].length : start, b = q ? end + q[0].length : end;
      if ((p || q) && cjk.test(low[start]) && !(n < out.length && out[n].start < b)) {
        const free = (i) => i < 0 || i >= low.length || !/[一-鿿ぁ-んァ-ヶa-z0-9]/.test(low[i]);
        if ((free(a - 1) || a === last && k) && (free(b) || n < out.length && out[n].start === b)) for (let j = k; j < n; j++) { out[j].start = a; out[j].end = b; out[j].text = text.slice(a, b).replace(/[ \t]*\r?\n[ \t]*/g, ""); }
      }
      last = out[n - 1].end; k = n;
    }
  }

  /* 模糊比對：OCR 常把字認錯一兩個，用編輯距離找「長得很像」的詞 */
  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  /* 對「沒有被精確比對到的片段」做模糊比對，只找指定的標準詞 */
  const NUTRITION_HEAD = /(營養標示|營養成分|營養資訊|nutrition facts|nutrition information|nutritional information|栄養成分表示|栄養成分|영양정보|영양성분)/i;
  // 很常見、但剛好跟某個成分只差一個字的詞
  const FUZZY_STOP = new Set(["調味料", "調味劑", "香辛料", "蛋白質", "碳水化合物", "營養素", "原材料", "原料名", "製造商", "保存方法", "有效日期"]);
  /* 「濃縮汁」和「濃縮乳」只差一個字，但差的正是關鍵字：去掉通用字後，剩下的字至少要對得上一個 */
  const GENERIC = /濃縮|調味|發酵|綜合|複方|水解|精製|食用|天然|風味|脫脂|全脂|低脂|無鹽|冷凍|脂肪|蛋白|纖維|萃取|果汁|果仁|紅素|色素|青素|聚醣|澱粉|製品|植物|還原|果泥|巴西|貝殼/g;
  function sameCore(seen, name) {
    const core = name.replace(GENERIC, (m) => "＊".repeat(m.length));
    if (!core.includes("＊") || /^＊+$/.test(core)) return true;
    return [...core].some((c) => c !== "＊" && seen.includes(c));
  }

  function fuzzyFind(rawText, wantedTokens, exactTokens) {
    // 已經精確比對到的字段先遮掉，只對「沒認出來」的剩餘文字做模糊比對
    const { text: normText, tokens } = tokenize(rawText);
    const chars = normText.toLowerCase().split("");
    for (const tk of tokens) for (let i = tk.start; i < tk.end; i++) chars[i] = "、";
    // 營養標示表格之後都是數字與營養素名稱，不做模糊比對（避免「公克脂肪」≈「乳脂肪」這類誤判）
    let text = chars.join("");
    // 已知無關的詞（リップクリーム）也不拿去猜成相近的成分（ホイップクリーム）
    for (const w of IGNORE_PHRASES) if (w.length >= 4) text = text.split(w.toLowerCase()).join("、".repeat(w.length));
    // 標題字（成分、原材料名、有効成分…）不是成分，先遮掉，免得「効成分」被猜成「乳成分」
    text = text.replace(/成分|原材料名?|配料|원재료명?|성분|ingredients?/gi, (m) => "、".repeat(m.length));
    const nut = text.search(NUTRITION_HEAD);
    if (nut >= 0) text = text.slice(0, nut);
    const pieces = text.split(/[,，、;；:：()（）\[\]【】\n\r。.]+/).map((s) => s.trim()).filter(Boolean);
    const found = [];
    const wanted = new Set(wantedTokens);
    const already = new Set(exactTokens);
    for (const e of entries) {
      const tok = e.tokens.find((x) => wanted.has(x) && !already.has(x));
      if (!tok) continue;
      const p = e.phrase;
      const latin = isLatin(p[0]);
      // 「其製品」「豆製品」和「奶製品」只差一字，類別名稱只接受精確比對。
      if (p.endsWith("製品")) continue;
      if ((latin && p.length < 5) || (!latin && p.length < 3)) continue; // 太短的詞模糊比對容易誤判
      for (const piece of pieces) {
        const words = latin ? piece.split(/\s+/) : [piece];
        const spans = [];
        if (latin) {
          const k = p.split(" ").length;
          for (let s = 0; s + k <= words.length; s++) spans.push(words.slice(s, s + k).join(" "));
        } else {
          for (let s = 0; s + p.length <= piece.length; s++) spans.push(piece.slice(s, s + p.length));
        }
        for (const sp of spans) {
          if (sp === p || FUZZY_STOP.has(sp) || /\d/.test(sp)) continue;
          if (Math.abs(sp.length-p.length) > (p.length >= 8 ? 2 : 1)) continue;
          if (!latin && !sameCore(sp, p)) continue;
          const d = levenshtein(sp, p);
          if (d === 1 || (p.length >= 8 && d === 2)) {
            found.push({ token: tok, text: sp, guess: p });
            already.add(tok);
            break;
          }
        }
        if (already.has(tok)) break;
      }
    }
    return found;
  }

  /* 搜尋資料庫（給「其他過敏原」的自動完成用） */
  function searchDb(q) {
    const k = normalize(q).trim().toLowerCase();
    if (!k || typeof ALLERGEN_DB === "undefined") return [];
    const scored = [];
    for (const e of ALLERGEN_DB) {
      let best = 0;
      const names = [e.zh, e.en, ...e.aliases].map((w) => w.toLowerCase());
      for (const w of names) {
        if (w === k) best = Math.max(best, 100);
        else if (w.startsWith(k)) best = Math.max(best, 60 - w.length * 0.1);
        else if (w.includes(k)) best = Math.max(best, 30 - w.length * 0.1);
        else if (k.length >= 3 && levenshtein(w, k) === 1) best = Math.max(best, 20);
      }
      if (best) scored.push([best, e]);
    }
    return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }

  return { names: () => entries.filter((e) => e.tokens.length && !e.tokens.some((x) => /^k_(name|enzyme:酶)/.test(x))).map((e) => e.phrase), tokenize, fuzzyFind, normalize, levenshtein, searchDb };
})();
