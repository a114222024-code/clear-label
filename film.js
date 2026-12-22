// 彩色軟包裝白字：估計方向、尋找連續密集行，再對照系統字型的局部字形。
// 這是局部候選詞，不能證實未讀區域沒有其他成分。
const FilmLabel=(()=>{
const N=12;
function vector(p,w,x,y,size){
 const v=new Float32Array(N*N);
 const a=N/size;
 let sum=0,ss=0;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const f=(i+.5)*a-.5,g=(j+.5)*a-.5,u=Math.floor(f),t=Math.floor(g),value=p[(y+j)*w+x+i];
 for(let r=t;r<=t+1;r++)for(let c=u;c<=u+1;c++)if(r>=0&&r<N&&c>=0&&c<N)v[r*N+c]+=value*(1-Math.abs(c-f))*(1-Math.abs(r-g));
 }
 for(let i=0;i<v.length;i++)sum+=v[i];
 for(let i=0;i<v.length;i++){v[i]-=sum/v.length;ss+=v[i]*v[i]}
 const norm=Math.sqrt(ss)||1;
 for(let i=0;i<v.length;i++)v[i]/=norm;
 return v;
}
function bank(){
const chars=[...new Set((Object.values(ALIASES).flat().join("")+IGNORE_PHRASES.join("")+"成份配方原材料內容物產品本品含有及其製造加工廠設備生產線同一也可能殘留混入此處理過敏原資訊警語注意事項標示添加未不無請勿使用保存方式有效日期來源其他天然人工調味料食用級純淨精製食品乳化劑防腐劑水油萃取物營養每公克毫鈉糖鹽脂肪蛋白質單雙脂肪酸甘油酯硬脂酸鈣輕蔗乾燥鮮活粉膨脹劑香草酸度").match(/[一-鿿]/g))];
const c=document.createElement("canvas"),s=48;
c.width=32*s;c.height=Math.ceil(chars.length/32)*s;
const g=c.getContext('2d',{willReadFrequently:true}),out=[];
for(let family of ['"Microsoft JhengHei",sans-serif','"Microsoft YaHei",sans-serif','"MingLiU",serif','"SimHei",sans-serif']){
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.textBaseline='middle';g.font='40px '+family;
 chars.forEach((a,i)=>g.fillText(a,i%32*s+4,Math.floor(i/32)*s+24));
 const d=g.getImageData(0,0,c.width,c.height).data,p=new Float32Array(d.length/4);
 for(let i=0;i<p.length;i++)p[i]=1-d[4*i]/255;
 chars.forEach((a,i)=>{
 let x=i%32*s+4,y=Math.floor(i/32)*s;
 let top=48,bottom=0;
 for(let j=0;j<s;j++)for(let k=0;k<40;k++)if(p[(y+j)*c.width+x+k]>.45){top=Math.min(top,j);bottom=Math.max(bottom,j)}
 out.push([a,vector(p,c.width,x,y+Math.max(0,Math.min(8,Math.round((top+bottom-39)/2))),40)]);
 });
}
return out;
}
// 以白字和周圍色差找出可能的文字筆畫，計算水平與垂直投影。
function region(d,W,H,channels=4){
 if(W<720||H<450)return;
 const xs=[],ys=[],step=Math.max(2,Math.round(W/1440)),delta=Math.max(3,Math.round(W/576))*channels;
 for(let y=delta/channels+1;y<H-delta/channels-1;y+=step)for(let x=delta/channels+1;x<W-delta/channels-1;x+=step){
 const p=(y*W+x)*channels,v=d[p+1];if(v<126||Math.abs(d[p]-d[p+2])>=53)continue;
 let bg=255,sat=0;
 for(const a of [p+delta,p-delta,p+delta*W,p-delta*W]){bg=Math.min(bg,d[a+1]);sat=Math.max(sat,Math.abs(d[a]-d[a+2]));}
 if(v-bg>30&&sat>36){xs.push(x);ys.push(y)}
 }
 if(xs.length<1800||xs.length>120000)return;
 function axis(x,y){
 let best=0,slope=0;
 const bins=new Uint32Array(Math.ceil(W/step)+500);
 for(let n=-35;n<=35;n++){
 bins.fill(0);
 for(let i=0;i<x.length;i++)bins[Math.floor((500+y[i]-n*.004*x[i])/(step*2))]++;
 let s=0;for(const v of bins)s+=v*v;
 if(s>best){best=s;slope=n*.004}
 }
 return {best,slope};
 }
 const horizontal=axis(xs,ys),vertical=axis(ys,xs);
 if(horizontal.best<vertical.best*1.12)return;
 const pixels=new Uint8Array(W*H),mask=new Uint8Array(W*H);
 const slope=horizontal.slope;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const v=y+slope*(x-W/2),j=Math.floor(v),k=v-j,p=channels*(j*W+x);
 pixels[y*W+x]=Math.round(d[p+1]*(1-k)+d[p+1+W*channels]*k);
 }
 const r=Math.max(1,Math.round(W/960)),edge=2*r+1;
 for(let y=edge;y<H-edge;y++)for(let x=edge;x<W-edge;x++){
 const i=y*W+x,v=pixels[i];if(v<115)continue;
 let sum=0,lo=255;
 for(let j=i-2*r*W;j<=i+2*r*W;j+=r*W)for(let k=j-2*r;k<=j+2*r;k+=r){let c=pixels[k];sum+=c;lo=Math.min(lo,c)}
 if(v-lo>21&&v>sum/25+5)mask[i]=1;
 }
 const peaks=new Uint32Array(H),runs=[];
 for(let y=1;y<H-1;y++){
 let st=-1,end=-1,n=0;
 for(let x=0;x<W;x++){
 const i=y*W+x;
 if(mask[i]||mask[i-W]||mask[i+W]){if(st<0)st=x;end=x;n++}
 if(st>=0&&(x-end>W/48||x===W-1)){if(end-st>W*.097)peaks[y]=Math.max(peaks[y],n);st=-1;n=0}
 }
 }
 const threshold=Math.round(W*.073);
 for(let y=0;y<H;){
 if(peaks[y]<threshold){y++;continue}
 const t=y;while(y<H&&peaks[y]>=threshold)y++;
 if(y-t>=14&&y-t<=72)runs.push({t,b:y,h:y-t});
 }
 let best=0,block;
 for(let i=0;i<runs.length;i++){
 const lines=[runs[i]];
 for(let j=i+1;j<runs.length&&lines.length<8;j++){
 const a=runs[j-1],b=runs[j];
 if(b.t-a.b>runs[i].h*.6||Math.abs(b.h-runs[i].h)>runs[i].h*.32)break;
 lines.push(b);
 }
 if(lines.length<3)continue;
 const top=lines[0].t,bottom=lines.at(-1).b;
 const size=Math.round((bottom-top)/(lines.length*1.15-.15));
 if(size<19||size>66)continue;
 const col=new Int32Array(W+1);
 for(let x=0;x<W;x++){
 let n=0;for(let y=top;y<bottom;y++)n+=mask[y*W+x];
 col[x+1]=col[x]+n;
 }
 let start=-1;
 for(let x=size*3;x<=W;x++){
 const density=(col[x]-col[x-size*3])/(size*3*(bottom-top));
 if(density>.235&&density<.56&&x<W){if(start<0)start=x;continue}
 if(start<0)continue;
 const length=x-start,score=length*Math.min(6,lines.length);
 if(length>size*6&&score>best){
 best=score;block={lines,size,top,bottom,l:Math.max(1,start-5*size),r:Math.min(W-size,x+3*size)};
 }
 start=-1;
 }
 }
 if(block)return {...block,mask,slope,W,H};
}
function vocabulary(){
 const aliases=[...new Set([...Object.values(ALIASES).flat(),...IGNORE_PHRASES,"脂肪酸蔗糖酯","聚甘油脂肪酸酯","單酸甘油酯","乳酸硬脂酸鈣","碳酸氫銨","碳酸氫鈉","抗氧化劑","香料","調味劑","玉米澱粉","膨脹劑","葡萄糖漿","脂肪酸甘油酯","乳酸硬脂酸鈉","食用烤酥油","含有","不含","可能含有","不添加","未添加","無添加","共用設備","同一生產線"].filter(x=>/^[一-鿿]{2,10}$/.test(x)))];
 return aliases;
}
// 比對橫排字形和相鄰字距，保留每個詞最符合的位置。
function words(region,templates,aliases=vocabulary()){
 const {mask:m,W:w,lines,l,r,size}=region;
 const chars=new Map(templates.map(([ch],i)=>[ch,i]));
 const dict=aliases.map(word=>({word,ids:[...word].map(c=>chars.get(c))})).filter(a=>a.ids.every(x=>x!=null));
 const ids=templates.map(([ch])=>chars.get(ch));
 const found=[];
 const flat=new Float32Array(templates.length*N*N);
 templates.forEach((a,i)=>flat.set(a[1],N*N*i));
 for(const line of lines){
 const cells=[];
 const t=Math.max(0,line.t-3),end=Math.min(region.H,line.b+3);
 for(let x=l;x<r;x+=2){
 let top=1e5,bottom=0,ink=0;
 for(let j=t;j<end;j++)for(let i=x+4;i<x+size-4;i++)if(m[j*w+i]){top=Math.min(top,j);bottom=Math.max(bottom,j);ink++}
 if(ink<size*size*.08||bottom-top<size*.55){cells.push(null);continue}
 let y=Math.round((top+bottom-size+1)/2);
 const scores=new Float32Array(templates.length);
 let best=0;
 for(const offset of [0,-2,2]){
 const v=vector(m,w,x,y+offset,size);
 for(let k=0;k<templates.length;k++){
 let s=0,at=k*N*N;
 for(let j=0;j<144;j+=4,at+=4)s+=flat[at]*v[j]+flat[at+1]*v[j+1]+flat[at+2]*v[j+2]+flat[at+3]*v[j+3];
 if(s>scores[ids[k]])scores[ids[k]]=s;
 if(s>best)best=s;
 }
 }
 cells.push({scores,best});
 }
 const matches=[];
 for(const {word,ids:letters} of dict){
 let best=null;
 for(let j=0;j<cells.length;j++){
 if(!cells[j]||cells[j].scores[letters[0]]<.34)continue;
 let total=0,low=1,loss=0;
 for(let a=0;a<letters.length;a++){
 const pos=j+Math.round(a*size/2);
 let score=0,gap=0;
 const range=a?Math.ceil(1+a*.65):0;
 for(let k=pos-range;k<=pos+range;k++){
 const cell=cells[k];if(cell&&cell.scores[letters[a]]>score){score=cell.scores[letters[a]];gap=cell.best-score}
 }
 total+=score;low=Math.min(low,score);loss+=gap;
 }
 const avg=total/letters.length;
 const rating=avg-.35*loss/letters.length+.16*low;
 if(!best||rating>best.rating)best={word,x:l+j*2,avg,low,loss,rating,line};
 }
 if(best)matches.push(best);
 }
 found.push(matches.sort((a,b)=>b.rating-a.rating));
 }
 return found;
}
// 略過弱匹配和重疊短詞；選擇條件不參與辨識。
function select(block,bank,aliases){
 const list=[];
 for(const row of words(block,bank,aliases)){
   const chosen=[];
   for(const c of row.filter(c=>c.low>=.545&&c.avg>=.646&&c.loss<.072).sort((a,b)=>b.word.length-a.word.length||b.rating-a.rating)){
     const right=c.x+c.word.length*block.size;
     if(chosen.some(other=>Math.min(right,other.x+other.word.length*block.size)-Math.max(c.x,other.x)>block.size*.48))continue;
     chosen.push(c);
   }
   list.push(...chosen.sort((a,b)=>a.x-b.x));
 }
 return list;
}
let active=null,templates;
function cancel(){active?.abort();active=null;}
async function detect(bitmap){
 if(Math.max(bitmap.width,bitmap.height)<900||Math.min(bitmap.width,bitmap.height)<460||!window.Worker)return;
 const vertical=bitmap.height>bitmap.width;
 const canvas=document.createElement("canvas");
 const factor=Math.min(1,3000/Math.max(bitmap.width,bitmap.height));
 const W=canvas.width=Math.round((vertical?bitmap.height:bitmap.width)*factor);
 const H=canvas.height=Math.round((vertical?bitmap.width:bitmap.height)*factor);
 const g=canvas.getContext("2d",{willReadFrequently:true});
 if(vertical){g.translate(0,H);g.rotate(-Math.PI/2)}
 g.drawImage(bitmap,0,0,vertical?H:W,vertical?W:H);
 const pixels=g.getImageData(0,0,W,H).data;
 const source=['const N=12;',vector,region,words,select,`
 let block;
 self.onmessage=({data})=>{
 if(data.pixels){
 block=region(data.pixels,data.W,data.H);
 self.postMessage(block?{ready:true}:null);
 }else{
 const list=select(block,data.templates,data.aliases);
 const unique=[...new Set(list.map(c=>c.word))];
 if(unique.some(term=>/不含|未添加|不添加|無添加|可能含|共用|同一生產線/.test(term)))return self.postMessage(null);
 const {l,r,top,bottom,slope,size}=block;
 self.postMessage(unique.length>=3&&list.some(c=>c.avg>.72)?{l,r,top,bottom,slope,size,list,unique}:null);
 }
 };`].join("\n");
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 const task=new Worker(url);active=task;
 try{
 const res=await new Promise((resolve,reject)=>{
 task.abort=()=>resolve(null);
 task.onmessage=({data})=>{
 if(!data?.ready)return resolve(data);
 try{templates ||= bank();task.postMessage({templates,aliases:vocabulary()});}catch(err){reject(err);}
 };
 task.onerror=()=>resolve(null);
 task.postMessage({pixels,W,H},[pixels.buffer]);
 });
 if(!res)return;
 const {l,r,top,bottom,slope,size}=res;
 const x0=Math.max(0,l-size),y0=Math.max(0,top-size*.6);
 const preview=document.createElement("canvas");
 preview.width=Math.min(W,r+size)-x0;preview.height=Math.ceil(bottom-y0+size*.6);
 const ctx=preview.getContext('2d');
 ctx.transform(1,-slope,0,1,-x0,slope*W/2-y0);
 ctx.drawImage(canvas,0,0);
 return {...res,preview,vertical,x0,y0,W,H};
 }finally{task.terminate();URL.revokeObjectURL(url);if(active===task)active=null;}
}
return {detect,cancel,bank,region,words,select};
})();
