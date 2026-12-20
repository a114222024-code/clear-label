/* 橫排中文的快速字形比對。只接受規整、高對比、逐字吻合的整段文字。
 * 不用成分清單補字；版面不規則或字形不確定時整張交給傳統 OCR。 */
const PrintedLabel = (() => {
  const side = 16, templates = new Map();
  function mask(ctx, w, h, threshold = 150, inverse = false) {
    const bits = new Uint8Array(w*h), pixels = ctx.getImageData(0,0,w,h).data;
    for(let i=0;i<bits.length;i++) bits[i] = ((pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2]) < threshold*4) !== inverse;
    return bits;
  }
  function bounds(bits,w,x0,y0,x1,y1) {
    let l=x1,r=x0,t=y1,b=y0,ink=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(bits[y*w+x]){
      l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y); ink++;
    }
    return ink ? {l,r:r+1,t,b:b+1,ink} : null;
  }
  function feature(bits,w,{l,r,t,b}){
    const vector=new Float32Array(side*side);
    const sx=side/(r-l), sy=side/(b-t);
    let norm=0;
    for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(bits[y*w+x]){
      const ax=(x-l+.5)*sx-.5, ay=(y-t+.5)*sy-.5;
      const i=Math.floor(ax), j=Math.floor(ay);
      for(let v=j;v<=j+1;v++)for(let u=i;u<=i+1;u++){
        if(v>=0&&v<side&&u>=0&&u<side)vector[v*side+u]+=(1-Math.abs(u-ax))*(1-Math.abs(v-ay));
      }
    }
    for(const a of vector)norm+=a*a;
    norm=Math.sqrt(norm)||1;
    for(let i=0;i<vector.length;i++)vector[i]/=norm;
    return vector;
  }
  function library(px){
    if(templates.has(px))return templates.get(px);
    const words=Object.values(ALIASES).flat().join("")+IGNORE_PHRASES.join("")+
      "成份配方原材料內容物產品本品含有及其製造加工廠設備生產線同一也可能殘留混入此處理過敏原資訊警語注意事項標示添加未不無請勿使用保存方式有效日期來源其他天然人工調味料食用級純淨精製食品乳化劑防腐劑水油萃取物營養每公克毫鈉糖鹽脂肪蛋白質";
    const chars=[...new Set(words.match(/[一-鿿]/g))];
    // 整批繪製與讀取，避免為每個字呼叫一次 getImageData。
    const c=document.createElement("canvas"),cell=Math.ceil(px*1.45),cols=32;
    c.width=cell*cols;c.height=cell*Math.ceil(chars.length/cols);
    const g=c.getContext("2d",{willReadFrequently:true}),list=[];
    for(const family of ['"Microsoft JhengHei",sans-serif','"MingLiU",serif','"Microsoft YaHei",sans-serif']){
      g.font=px+"px "+family;
      g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.fillStyle="black";
      chars.forEach((ch,i)=>g.fillText(ch,(i%cols)*cell+Math.round(px*.2),Math.floor(i/cols)*cell+Math.round(px*1.1)));
      const a=mask(g,c.width,c.height);
      chars.forEach((ch,i)=>{
        const x=i%cols*cell,y=Math.floor(i/cols)*cell;
        const box=bounds(a,c.width,x,y,x+cell,y+cell);
        if(box)list.push([ch,feature(a,c.width,box)]);
      });
    }
    if(templates.size>=3)templates.delete(templates.keys().next().value);
    templates.set(px,list);
    return list;
  }
  function match(vector,bank){
    let first=0,next=0,char="";
    for(const [ch,v] of bank){
      let dot=0;
      for(let i=0;i<v.length;i++) dot+=v[i]*vector[i];
      if(dot>first){ if(ch!==char)next=first;first=dot;char=ch; }
      else if(ch!==char&&dot>next)next=dot;
    }
    return first>=.935 && first-next>.03 ? char : null;
  }
  function read(bits,w,h){
    if(w>2000||h>1200||w<80)return null;
    const rows=[];
    let start=-1;
    for(let y=0;y<=h;y++){
      let ink=0;
      if(y<h)for(let x=0;x<w;x++)ink+=bits[y*w+x];
      if(ink&&start<0)start=y;
      if(!ink&&start>=0){
        if(y-start<15||y-start>80||rows.length>=12)return null;
        rows.push([start,y]);start=-1;
      }
    }
    const lines=[];
    let count=0;
    for(const [y0,y1] of rows){
      const height=y1-y0,cols=new Uint16Array(w);
      for(let x=0;x<w;x++)for(let y=y0;y<y1;y++)cols[x]+=bits[y*w+x];
      const left=cols.findIndex(n=>n>0);
      let end=w;while(!cols[end-1]&&end>0)end--;
      let fit=null;
      // 尋找落在字間空白的等距分界。
      for(let pitch=Math.floor(height*.97);pitch<=Math.ceil(height*1.22);pitch++){
        for(let pad=0;pad<=Math.min(left,Math.ceil(height*.16));pad++){
          const start=left-pad,n=Math.ceil((end-start)/pitch);
          if(n<3||n>64)continue;
          let cost=Math.abs(height*1.08-pitch)*.08;
          for(let i=1;i<n;i++){
            const x=start+i*pitch;
            cost+=cols[x-1]+cols[x]+.15*((cols[x-2]||0)+(cols[x+1]||0));
          }
          if(!fit||cost<fit.cost)fit={cost,n,start,pitch};
        }
      }
      if(!fit||fit.cost>fit.n*4.5)return null;
      let line="";
      for(let j=0;j<fit.n;j++){
        const x=fit.start+j*fit.pitch;
        const box=bounds(bits,w,x,y0,Math.min(x+fit.pitch,w),y1);
        if(fit.pitch>54||!box||++count>220)return null;
        const bw=box.r-box.l,bh=box.b-box.t;
        if(bw<height*.35&&bh<height*.38&&box.t>y0+.26*height){
          if(bw<3||bh<3)return null;
          const mid=Math.floor((box.t+box.b)/2)*w+Math.floor((box.l+box.r)/2);
          line+=(bits[mid]||box.ink/(bw*bh)<.44)?"、":"。";continue;
        }
        if(bw<height*.24&&bh>height*.42&&bh<height*.82&&box.ink<bw*bh*.48){
          line+=":";continue;
        }
        if(bw<height*.46||bh<height*.44)return null;
        const ch=match(feature(bits,w,box),library(fit.pitch));
        if(!ch)return null;
        line+=ch;
      }
      lines.push(line);
    }
    return count>=3 ? lines.join("\n") : null;
  }
  return {read};
})();


