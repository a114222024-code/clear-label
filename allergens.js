/* =========================================================================
 * 擴充過敏原資料庫
 * -------------------------------------------------------------------------
 * 涵蓋：台灣法定標示 11 類、日本特定原材料與準特定原材料 28 項、韓國 22 項、
 *       歐盟 14 項、美國 9 項，以及臨床上常見的其他過敏原與敏感成分。
 * 每一項包含中、英、日、韓常見寫法與衍生詞（例如玉米 → 玉米澱粉、玉米糖漿、corn syrup）。
 *
 * 欄位：
 *   id       條件代號
 *   zh, en   顯示名稱
 *   parent   若屬於主畫面的大類（例如松子屬於堅果），選大類時也會一起比對
 *   hue      細胞顏色
 *   a        別名（| 分隔，不分大小寫）
 *   tokens   另外也算命中的既有標準詞（lexicon.js 裡的詞）
 *   not      含有別名但其實不是這個成分的詞（例如「葡萄糖」不是葡萄）
 *   top      出現在「常見其他過敏原」快速選擇
 * ========================================================================= */
const ALLERGEN_DB = [
  // ---------- 台灣法定標示但主畫面原本沒有的 ----------
  { id: "mango", zh: "芒果", en: "Mango", hue: 40, main: true,
    a: "芒果|檬果|芒果乾|芒果泥|芒果汁|芒果醬|mango|mangoes|mango puree|マンゴー|망고" },
  { id: "sulfite", zh: "亞硫酸鹽", en: "Sulfites", hue: 60, main: true,
    a: "亞硫酸鹽|亞硫酸鈉|亞硫酸氫鈉|偏亞硫酸氫鈉|焦亞硫酸鈉|偏亞硫酸氫鉀|焦亞硫酸鉀|亞硫酸鉀|二氧化硫|低亞硫酸鈉|sulfite|sulfites|sulphite|sulphites|sodium sulfite|sodium bisulfite|sodium metabisulfite|potassium metabisulfite|sulfur dioxide|sulphur dioxide|e220|e221|e222|e223|e224|e225|e226|e227|e228|亜硫酸塩|亜硫酸ナトリウム|二酸化硫黄|ピロ亜硫酸ナトリウム|ピロ亜硫酸カリウム|次亜硫酸ナトリウム|아황산|아황산나트륨|아황산염|메타중아황산나트륨|메타중아황산칼륨|무수아황산|차아황산나트륨" },

  // ---------- 主分類的延伸（選大類時一起比對） ----------
  { id: "goat_milk", zh: "羊奶", en: "Goat's milk", parent: "milk", hue: 200,
    a: "羊奶|羊乳|羊奶粉|山羊奶|山羊乳|羊乳酪|goat milk|goat's milk|goats milk|goat cheese|sheep milk|ヤギ乳|ヤギミルク|山羊乳|산양유|산양분유|양젖" },
  { id: "dairy_more", zh: "其他乳製品", en: "Other dairy", parent: "milk", hue: 205,
    a: "優格|優酪乳|酸奶|奶酪|奶精|奶霜|奶昔|冰淇淋|霜淇淋|乳清蛋白|乳蛋白|乳球蛋白|乳白蛋白|酥油(乳)|ghee|yogurt|yoghurt|buttermilk|kefir|ice cream|lactalbumin|lactoglobulin|milk protein|milk solids|curd|custard|ヨーグルト|アイスクリーム|練乳|乳たんぱく|요거트|요구르트|아이스크림|연유|버터밀크|유단백" },
  { id: "egg_more", zh: "蛋製品", en: "Egg products", parent: "egg", hue: 45,
    a: "美乃滋|蛋黃醬|沙拉醬|蛋白霜|溶菌酶|卵白蛋白|卵磷脂(蛋)|鵪鶉蛋|皮蛋|鹹蛋|蛋酥|mayonnaise|mayo|meringue|ovalbumin|lysozyme|albumin|egg powder|quail egg|マヨネーズ|メレンゲ|うずら卵|リゾチーム|마요네즈|머랭|메추리알|난백분" },
  { id: "wheat_more", zh: "麥類製品", en: "Wheat & grains", parent: "gluten", hue: 38,
    a: "麵包粉|麵條|烏龍麵|拉麵|麵筋|烤麩|麩皮|小麥胚芽|全麥粉|杜蘭小麥|粗粒小麥粉|斯佩爾特小麥|semolina|durum|spelt|farro|bulgur|couscous|seitan|triticale|kamut|wheat germ|wheat bran|bread crumbs|breadcrumbs|panko|pasta|noodles|パン粉|うどん|ラーメン|麩|小麦たんぱく|빵가루|세몰리나|국수|라면|소면" },
  { id: "soy_more", zh: "大豆製品", en: "Soy products", parent: "soy", hue: 100,
    a: "味噌|納豆|豆腐皮|腐竹|豆皮|豆干|豆乾|天貝|毛豆|黃豆粉|大豆粉|豆渣|豆豉|醬油膏|黃豆醬|edamame|miso|natto|tempeh|okara|soy flour|soy protein isolate|textured vegetable protein|tvp|みそ|枝豆|きな粉|おから|油揚げ|厚揚げ|된장|청국장|두부|콩가루|고추장" },
  { id: "peanut_more", zh: "花生製品", en: "Peanut products", parent: "peanut", hue: 22,
    a: "花生油|花生醬|花生粉|花生糖|落花生油|arachis oil|peanut flour|peanut oil|groundnut oil|monkey nuts|ピーナッツバター|ピーナッツオイル|落花生油|땅콩버터|땅콩기름" },
  { id: "crustacean_more", zh: "其他甲殼類", en: "Other crustaceans", parent: "shellfish", hue: 350,
    a: "小龍蝦|螯蝦|磷蝦|蝦米|蝦皮|蝦醬|蝦油|蝦膏|蟹膏|蟹黃|寄居蟹|crayfish|crawfish|krill|langoustine|scampi|shrimp paste|ザリガニ|オキアミ|桜えび|가재|크릴|새우젓|꽃게" },
  { id: "fish_more", zh: "各種魚類", en: "Fish species", parent: "fish", hue: 190,
    a: "魚露|魚丸|魚板|魚漿|魚酥|魚鬆|魚肝油|蟹肉棒|蟹味棒|竹輪|鱈魚|鯛魚|鯖魚|秋刀魚|沙丁魚|鯷魚|吳郭魚|鱸魚|鰻魚|鮭魚|鮪魚|旗魚|虱目魚|鰹魚|柴魚片|anchovy|anchovies|cod|sardine|sardines|mackerel|tilapia|haddock|pollock|surimi|worcestershire|eel|trout|halibut|snapper|herring|sole|かつお節|煮干し|いわし|さんま|まぐろ|たら|すり身|かまぼこ|ちくわ|うなぎ|魚醤|멸치|고등어|명태|대구|어묵|참치|장어|꽁치|정어리" },
  { id: "salmon", zh: "鮭魚", en: "Salmon", parent: "fish", hue: 12,
    a: "鮭魚|三文魚|鮭|salmon|さけ|サーモン|鮭(ja)|연어" },
  { id: "mackerel", zh: "鯖魚", en: "Mackerel", parent: "fish", hue: 195,
    a: "鯖魚|青花魚|花飛|mackerel|さば|サバ|鯖|고등어" },
  { id: "roe", zh: "魚卵", en: "Fish roe", parent: "fish", hue: 15,
    a: "魚卵|鮭魚卵|明太子|鱈魚子|魚子醬|烏魚子|蟹籽|caviar|roe|fish roe|いくら|たらこ|数の子|からすみ|연어알|명란|날치알|캐비어" },
  { id: "pine_nut", zh: "松子", en: "Pine nut", parent: "tree_nut", hue: 80, top: false,
    a: "松子|松仁|pine nut|pine nuts|pignoli|松の実|잣" },
  { id: "macadamia", zh: "夏威夷豆", en: "Macadamia", parent: "tree_nut", hue: 30,
    a: "夏威夷豆|澳洲堅果|macadamia|macadamia nut|マカダミアナッツ|마카다미아" },
  { id: "pecan", zh: "胡桃（碧根果）", en: "Pecan", parent: "tree_nut", hue: 25,
    a: "碧根果|美國山核桃|長山核桃|pecan|pecans|ピーカンナッツ|피칸" },
  { id: "brazil_nut", zh: "巴西堅果", en: "Brazil nut", parent: "tree_nut", hue: 28,
    a: "巴西堅果|巴西栗|brazil nut|brazil nuts|ブラジルナッツ|브라질너트" },
  { id: "chestnut", not: "黑醋栗|醋栗", zh: "栗子", en: "Chestnut", hue: 26,
    a: "栗子|板栗|糖炒栗子|chestnut|chestnuts|くり|栗|マロン|밤" },

  // ---------- 水果（日韓法定或常見） ----------
  { id: "kiwi", zh: "奇異果", en: "Kiwi", hue: 95, top: true,
    a: "奇異果|獼猴桃|kiwi|kiwifruit|kiwi fruit|キウイ|キウイフルーツ|키위" },
  { id: "banana", zh: "香蕉", en: "Banana", hue: 52, top: true,
    a: "香蕉|香蕉泥|香蕉乾|香蕉片|banana|bananas|バナナ|바나나" },
  { id: "peach", zh: "桃子", en: "Peach", hue: 18, top: true,
    a: "桃子|水蜜桃|黃桃|白桃|蜜桃|桃汁|桃肉|peach|peaches|nectarine|もも|ピーチ|백도|황도|복숭아" },
  { id: "apple", zh: "蘋果", en: "Apple", hue: 2,
    a: "蘋果|蘋果汁|蘋果泥|蘋果醋|apple|apples|apple juice|apple cider|りんご|リンゴ|林檎|アップル|사과" },
  { id: "orange", zh: "柑橘", en: "Citrus / orange", hue: 32,
    a: "柳橙|柳丁|橙汁|橘子|柑橘|椪柑|葡萄柚|orange|oranges|citrus|mandarin|tangerine|grapefruit|オレンジ|みかん|ミカン|グレープフルーツ|오렌지|귤|감귤|자몽" },
  { id: "tomato", zh: "番茄", en: "Tomato", hue: 4, top: true,
    a: "番茄|蕃茄|西紅柿|番茄醬|番茄糊|番茄汁|小番茄|tomato|tomatoes|tomato paste|tomato puree|ketchup|トマト|ケチャップ|토마토|케첩|케찹" },
  { id: "strawberry", zh: "草莓", en: "Strawberry", hue: 350,
    a: "草莓|strawberry|strawberries|いちご|イチゴ|苺|ストロベリー|딸기" },
  { id: "pineapple", zh: "鳳梨", en: "Pineapple", hue: 50,
    a: "鳳梨|菠蘿|pineapple|パイナップル|파인애플" },
  { id: "cherry", zh: "櫻桃", en: "Cherry", hue: 345,
    a: "櫻桃|車厘子|cherry|cherries|さくらんぼ|チェリー|체리" },
  { id: "grape", zh: "葡萄", en: "Grape", hue: 280,
    a: "葡萄|葡萄乾|葡萄汁|grape|grapes|raisin|raisins|ぶどう|ブドウ|レーズン|포도|건포도",
    not: "葡萄糖|葡萄糖漿|ぶどう糖|ぶどう糖果糖液糖|葡萄柚|grape sugar|grapefruit|포도당" },
  { id: "melon", zh: "瓜類（哈密瓜、西瓜）", en: "Melon", hue: 120,
    a: "哈密瓜|洋香瓜|香瓜|西瓜|melon|cantaloupe|honeydew|watermelon|メロン|スイカ|멜론|수박|참외" },
  { id: "avocado", zh: "酪梨", en: "Avocado", hue: 90,
    a: "酪梨|牛油果|avocado|アボカド|아보카도" },
  { id: "coconut", zh: "椰子", en: "Coconut", hue: 35, tokens: "coconut_oil,coconut_milk",
    a: "椰子|椰肉|椰子粉|椰絲|椰奶|椰漿|椰子油|coconut|desiccated coconut|coconut oil|coconut milk|ココナッツ|코코넛" },

  // ---------- 肉類（日韓法定） ----------
  { id: "beef", zh: "牛肉", en: "Beef", hue: 8, top: true, tokens: "beef",
    a: "牛肉|牛肉粉|牛肉汁|牛肉精|牛骨|牛脂|牛腱|牛筋|牛肚|牛肉湯|beef|beef extract|beef fat|beef broth|tallow|ビーフ|牛脂|쇠고기|소고기|우육|소기름" },
  { id: "pork", zh: "豬肉", en: "Pork", hue: 340, top: true, tokens: "pork,lard,bacon,cured_ham,cured_pork",
    a: "豬肉|豬骨|豬皮|豬油|肉鬆|豬肉鬆|豚骨|叉燒|臘腸|pork|pork fat|ham|bacon|lard|gammon|豚肉|ポーク|豚脂|ラード|ベーコン|ハム|돼지고기|돈육|돈지|베이컨|햄" },
  { id: "chicken", zh: "雞肉", en: "Chicken", hue: 38, tokens: "chicken,chicken_broth",
    a: "雞肉|雞湯|雞汁|雞精|雞粉|雞油|雞骨|雞胸|雞腿|chicken|chicken extract|chicken fat|鶏肉|チキン|鶏ガラ|닭고기|닭|계육" },
  { id: "lamb", not: "デュラム小麦|デュラム小麦のセモリナ|カラメル色素", zh: "羊肉", en: "Lamb", hue: 15,
    a: "羊肉|羔羊肉|lamb|mutton|ラム|マトン|양고기" },
  { id: "gelatin", zh: "明膠／膠原蛋白", en: "Gelatin / collagen", hue: 330, tokens: "gelatin",
    a: "明膠|吉利丁|膠原蛋白|gelatin|gelatine|collagen|ゼラチン|コラーゲン|젤라틴|콜라겐" },

  // ---------- 軟體動物（日韓法定） ----------
  { id: "squid", zh: "魷魚・章魚", en: "Squid / octopus", hue: 300, top: true,
    a: "魷魚|花枝|烏賊|墨魚|章魚|小卷|鎖管|透抽|軟絲|squid|calamari|cuttlefish|octopus|いか|イカ|するめ|たこ|タコ|오징어|문어|낙지|주꾸미" },
  { id: "bivalve", zh: "貝類", en: "Shellfish (mollusks)", hue: 210, top: true,
    a: "貝類|蛤蜊|文蛤|花蛤|蜆|牡蠣|生蠔|蚵仔|干貝|扇貝|淡菜|貽貝|鮑魚|海螺|螺肉|蠔油|clam|clams|oyster|oysters|mussel|mussels|scallop|scallops|abalone|whelk|oyster sauce|あさり|はまぐり|牡蠣|ほたて|帆立|あわび|ムール貝|しじみ|オイスターソース|조개|굴|홍합|가리비|전복|바지락|굴소스|조개류" },

  // ---------- 穀物、豆類、種子 ----------
  { id: "buckwheat", zh: "蕎麥", en: "Buckwheat", hue: 30, top: true, tokens: "buckwheat",
    a: "蕎麥|蕎麥粉|蕎麥麵|buckwheat|buckwheat flour|soba|そば|蕎麦|そば粉|메밀|메밀가루" },
  { id: "corn", zh: "玉米", en: "Corn", hue: 48,
    a: "玉米|玉蜀黍|玉米澱粉|玉米糖漿|高果糖玉米糖漿|玉米粉|玉米油|玉米片|corn|maize|cornstarch|corn starch|corn syrup|high fructose corn syrup|cornmeal|corn flour|corn oil|modified corn starch|とうもろこし|コーン|コーンスターチ|옥수수|옥수수전분|옥수수기름" },
  { id: "rice", zh: "米", en: "Rice", hue: 45,
    a: "白米|糙米|糯米|米粉|米漿|米酒|米飯|米麴|rice|rice flour|rice bran|rice starch|brown rice|米(こめ)|こめ|米こうじ|쌀|쌀가루|찹쌀|현미" },
  { id: "oat", zh: "燕麥", en: "Oats", hue: 40, tokens: "oat,oat_milk",
    a: "燕麥|燕麥片|燕麥奶|oat|oats|oatmeal|oat milk|オーツ麦|オートミール|귀리|오트밀" },
  { id: "barley", not: "麥芽糊精|麥芽糖醇|異麥芽酮糖|異麥芽酮糖醇|麥芽糖醇漿", zh: "大麥", en: "Barley", parent: "gluten", hue: 44, tokens: "barley_malt",
    a: "大麥|麥芽|薏仁|洋薏仁|barley|malt|pearl barley|大麦|麦芽|보리|맥아" },
  { id: "pea", zh: "豌豆", en: "Pea", hue: 110,
    a: "豌豆|豌豆蛋白|豌豆粉|青豆|pea|peas|pea protein|green peas|えんどう豆|グリーンピース|えんどうたんぱく|완두콩|완두단백" },
  { id: "chickpea", zh: "鷹嘴豆", en: "Chickpea", hue: 42,
    a: "鷹嘴豆|雞豆|鷹嘴豆泥|chickpea|chickpeas|garbanzo|hummus|ひよこ豆|병아리콩|후무스" },
  { id: "lentil", zh: "扁豆", en: "Lentil", hue: 25,
    a: "扁豆|小扁豆|lentil|lentils|レンズ豆|렌틸콩" },
  { id: "lupin", zh: "羽扇豆", en: "Lupin", hue: 260,
    a: "羽扇豆|lupin|lupine|lupini|lupin flour|ルピナス|루핀" },
  { id: "sunflower", zh: "葵花子", en: "Sunflower seed", hue: 50,
    a: "葵花子|葵花籽|葵瓜子|sunflower seed|sunflower seeds|sunflower kernels|ひまわりの種|해바라기씨", caution: "sunflower_oil" },
  { id: "pumpkin_seed", zh: "南瓜子", en: "Pumpkin seed", hue: 28,
    a: "南瓜子|南瓜籽|pumpkin seed|pumpkin seeds|pepitas|かぼちゃの種|パンプキンシード|호박씨" },
  { id: "poppy", zh: "罌粟籽", en: "Poppy seed", hue: 230,
    a: "罌粟籽|罌粟子|poppy seed|poppy seeds|ケシの実|양귀비씨" },
  { id: "flax", zh: "亞麻籽", en: "Flaxseed", hue: 35, tokens: "flaxseed",
    a: "亞麻籽|亞麻仁|亞麻仁油|flax|flaxseed|linseed|アマニ|亜麻仁|아마씨" },
  { id: "mustard", zh: "芥末／芥子", en: "Mustard", hue: 55, top: false,
    a: "芥末|芥末醬|芥末籽|黃芥末|芥子|mustard|mustard seed|dijon|wholegrain mustard|からし|マスタード|和からし|겨자|머스터드" },
  { id: "wasabi", zh: "山葵（哇沙米）", en: "Wasabi / horseradish", hue: 130,
    a: "山葵|哇沙米|芥末|辣根|wasabi|horseradish|わさび|ワサビ|ホースラディッシュ|와사비|고추냉이" },
  { id: "celery", zh: "芹菜", en: "Celery", hue: 105, tokens: "celery",
    a: "芹菜|西洋芹|芹菜籽|芹菜鹽|celery|celery seed|celeriac|celery salt|セロリ|셀러리" },
  { id: "sesame_more", zh: "芝麻製品", en: "Sesame products", parent: "sesame", hue: 55,
    a: "芝麻醬|芝麻糊|麻醬|胡麻|中東芝麻醬|tahini|tahina|sesame paste|gomasio|halva|ごまペースト|練りごま|참깨소스|깨소금" },

  // ---------- 蔬菜、香料 ----------
  { id: "potato", zh: "馬鈴薯", en: "Potato", hue: 40,
    a: "馬鈴薯|洋芋|土豆|馬鈴薯澱粉|薯條|potato|potatoes|potato starch|potato flakes|じゃがいも|ばれいしょ|馬鈴薯でん粉|ポテト|감자|감자전분" },
  { id: "mushroom", zh: "菇類", en: "Mushroom", hue: 30,
    a: "香菇|蘑菇|杏鮑菇|金針菇|鴻喜菇|洋菇|菇粉|香菇精|mushroom|mushrooms|shiitake|mushroom extract|しいたけ|椎茸|マッシュルーム|きのこ|버섯|표고버섯" },
  { id: "garlic_onion", zh: "蔥蒜類", en: "Garlic / onion", hue: 90, tokens: "garlic,onion,scallion",
    a: "大蒜|蒜頭|蒜粉|蒜泥|洋蔥|洋蔥粉|紅蔥頭|韭菜|蔥|garlic|onion|shallot|leek|chives|garlic powder|onion powder|にんにく|ガーリック|たまねぎ|玉ねぎ|ねぎ|마늘|양파|파|부추" },
  { id: "capsicum", zh: "辣椒／甜椒", en: "Chili / bell pepper", hue: 5, tokens: "chili,chili_oil",
    a: "辣椒|甜椒|青椒|紅椒|辣椒粉|辣椒醬|紅椒粉|paprika|capsicum|bell pepper|chili|chilli|cayenne|jalapeno|パプリカ|ピーマン|唐辛子|トウガラシ|파프리카|피망|고추|고춧가루" },
  { id: "coriander", zh: "香菜", en: "Cilantro / coriander", hue: 125, top: true, tokens: "coriander",
    a: "香菜|芫荽|胡荽|香菜籽|cilantro|coriander|パクチー|コリアンダー|고수" },
  { id: "cinnamon", zh: "肉桂", en: "Cinnamon", hue: 22, tokens: "cinnamon",
    a: "肉桂|桂皮|肉桂粉|cinnamon|cassia|シナモン|계피|시나몬" },
  { id: "carrot", zh: "紅蘿蔔", en: "Carrot", hue: 25, tokens: "carrot",
    a: "紅蘿蔔|胡蘿蔔|carrot|carrots|にんじん|人参|キャロット|당근" },

  // ---------- 其他食品 ----------
  { id: "cocoa", zh: "可可／巧克力", en: "Cocoa / chocolate", hue: 20, tokens: "cocoa,cocoa_butter",
    a: "可可|可可粉|可可脂|可可膏|巧克力|朱古力|chocolate|cocoa|cacao|cocoa butter|cocoa mass|ココア|チョコレート|カカオ|초콜릿|코코아|카카오" },
  { id: "coffee", zh: "咖啡", en: "Coffee", hue: 25,
    a: "咖啡|咖啡粉|即溶咖啡|coffee|instant coffee|espresso|コーヒー|커피", not: "咖啡因|caffeine|カフェイン|카페인" },
  { id: "alcohol", zh: "酒精", en: "Alcohol", hue: 270, tokens: "rice_wine",
    a: "酒精|乙醇|米酒|料理酒|啤酒|葡萄酒|紅酒|白酒|清酒|味醂|蘭姆酒|alcohol|ethanol|wine|beer|sake|mirin|rum|brandy|liqueur|アルコール|酒精(ja)|みりん|日本酒|ワイン|ビール|알코올|주정|맛술|청주|소주" },
  { id: "yeast", zh: "酵母", en: "Yeast", hue: 45, tokens: "yeast,yeast_extract",
    a: "酵母|酵母粉|酵母萃取|酵母抽出物|yeast|yeast extract|nutritional yeast|イースト|酵母エキス|효모|효모추출물" },
  { id: "tea", zh: "茶", en: "Tea", hue: 100, tokens: "green_tea,jasmine_tea",
    a: "綠茶|紅茶|烏龍茶|抹茶|茶葉|茶粉|tea|green tea|black tea|matcha|緑茶|紅茶(ja)|抹茶(ja)|녹차|홍차|말차" },

  // ---------- 食品添加物 ----------
  { id: "msg_sens", zh: "味精（麩胺酸鈉）", en: "MSG", hue: 200, tokens: "msg",
    a: "味精|麩胺酸鈉|麩酸鈉|l-麩酸鈉|monosodium glutamate|msg|e621|調味料(アミノ酸等)|グルタミン酸ナトリウム|글루탐산나트륨|l-글루탐산나트륨" },
  { id: "tartrazine", zh: "黃色色素（黃4／黃5）", en: "Yellow dyes (E102/E110)", hue: 55,
    a: "黃色四號|黃色4號|食用黃色四號|食用黃色4號|檸檬黃|酒石黃|黃色五號|黃色5號|食用黃色五號|食用黃色5號|日落黃|tartrazine|yellow 5|fd&c yellow 5|e102|sunset yellow|yellow 6|fd&c yellow 6|e110|黄色4号|黄色5号|タートラジン|サンセットイエロー|황색4호|황색5호|타르트라진" },
  { id: "red_dye", zh: "紅色色素（紅6／紅7／紅40）", en: "Red dyes", hue: 355,
    a: "紅色六號|紅色6號|食用紅色六號|食用紅色6號|紅色七號|紅色7號|食用紅色七號|紅色四十號|紅色40號|食用紅色四十號|誘惑紅|莧菜紅|allura red|red 40|fd&c red 40|e129|ponceau 4r|e124|erythrosine|e127|amaranth|e123|赤色40号|赤色102号|赤色3号|적색40호|적색3호|적색102호" },
  { id: "carmine", zh: "胭脂紅（胭脂蟲）", en: "Carmine / cochineal", hue: 345,
    a: "胭脂紅|胭脂蟲|胭脂蟲紅|洋紅|carmine|cochineal|carminic acid|e120|natural red 4|コチニール色素|カルミン酸|코치닐색소|카민" },
  { id: "benzoate", not: "パラジメチルアミノ安息香酸オクチル", zh: "苯甲酸類防腐劑", en: "Benzoates", hue: 210, tokens: "sodium_benzoate",
    a: "苯甲酸|苯甲酸鈉|苯甲酸鉀|安息香酸|benzoic acid|sodium benzoate|potassium benzoate|e210|e211|e212|e213|安息香酸ナトリウム|안식향산|안식향산나트륨" },
  { id: "sorbate", zh: "己二烯酸類防腐劑", en: "Sorbates", hue: 215, tokens: "potassium_sorbate",
    a: "己二烯酸|己二烯酸鉀|山梨酸|山梨酸鉀|sorbic acid|potassium sorbate|e200|e202|ソルビン酸|ソルビン酸カリウム|소르빈산|소르빈산칼륨" },
  { id: "nitrite", zh: "亞硝酸鹽", en: "Nitrites", hue: 0, tokens: "sodium_nitrite",
    a: "亞硝酸鈉|亞硝酸鉀|硝酸鈉|硝酸鉀|亞硝酸鹽|sodium nitrite|potassium nitrite|sodium nitrate|e249|e250|e251|e252|亜硝酸ナトリウム|硝酸カリウム|아질산나트륨|질산칼륨" },
  { id: "aspartame", zh: "阿斯巴甜（苯酮尿症）", en: "Aspartame / phenylalanine", hue: 250,
    a: "阿斯巴甜|苯丙胺酸|aspartame|phenylalanine|e951|neotame|アスパルテーム|フェニルアラニン|아스파탐|페닐알라닌" },
  { id: "carrageenan_s", zh: "鹿角菜膠", en: "Carrageenan", hue: 180, tokens: "carrageenan",
    a: "卡拉膠|鹿角菜膠|carrageenan|e407|カラギーナン|카라기난" },
  { id: "sweetener_poly", zh: "糖醇（腸胃敏感）", en: "Sugar alcohols", hue: 170,
    a: "木糖醇|麥芽糖醇|山梨糖醇|赤藻糖醇|甘露醇|異麥芽酮糖醇|xylitol|maltitol|sorbitol|erythritol|mannitol|isomalt|キシリトール|マルチトール|ソルビトール|エリスリトール|자일리톨|말티톨|소르비톨|에리스리톨" },
];

/* 主畫面大類的多國語延伸（讓選了大類也能抓到日韓英寫法） */
const MAIN_EXTRA = {
  milk: ["goat_milk", "dairy_more"], egg: ["egg_more"], gluten: ["wheat_more", "barley"], soy: ["soy_more"],
  peanut: ["peanut_more"], shellfish: ["crustacean_more"], fish: ["fish_more", "salmon", "mackerel", "roe"],
  tree_nut: ["pine_nut", "macadamia", "pecan", "brazil_nut"], sesame: ["sesame_more"],
};
