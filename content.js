(() => {
  if (document.getElementById('episode-words-float')) return;
  const host = document.createElement('div');
  host.id = 'episode-words-float';
  Object.assign(host.style, {
    position:'fixed', right:'24px', top:'24px', left:'auto', bottom:'auto',
    margin:'0', padding:'0', border:'0', background:'transparent',
    overflow:'visible', zIndex:'2147483647'
  });
  document.body.append(host);
  const shadow = host.attachShadow({mode:'closed'});

  const style = document.createElement('style');
  style.textContent = `
    *{box-sizing:border-box} .float{display:flex;flex-direction:column;align-items:flex-end;font:14px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:#283343}
    button{font:inherit;cursor:pointer}.bubble{display:grid;place-items:center;width:52px;height:52px;border:0;border-radius:50%;background:#283343;color:#fff;padding:0;box-shadow:0 6px 18px #10172255;touch-action:none}.bubble:hover{background:#344357}.bubble:focus-visible{outline:3px solid #a9c3ff;outline-offset:3px}.bubble svg{display:block;width:48px;height:48px;pointer-events:none}
    .frame{position:relative;width:min(320px,calc(100vw - 16px));max-width:calc(100vw - 16px);margin-top:10px}.frame[hidden]{display:none}
    .panel{width:100%;max-height:min(340px,52vh);overflow:auto;background:rgba(248,250,253,.9);border:1px solid #dce4ef;border-radius:14px;padding:12px 12px 30px;box-shadow:0 10px 30px #10172255}
    .head{display:flex;align-items:start;gap:12px;margin:-12px -12px 12px;padding:12px 14px;background:#283343;color:#fff;border-radius:13px 13px 0 0;cursor:move;touch-action:none;user-select:none}.title{font-weight:700;flex:1;line-height:1.4}.close{border:0;background:transparent;color:#fff;font-size:21px;line-height:1;cursor:pointer}.close:hover{color:#a9c3ff}
    .status{font-size:12px;color:#b32929;line-height:1.5;margin:8px 0}.status[hidden]{display:none}
    .scan{width:100%;padding:9px;background:#283343;color:#fff;border:0;border-radius:8px;font-weight:600}.scan:hover{background:#344357}.scan:disabled{opacity:.6}
    .manual{display:flex;gap:6px;margin:10px 0}.manual input{flex:1;min-width:0;padding:8px;border:1px solid #cbd5e3;border-radius:7px;background:#fff;color:#283343;font:inherit}.manual input:focus,.englishEdit:focus,.translationEdit:focus{outline:2px solid #a9c3ff;outline-offset:1px}.manual button{border:1px solid #a9bde5;background:#e9effb;color:#283343;border-radius:7px;padding:7px 9px;white-space:nowrap}
    .modes{display:flex;gap:6px;margin:12px 0 8px}.mode{border:1px solid #cbd5e3;background:#fff;color:#283343;border-radius:7px;padding:6px 10px}.mode.active{background:#e2eafd;border-color:#8da8df;color:#283343;font-weight:700}
    .line{line-height:2.2;background:#eef2f8;border:1px solid #e2e8f2;border-radius:8px;padding:10px;min-height:45px;user-select:none}
    .word{display:inline-block;padding:0 2px;border-radius:4px;cursor:pointer}.word:hover,.word.selected{background:#d7e4ff}
    .listHeader{display:flex;align-items:center;gap:6px;margin:14px 0 6px}.listTitle{font-weight:700;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.item{display:grid;grid-template-columns:minmax(0,1fr) 110px auto;align-items:start;gap:6px;padding:7px 0;border-top:1px solid #dfe5ed}.itemText{min-width:0;text-align:left;color:#283343;overflow-wrap:anywhere;border:0;background:transparent;padding:0;font:inherit;cursor:text}.translation{min-width:0;text-align:right;color:#53647a;overflow-wrap:anywhere;border:0;background:transparent;padding:0;font:inherit;cursor:text}.itemText:hover,.translation:hover{text-decoration:underline dotted}.englishEdit,.translationEdit{width:100%;min-width:0;font:inherit;border:1px solid #8da8df;border-radius:4px;padding:2px 4px}.delete{border:0;background:transparent;color:#a33;font-size:12px;padding:2px}.openBook{flex:none;white-space:nowrap;border:1px solid #cbd5e3;background:#fff;color:#283343;border-radius:7px;padding:6px 8px;font-size:12px}.openBook:hover,.manual button:hover,.mode:hover{background:#edf3fc}.resize{position:absolute;left:3px;bottom:3px;width:22px;height:22px;border:0;background:#dce6f4;color:#52637a;border-radius:4px;cursor:nesw-resize;touch-action:none;line-height:1}
  `;
  shadow.append(style);
  const root = document.createElement('div');
  root.className = 'float';
  root.addEventListener('pointerdown',event=>event.stopPropagation());
  root.addEventListener('pointermove',event=>event.stopPropagation());
  root.addEventListener('pointerup',event=>event.stopPropagation());
  root.addEventListener('click',event=>event.stopPropagation());
  shadow.append(root);
  const frame = document.createElement('div'); frame.className = 'frame'; frame.hidden = true;
  const panel = document.createElement('div'); panel.className = 'panel';
  const head = document.createElement('div'); head.className = 'head'; head.title='拖动这里移动面板';
  const title = document.createElement('div'); title.className = 'title';
  const close = document.createElement('button'); close.className = 'close'; close.textContent = '×'; close.title = '收起';
  head.append(title,close);
  const manual = document.createElement('div'); manual.className='manual';
  const manualInput = document.createElement('input'); manualInput.type='text'; manualInput.placeholder='输入单词、短语或句子'; manualInput.setAttribute('aria-label','手动输入单词、短语或句子');
  const addManual = document.createElement('button'); addManual.textContent='加入本集';
  manual.append(manualInput,addManual);
  const scan = document.createElement('button'); scan.className = 'scan'; scan.textContent = '识别当前字幕';
  const status = document.createElement('p'); status.className = 'status'; status.hidden=true;
  const modes = document.createElement('div'); modes.className = 'modes'; modes.hidden = true;
  const lineBox = document.createElement('div'); lineBox.className = 'line'; lineBox.hidden = true;
  const listHeader = document.createElement('div'); listHeader.className = 'listHeader';
  const listTitle = document.createElement('div'); listTitle.className = 'listTitle'; listTitle.textContent = '本集收录';
  const list = document.createElement('div');
  const openBook = document.createElement('button'); openBook.className='openBook'; openBook.textContent='打开完整生词本';
  listHeader.append(listTitle,openBook);
  panel.append(head,manual,scan,status,modes,lineBox,listHeader,list);
  const resizeHandle=document.createElement('button'); resizeHandle.className='resize'; resizeHandle.title='拖动调节面板大小'; resizeHandle.textContent='↙';
  frame.append(panel,resizeHandle);
  const bubble = document.createElement('button'); bubble.className = 'bubble'; bubble.title='点击识别字幕，拖动可移动'; bubble.setAttribute('aria-label','识别当前字幕');
  bubble.innerHTML = '<svg viewBox="-52 -52 104 104" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(2 6)"><rect x="-36" y="-25" width="61" height="39" rx="7" stroke="white" stroke-width="5.5"/><path d="M-24 -11h37M-24 2h25" stroke="white" stroke-width="5"/><circle cx="20" cy="4" r="13" fill="#283343" stroke="#a9c3ff" stroke-width="5.5"/><path d="m30 14 14 14" stroke="#a9c3ff" stroke-width="6"/></g></svg>';
  root.append(bubble,frame);

  function syncHostParent() {
    const fullscreen = document.querySelector(':fullscreen') || document.webkitFullscreenElement;
    const parent = fullscreen?.tagName === 'VIDEO' ? fullscreen.parentElement : fullscreen;
    const target = parent || document.body;
    if (host.parentElement !== target) target.append(host);
  }
  function show() { syncHostParent(); host.style.display = episode() ? 'block' : 'none'; }
  function keepInViewport() {
    if (panel.style.height && !frame.hidden) {
      const allowed=Math.max(170,innerHeight-host.getBoundingClientRect().top-16);
      panel.style.height=`${Math.min(parseFloat(panel.style.height),allowed)}px`;
    }
    if (host.style.right !== 'auto') return;
    const rect=host.getBoundingClientRect();
    host.style.left=`${Math.max(8,Math.min(rect.left,innerWidth-rect.width-8))}px`;
    host.style.top=`${Math.max(8,Math.min(rect.top,innerHeight-rect.height-8))}px`;
  }
  chrome.storage.local.get(['ui:position','ui:size']).then(settings=>{
    const size=settings['ui:size'];
    if (size) {frame.style.width=`${size.width}px`;panel.style.height=`${size.height}px`;panel.style.maxHeight='none';}
    const position=settings['ui:position'];
    if (position) {host.style.left=`${position.x}px`;host.style.right='auto';host.style.top=`${position.y}px`;}
    keepInViewport();
  });
  let dragState=null;
  head.addEventListener('pointerdown',event=>{
    if (event.target===close) return;
    event.preventDefault();
    const rect=host.getBoundingClientRect();
    dragState={x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
    head.setPointerCapture(event.pointerId);
  });
  head.addEventListener('pointermove',event=>{
    if (!dragState) return;
    const width=host.getBoundingClientRect().width,height=host.getBoundingClientRect().height;
    host.style.left=`${Math.max(8,Math.min(dragState.left+event.clientX-dragState.x,innerWidth-width-8))}px`;
    host.style.top=`${Math.max(8,Math.min(dragState.top+event.clientY-dragState.y,innerHeight-height-8))}px`;
    host.style.right='auto';
  });
  head.addEventListener('pointerup',()=>{
    if (!dragState) return;
    dragState=null;
    const rect=host.getBoundingClientRect();
    chrome.storage.local.set({'ui:position':{x:rect.left,y:rect.top}});
  });
  head.addEventListener('pointercancel',()=>{dragState=null;});
  let bubbleDrag=null,suppressBubbleClick=false;
  bubble.addEventListener('pointerdown',event=>{
    const rect=host.getBoundingClientRect();
    bubbleDrag={x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,moved:false};
    bubble.setPointerCapture(event.pointerId);
  });
  bubble.addEventListener('pointermove',event=>{
    if (!bubbleDrag) return;
    const dx=event.clientX-bubbleDrag.x,dy=event.clientY-bubbleDrag.y;
    if (Math.abs(dx)+Math.abs(dy)>5) bubbleDrag.moved=true;
    if (!bubbleDrag.moved) return;
    const width=host.getBoundingClientRect().width,height=host.getBoundingClientRect().height;
    host.style.left=`${Math.max(8,Math.min(bubbleDrag.left+dx,innerWidth-width-8))}px`;
    host.style.top=`${Math.max(8,Math.min(bubbleDrag.top+dy,innerHeight-height-8))}px`;
    host.style.right='auto';
  });
  bubble.addEventListener('pointerup',()=>{
    if (!bubbleDrag) return;
    suppressBubbleClick=bubbleDrag.moved;
    bubbleDrag=null;
    if (suppressBubbleClick) {const rect=host.getBoundingClientRect();chrome.storage.local.set({'ui:position':{x:rect.left,y:rect.top}});setTimeout(()=>{suppressBubbleClick=false;},300);}
  });
  bubble.addEventListener('pointercancel',()=>{bubbleDrag=null;});
  let resizeState=null;
  resizeHandle.addEventListener('pointerdown',event=>{
    event.preventDefault();event.stopPropagation();
    resizeState={x:event.clientX,y:event.clientY,width:frame.getBoundingClientRect().width,height:panel.getBoundingClientRect().height,right:host.getBoundingClientRect().right};
    resizeHandle.setPointerCapture(event.pointerId);
  });
  resizeHandle.addEventListener('pointermove',event=>{
    if (!resizeState) return;
    const width=Math.max(260,Math.min(resizeState.width+resizeState.x-event.clientX,innerWidth-16));
    const height=Math.max(170,Math.min(resizeState.height+event.clientY-resizeState.y,innerHeight-host.getBoundingClientRect().top-16));
    frame.style.width=`${width}px`;
    panel.style.height=`${height}px`;
    panel.style.maxHeight='none';
    host.style.left=`${Math.max(8,Math.min(resizeState.right-width,innerWidth-width-8))}px`;
    host.style.right='auto';
  });
  resizeHandle.addEventListener('pointerup',()=>{
    if (!resizeState) return;
    resizeState=null;
    const rect=host.getBoundingClientRect();
    chrome.storage.local.set({'ui:size':{width:frame.getBoundingClientRect().width,height:panel.getBoundingClientRect().height},'ui:position':{x:rect.left,y:rect.top}});
  });
  function setStatus(message,error=false) { status.textContent=error ? message : ''; status.hidden=!error; }
  function episode() { return videoPage(location.href,document.title); }
  function asEntry(value) { return typeof value==='string' ? {text:value,translation:'',context:'',pos:''} : {id:value.id,text:value.text||'',translation:value.translation||'',context:value.context||'',pos:value.pos||'',translationState:value.translationState||''}; }
  async function items(key=episode()?.key) { return key ? (await chrome.storage.local.get(key))[key] || [] : []; }
  let editingEntry=false;
  function editEntry(row,entry,key,field) {
    if (editingEntry) return;
    editingEntry=true;
    const english=field==='text';
    const input=document.createElement('input'); input.className=english ? 'englishEdit' : 'translationEdit'; input.type='text';
    input.value=entry[field]; input.placeholder=english ? '输入英文' : '输入中文释义';
    input.setAttribute('aria-label',english ? `修改 ${entry.text} 的英文` : `修改 ${entry.text} 的中文释义`);
    row.querySelector(english ? '.itemText' : '.translation').replaceWith(input);
    input.focus(); input.select();
    let finished=false;
    async function finish(saveChange) {
      if (finished) return;
      finished=true;
      let retranslate;
      try {
        const value=input.value.trim();
        if (saveChange && value && value!==entry[field]) {
          const next=(await chrome.storage.local.get(key))[key]||[];
          const index=next.findIndex(raw=>entry.id ? typeof raw==='object'&&raw.id===entry.id : asEntry(raw).text===entry.text);
          if (index>=0) {
            const current=typeof next[index]==='string' ? {text:next[index]} : next[index];
            const id=current.id||crypto.randomUUID();
            if (english) {
              const context=(current.context||'').replace(current.text,value);
              next[index]={...current,id,text:value,context,pos:''};
              if (!current.manualTranslation) {
                next[index]={...next[index],translation:'',translationState:'pending'};
                retranslate={type:'TRANSLATE_SELECTION',text:value,context,episodeKey:key,entryId:id};
              }
            } else next[index]={...current,id,translation:value,translationState:'done',manualTranslation:true,provider:'manual'};
            await chrome.storage.local.set({[key]:next});
          }
        }
      } finally { editingEntry=false;render(); }
      if (retranslate) chrome.runtime.sendMessage(retranslate).then(()=>render()).catch(async()=>{
        const next=(await chrome.storage.local.get(key))[key]||[];
        const index=next.findIndex(raw=>typeof raw==='object'&&raw.id===retranslate.entryId);
        if (index>=0 && next[index].text===retranslate.text && next[index].translationState==='pending') {
          next[index]={...next[index],translationState:'error'};
          await chrome.storage.local.set({[key]:next});
        }
        render();
      });
    }
    input.addEventListener('blur',()=>finish(true));
    input.addEventListener('keydown',event=>{
      event.stopPropagation();
      if (event.key==='Enter') {event.preventDefault();finish(true);}
      if (event.key==='Escape') {event.preventDefault();finish(false);}
    });
  }
  async function render() {
    if (editingEntry) return;
    const page=episode();
    if (!page) return;
    title.textContent = page.label;
    const saved = await items(page.key);
    if (episode()?.key!==page.key) return;
    list.replaceChildren();
    for (const [index,value] of saved.entries()) {
      const entry=asEntry(value);
      const row=document.createElement('div'); row.className='item';
      const text=document.createElement('button'); text.className='itemText'; text.type='button'; text.title='点击修改英文'; text.textContent=entry.text;
      text.addEventListener('click',()=>editEntry(row,entry,page.key,'text'));
      const translation=document.createElement('button'); translation.className='translation'; translation.title='点击修改中文释义'; translation.textContent=entry.translation ? `${entry.pos && !/^phr\.?$/i.test(entry.pos) ? entry.pos+' ' : ''}${entry.translation}` : (entry.translationState==='pending' ? '翻译中…' : entry.translationState==='error' ? '翻译失败' : '待翻译');
      translation.addEventListener('click',()=>editEntry(row,entry,page.key,'translation'));
      const del=document.createElement('button'); del.className='delete'; del.textContent='删除';
      del.addEventListener('click', async () => { const next=await items(page.key); next.splice(index,1); await chrome.storage.local.set({[page.key]:next}); render(); });
      row.append(text,translation,del); list.append(row);
    }
    listTitle.textContent=`本集收录 ${saved.length}`;
  }
  async function save(value,context=currentLine) {
    value=value.replace(/\s+/g,' ').trim(); if (!value) return;
    const page=episode();
    if (!page) return;
    const saved=await items(page.key);
    const duplicate=saved.findIndex(x=>asEntry(x).text.toLowerCase()===value.toLowerCase());
    if (duplicate>=0 && asEntry(saved[duplicate]).translation) { setStatus('本集已收录。'); return; }
    if (duplicate>=0 && asEntry(saved[duplicate]).translationState==='pending') { setStatus('正在翻译这条表达。'); return; }
    const entry={id:crypto.randomUUID(),text:value,translation:'',pos:'',context,episodeLabel:page.label,translationState:'pending'};
    if (duplicate>=0) saved[duplicate]=entry; else saved.unshift(entry);
    await chrome.storage.local.set({[page.key]:saved});
    setStatus(''); render();
    try {
      const result=await chrome.runtime.sendMessage({type:'TRANSLATE_SELECTION',text:value,context,episodeKey:page.key,entryId:entry.id});
      if (!result?.ok) throw new Error(result?.error||'翻译失败');
      render();
      setStatus('');
    } catch(error) {
      render();
      setStatus(`已收录，但翻译失败：${error.message}`,true);
    }
  }

  let words=[]; let mode='word'; let start=-1; let currentLine='';
  function setMode(next) {
    mode=next; start=-1;
    for (const button of modes.querySelectorAll('button')) button.classList.toggle('active',button.dataset.mode===mode);
    for (const word of lineBox.querySelectorAll('.word')) word.classList.remove('selected');
    setStatus('');
  }
  for (const [key,label] of [['word','单词'],['phrase','短语/句子']]) {
    const button=document.createElement('button'); button.className='mode'; button.dataset.mode=key; button.textContent=label;
    button.addEventListener('click',()=>setMode(key)); modes.append(button);
  }
  function display(line) {
    currentLine=line; words=line.match(/\S+/g) || [];
    lineBox.replaceChildren();
    words.forEach((word,index) => {
      const span=document.createElement('span'); span.className='word'; span.textContent=word;
      span.addEventListener('click',()=>{
        if (mode==='word') { save(word.replace(/^[^\w']+|[^\w']+$/g,'')); return; }
        if (start<0) { start=index; span.classList.add('selected'); setStatus('再点所选片段的最后一个词。'); return; }
        const selected=words.slice(Math.min(start,index),Math.max(start,index)+1).join(' ');
        start=-1; for (const x of lineBox.querySelectorAll('.word')) x.classList.remove('selected');
        save(selected);
      });
      lineBox.append(span,document.createTextNode(' '));
    });
    modes.hidden=false; lineBox.hidden=false; setMode('word');
  }
  function addManualEntry() {
    const value=manualInput.value.trim();
    if (!value) {manualInput.focus();return;}
    const lower=currentLine.toLowerCase(),term=value.toLowerCase();
    let index=lower.indexOf(term),found=false;
    while(index>=0) {
      if ((index===0||!/[a-z]/i.test(currentLine[index-1])) &&
          (index+value.length===currentLine.length||!/[a-z]/i.test(currentLine[index+value.length]))) {found=true;break;}
      index=lower.indexOf(term,index+1);
    }
    const context=found ? currentLine : '';
    manualInput.value='';
    save(value,context);
  }
  addManual.addEventListener('click',addManualEntry);
  manualInput.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Enter'){event.preventDefault();addManualEntry();}});
  openBook.addEventListener('click',()=>chrome.runtime.sendMessage({type:'OPEN_BOOK'}));
  close.addEventListener('click',()=>{frame.hidden=true;});
  async function scanSubtitle() {
    if (scan.disabled) return;
    const visible=element=>{const r=element.getBoundingClientRect();return r.width>300&&r.height>150&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
    const player=location.hostname==='v.qq.com' ? document.querySelector('#player-component') : null;
    const video=(player&&visible(player) ? player : null)||[...document.querySelectorAll('video')].find(visible);
    if (!video) {setStatus('没有找到视频画面，请等待视频加载。',true);return;}
    const r=video.getBoundingClientRect();
    const rect={x:r.left,y:r.top,width:r.width,height:r.height,viewportWidth:innerWidth,viewportHeight:innerHeight};
    scan.disabled=true; scan.textContent='识别中…'; setStatus('');
    try {
      const response=await chrome.runtime.sendMessage({type:'SCAN_SUBTITLE',rect});
      if (!response?.ok) throw new Error(response?.error || '识别失败');
      display(response.line);
    } catch(error) { setStatus(error.message,true); }
    finally { scan.disabled=false; scan.textContent='识别当前字幕'; frame.hidden=false; }
  }
  bubble.addEventListener('click',()=>{
    if (suppressBubbleClick) {suppressBubbleClick=false;return;}
    frame.hidden=false; render(); requestAnimationFrame(keepInViewport); scanSubtitle();
  });
  scan.addEventListener('click',scanSubtitle);
  document.addEventListener('fullscreenchange',()=>{syncHostParent();requestAnimationFrame(keepInViewport);});
  document.addEventListener('webkitfullscreenchange',()=>{syncHostParent();requestAnimationFrame(keepInViewport);});
  window.addEventListener('resize',keepInViewport);
  // Players can replace their video element without reloading the page.
  let pageSignature=location.href+'|'+document.title;
  setInterval(()=>{
    const current=location.href+'|'+document.title;
    if (current!==pageSignature) {
      pageSignature=current;
      show();
      if (episode()) render();
    } else syncHostParent();
  },1000);
  show();
  if (episode()) render();
})();
