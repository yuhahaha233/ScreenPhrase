const episodes = document.getElementById('episodes');
const summary = document.getElementById('summary');
const collator = new Intl.Collator('zh-CN', {numeric:true});
const platformNames={bilibili:'Bilibili',youtube:'YouTube',tencent:'腾讯视频',iqiyi:'爱奇艺',mgtv:'芒果 TV',youku:'优酷'};
let editingEntry=false;

episodes.addEventListener('click',event=>{
  const button=event.target.closest('button[data-column]');
  if (!button) return;
  const hidden=document.body.classList.toggle(button.dataset.column);
  for (const control of episodes.querySelectorAll(`button[data-column="${button.dataset.column}"]`)) {
    control.textContent=hidden ? '显示' : '隐藏';
    control.setAttribute('aria-label',`${control.textContent}${control.dataset.label}`);
    control.setAttribute('aria-pressed',String(hidden));
  }
});

function asEntry(value) {
  return typeof value === 'string' ? {text:value,translation:'',context:'',pos:'',provider:'',manualTranslation:false} : {id:value.id,text:value.text||'',translation:value.translation||'',context:value.context||'',pos:value.pos||'',provider:value.provider||'',manualTranslation:!!value.manualTranslation,translationState:value.translationState||''};
}

function labelFor(key,entries=[]) {
  const match = key.match(/^(.*)-(?:S(\d+))?E(\d+)$/);
  if (match) return `${match[1]} · ${match[2] ? `S${match[2]}E${match[3]}` : `第${match[3]}集`}`;
  const savedLabel=entries.find(entry=>typeof entry==='object'&&entry.episodeLabel)?.episodeLabel;
  const site=key.split('-')[0];
  return savedLabel ? cleanVideoTitle(savedLabel,site) : (platformNames[site] ? `${platformNames[site]} · ${key.slice(site.length+1)}` : key);
}

async function collections() {
  const data = await chrome.storage.local.get(null);
  return Object.entries(data)
    .filter(([,value]) => Array.isArray(value) && value.length)
    .sort(([a,first],[b,second]) => collator.compare(labelFor(a,first),labelFor(b,second)));
}

function editEntry(row,key,entry,field) {
  if (editingEntry) return;
  editingEntry=true;
  const english=field==='text';
  const input=document.createElement('input'); input.className=english ? 'englishEdit' : 'translationEdit'; input.type='text';
  input.value=entry[field]; input.placeholder=english ? '输入英文' : '输入中文释义';
  input.setAttribute('aria-label',english ? `修改 ${entry.text} 的英文` : `修改 ${entry.text} 的中文释义`);
  row.querySelector(english ? '.english' : '.translation').replaceWith(input);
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
    if (retranslate) chrome.runtime.sendMessage(retranslate).catch(async()=>{
      const next=(await chrome.storage.local.get(key))[key]||[];
      const index=next.findIndex(raw=>typeof raw==='object'&&raw.id===retranslate.entryId);
      if (index>=0 && next[index].text===retranslate.text && next[index].translationState==='pending') {
        next[index]={...next[index],translationState:'error'};
        await chrome.storage.local.set({[key]:next});
      }
    });
  }
  input.addEventListener('blur',()=>finish(true));
  input.addEventListener('keydown',event=>{
    if (event.key==='Enter') {event.preventDefault();finish(true);}
    if (event.key==='Escape') {event.preventDefault();finish(false);}
  });
}

async function render() {
  if (editingEntry) return;
  const groups = await collections();
  const firstRender=!episodes.querySelector('details.series');
  const openSeries=new Set([...episodes.querySelectorAll('details.series[open]')].map(node=>node.dataset.series));
  const openEpisodes=new Set([...episodes.querySelectorAll('details.episode[open]')].map(node=>node.dataset.key));
  episodes.replaceChildren();
  const total = groups.reduce((count,[,entries]) => count + entries.length,0);
  summary.textContent = `${groups.length} 集/视频 · ${total} 条${backfillMessage ? ' · '+backfillMessage : ''}`;
  if (!groups.length) {
    const empty = document.createElement('div'); empty.className='empty';
    empty.textContent='还没有收录内容。打开支持的视频播放页，点击浮标开始。';
    episodes.append(empty); return;
  }
  const folders=new Map();
  for (const [key,entries] of groups) {
    const match=key.match(/^(.*)-(?:S(\d+))?E(\d+)$/);
    const series=match ? match[1] : `${platformNames[key.split('-')[0]]||'其他'} 视频`;
    const label=match ? (match[2] ? `S${Number(match[2])}E${Number(match[3])}` : `第${Number(match[3])}集`) : labelFor(key,entries);
    if (!folders.has(series)) folders.set(series,[]);
    folders.get(series).push({key,entries,label});
  }
  for (const [series,list] of [...folders].sort(([a],[b])=>collator.compare(a,b))) {
    const folder=document.createElement('details'); folder.className='series'; folder.dataset.series=series;
    folder.open=firstRender || openSeries.has(series);
    const folderTitle=document.createElement('summary'); folderTitle.textContent=`${series} · ${list.length}`;
    folder.append(folderTitle);
    for (const {key,entries,label} of list.sort((a,b)=>collator.compare(a.label,b.label))) {
      const section = document.createElement('details'); section.className='episode'; section.dataset.key=key;
      section.open=openEpisodes.has(key);
      const heading = document.createElement('summary'); heading.textContent=`${label} · ${entries.length} 条`;
      const columns = document.createElement('div'); columns.className='columns';
      for (const [label,className] of [['英文','hideEnglish'],['中文翻译','hideChinese']]) {
        const cell=document.createElement('div'); cell.className='columnHeading';
        const name=document.createElement('span'); name.textContent=label;
        const toggle=document.createElement('button'); toggle.type='button'; toggle.className='columnToggle';
        toggle.dataset.column=className; toggle.dataset.label=label;
        const hidden=document.body.classList.contains(className);
        toggle.textContent=hidden ? '显示' : '隐藏';
        toggle.setAttribute('aria-label',`${toggle.textContent}${label}`);
        toggle.setAttribute('aria-pressed',String(hidden));
        cell.append(name,toggle); columns.append(cell);
      }
      columns.append(document.createElement('span'));
      section.append(heading,columns);
      for (const [index,raw] of entries.entries()) {
        const entry=asEntry(raw);
        const row=document.createElement('div'); row.className='entry';
        const english=document.createElement('button'); english.className='english'; english.title='点击修改英文'; english.textContent=entry.text;
        english.addEventListener('click',()=>editEntry(row,key,entry,'text'));
        const translation=document.createElement('button'); translation.className='translation'; translation.title='点击修改中文释义'; translation.textContent=entry.translation ? `${entry.pos && !/^phr\.?$/i.test(entry.pos) ? entry.pos+' ' : ''}${entry.translation}` : (entry.translationState==='pending' ? '翻译中…' : entry.translationState==='error' ? '翻译失败' : '待翻译');
        translation.addEventListener('click',()=>editEntry(row,key,entry,'translation'));
        const remove=document.createElement('button'); remove.className='delete'; remove.textContent='删除';
        remove.addEventListener('click',async()=>{
          const data=await chrome.storage.local.get(key);
          const next=data[key] || []; next.splice(index,1);
          await chrome.storage.local.set({[key]:next}); render();
        });
        row.append(english,translation,remove); section.append(row);
      }
      folder.append(section);
    }
    episodes.append(folder);
  }
}

function csvCell(value) {
  let text=String(value);
  if (/^\s*[=+@-]/.test(text)) text=`'${text}`;
  return `"${text.replace(/"/g,'""')}"`;
}

document.getElementById('export').addEventListener('click',async()=>{
  const rows=[['英文','中文翻译']];
  for (const [,entries] of await collections()) {
    for (const raw of entries) {
      const entry=asEntry(raw);
      rows.push([entry.text,entry.translation ? `${entry.pos && !/^phr\.?$/i.test(entry.pos) ? entry.pos+' ' : ''}${entry.translation}` : '']);
    }
  }
  const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download='ScreenPhrase-字幕生词本.csv'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local') render();});
let backfillActive=false;
let backfillMessage='';
async function backfill() {
  if (backfillActive) return;
  backfillActive=true;
  backfillMessage='正在补译未翻译的词条';
  await render();
  try {
    const groups=await collections();
    for (const [key,initialEntries] of groups) {
      for (const initial of initialEntries) {
        const initialEntry=asEntry(initial);
        if (!initialEntry.text || initialEntry.manualTranslation || (initialEntry.translation && initialEntry.pos)) continue;
        const data=await chrome.storage.local.get(key);
        const entries=data[key]||[];
        const index=entries.findIndex(raw=>initialEntry.id
          ? asEntry(raw).id===initialEntry.id
          : asEntry(raw).text===initialEntry.text);
        if (index<0) continue;
        const entry=asEntry(entries[index]);
        if (entry.manualTranslation) continue;
        if (!entry.id) {
          entry.id=crypto.randomUUID();
          entries[index]={...entry,translationState:entry.translation ? 'done' : 'pending'};
          await chrome.storage.local.set({[key]:entries});
        }
        try {
          if (!entry.translation) {
            const result=await chrome.runtime.sendMessage({type:'TRANSLATE_SELECTION',text:entry.text,context:entry.context||'',episodeKey:key,entryId:entry.id});
            if (!result?.ok) {backfillMessage=result?.error||'翻译失败';return;}
          } else if (!entry.pos) {
            await chrome.runtime.sendMessage({type:'TAG_SELECTION',text:entry.text,context:entry.context||'',episodeKey:key,entryId:entry.id});
          }
        } catch(error) {backfillMessage=error.message||'翻译失败';return;}
      }
    }
    backfillMessage='';
  } finally { backfillActive=false;render(); }
}
async function simplifyExisting() {
  for (const [key,entries] of await collections()) {
    const texts=entries.map(raw=>asEntry(raw).translation);
    if (!texts.some(Boolean)) continue;
    let response;
    try {
      response=await fetch('http://127.0.0.1:8765/simplify',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texts})
      });
    } catch { return; }
    if (!response.ok) return;
    const result=await response.json();
    if (!Array.isArray(result.texts) || result.texts.length!==entries.length) return;
    const latest=(await chrome.storage.local.get(key))[key]||[];
    let changed=false;
    for (let index=0;index<latest.length;index++) {
      const raw=latest[index];
      if (index>=entries.length || typeof raw!=='object' || raw.manualTranslation || asEntry(raw).text!==asEntry(entries[index]).text || raw.translation!==texts[index] || raw.translation===result.texts[index]) continue;
      latest[index]={...raw,translation:result.texts[index]};
      changed=true;
    }
    if (changed) await chrome.storage.local.set({[key]:latest});
  }
}
render().then(async()=>{await simplifyExisting();await backfill();});
