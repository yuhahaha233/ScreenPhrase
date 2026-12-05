const $ = (id) => document.getElementById(id);
let episodeKey = '';
let episodeLabel = '';

function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

async function getSaved() {
  const data = await chrome.storage.local.get(episodeKey);
  return data[episodeKey] || [];
}

function asEntry(value) {
  return typeof value === 'string' ? {text:value,translation:'',context:'',pos:''} : {text:value.text||'',translation:value.translation||'',context:value.context||'',pos:value.pos||'',translationState:value.translationState||''};
}

async function render() {
  const items = await getSaved();
  $('count').textContent = items.length;
  $('items').replaceChildren();
  for (const [index, item] of items.entries()) {
    const li = document.createElement('li');
    const text = document.createElement('span');
    const entry = asEntry(item);
    text.textContent = `${entry.text} · ${entry.translation ? `${entry.pos && !/^phr\.?$/i.test(entry.pos) ? entry.pos+' ' : ''}${entry.translation}` : (entry.translationState==='pending' ? '翻译中…' : entry.translationState==='error' ? '翻译失败' : '待翻译')}`;
    const remove = document.createElement('button');
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      const next = await getSaved();
      next.splice(index, 1);
      await chrome.storage.local.set({[episodeKey]: next});
      render();
    });
    li.append(text, remove);
    $('items').append(li);
  }
}

async function getVideoRect(tabId) {
  const [result] = await chrome.scripting.executeScript({
    target: {tabId},
    func: () => {
      const visible = element => {
        const r = element.getBoundingClientRect();
        return r.width > 300 && r.height > 150 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      };
      const player = location.hostname === 'v.qq.com' ? document.querySelector('#player-component') : null;
      const video = (player && visible(player) ? player : null) || [...document.querySelectorAll('video')].find(visible);
      if (!video) return null;
      const r = video.getBoundingClientRect();
      return {x:r.left, y:r.top, width:r.width, height:r.height,
        viewportWidth:innerWidth, viewportHeight:innerHeight};
    }
  });
  return result.result;
}

async function cropScreenshot(dataUrl, rect) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const sx = bitmap.width / rect.viewportWidth;
  const sy = bitmap.height / rect.viewportHeight;
  // The sample's English subtitles sit in the lower quarter of the video.
  const x = Math.max(0, Math.floor(rect.x * sx));
  const y = Math.max(0, Math.floor((rect.y + rect.height * .72) * sy));
  const w = Math.min(bitmap.width - x, Math.ceil(rect.width * sx));
  const h = Math.min(bitmap.height - y, Math.ceil(rect.height * .28 * sy));
  if (w <= 0 || h <= 0) throw new Error('请让视频画面显示在当前窗口中。');
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png').split(',')[1];
}

async function scan() {
  $('scan').disabled = true;
  status('正在识别…');
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!videoPage(tab?.url,tab?.title)) throw new Error('请先打开支持的视频播放页。');
    const rect = await getVideoRect(tab.id);
    if (!rect) throw new Error('没有找到视频画面，请等待视频加载。');
    const shot = await chrome.tabs.captureVisibleTab(tab.windowId, {format:'png'});
    const image = await cropScreenshot(shot, rect);
    const response = await fetch('http://127.0.0.1:8765/ocr', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({image})
    });
    if (!response.ok) throw new Error(`识别服务返回 ${response.status}`);
    const data = await response.json();
    const line = (data.lines || []).filter(x => /[A-Za-z]{2}/.test(x)).join(' ').replace(/\s+/g,' ').trim();
    if (!line) throw new Error('这帧没有识别出英文。可换一帧字幕清晰的画面重试。');
    $('line').value = line;
    $('result').hidden = false;
    status('识别完成。可修改文字后加入本集。');
  } catch (error) {
    status(error.message.includes('Failed to fetch') ? '请先启动 Mac 识别助手（见 README）。' : error.message, true);
  } finally {
    $('scan').disabled = false;
  }
}

async function init() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  const episode = videoPage(tab?.url,tab?.title);
  if (!episode) {
    $('episode').textContent='请打开支持的视频播放页';
    $('scan').disabled=true;
    return;
  }
  episodeKey = episode.key;
  episodeLabel = episode.label;
  $('episode').textContent = episode.label;
  await render();
}

$('scan').addEventListener('click', scan);
$('open-book').addEventListener('click', () => chrome.tabs.create({url:chrome.runtime.getURL('book.html')}));
$('save').addEventListener('click', async () => {
  const line = $('line').value.replace(/\s+/g,' ').trim();
  if (!line) return;
  const items = await getSaved();
  const duplicate=items.findIndex(x => asEntry(x).text.toLowerCase() === line.toLowerCase());
  if (duplicate>=0 && asEntry(items[duplicate]).translation) {
    status('这句已经收录在本集。');
    return;
  }
  if (duplicate>=0 && asEntry(items[duplicate]).translationState==='pending') {status('这句正在翻译。');return;}
  const entry={id:crypto.randomUUID(),text:line,translation:'',context:line,episodeLabel,translationState:'pending'};
  if (duplicate>=0) items[duplicate]=entry; else items.unshift(entry);
  await chrome.storage.local.set({[episodeKey]:items});
  $('result').hidden = true;
  status('已加入本集，正在翻译…');
  render();
  try {
    const result=await chrome.runtime.sendMessage({type:'TRANSLATE_SELECTION',text:line,context:line,episodeKey,entryId:entry.id});
    if (!result?.ok) throw new Error(result?.error||'翻译失败');
    render();
    status('已加入本集并翻译。');
  } catch(error) {
    render();
    status(`已收录，但翻译失败：${error.message}`,true);
  }
});
init().catch(error => status(error.message, true));
