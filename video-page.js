function cleanVideoTitle(rawTitle,site='') {
  const suffix={youtube:/\s+- YouTube\s*$/i,bilibili:/_哔哩哔哩.*$/,tencent:/[_\s-]+腾讯视频.*$/,iqiyi:/[_\s-]+爱奇艺.*$/,mgtv:/[_\s-]+芒果TV.*$/i,youku:/[_\s-]+优酷.*$/}[site];
  return String(rawTitle||'').replace(suffix||/$^/,'')
    .replace(/[_|｜\-—－:：]\s*(?:电影|电视剧|短剧|综艺|动漫|纪录片)(?:_|$).*$/,'')
    .replace(/[_|｜\-—－:：]\s*(?:高清|超清|正版|免费|免费观看|完整版|在线观看|在线播放).*$/,'')
    .trim();
}

function videoPage(rawUrl, rawTitle = '') {
  let url;
  try { url = new URL(rawUrl); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const host=url.hostname, path=url.pathname;
  let site,id;
  if ((host==='www.youtube.com'||host==='youtube.com') && path==='/watch' && url.searchParams.get('v')) {
    site='youtube'; id=url.searchParams.get('v');
  } else if (host==='www.bilibili.com' && /^\/video\/BV[\w]+\/?$/.test(path)) {
    site='bilibili'; id=path.match(/BV[\w]+/)[0];
  } else if (host==='v.qq.com' && /^\/x\/(?:cover|page)\/[\w/-]+\.html$/.test(path)) {
    site='tencent'; id=path.slice(1).replaceAll('/','-');
  } else if (host==='www.iqiyi.com' && /^\/v_[\w]+\.html$/.test(path)) {
    site='iqiyi'; id=path.slice(1,-5);
  } else if (host==='www.mgtv.com' && /^\/(?:b|h)\/\d+\/\d+(?:\.html)?\/?$/.test(path)) {
    site='mgtv'; id=path.slice(1).replaceAll('/','-').replace(/\.html\/?$/,'');
  } else if (host==='v.youku.com' && /^\/v_show\/id_[\w%=+-]+\.html$/.test(path)) {
    site='youku'; id=path.slice(1,-5);
  } else return null;

  const title = cleanVideoTitle(rawTitle,site);
  const chinese = title.match(/^(.*?)第\s*([一二三四五六七八九十\d]+)\s*季\s*[eE第]?\s*(\d+)\s*(?:集|[\-－—].*)?$/);
  if (chinese) {
    const numbers = {一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
    const season = numbers[chinese[2]] || Number(chinese[2]);
    return {key:`${chinese[1].trim()}-S${season}E${Number(chinese[3])}`,label:`${chinese[1].trim()} · S${season}E${Number(chinese[3])}`};
  }
  const english = title.match(/^(.*?)\s+[Ss](\d{1,2})[Ee](\d{1,3})(?=\b|[\s-])/);
  if (english) return {key:`${english[1].trim()}-S${Number(english[2])}E${Number(english[3])}`,label:`${english[1].trim()} · S${Number(english[2])}E${Number(english[3])}`};
  const numbered=title.match(/^(.*?)\s*第\s*(\d{1,3})\s*集(?=$|[\s_\-－—:：])/);
  if (numbered?.[1].trim()) return {key:`${numbered[1].trim()}-E${Number(numbered[2])}`,label:`${numbered[1].trim()} · 第${Number(numbered[2])}集`};

  const name={youtube:'YouTube',bilibili:'Bilibili',tencent:'腾讯视频',iqiyi:'爱奇艺',mgtv:'芒果 TV',youku:'优酷'}[site];
  return {key:`${site}-${id}`,label:title || `${name} ${id}`};
}
