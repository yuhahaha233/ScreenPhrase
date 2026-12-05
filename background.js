importScripts('video-page.js');

async function cropScreenshot(dataUrl, rect) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const sx = bitmap.width / rect.viewportWidth;
  const sy = bitmap.height / rect.viewportHeight;
  const x = Math.max(0, Math.floor(rect.x * sx));
  const y = Math.max(0, Math.floor((rect.y + rect.height * .72) * sy));
  const w = Math.min(bitmap.width - x, Math.ceil(rect.width * sx));
  const h = Math.min(bitmap.height - y, Math.ceil(rect.height * .28 * sy));
  if (w <= 0 || h <= 0) throw new Error('请让视频画面显示在当前窗口中。');
  const canvas = new OffscreenCanvas(w * 2, h * 2);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, x, y, w, h, 0, 0, canvas.width, canvas.height);
  const blob = await canvas.convertToBlob({type: 'image/png'});
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  }
  return btoa(binary);
}

function cleanTranslation(value) {
  return String(value || '').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    .replace(/^[\s，。！？；：、…]+|[\s，。！？；：、…]+$/g,'').trim();
}

const translationCache=new Map();
async function lookupTranslation(text) {
  if (translationCache.has(text)) return translationCache.get(text);
  if (new TextEncoder().encode(text).length > 500) throw new Error('台词太长，无法使用免费翻译服务。');
  const url=new URL('https://api.mymemory.translated.net/get');
  url.searchParams.set('q',text);
  url.searchParams.set('langpair','en|zh-CN');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const response=await fetch(url,{signal:controller.signal});
    if (!response.ok) throw new Error(`翻译服务返回 ${response.status}`);
    const data=await response.json();
    if (data.quotaFinished) throw new Error('免费翻译额度已用完，请明天重试。');
    if (data.responseStatus !== 200) throw new Error(data.responseDetails || '翻译服务暂不可用。');
    translationCache.set(text,data);
    return data;
  } finally { clearTimeout(timeout); }
}

function chinese(value) { return /[\u3400-\u9fff]/.test(value); }

function extractMasked(full,masked) {
  const marker=masked.indexOf('[X]');
  if (marker<0) return '';
  const before=cleanTranslation(masked.slice(0,marker));
  const after=cleanTranslation(masked.slice(marker+3));
  if (before.length<2 && after.length<2) return '';
  if ((before && !full.startsWith(before)) || (after && !full.endsWith(after))) return '';
  const result=cleanTranslation(full.slice(before.length,after ? full.length-after.length : undefined));
  return result.length<=18 && chinese(result) ? result : '';
}

function phraseIndex(context,text) {
  const source=context.toLowerCase(), term=text.toLowerCase();
  let index=source.indexOf(term);
  while(index>=0) {
    const left=index===0 || !/[a-z]/i.test(context[index-1]);
    const right=index+text.length===context.length || !/[a-z]/i.test(context[index+text.length]);
    if(left&&right) return index;
    index=source.indexOf(term,index+1);
  }
  return -1;
}

async function contextualTranslation(text,context) {
  text=text.trim(); context=(context || '').trim();
  if (!text) throw new Error('没有需要翻译的文字。');
  const index=phraseIndex(context,text);
  let full='';
  if (context && index>=0 && context.toLowerCase()!==text.toLowerCase()) {
    full=cleanTranslation((await lookupTranslation(context)).responseData?.translatedText);
    const masked=context.slice(0,index)+'[X]'+context.slice(index+text.length);
    const maskedTranslation=cleanTranslation((await lookupTranslation(masked)).responseData?.translatedText);
    const extracted=extractMasked(full,maskedTranslation);
    if (extracted) return extracted;
  }
  const termData=await lookupTranslation(text);
  const candidates=[...(termData.matches || [])]
    .filter(match=>match.segment?.trim().toLowerCase()===text.toLowerCase())
    .sort((a,b)=>((b.match||0)*100+Number(b.quality||0)*0.1)-((a.match||0)*100+Number(a.quality||0)*0.1));
  const preferred=[...new Set([...candidates.map(x=>cleanTranslation(x.translation)),cleanTranslation(termData.responseData?.translatedText)])]
    .filter(x=>chinese(x)&&x.length<=30);
  return (full && preferred.find(candidate=>full.includes(candidate))) || preferred[0] || full;
}

async function simplifyTranslation(translation) {
  try {
    const response=await fetch('http://127.0.0.1:8765/simplify',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({texts:[translation]})
    });
    if (response.ok) {
      const data=await response.json();
      return data.texts?.[0] || translation;
    }
  } catch {}
  return translation;
}

async function lookupPartOfSpeech(text,context) {
  const fallback=/\s/.test(text.trim()) ? 'phr.' : '';
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),3000);
  try {
    const response=await fetch('http://127.0.0.1:8765/pos',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text,context}),signal:controller.signal
    });
    if (!response.ok) return fallback;
    const data=await response.json();
    return typeof data.pos==='string' ? data.pos : fallback;
  } catch { return fallback; }
  finally { clearTimeout(timeout); }
}

async function updateSavedTranslation(key,id,translation,state,pos='',provider='mymemory',sourceText='') {
  if (!key || !id) return;
  const data=await chrome.storage.local.get(key);
  const entries=data[key] || [];
  const index=entries.findIndex(entry=>typeof entry==='object'&&entry.id===id);
  if (index<0) return;
  if (entries[index].manualTranslation || (sourceText && entries[index].text!==sourceText)) return;
  entries[index]={...entries[index],translation,pos,provider,translationState:state};
  await chrome.storage.local.set({[key]:entries});
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'OPEN_BOOK') {
    chrome.tabs.create({url:chrome.runtime.getURL('book.html')})
      .then(()=>sendResponse({ok:true}))
      .catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message?.type === 'TAG_SELECTION') {
    lookupPartOfSpeech(String(message.text||''),String(message.context||''))
      .then(async pos=>{
        if (pos) {
          const data=await chrome.storage.local.get(message.episodeKey);
          const entries=data[message.episodeKey]||[];
          const index=entries.findIndex(entry=>typeof entry==='object'&&entry.id===message.entryId);
          if (index>=0 && !entries[index].manualTranslation && entries[index].text===message.text) {
            entries[index]={...entries[index],pos};
            await chrome.storage.local.set({[message.episodeKey]:entries});
          }
        }
        sendResponse({ok:true,pos});
      }).catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message?.type === 'TRANSLATE_SELECTION') {
    const text=String(message.text||''),context=String(message.context||'');
    Promise.all([contextualTranslation(text,context),lookupPartOfSpeech(text,context)])
      .then(async ([rawTranslation,pos])=>{
        if (!chinese(rawTranslation)) throw new Error('翻译服务没有返回中文释义。');
        const translation=await simplifyTranslation(rawTranslation);
        await updateSavedTranslation(message.episodeKey,message.entryId,translation,'done',pos,'mymemory',text);
        sendResponse({ok:true,translation,pos});
      })
      .catch(async error=>{
        try {
          const data=await chrome.storage.local.get(message.episodeKey);
          const entries=data[message.episodeKey]||[];
          const index=entries.findIndex(entry=>typeof entry==='object'&&entry.id===message.entryId);
          if (index>=0 && !entries[index].manualTranslation && entries[index].text===text) {
            entries[index]={...entries[index],translationState:'error'};
            await chrome.storage.local.set({[message.episodeKey]:entries});
          }
        } catch {}
        sendResponse({ok:false,error:error.message});
      });
    return true;
  }
  if (message?.type !== 'SCAN_SUBTITLE') return;
  (async () => {
    if (!sender.tab?.active) throw new Error('请切回正在播放的视频标签页。');
    if (!videoPage(sender.tab.url, sender.tab.title)) throw new Error('请打开支持的视频播放页。');
    const shot = await chrome.tabs.captureVisibleTab(sender.tab.windowId, {format:'png'});
    const image = await cropScreenshot(shot, message.rect);
    const response = await fetch('http://127.0.0.1:8765/ocr', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({image})
    });
    if (!response.ok) throw new Error(`识别服务返回 ${response.status}`);
    const data = await response.json();
    const candidates = (data.lines || [])
      .filter(x => /[A-Za-z]{2}/.test(x))
      .sort((a,b) => b.replace(/[^A-Za-z]/g,'').length - a.replace(/[^A-Za-z]/g,'').length);
    if (!candidates.length) throw new Error('这帧没有识别出英文，请换一帧字幕清晰的画面。');
    return candidates[0].replace(/\s+/g,' ').trim();
  })().then(line => sendResponse({ok:true,line}))
    .catch(error => sendResponse({ok:false,error:error.message.includes('Failed to fetch')
      ? '请先启动 Mac 识别助手。' : error.message}));
  return true;
});
