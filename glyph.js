/* =========================================================================
 * 字形校正 — 照片讀錯的字多半「長得像」（麵扮→麵粉、大豆卵磷隱→大豆卵磷脂）
 *   做法：把兩個字畫成小圖比較像不像，再對照成分詞庫；只處理成分清單裡「詞庫不認得」的那一段。
 *   純傳統影像比對，不是語言模型。改過的地方一律列給使用者看，並維持「請核對」。
 * ========================================================================= */
const GlyphFix = (() => {
  const S = 26, cache = new Map(), pairs = new Map();
  let pen = null, names = null;
  const CJK = /[㐀-鿿ぁ-んァ-ヶー]/;
  /* 混淆表：把整個詞庫用 5 種字型、6 種模糊程度印成圖，讓同一個 Tesseract 引擎讀一遍，統計它把哪個字認成哪個字。
     每組第一個字是正確的字，後面是它常被認成的字；OFTEN 出現三次以上，SOMETIMES 較少。 */
  const OFTEN = "あぁ うぅ えぇ おぉ ぎき ばぱ ぱば びぴ ぶぷ ぼぽ ゆゅ わゎ アァ イィ ウゥ エェ オォ カヵ力 ケヶ タ夕 ト卜 ニ二 ノ丿 パバ ピビ プブ ヘへ ベべ ペぺべ ポボ ュユ ヨョ ワヮ ー一・鱒 乳孚 亜壺亟 亞脰 仁衝 凍凜 剤劑刑剖削 劑刑 化慚 南甬 参畚參 叉又 取馭 味昧 咖珈 喱喔 嘴啪 塩塭堪垣壌壢壇墳 増增 壞裹 天夭 威戚 寡釁驊 工エ 巴巳 干千 幾畿 德偲 扁萹 抽柚 揚縄瘍播 料科抖 日曰 昆毘 春舂 杜社 松忪蚣 果粟采栗杲染架踝築欒檗巢 枸拘 根恨 桂挂 桃挑姚 梅悔誨 棒櫸樺 棕悰椋 植稙直楂 椒俶 椰榔櫸揶 楊槻 榨搾 樂欒 樟樺 橄瞰檄 檬幪檄擷橫棧穢幟 檸擰擇 櫚憫擱澗 殻殼 殼骰般榖 母毋 氧氯氡氦氟 氫氬氙鉦 氯氮 沢況 油滷由汕池 洛洺 海淘渴洶 清淯渭漓浯 湯灞濁潟 漂溧 漢潢漠灌 漬潢 澱灝 濃瀛潭澧 烏鳥 無蕪 燕蕪 爆煇 球觩 理埋 瑞慌 瑰塊 瓣辮辦 甲申 異巽 発凳 着看 硫碗毓碑 磷璘膦 稠碉 種橿穫 穀榖 筋舫 粉扮盼紛昐汾跚翰份 粒立 精糟耦稍稠梢稙轟稱稿情輛猜 糊蒯 糖髓蹠轆糠隨鑣魑囍艫繕毽搪麓糟纏朧惦掂騮鼴驤饑輜蘊腱纈糬溏懈慵 紅魟紝 紐鈕 素紊繁纍囊絮索齋衰累緊綦栞鱉雍繋 細綑 結吉鱔蛣緒 絞交鮫 綠錄繰 維雉雒雄錐 縮綰粧 繊織 纖纘織殲 羅籮誑 羊韜 美萸 羥烴 義莪羲 聚眾緊孃餵 育苜胄竄寓 肽肱馱肚狀 脂腊胳艫脯 脫脕 脱脕 脳胭 腸膃 腿膇颶 膏蕾盲音裔菅奮 膠膣腰 花蒯 苷昔 茄笳 茶荼 草革華孽 荸孳孽 莓苺 菌茵繭薗 萘秦 葉藥蕪棻 著箸 葚甚 葡蔔薊衚 蓬篷 蓮迺 蔔荀 蔗藦蕨 蕉蕪 薄簿薀 薏葦 薑菫釐茁璽螫 薯菫襄藝 藍籃 蘋茀 蘭藺闡闈 蘿籮雛躍 號虢 蜂鋒蜱 螯螫 螺嫘鏢 蟹簫 蠟鑼 裸祼 製裂 西酉 解鯀 調鯛謂諷綢 豆囝脰 貢賁 貽眙 軟杴 連迪違 過迥 達邃逮逄遙違逑遲遼速 還遺遣遢 酒洒 酪酩鵬懶 酯闇醴 酶脢醃誨酮醐醮腩嗨馥胸 酸駿醱醸醛釀醃胤倣儼醜瞰 醇釀醉驒孵 醋醴 醌醒醍 醣醮醐 醤齧 醯醞醴 鈉餉 鈴拎 鉀押錚銲紳砷 銀鑣鐶鍍 銨餃 鏈鰱 鐵餾蹴鑷鑣鐮 長畏 開閞閒 雙龔 雞雛難薙雖雜 離雕籬 雨甬 雪雲璽 霜霸韜 青胃胄胥臂冑 頭顫頸 類顫纇顛頸 食貪禽袁 餛鯤 饅餿 首苜 香番蚕 馬罵 骨毋 高萵离 魚鰓 鮮蝌 鯷醍 鳳圜凰 鴨鵯鴇 鶏鵝鵙黯 鹽戇 麥嘜褒夔變蠻褻耍甕 麦菱妻爰安霙賽憂 麩歎數敷軼 麴翹 麵囍髓鈿魑魎饋顥顛鍾螬藕翹睫 麹麴鞠 麺緬 麻痲庥爾 黃莢菰藪贄蟄 黄寅莢萸 黑無 黒黑 龍蘢";
  const SOMETIMES = "いぃ ロ口 乳瞄璦慟驥馨軸覃羃擊摹描扎字享 乾詁絜 亜葩翌 亞椏婭 仁慟帷岫口倒 介輸 仲伸 何嵋 來柬 修鯡 偏傭儡僱倡 優傻僵僂催 六弋 凍董 凝礙 初扔 刺束剌 剤副 劑剖附酎 勒勦 動勁勣 包面 化伽靴繖爛僻佣似 南甫 卡肺 即郎 卵巨 卷嚇 厘慶 厚應 参眷 參餮鑾鑫鎣莠瑟摻婪壁 可嘉啊 味陳蜘竦 咖啣 哇畦 哈啥 唐瘡熠庸庖 啡叫 啤嗶 喜褸 單琿撾 喱聰囉咂 嗜啼崎唷 嘴囓嘲蜥晰嚼嚐噶喵 噌贈曾嘈 固圃個 圓囧圖 團圉圃 基墓菈 塩埋螈壩墻墟埴 増墻 增憎 墨盡燮壆 壞裏壩燠墩 壺盡 夏璽戛憂霞躉賈菖甦更 大犬 夷奭 奧輿 威戲咸 婦締嫺 嬰娶塱 孔孑 実突爽奏 富當帘宮 寡霹雰嬴靄霾躊毐募 寶竄賓貿貴 小扑 層曆厝 帆杋囀 帕軸幀 幾賤俴 式瑯 後綾 微黴牻御 德嚮 心已岱 性容婁 息患恩愚惠 惑憨 態慇 成戌堿城 扁蔦厲 打汀 抗邯撤捌拋抭牻杭掀伉 抹揀 抽由 拉泣 持摘 捲綣樁 接摟 揚褐撮鳩視揺描捌媽 改妀 斯斷 旋漩 旗腆 昔替 景寰 晶贔 曹鷗漕巒 望鑒窒整 朝朔 杏杳 杜仕 東柬束 松淞 板粄 果課臬票祟燠桌桀捰嘌乘乗 枝筏 柑檔 柴茱崇 栗躁 根襯艮 格椿梠 桂檯 桃佻跳 桿襌稈 梅馴緝絢 梔枙 條鰶絳 棉櫛 棒標榫撢捧倖俾 棗攘 植蠤欞檀楦梳桓幢矗檻槓楨棺嫡 椎榷惟 椒飆炆 椪幔 椰欄挪馨欏憚 椹櫃 楊褐綱榻楞棍幡儡 楓猥櫪 極懶睏 榛樑櫟棵 榴禰 槐愧嘔 樂榮 樟撢褲禪禕樨憚 樹榭 橄憶 橘矯欏檮楠桶摘 橙磴楹沮櫪搬 檎楠 檬臟綴攢饞矇櫂橡機樣槿撒懺 檸輝樓梣 櫚隔柵惻譽獅潤欄櫺樞梱彳勵 欖攬櫪橢橈 歸蹄碲 殻骰赧 氣氨弒 氧鍼瓢 氫餌氮氟詆 氯氡 沢浪汎 油洩鹵 泡洶洒 洋津 海潛 消肖涓 混漉涅浬 清聶睛灑潸潰漪溜涓浦洞洁 渣瀘遮 湯瀉滑渦斕 源瀕涌 溶滘 滷瀘濂潼 漂潦 漢瓚瀧溴 漬瀆潼潰 漿槳 澱赧薇溜涴 澳洩襖溴 濃湄邊諄灕濺濕澹澀漯漉漁渡 火臾 烏鷯厲 無縹籀 焦燦 然攜 煉爍煤 煙烴 煮薫 熟戇 熱煞 燒隗焢澐沸曉娩 燥躁爍婐 燻羹燬斕熄嫖 爆煖 爾踴 牛剁制判 物拗拐 特潤恃 狀蹇 猴緱 獼踴礪瀰 玻爌 珀臼 珠鍬鋤琍 琥娜啷 琪珙 琳絆休 瑞璀酣 瑪螞瑀卹 瑰琬 瓜刪 瓣斠辯瀰斛剷 用甩瀰 甲巾叩 番盎濂幡 異癡 當宙笛宮 発癸斃 發鬚籔 白怕臼 眼殿 着鑿藉薌蓿肴羞簍善 砂眇 硫礎磅碎錛辟踴萌磯瞭慣嬢 硬砸 碧驃 碳磯碾硍破瞭 磷鱗磅躓暌 磺磧碘獎 礦磧曠鶴髕騙礪碾 種糧櫃 窩蒿 章韋童葷 第笵 等譁 筍衍笣 管啻 籽杅孖 粉韌腑粕朝晰昢酬酚軔粑淞 粗租杻扭 粘砧 粱鼬 精騮鞘輔躋積桶柄嫡龕騎錆輻褶芮臍締糕粕粑竊祜檳槽楯棺桁朸攜摘揹崎倩 糊閣唰馴閤蝴 糖鼯鴨魄韡鏞躪跚藹粧穂矓樋槽擁哦儋麾麟鷦鵜髂驢顯陬鍶鋤輔躊貓觼襪裾艇舖腌翋繞繚縺縫縝絨穰穣積禰癮疇獾濺檐槭梱械攤摭拋懿幡 糙韃 糠褲籐 糯糕桸 糰睏梱 紅訌緻 紋蚊 純魨緲締 級緞餓 素襞繫縈笊癈獼潢潘景寰鴦鱟鬃醗絜票瘀澇潦潑漲泰棄攢攜乗 紫縈鶯 紹蛁 組耋岫 結鰭繒羞續 絞鉸 絲霰 綜琮 綠鰈蠑繖滎鱵裘蕈肇繹糞篆 維鬘鐙繫 緑繹 線綁 練鍊轢 縮餾鎦繙綞熔 縷纓繽鏤 繊蹬 織鱵餓緞右 纖纓繳鏽繃綱燼欞搬尸 罌髖 羅騷躍鱺髖顳霍蝨耀睾癱欏曩憨 羊鞘剿捍制 美熒奕契奐 羥瑾殭 義薨鏟覲羨拽 翅婉 耆轡蓄壹 聚蹶賠翬糜竅煨斃懸懋慧廄壤 肌呱 肪舫肋 育莆盲鄧苒 胚朕 胺肢膝 脂臏旨鮨魍臆腹窟 脆腌 脯肺 脳鬮 脹服脤 腐燜熵 腰賸 腱艇屢 腸臚胴 膏鶩髒野醫跫蒼癖冒 膠觼膘膀腥腔胰履 膳膀 膽瞻艙膿 臘膛脈燬圈 興輿 芋竽 花涮扥鞦祐搟 芽蒡 苓笭 苣譽 若宕 苯笨 苷菅瞽 茲玆曉 草罩孳韋輦覃藁蕈蒐葷摹 荳萱 荸孿莘苧摹學 莓蕊 菌菡 菜棄朕 華輦薴莖魏藁 萃曄 萄苟 萘荼綦譙蔡 葉薰鶿蠱簾簸獵槳棄剿 著蕃瞽茗 葚輊蕓萇茬箕套 葛蓖 葡衕薌蕩而嚇俑 蒔蓀 蒜蕊 蓮遞運逼逗 蔓燹盡擾 蔬踊 蔭舐 蔻邈萣糶 蕃韃 蕎顯蒿瀚懿 薄蒲菏 薈蒼替 薏釐慧惹 薑鬣蜇竄擅噩童盔撻壑 薯鬣餮襲翦碧喜鬱鑾輻蕙菖磬怜唇 薰繭鷲頑蓆蓀 藍蓋鰶鯙 藕蘊 藥簾 藷藹辜 藻頹薀麋髕骼顳籓籐睞滿 蘋茹 蘭鬮繭闌簡 蘿顱顰蘊薤糶毆鏵踐蕈翟睹灕殿攏廋 蛋螢 蛤姶 蜂烽拂 蜆峴蛻墮 蜜邂蜃搬 螯鰲贅賂 螺蟳鏍蠅蜘甥 蠔蠵蠑蟬螄蝠嶸 蠟蟌蝸邏嫻嫺姍唰 蠣鱺颯 裙褶 裡耀捚 裸粿棵捰 裹裏襲 覆瓚璦 解蘚 誘銹謗 調餌鱺鰯驪蝸渦 豆睏疽晦岫姖姐 豉肢 豬駱赭諸翔弗 貢貴責貫 貽胎 質趨賓賀貿 起趕超 越趨 車卑 軋囈 軛靳隼豪攣 軟軼嬲 輪輸籀掄 轉韆綿 辣鐮鎌睞濂涷 透遶遴 通遍娜 造進媗 連速逕湮邁遽運述睡 過妲 達遽遮逼燁遴遠運逵逢述暹建 還遠遐遍遁返 部鄔郎 酒酋 酪畸嫺 酮闋胴 酯鮨醚窗 酵醐醉潤斠 酶藹腑齣髏晌廳 酸鵬踱赦騷雌醚跛豔腆獺敺惱 醇醍蘚蓼脾胖碑碎享鯙膘腺脖磚 醋酣爵 醣颼聾 醤韁醫逕蹋督皙 醬騮饌橢憮 醯蟠 重蜇塹 鈉鑰 鈴鋯鴞怜 鉀鉚抑珅狎呷卯仰 鉄錬 鉻鏘錨銘 銀鎴鋇鉬跟汛 銅錒 鋸鋁 錦鋪 鎂鍥鈸饌錸碘 鎖鑲獵 鏈鏟躂遶趨縫 鐵饑鑼懺餓鑭鑪鎧鍛錆鉞邂轍燉 開刪陬闆腳惻囧 關闆 雙熨 雞茀耀 離磨藏艙曦 難鋤 雪霎雷韁蕓爨 零謇羃笭窖琴 霜黐霑鐙鎰癜珺柵撼 露蕗靄靂霾霈輾寇孺 靈霆蚕霾夤 青雷轡責誓莆脅背宵髯蹶腎肯甯晉嚮嗇啻 頁貰更 頭靦 類顯顒趼 食踐譴攙愈夤 飩盹 飯販舨 飴詒胎 飾肺篩 餡諂 饅鍰 香蓄害善否 馬矯 骨腎嗇 體鵰贖罐 高灕 魚魠蝕炙 鮑飽鮈胞 鮪鰤崎 鮭蛙氈 鮮鰥鯡蔘桴 鯊籓 鯖鰨蛸 鯛鯽觸 鯷鯤鯉緹蝴 鰹鏗 鰻賤 鱈鱨 鱸鱨蠦蚰 鳥羸 鳳糜園 鴨躋聰翳暢幀 鴻瀉澇溜 鵝鸝鵬鸚鷸賦 鵪鶘彎 鶉鶇 鶏鸛鬻跩甕黐鸝鸚魏鎢獵 鷹朧魔臆膘圃 鹽盥驄艘臆 麗麓腥曬颳塵 麥黌痿驥靂鄞裘螢蔑荌籐瓷爽燹熒噯哦 麦臺羹糞夔裘蕊翠羡箕筴窒娶姜妾嚢 麩鏃默趺琺獄猷歡欺 麴魍闊錮遛簡囪 麵鼯顫頤靈舶竄餚題鐘鉗踵贖費貴譎請蝟睡如壅 麹黝魏鑭掬嫻劊 麺鋪銆輻 麻贍糜竊癲癩熵廢廡廠 黃鏇萸贊蔽簧璇 黄貰 黑驃照鯡顒贔熏嬿 黨煎懲 龍轟籠箙鬧髖阨闢鑫謚蔚葩聰祠皰嗣";
  const known = new Map();
  for (const [list, w] of [[SOMETIMES, 0.72], [OFTEN, 0.88]]) for (const g of list.split(" ")) for (const o of [...g].slice(1)) known.set(o + g[0], w);
  /* 詞庫是拆開認的複合名稱（奶油＋乳酪），校正時要整個比對才準 */
  const WHOLE = "辣椒紅|辣椒紅色素|海藻酸鈉|褐藻酸鈉|燕麥纖維|米澱粉|蕃薯澱粉|乳酸硬脂酸鈉|硬脂醯乳酸鈉|檸檬酸鈉|乳酸鈉|醋酸鈉|無水醋酸鈉|碳酸鈉|無水碳酸鈉|磷酸氫二鈉|磷酸二氫鈉|磷酸氫二鉀|磷酸二氫鉀|焦磷酸鈉|酸性焦磷酸鈉|焦磷酸二氫二鈉|多磷酸鈉|偏磷酸鈉|三聚磷酸鈉|磷酸鈉|去水醋酸鈉|丙酸鈉|異抗壞血酸鈉|抗壞血酸鈉|醋酸生育酚|琥珀酸鈉|膠原蛋白胜肽|海藻糖|水麥芽|焦糖|焦糖漿|葡萄籽油|精製椰子油|氫化椰子油|氫化棕櫚仁油|氫化大豆油|完全氫化植物油|完全氫化棕櫚油|無水乳脂|可可塊|可可漿|代可可脂|黑巧克力|牛奶巧克力|白巧克力|巧克力豆|苦甜巧克力|粳米粉|糙米粉|紅薏仁|燕麥粉|大燕麥片|玉米粒|玉米碎|小麥胚芽粉|小麥麩皮|小麥蛋白粉|特高筋麵粉|粉心麵粉|豌豆纖維|黃豆纖維|豆腐乳|馬鈴薯粉|脫水馬鈴薯|馬鈴薯顆粒|腰果粒|腰果醬|榛果醬|山核桃|椰子絲|椰子水|豬肉粉|豬肉精|雞肉粉|豬骨抽出物|雞肉抽出物|鱈魚漿|比目魚|金線魚漿|狗母魚|白帶魚|飛魚卵|柳葉魚|吻仔魚|小魚乾|丁香魚|鰹魚粉|鰹魚萃取物|鮪魚萃取物|魚粉|魚膠|魷魚粉|墨魚粉|櫻花蝦|草蝦|白蝦|蝦精|磷蝦油|青海苔|雞蛋液|全蛋粉|蛋黃液|蛋黃粉|蛋白液|乾燥蛋白|冷藏殺菌蛋液|液蛋|鹹鴨蛋黃|卵蛋白|部分脫脂奶粉|奶油粉|奶油乳酪|奶油起司|莫札瑞拉起司|帕瑪森起司|起司片|優格粉|乳酸飲料|酸奶油|植物性鮮奶油|植物鮮奶油|羊乳粉|奶精粉|布丁粉|番茄粉|匈牙利紅椒粉|香菇粉|香菇萃取物|洋蔥酥|油蔥酥|紅蔥酥|青蔥粉|蒜頭粉|蒜酥|大蒜粉|薑汁|老薑|濃縮蘋果汁|蘋果纖維|鳳梨醬|草莓粉|草莓果醬|葡萄籽萃取物|柳橙汁|葡萄柚汁|檸檬皮|鳳梨酵素|白胡椒|白胡椒粉|黑胡椒粒|甘草粉|甘草萃取物|甘草酸鈉|芥末粉|山葵粉|迷迭香萃取物|烏醋|米醋|陳年醋|糯米醋|釀造醋|食用酒精|鰹魚醬油|高鮮味精|蔬菜調味粉|酵母萃取物|納豆菌|抹茶粉|茶葉萃取物|咖啡豆|咖啡萃取物|薑母|綠咖啡萃取物|蜂花粉|香草精|香草粉|奶油香料|牛奶香料|萘丸|去皮花生|烘焙花生|黑芝麻粉|非基因改造大豆|非基改黃豆|新鮮雞蛋|洗選蛋|冷凍蝦仁|薄鹽醬油|胡椒鹽|椒鹽|碘鹽|綠茶粉|紅茶粉|紅藜麥".split("|");
  /* 一個字的小圖：裁到筆畫範圍再放大，略為模糊，去平均後正規化 */
  function shape(ch) {
    if (cache.has(ch)) return cache.get(ch);
    if (!pen) { const c = document.createElement("canvas"); c.width = c.height = 40; pen = c.getContext("2d", { willReadFrequently: true }); }
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, 40, 40); pen.fillStyle = "#000"; pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.font = '30px "Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif'; pen.fillText(ch, 20, 21);
    const d = pen.getImageData(0, 0, 40, 40).data, ink = new Float32Array(1600); let x0 = 40, x1 = -1, y0 = 40, y1 = -1;
    for (let i = 0; i < 1600; i++) { ink[i] = 1 - d[i * 4] / 255; if (ink[i] > 0.4) { const x = i % 40, y = (i - x) / 40; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    let v = new Float32Array(S * S);
    if (x1 >= 0) {
      const w = Math.max(x1 - x0 + 1, 14), h = Math.max(y1 - y0 + 1, 14), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = Math.round(cx + ((x + 0.5) / S - 0.5) * w), Y = Math.round(cy + ((y + 0.5) / S - 0.5) * h); v[y * S + x] = X >= 0 && Y >= 0 && X < 40 && Y < 40 ? ink[Y * 40 + X] : 0; }
      for (let k = 0; k < 2; k++) { const o = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += v[Math.min(S - 1, Math.max(0, y + j)) * S + Math.min(S - 1, Math.max(0, x + i))]; o[y * S + x] = s / 9; } v = o; }
      let m = 0; for (const q of v) m += q / v.length; let n = 0; for (let i = 0; i < v.length; i++) { v[i] -= m; n += v[i] * v[i]; } n = Math.sqrt(n) || 1; for (let i = 0; i < v.length; i++) v[i] /= n;
    }
    cache.set(ch, v); return v;
  }
  function alike(a, b) {
    if (a === b) return 1;
    const k = a < b ? a + b : b + a; if (pairs.has(k)) return pairs.get(k);
    const p = shape(a), q = shape(b); let s = 0; for (let i = 0; i < p.length; i++) s += p[i] * q[i];
    pairs.set(k, s); return s;
  }
  /* 超商商品常見的複合寫法（v14.17，依公開原料統計） */
  const MIX = (a, b) => a.split("|").flatMap((x) => b.split("|").map((y) => x + y));
  const COMBO = [
    ...MIX("蘋果|葡萄|白葡萄|紅葡萄|鳳梨|柳橙|檸檬|葡萄柚|芒果|草莓|藍莓|水蜜桃|百香果|芭樂|木瓜|番茄|蕃茄|胡蘿蔔|荔枝|蔓越莓|黑醋栗", "濃縮汁|濃縮果汁|汁"),
    ...MIX("精製|氫化|完全氫化", "棕櫚油|棕櫚仁油|棕櫚核仁油|椰子油|大豆油|芥花油|油菜籽油|葵花油|豬油|牛油"),
    ...MIX("脫水", "青蔥|高麗菜|紅蘿蔔|胡蘿蔔|酸菜|香菇|海帶芽|玉米|青江菜|蔬菜|豬肉片|牛肉片|雞肉片|豆皮"),
    ...MIX("酵母|洋蔥|香菇|豬肉|雞肉|牛肉|豬|牛|雞|辣椒|紅椒|大蒜|綠茶|紅茶|咖啡|胡蘿蔔|番茄|海帶|柴魚|昆布", "抽出物|萃取物|抽出粉|萃取液|粉"),
    ..."次黃嘌呤核苷磷酸二鈉|鳥嘌呤核苷磷酸二鈉|核糖核苷磷酸二鈉|抗壞血酸|天門冬酸鈉|風味調味料|醬油調味粉|豬肉風味粉|牛肉風味粉|雞肉風味粉|複方抗氧化劑|複方調味粉|複方香料粉|混合濃縮生育醇|大豆水解蛋白|水解植物蛋白|小麥水解蛋白|乳酸硬脂酸鈉|海藻酸丙二醇|琥珀酸甘油酯|脂肪酸聚合甘油酯|豆麥醬油|黃鰭鮪魚|正鰹|聚木糖酵素|脂肪分解酵素|澱粉水解酵素|澱粉液化酵素|半纖維素酵素|發酵小麥粉".split("|"),
  ];
  function load() {
    names = new Map();
    for (const n of new Set([...Lexicon.names(), ...WHOLE, ...COMBO])) if (n.length > 1 && n.length < 15 && [...n].every((c) => CJK.test(c))) { if (!names.has(n.length)) names.set(n.length, []); names.get(n.length).push(n); }
  }
  /* 這一段最像哪個成分名稱；要夠像，而且要明顯贏過第二名 */
  function nearest(seg, fixed = []) {
    const n = seg.length, rank = [];
    for (const name of names.get(n) || []) {
      if (fixed.some((i) => seg[i] !== name[i])) continue;
      let same = 0, sure = 0; for (let i = 0; i < n; i++) { if (seg[i] === name[i]) same++; else if (known.has(seg[i] + name[i])) sure++; }
      if (n > 2 ? same + sure < Math.ceil(n * 0.5) || !same && sure < n : !same && sure < 2) continue;
      let sum = 0, low = 1; for (let i = 0; i < n; i++) { const s = Math.max(alike(seg[i], name[i]), known.get(seg[i] + name[i]) || 0); sum += s; low = Math.min(low, s); }
      rank.push({ name, same, low, score: sum / n });
    }
    rank.sort((a, b) => b.score - a.score);
    return rank.slice(0, 2);
  }
  const HEAD = /^(?:.{0,2}(?:成分|原料|原科|原材料名|配料|內容物))[:：.]*/;
  /* 這些字開頭的是新的一段，不和上一行接起來 */
  const NEWLINE = /^(?:.{0,2}(?:成分|原料|原材料|配料|內容物)|品名|本產品|本品|過敏|致敏|淨重|重量|容量|內容量|營養|保存|有效|製造|產地|原產|注意|每[一份百]|含有)/;
  function accept(seg, [a, b]) {
    if (!a) return null;
    const lead = a.score - (b ? b.score : 0), n = seg.length;
    const need = n === 2 ? 0.74 : n === 3 ? 0.7 : 0.66;
    return a.score >= need && (lead >= 0.05 || a.score > 0.9) ? a.name : null;
  }
  function correct(text) {
    if (!names) load();
    const changes = [], cuts = [];
    // 「濃／縮汁」這種被換行切開的詞先接起來看（校正不改變字數，最後照原位置斷回去）
    let flat = "";
    text.split("\n").forEach((line, i, all) => {
      if (i && CJK.test(all[i - 1].slice(-1)) && CJK.test(line[0] || "") && /[、，,(（]/.test(all[i - 1]) && !NEWLINE.test(line)) { cuts.push(flat.length); flat += line; } else flat += (i ? "\n" : "") + line;
    });
    const lines = flat.split("\n").map((line) => {
      if ((line.match(/[、，,]/g) || []).length < 1) return line;
      return line.replace(/[㐀-鿿ぁ-んァ-ヶー]{2,18}/g, (part) => {
        const head = (part.match(HEAD) || [""])[0], body = part.slice(head.length);
        if (body.length < 2 || body.length > 14) return part;
        const fixed = [];
        for (const t of Lexicon.tokenize(body).tokens) for (let k = t.start; k < t.end; k++) fixed.push(k);
        if (fixed.length >= body.length) return part;
        // 「胡椒＋粉」「黑芝麻＋糊」這種只差一個常見字尾的不是讀錯
        if (fixed.length && [...body].every((c, k) => fixed.includes(k) || /[粉糊末粒片絲丁泥醬汁油乾碎塊仁皮肉餡湯茶酒糖酥餅]/.test(c))) return part;
        if (names.get(body.length)?.includes(body)) return part;
        const to = accept(body, nearest(body, fixed));
        if (!to || to === body) return part;
        changes.push({ from: body, to }); return head + to;
      });
    });
    let out = lines.join("\n");
    if (out.length === flat.length) for (const c of cuts.reverse()) out = out.slice(0, c) + "\n" + out.slice(c); else out = text;
    return { text: out, changes: out === text ? [] : changes };
  }
  /* 兩次辨識合併：把成分一項一項對齊，同一項挑「詞庫認得比較完整」的那次；某次整項漏掉的也補回來 */
  const quality = (s) => { const x = s.replace(/[^\p{L}\p{N}]/gu, ""); if (!x) return 0; const t = Lexicon.tokenize(s); return Math.min(1, t.tokens.reduce((n, k) => n + t.text.slice(k.start, k.end).replace(/[^\p{L}\p{N}]/gu, "").length, 0) / x.length); };
  function merge(first, second) {
    const cut = /([、，,;；:：。\n()（）\[\]【】]+)/, A = first.split(cut), B = second.split(cut).filter((s, i) => i % 2 === 0 && s.trim());
    const ai = A.map((s, i) => i).filter((i) => i % 2 === 0 && A[i].trim()), n = ai.length, m = B.length;
    if (!n || !m) return n ? first : second;
    const near = (a, b) => { const x = a.replace(/\s/g, ""), y = b.replace(/\s/g, ""); return 1 - Lexicon.levenshtein(x, y) / Math.max(x.length, y.length, 1); };
    const D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), P = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      if (!i && !j) continue;
      let b = -1, w = 0;
      if (i && j) { b = D[i - 1][j - 1] + near(A[ai[i - 1]], B[j - 1]) + 0.05; w = 1; }
      if (i && D[i - 1][j] > b) { b = D[i - 1][j]; w = 2; }
      if (j && D[i][j - 1] > b) { b = D[i][j - 1]; w = 3; }
      D[i][j] = b; P[i][j] = w;
    }
    const extra = new Map();
    for (let i = n, j = m; i || j;) {
      const w = P[i][j];
      if (w === 1) { i--; j--; const k = ai[i], qa = quality(A[k]), qb = quality(B[j]); if (qb > qa + 0.15 && qb >= 0.6 && (near(A[k], B[j]) > 0 || qa < 0.2)) A[k] = B[j].trim(); }
      else if (w === 2) i--;
      else { j--; if (i && quality(B[j]) >= 0.99 && B[j].trim().length > 1) extra.set(ai[i - 1], [B[j].trim(), ...(extra.get(ai[i - 1]) || [])]); }
    }
    const have = first.replace(/\s/g, "");
    return A.map((s, i) => (extra.has(i) ? [s, ...extra.get(i).filter((x) => !have.includes(x.replace(/\s/g, "")))].join("、") : s)).join("");
  }
  /* 成分清單的每一項（只看用頓號、逗號列出來的行） */
  const items = (text) => text.split("\n").filter((l) => (l.match(/[、，,]/g) || []).length > 1).flatMap((l) => l.split(/[、,，;；。:：()（）]/)).map((v) => v.trim()).filter((v) => /[㐀-鿿ぁ-んァ-ヶ]{2}/.test(v) && !HEAD.test(v + ":"));
  /* 還有幾項完全讀不懂 */
  const unclear = (text) => { const p = items(text); return p.length >= 2 ? p.filter((v) => quality(v) < 0.5).length : 0; };
  /* 清單大半讀不出來：與其給一堆錯字，不如請使用者重拍 */
  const lost = (text) => { const p = items(text); return p.length >= 4 && p.filter((v) => quality(v) < 0.5).length > p.length * 0.6; };
  return { correct, merge, unclear, lost, quality, alike, nearest: (s) => { if (!names) load(); return nearest(s); } };
})();
