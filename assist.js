// 局部補拍與店員問句。補拍草稿只留在目前頁面的記憶體中。
const LabelAssist = (() => {
  const $ = id => document.getElementById(id);
  const strings = {
    zh: {
      one:"請只保留要套用的一行。", retake:"補拍一行", pick:"要核對哪一行？", hint:"橘框是可能沒讀清楚的位置。請對照包裝選行。", manual:"無法精準定位，請對照包裝選行。", selected:"橘框是你選的這一行，請核對包裝。",
      before:"插在這行前面", after:"插在這行後面", replace:"取代這一行", action:"放在哪裡", camera:"拍這一行", gallery:"選近照", old:"原本讀到", fresh:"補拍文字（可修改）",
      help:"靠近拍清楚一行，保留「不含」或「可能含有」等警語。", busy:"正在讀取近照…", fail:"這行沒讀清楚，請重拍或直接打字。", check:"請對照原文，確認沒有漏字或重複。", use:"套用這一行", undo:"復原補拍", close:"關閉",
      s1:"① 選要核對的一行", s2:"② 靠近拍清楚這一行", s3:"③ 核對後套用", type:"沒辦法拍？直接打字", hello:"您好，", thanks:"謝謝！",
      ask:"一句話問店員", quote:"標示用詞", focus:"想確認什麼？", general:"完整成分", show:"給店員看", copy:"複製問句", copied:"已複製", fallback:"請長按問句複製", privacy:"只顯示問句，不帶姓名或疾病。請先核對標示。", back:"返回",
      question:(word,item)=>item?"請問能幫我確認標示中的「"+word+"」是否含有"+item+"或其衍生成分嗎？":"請問能幫我查一下標示中的「"+word+"」包含哪些成分嗎？"
    },
    en: {
      one:"Keep just one line to apply.", retake:"Retake a line", pick:"Which line needs checking?", hint:"The orange box marks a possible misread. Check it against the label.", manual:"No exact location available. Choose a line using the package.", selected:"The orange box shows your selected line. Check it against the package.",
      before:"Insert before", after:"Insert after", replace:"Replace this line", action:"Placement", camera:"Take a close-up", gallery:"Choose photo", old:"Original reading", fresh:"New text (editable)",
      help:"Frame one line, including warnings such as “may contain” or “free from”.", busy:"Reading close-up…", fail:"Could not read this line. Try again or type it.", check:"Check the original for missing or repeated words.", use:"Apply line", undo:"Undo retake", close:"Close",
      s1:"1. Pick the line to check", s2:"2. Take a close-up of that line", s3:"3. Check and apply", type:"Can't take a photo? Type it", hello:"Hello,", thanks:"Thank you!",
      ask:"Ask staff", quote:"Label term", focus:"What to check", general:"Full ingredients", show:"Show staff", copy:"Copy question", copied:"Copied", fallback:"Press and hold the question to copy", privacy:"Only the question is shown, without names or conditions. Verify the label first.", back:"Back",
      question:(word,item)=>item?"Could you check whether “"+word+"” on the label contains "+item+" or any of its derivatives?":"Could you check which ingredients are included in “"+word+"” on the label?"
    }
  };
  // 只引用包裝中的限定詞，不把整段輸入或家人資料轉到出示畫面。
  function termsOf(text) {
    const found = new Set();
    const re = /天然香料|人工香料|食用香料|香精|香料|調味料|植物油脂?|植物性油脂|乳化劑|混合香辛料|\b(?:natural flavo[u]?rings?|natural flavo[u]?rs?|flavo[u]?rings?|flavo[u]?rs?|fragrance|parfum|spices|vegetable oils?|emulsifiers?)\b|香辛料|乳化剤|향료/gi;
    for (const m of text.matchAll(re)) {
      if (/(?:無添加|未添加|不添加|不含|無|free of|without|no)\s*$/i.test(text.slice(Math.max(0,m.index-15),m.index))) continue;
      if (/^\s*(?:[- ]?free\b|不使用|なし)/i.test(text.slice(m.index+m[0].length))) continue;
      found.add(m[0]);
    }
    return [...found];
  }
  function init({i18n,lang,recognize,commit,cancelRead}) {
    for(const key of ["zh","en"]) Object.assign(i18n[key],{assist:strings[key],retake:strings[key].retake,undoLine:strings[key].undo});
    const t=()=>i18n[lang()].assist;
    const box=$("assistDialog"), field=$("ingredientText");
    let job=0, timer, reading=false, previous=null, snapshot="", regions=[], ocrLang;
    function stop(){
      job++; clearTimeout(timer);
      if(reading) cancelRead(ocrLang);
      reading=false;
    }
    function close(){
      stop(); box.classList.remove("show-staff","compact-line"); box.close(); box.replaceChildren(); box.style.maxHeight=box.style.marginTop="";
    }
    box.oncancel=e=>{e.preventDefault(); close();};
    const vv=window.visualViewport;
    function fit(){
      if(!box.open)return;
      const visible=vv?.height||innerHeight, top=vv?.offsetTop||0;
      const kb=!!vv && innerHeight-visible>80;
      box.style.maxHeight=kb?Math.max(1,Math.floor(visible-12))+"px":"";
      box.style.marginTop=kb?Math.round(top+6)+"px":"";
      box.classList.toggle("compact-line",visible<480);
      const a=document.activeElement;
      if(!a || !box.contains(a))return;
      if(a.id==="lineNew" || a.id==="lineMode"){
        // 以整個編輯區為準，避免只置中文字框、把套用按鈕推到鍵盤下方。
        const bottom=Math.min(box.getBoundingClientRect().bottom,top+visible)-8;
        const end=$("applyLine").getBoundingClientRect().bottom;
        if(end>bottom)box.scrollTop+=end-bottom;
        const start=$("lineNew").getBoundingClientRect().top;
        const edge=Math.max(top,box.getBoundingClientRect().top)+6;
        if(start<edge)box.scrollTop-=edge-start;
      }else if(/TEXTAREA|INPUT|SELECT/.test(a.tagName))a.scrollIntoView({block:"center"});
    }
    vv?.addEventListener("resize",fit);
    vv?.addEventListener("scroll",fit);
    addEventListener("resize",fit);
    box.addEventListener("focusin",()=>requestAnimationFrame(fit));
    function open(title){
      box.innerHTML='<div class="assist-head"><h2 id="assistTitle"></h2><button type="button" class="btn small" id="assistClose"></button></div><div id="assistBody"></div>';
      $("assistTitle").textContent=title;
      $("assistClose").textContent=t().close;
      $("assistClose").onclick=close;
      box.showModal();
      return $("assistBody");
    }
    function reset(){
      if(box.open) close();
      snapshot=""; previous=null; regions=[];
      $("lineTools").hidden=$("undoLine").hidden=true;
    }
    function offer(best){
      snapshot=field.value;
      ocrLang=best?.lang || ($("ocrLang").value==="auto"?"chi_tra":$("ocrLang").value);
      regions=best?.lines || [];
      $("lineTools").hidden=!snapshot.trim();
    }
    field.addEventListener("input",()=>{
      if(!field.value.trim())reset();
      previous=null;$("undoLine").hidden=true;});
    $("undoLine").onclick=()=>{
      if(previous===null)return;
      field.value=previous; previous=null; $("undoLine").hidden=true;
      commit(); field.focus();
    };
    $("retake").onclick=()=>{
      if(!field.value.trim())return;
      const original=field.value, lines=original.split("\n"), T=t();
      const body=open(T.retake);
      body.innerHTML='<section class="assist-step"><h3>'+T.s1+'</h3><p id="lineHint"></p><canvas id="lineMap" hidden></canvas><select id="linePick" aria-label="'+T.pick+'"></select><p class="line-old"><small>'+T.old+'</small><span id="lineOld"></span></p></section>'
        +'<section class="assist-step"><h3>'+T.s2+'</h3><p>'+T.help+'</p><div class="assist-buttons"><button type="button" class="btn primary" id="takeLine">'+T.camera+'</button><button type="button" class="btn" id="chooseLine">'+T.gallery+'</button></div><input hidden type="file" accept="image/*" capture="environment" id="lineCam"><input hidden type="file" accept="image/*" id="lineFile"><canvas id="linePhoto" hidden></canvas><p role="status" id="lineStatus"></p><button type="button" class="btn link" id="typeLine">'+T.type+'</button></section>'
        +'<section class="assist-step" id="lineStep3" hidden><h3>'+T.s3+'</h3><label>'+T.fresh+'<textarea id="lineNew" rows="2"></textarea></label><label>'+T.action+'<select id="lineMode"><option value="replace">'+T.replace+'</option><option value="before">'+T.before+'</option><option value="after">'+T.after+'</option></select></label><button class="btn primary" id="applyLine" disabled>'+T.use+'</button></section>';
      const pick=$("linePick"),area=$("lineNew"),apply=$("applyLine"),status=$("lineStatus");
      lines.forEach((s,i)=>pick.add(new Option((i+1)+" · "+s.slice(0,55),i)));
      const mapped=original===snapshot && regions.length===lines.length && regions.every((r,i)=>r.text===lines[i]);
      const suspect=mapped?regions.findIndex(r=>r.confidence!=null && r.confidence<65):-1;
      if(suspect>=0)pick.selectedIndex=suspect;
      function showLine(){
        const i=pick.selectedIndex, map=$("lineMap"), src=$("processedCanvas");
        $("lineOld").textContent=lines[i];
        const b=mapped && regions[i]?.bbox;
        map.hidden=!b;
        $("lineHint").textContent=b?(i===suspect?T.hint:T.selected):T.manual;
        if(!b)return;
        // 只放大選取行附近，長包裝也能看清文字與前後文。
        const pad=Math.max(12,b.y1-b.y0);
        const x=Math.max(0,b.x0-pad),y=Math.max(0,b.y0-pad);
        const w=Math.max(1,Math.min(src.width,b.x1+pad)-x);
        const h=Math.max(1,Math.min(src.height,b.y1+pad)-y);
        const scale=Math.min(2,900/w,320/h);
        map.width=Math.round(w*scale);map.height=Math.round(h*scale);
        const ctx=map.getContext("2d");ctx.drawImage(src,x,y,w,h,0,0,map.width,map.height);
        ctx.lineWidth=4;ctx.strokeStyle="#e07316";
        ctx.strokeRect((b.x0-x)*scale,(b.y0-y)*scale,(b.x1-b.x0)*scale,(b.y1-b.y0)*scale);
      }
      if(!$("filmCheck").hidden)$("lineMode").value="after";
      pick.onchange=showLine; showLine();
      const validate=()=>{
        const multiple=/[\r\n]/.test(area.value.trim());
        apply.disabled=reading || !area.value.trim() || multiple;
        area.setCustomValidity(multiple?T.one:"");
        if(multiple)status.textContent=T.one;
        else if(status.textContent===T.one)status.textContent=T.check;
      };
      area.oninput=validate;
      // 第三步：拍完或選擇直接打字才出現，第一屏只留「選行」與「拍這一行」
      const step3=$("lineStep3");
      const reveal=focus=>{step3.hidden=false;$("typeLine").hidden=true;if(focus)area.focus();step3.scrollIntoView({block:"nearest"});requestAnimationFrame(fit);};
      $("typeLine").onclick=()=>{stop();area.disabled=false;status.textContent="";validate();reveal(true);};
      $("takeLine").onclick=()=>$("lineCam").click();
      $("chooseLine").onclick=()=>$("lineFile").click();
      async function read(e){
        const file=e.target.files[0];e.target.value="";
        if(!file || !box.open)return;
        stop();const id=job;
        area.disabled=true;reading=true;validate();status.textContent=T.busy;
        const canvas=$("linePhoto");canvas.hidden=true;
        const finish=msg=>{reading=false;clearTimeout(timer);status.textContent=msg;area.disabled=false;validate();};
        timer=setTimeout(()=>{if(id===job){stop();finish(T.fail);}},30000);
        let bmp;
        try{
          bmp=await createImageBitmap(file,{imageOrientation:"from-image"});
          if(id!==job)return;
          const scale=Math.min(2,2200/bmp.width,1200/bmp.height);
          canvas.width=Math.max(1,Math.round(bmp.width*scale)); canvas.height=Math.max(1,Math.round(bmp.height*scale));
          canvas.getContext("2d").drawImage(bmp,0,0,canvas.width,canvas.height);
          canvas.hidden=false;
          const result=await recognize(canvas,ocrLang,true);
          if(id!==job)return;
          if(!result.text.trim()){finish(T.fail);return;}
          area.value=result.text.trim();
          finish(area.value?T.check:T.fail);
          reveal(false);
        }catch{if(id===job)finish(T.fail);}
        finally{bmp?.close();}
      }
      $("lineCam").onchange=$("lineFile").onchange=read;
      apply.onclick=()=>{
        if(apply.disabled || field.value!==original)return;
        const mode=$("lineMode").value,i=pick.selectedIndex;
        lines.splice(i+(mode==="after"?1:0),mode==="replace"?1:0,area.value.trim());
        previous=original; field.value=lines.join("\n");
        $("undoLine").hidden=false;
        close();commit();field.focus();
      };
    };
    function attachQuestion(result,items){
      const terms=termsOf(result.raw);
      if(!terms.length)return;
      const button=document.createElement("button");
      button.type="button";button.className="btn small";button.id="askStaff";button.textContent=t().ask;
      $("resultBody").querySelector(".next,.result-block")?.before(button);
      if(!button.isConnected)$("resultBody").append(button);
      button.onclick=()=>{
        const T=t(), body=open(T.ask);
        body.innerHTML='<div id="askOptions"><label>'+T.quote+'<select id="askWord"></select></label><label>'+T.focus+'<select id="askItem"></select></label><p>'+T.privacy+'</p></div><p class="staff-hello" aria-hidden="true">'+T.hello+'</p><blockquote id="staffText"></blockquote><p class="staff-hello" aria-hidden="true">'+T.thanks+'</p><div class="assist-buttons"><button id="staffShow" class="btn primary">'+T.show+'</button><button class="btn" id="staffCopy">'+T.copy+'</button></div><p role="status" id="staffStatus"></p>';
        const word=$("askWord"), item=$("askItem"), quote=$("staffText"), note=$("staffStatus");
        terms.forEach(v=>word.add(new Option(v,v)));
        item.add(new Option(T.general,""));
        items.forEach(v=>item.add(new Option(v,v)));
        const update=()=>{note.textContent="";quote.textContent=T.question(word.value,item.value);};
        word.onchange=item.onchange=update;update();
        $("staffShow").onclick=e=>{
          const showing=box.classList.toggle("show-staff");
          $("askOptions").hidden=showing; $("staffCopy").hidden=showing;
          e.currentTarget.textContent=showing?T.back:T.show;
          note.textContent="";
        };
        $("staffCopy").onclick=async()=>{
          try{await navigator.clipboard.writeText(quote.textContent);note.textContent=T.copied;}
          catch{note.textContent=T.fallback;}
        };
      };
    }
    return {reset,offer,attachQuestion,close};
  }
  return {init};
})();
