// 執行：node tests/test_allergens.js —— 驗證資料庫每一個寫法都能被抓到、常見誤判不會發生
const fs=require('fs'),vm=require('vm');const ctx={window:{},console};ctx.globalThis=ctx;vm.createContext(ctx);
const t0=Date.now();
for(const f of ['model.js','allergens.js','lexicon.js','ml.js']) vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..',f),'utf8').replace(/^const (\w+) =/mg,'var $1 ='),ctx);
console.log('build ms', Date.now()-t0);
vm.runInContext(`
function hits(text, cond){ const toks=new Set(Lexicon.tokenize(text).tokens.map(x=>x.token)); const c=CONDITIONS[cond]; return [...c.danger,...c.caution].some(t=>toks.has(t)); }
let total=0, ok=0; const fails=[];
for (const e of ALLERGEN_DB) for (const a of e.aliases) { total++;
  const text = '成分：水、' + a + '、食鹽';
  if (hits(text, e.id)) ok++; else fails.push(e.id+':'+a);
  if (e.parent && !hits(text, e.parent)) fails.push('PARENT '+e.parent+'<-'+a);
}
console.log('alias detection', ok+'/'+total, fails.slice(0,30));
// false positives: [text, condition that must NOT fire]
let bad=fails.length;
const neg = [['葡萄糖、果糖','grape'],['核桃、杏仁','peach'],['鳳梨酥','pear'],['玉米澱粉','rice'],['雞蛋','chicken'],['乳化劑、乳化剤','milk'],
 ['咖啡因','coffee'],['芥花油','mustard'],['花生','pea'],['pineapple','apple'],['chickpea','pea'],['hamburger bun','pork'],['葡萄柚','grape'],
 ['椰子油','grape'],['蟹肉棒','bivalve'],['無糖','corn'],['可可','coconut'],['醬油','fish'],['米酒','grape']];
for (const [t,c] of neg) if (CONDITIONS[c] && hits(t,c)) { bad++; console.log('FALSE POSITIVE', t, c); }
const pos = [['玉米澱粉','corn'],['高果糖玉米糖漿','corn'],['high fructose corn syrup','corn'],['椰子油','coconut'],['可可脂','cocoa'],['乳清蛋白','milk'],
 ['羊奶粉','milk'],['ヨーグルト','milk'],['味噌','soy'],['魚露','fish'],['蝦米','shellfish'],['松子','tree_nut'],['オイスターソース','bivalve'],
 ['焦亞硫酸鈉','sulfite'],['E220','sulfite'],['ケチャップ','tomato'],['馬鈴薯澱粉','potato'],['酵母萃取','yeast'],['香菜','coriander'],['豬油','pork'],
 ['美乃滋','egg'],['麵包粉','gluten'],['蕎麦','buckwheat'],['キウイ','kiwi'],['복숭아','peach'],['오징어','squid'],['芒果乾','mango'],['tartrazine','tartrazine'],['黃色四號','tartrazine']];
for (const [t,c] of pos) if (!hits(t,c)) { bad++; console.log('MISSED', t, c); }
console.log('db entries', ALLERGEN_DB.length, 'conditions', Object.keys(CONDITIONS).length);
console.log(Lexicon.searchDb('kiwi').slice(0,2).map(e=>e.zh), Lexicon.searchDb('貝').slice(0,3).map(e=>e.zh), Lexicon.searchDb('복숭').map(e=>e.zh));
if(bad) throw new Error('過敏原測試失敗 '+bad);
`,ctx);
