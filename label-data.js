/* 取景與營養資料接口。純函式輸出不包含原圖或家人資料。 */
const LabelData = (() => {
  // 取樣限制在長邊 800。以相鄰亮度差找字形並估計原始字高。
  function inspect(image) {
    const width=image.videoWidth||image.naturalWidth||image.width;
    const height=image.videoHeight||image.naturalHeight||image.height;
    if (!(width>0 && height>0)) throw new TypeError("影像尚未就緒");
    const k=Math.min(1,800/Math.max(width,height)),w=Math.max(1,Math.round(width*k)),h=Math.max(1,Math.round(height*k));
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const ctx=c.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0,w,h);
    const rgb=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);
    const cell=6,cols=Math.ceil(w/cell),rows=Math.ceil(h/cell);
    const lights=new Uint16Array(cols*rows),hist=new Uint32Array(256);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const j=i*4,g=(77*rgb[j]+150*rgb[j+1]+29*rgb[j+2])>>8;
      gray[i]=g;hist[g]++;
      if(g>=207 && Math.min(rgb[j],rgb[j+1],rgb[j+2])>=140 && Math.max(rgb[j],rgb[j+1],rgb[j+2])>=242)lights[Math.floor(y/cell)*cols+Math.floor(x/cell)]++;
    }
    // 大面積白紙、白色畫布不當作局部反光。
    let white=0;
    for(let i=235;i<256;i++)white+=hist[i];
    let box=null,best=0;
    if(white<w*h*.24)for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++){
      const j=y*cols+x;
      if(x<cols*.12 || x>cols*.88 || y<rows*.12 || y>rows*.88)continue;
      if(lights[j]<cell*cell*.50)continue;
      let bright=0,edges=0;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)bright+=lights[j+a*cols+b];
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
        if(Math.max(Math.abs(a),Math.abs(b))!==2)continue;
        const px=(x+b)*cell+3,py=(y+a)*cell+3;
        if(px>=0 && py>=0 && px<w && py<h && gray[py*w+px]<198)edges++;
      }
      // 同時有多個亮點時，降低邊緣背景的權重。
      const score=bright*(1-Math.hypot(x/cols-.5,y/rows-.5));
      if(edges>=4 && score>best){best=score;box={x:(x-1)*cell/w,y:(y-1)*cell/h,width:Math.min(3*cell,w-(x-1)*cell)/w,height:Math.min(3*cell,h-(y-1)*cell)/h};}
    }
    let energy=0,total=0,n=0;
    const lengths=new Uint32Array(65);
    for(let x=1;x<w-1;x++){
      let start=-1,end=-1;
      for(let y=1;y<h-1;y++){
        const i=y*w+x,v=gray[i],lap=4*v-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w];
        energy+=lap*lap;total+=lap;n++;
        if(Math.abs(gray[i-1]-gray[i+1])>40){
          if(start<0)start=y;
          end=y;
        }
        if(start>=0 && y-end>2){
          const len=end-start+1;
          if(len>=3 && len<65)lengths[len]++;
          start=-1;
        }
      }
    }
    const count=lengths.reduce((a,b)=>a+b,0);
    let line=0,sum=0;
    for(let i=3;i<65;i++){sum+=lengths[i];if(sum>=count*.75){line=i;break;}}
    const variance=n?energy/n-(total/n)**2:0;
    const glare=best>=55;
    const small=count>140 && line/k<18;
    return {glare,blur:variance<80,small,glareBox:glare?box:null};
  }

  // 食藥署一般包裝營養標示。糖沒有公告每日參考值，不拿添加糖建議量替代。
  const source="https://www.fda.gov.tw/tc/includes/GetFile.ashx?cid=42305&id=f639057139719594572&type=2#page=94";
  const specs=[
    ["sodium",/(?:^|[\s,;、|])(?:鈉|sodium)\s*:?/gi,"mg",2000],
    ["sugar",/(?:^|[\s,;、|])(?:糖類?|(?:total +)?sugars?)\s*:?/gi,"g",null],
    ["sat",/(?:^|[\s,;、|])(?:飽和脂肪酸?|saturated fat)\s*:?/gi,"g",18]
  ];
  function daily(raw){
    const text=String(raw||"").normalize("NFKC").replace(/(\d)[‧·](?=\d)/g,"$1.").split(/每日參考值\s*:/)[0];
    const basis100=/每\s*100\s*(公克|克|毫升|ml|g)|per\s*100\s*(ml|g)/i.exec(text);
    const serving=/每(?:一|1)?\s*份|per serving|serving size|per \d+ [a-z ]+\(\d+(?:\.\d+)?\s*(?:g|ml)\)/i.exec(text);
    const packs=[...text.matchAll(/(?:本包裝含|本包裝共|每包裝含|每包(?:含|共))\s*:?\s*(\d+(?:\.\d+)?)\s*份|(\d+(?:\.\d+)?)\s*servings? per container/gi)];
    const count=packs.length===1?Number(packs[0][1]||packs[0][2]):0;
    const ml=/毫升|ml/i.test(basis100?.[0]||"");
    const net=/(?:淨重|內容量|淨含量|net (?:weight|volume|wt\.?))\s*:?\s*(\d+(?:\.\d+)?)\s*(公克|克|毫升|g|ml)/i.exec(text);
    const weight=net && (/毫升|ml/i.test(net[2])===ml)?Number(net[1]):0;
    if(!serving && !basis100 && !count)return [];
    const rows=[];
    for(const [key,pattern,unit,ref] of specs){
      const matches=[...text.matchAll(pattern)].filter(m=>/^\s*\d/.test(text.slice(m.index+m[0].length)) && !(key==="sugar" && /\badded\s*$/i.test(text.slice(0,m.index))));
      if(matches.length!==1)continue;
      const m=matches[0],rest=text.slice(m.index+m[0].length,m.index+m[0].length+80);
      const values=rest.match(/^\s*(\d{1,6}(?:,\d{3})?(?:\.\d+)?)\s*(毫克|公克|克|mg|g)(?:\s*[/|]?\s*(\d{1,6}(?:,\d{3})?(?:\.\d+)?)\s*(毫克|公克|克|mg|g))?/i);
      if(!values)continue;
      const hasTwo=!!values[3];
      const perServing=/(?:每(?:一|1)?\s*份(?!量)|per serving)/i.exec(text);
      if(basis100 && perServing && !hasTwo)continue;
      if(hasTwo && (!basis100 || !perServing))continue;
      const reverse=hasTwo && basis100.index<perServing.index;
      const idx=reverse?3:1;
      const per100=!!basis100 && !hasTwo;
      const factor=per100?(weight>0?weight/100:1):(count>0?count:1);
      const basis=per100?(weight>0?"package":ml?"per100ml":"per100g"):count>0?"package":"serving";
      const mg=/毫克|mg/i.test(values[idx+1]);
      const n=Number(values[idx].replace(",",""))*(unit==="mg"?(mg?1:1000):(mg ? 0.001 : 1));
      const amount=Number((n*factor).toFixed(6));
      if(!Number.isFinite(amount))continue;
      rows.push({key,amount,unit,basis,pct:ref===null?null:Math.round(amount*1000/ref)/10,ref,source});
    }
    return rows;
  }
  return {inspect,daily};
})();
