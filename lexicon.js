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
      "condensed_milk", "bacon", "cured_pork"],
  },
  g6pd: {
    group: "health",
    danger: ["fava_bean", "menthol", "camphor", "naphthalene", "methyl_salicylate"],
    caution: ["mint", "peppermint_oil", "peppermint_tea", "bean_paste"],
  },
  lactose_intolerance: {
    group: "health",
    danger: ["lactose", "milk", "skim_milk", "condensed_milk"],
    caution: ["whey", "butter", "cream", "cheese", "milk_fat"],
  },
  milk: {
    group: "allergen",
    danger: ["milk", "lactose_free_milk", "skim_milk", "condensed_milk", "whey", "casein", "lactose", "butter", "cream", "cheese", "milk_fat"],
    caution: [],
  },
  egg: { group: "allergen", danger: ["egg", "albumen"], caution: ["lecithin"] },
  gluten: { group: "allergen", danger: ["wheat", "gluten", "barley_malt", "rye"], caution: ["oat", "soy_sauce", "vegetable_protein", "bean_paste"] },
  soy: {
    group: "allergen",
    danger: ["soy", "soy_lecithin", "soy_milk", "soy_sauce"],
    caution: ["soybean_oil", "lecithin", "vegetable_protein", "bean_paste"],
  },
  peanut: { group: "allergen", danger: ["peanut"], caution: ["peanut_oil"] },
  shellfish: { group: "allergen", danger: ["shrimp", "lobster", "shellfish", "crab", "crab_stick"], caution: [] },
  fish: { group: "allergen", danger: ["fish", "crab_stick"], caution: [] },
  tree_nut: {
    group: "allergen",
    danger: ["almond", "walnut", "cashew", "hazelnut", "pistachio", "almond_milk", "nut"],
    caution: ["pistachio_oil"],
  },
  sesame: { group: "allergen", danger: ["sesame", "sesame_oil"], caution: [] },
  bee: { group: "allergen", danger: ["honey", "propolis", "royal_jelly"], caution: [] },
};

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
  "en:crustaceans": "shellfish", "en:molluscs": "shellfish", "en:fish": "fish", "en:nuts": "tree_nut",
  "en:sesame-seeds": "sesame", "en:sulphur-dioxide-and-sulphites": "sulfite", "en:celery": "celery", "en:mustard": "mustard",
  "en:lupin": "lupin", "en:molluscs": "bivalve",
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
    return { text, tokens: out };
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

  return { tokenize, fuzzyFind, normalize, levenshtein, searchDb };
})();
