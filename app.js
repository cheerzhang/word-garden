const $=s=>document.querySelector(s),DAY=86400000,KEY='woord-b2-v1';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
let state={words:SEED.map(w=>({...w})),progress:{},days:{},goal:10,reviewRounds:null};
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Array.isArray(saved.words)&&saved.progress&&saved.days)state={...state,...saved}}catch{}
const wordKey=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('nl');
function mergeSeed(){const ids=new Map(state.words.map(w=>[w.id,w])),keys=new Set(state.words.map(w=>wordKey(w.word)));for(const w of SEED){const old=ids.get(w.id);if(old&&wordKey(old.word)===wordKey(w.word)){Object.assign(old,w);continue}if(!old&&!keys.has(wordKey(w.word))){state.words.push({...w});keys.add(wordKey(w.word));ids.set(w.id,w)}}}
mergeSeed();
function normalizeRoundState(){
 const raw=state.reviewRounds&&typeof state.reviewRounds==='object'?state.reviewRounds:{};
 const history=Array.isArray(raw.history)?raw.history.filter(x=>x&&Number.isInteger(x.number)&&Number.isInteger(x.total)&&x.total>=0&&Number.isInteger(x.notRemembered)):[];
 let active=raw.active;
 if(active&&Array.isArray(active.order)&&Number.isInteger(active.number)&&active.number>0){
  const unique=[],seen=new Set();for(const id of active.order){if(typeof id==='string'&&!seen.has(id)){unique.push(id);seen.add(id)}}
  const cursor=Math.max(0,Math.min(unique.length,Number.isInteger(active.cursor)?active.cursor:0));
  const results=Array.isArray(active.results)?active.results.slice(0,cursor).filter(r=>r===0||r===1||r===2):[];
  active={number:active.number,scope:active.scope==='new'?'new':'all',order:unique,cursor:results.length,results,startedAt:Number.isFinite(active.startedAt)?active.startedAt:Date.now()};
 }else active=null;
 const latest=history.length?history[history.length-1].number:0;
 state.reviewRounds={version:1,nextNumber:Math.max(Number.isInteger(raw.nextNumber)?raw.nextNumber:1,latest+1,active?active.number+((active.cursor>=active.order.length)?1:0):1),active,history};
}
normalizeRoundState();
let current=null,revealed=false,installEvent=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',4500)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast('保存失败，可能存储空间不足。请先导出备份。');return false}}
function daily(){return state.days[today()]||{reviews:0,new:0}}
function poolFor(scope){return scope==='new'?state.words.filter(w=>!state.progress[w.id]):state.words.slice()}
function shuffle(items){const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function scopeName(scope){return scope==='new'?'所有生词':'全部词库'}
function summaryCounts(round){if(Array.isArray(round.results)){const remembered=round.results.filter(x=>x===2).length,fuzzy=round.results.filter(x=>x===1).length,forgot=round.results.filter(x=>x===0).length,total=round.results.length;return {remembered,fuzzy,forgot,total,notRemembered:fuzzy+forgot,percent:total?Math.round((fuzzy+forgot)*100/total):0}}return {remembered:round.remembered||0,fuzzy:round.fuzzy||0,forgot:round.forgot||0,total:round.total||0,notRemembered:round.notRemembered||0,percent:round.percent||0}}
function summaryHtml(round){const x=summaryCounts(round);return '<div class="round-result"><div class="round-result-title">第 '+round.number+' 轮结束 · '+esc(scopeName(round.scope))+'</div><div class="round-result-main">未完全记住 <strong>'+x.notRemembered+' / '+x.total+'</strong><strong class="round-percent">'+x.percent+'%</strong></div><div class="round-result-detail">记住 '+x.remembered+' · 模糊 '+x.fuzzy+' · 忘记 '+x.forgot+'</div><div class="round-result-date">'+(round.completedAt?esc(new Date(round.completedAt).toLocaleString('zh-CN')):'')+'</div></div>'}
function stats(){const d=daily(),learned=state.words.filter(w=>state.progress[w.id]).length,active=state.reviewRounds.active;$('#stats').innerHTML='<div class="stat"><b>'+d.reviews+'</b><span>今日复习次数</span></div><div class="stat"><b>'+state.reviewRounds.history.length+'</b><span>已完成轮次</span></div><div class="stat"><b>'+learned+'<small style="font-size:14px;color:#8791a5"> / '+state.words.length+'</small></b><span>已学词条</span></div>';$('#queueInfo').textContent=active?'第 '+active.number+' 轮 · '+(active.cursor)+' / '+active.order.length:'选择范围并开始新一轮'}
function roundHistoryHtml(){const items=state.reviewRounds.history.slice(-6,-1).reverse();return items.length?'<div class="round-history"><h3>最近轮次</h3>'+items.map(x=>summaryHtml(x)).join('')+'</div>':''}
function render(){
 stats();current=null;revealed=false;
 const active=state.reviewRounds.active,last=state.reviewRounds.history[state.reviewRounds.history.length-1];
 if(active){
  if(active.cursor>=active.order.length){completeRound();return render()}
  const remaining=active.order.length-active.cursor;
  $('#roundPanel').innerHTML='<div class="round-status"><div><strong>第 '+active.number+' 轮 · '+esc(scopeName(active.scope))+'</strong><span>已完成 '+active.cursor+' / '+active.order.length+' · 本轮剩余 '+remaining+'</span></div><div class="progress-track"><div class="progress-fill" style="width:'+Math.round(active.cursor*100/active.order.length)+'%"></div></div></div><p class="round-note">本轮顺序和进度已保存；中途关闭后会从当前词继续。</p>';
  current=state.words.find(w=>w.id===active.order[active.cursor]);
  if(!current){$('#card').innerHTML='<div><span class="badge">轮次数据</span><p>当前词条暂时无法从本地词库读取。轮次进度已保留。</p></div>';$('#actions').innerHTML='<button id="exportRound">导出备份</button>';$('#exportRound').onclick=exportBackup;return}
  $('#card').innerHTML='<div><span class="badge">第 '+active.number+' 轮 · '+(active.cursor+1)+' / '+active.order.length+'</span><div class="word" lang="nl">'+esc(current.word)+'</div><button class="sound" id="sound" aria-label="播放荷兰语发音">♫ 听发音</button><div id="answer" hidden><div class="meaning">'+esc(current.meaning)+'</div><p class="example" lang="nl">'+esc(current.example||'')+'</p></div><p id="conceal" class="conceal">在心里想一想它的意思</p></div>';
  $('#sound').onclick=()=>speak(current.word);$('#actions').innerHTML='<button class="primary" id="reveal">揭晓释义</button>';$('#reveal').onclick=reveal;return
 }
 let latest=last?summaryHtml(last):'';
 const allCount=poolFor('all').length,newCount=poolFor('new').length;
 $('#roundPanel').innerHTML=(latest||'')+'<div class="round-start"><div class="round-start-title">'+(state.reviewRounds.nextNumber===1?'选择复习范围':'开始第 '+state.reviewRounds.nextNumber+' 轮')+'</div><p class="round-note">每轮随机、不重复地复习所选范围内的全部词条。新加入的词从下一轮纳入。</p><div class="round-choices"><button id="startNew" '+(newCount===0?'disabled':'')+'>复习生词（'+newCount+'）</button><button class="primary" id="startAll">全部复习（'+allCount+'）</button></div></div>'+roundHistoryHtml();
 $('#card').innerHTML='<div><span class="badge">随机 · 不重复</span><h2 class="round-paused-title">准备好就开始</h2><p>选择复习生词或全部词库；本轮会一直进行到所选范围全部复习一次。</p></div>';$('#actions').innerHTML='';
 $('#startNew').onclick=()=>startRound('new');$('#startAll').onclick=()=>startRound('all')
}
function reveal(){if(!current)return;revealed=true;$('#answer').hidden=false;$('#conceal').hidden=true;$('#actions').innerHTML='<button data-rate="0">忘记了 · 1 分钟</button><button data-rate="1">有点模糊 · 10 分钟</button><button data-rate="2" class="primary">记住了</button>';document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>rate(Number(b.dataset.rate)))}
function completeRound(){const active=state.reviewRounds.active;if(!active)return;const old=JSON.stringify(state),counts=summaryCounts(active);const finished={number:active.number,scope:active.scope,total:counts.total,remembered:counts.remembered,fuzzy:counts.fuzzy,forgot:counts.forgot,notRemembered:counts.notRemembered,percent:counts.percent,startedAt:active.startedAt,completedAt:Date.now()};state.reviewRounds.history.push(finished);state.reviewRounds.nextNumber=Math.max(state.reviewRounds.nextNumber,active.number+1);state.reviewRounds.active=null;if(!save()){state=JSON.parse(old);return false}toast('第 '+finished.number+' 轮结束：未完全记住 '+finished.notRemembered+' / '+finished.total+'（'+finished.percent+'%）');return true}
function startRound(scope){const pool=poolFor(scope);if(!pool.length){toast(scope==='new'?'目前没有未学习的生词。':'词库为空。');return}const old=JSON.stringify(state),order=shuffle(pool.map(w=>w.id));state.reviewRounds.active={number:state.reviewRounds.nextNumber,scope,order,cursor:0,results:[],startedAt:Date.now()};if(!save()){state=JSON.parse(old);return}render()}
function rate(r){if(!current||!revealed)return;const old=JSON.stringify(state),active=state.reviewRounds.active,previous=state.progress[current.id],d=daily();const interval=r===2?Math.min(180,previous&&previous.interval?Math.max(1,previous.interval*2.2):1):0;state.progress[current.id]={due:Date.now()+(r===0?60000:r===1?600000:interval*DAY),interval};state.days[today()]={reviews:d.reviews+1,new:d.new+(previous?0:1)};active.results.push(r);active.cursor++;if(active.cursor>=active.order.length){if(!completeRound()){state=JSON.parse(old);return}}else if(!save()){state=JSON.parse(old);return}render()}
function speak(s){if(!('speechSynthesis' in window)){toast('此浏览器不支持发音。');return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.lang='nl-NL';u.rate=.85;const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('nl'));if(voice)u.voice=voice;u.onerror=()=>toast('未能播放，请检查设备的荷兰语语音设置。');speechSynthesis.speak(u)}
function list(){const term=$('#search').value.toLowerCase();const words=state.words.filter(w=>(w.word+' '+w.meaning).toLowerCase().includes(term));$('#wordlist').innerHTML=words.map(w=>'<div class="row"><div><strong lang="nl">'+esc(w.word)+'</strong><span class="meaningSmall">'+esc(w.meaning)+'</span></div><span>'+(state.progress[w.id]?'已学':'未学')+'</span></div>').join('')||'<p>没有匹配的单词。</p>'}
function exportBackup(){const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='woord-b2-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-view]').forEach(x=>{x.classList.toggle('active',x===b);$('#'+x.dataset.view).hidden=x!==b});if(b.dataset.view==='list')list();if(b.dataset.view==='learn')render()});
$('#search').oninput=list;
$('#export').onclick=exportBackup;
$('#import').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5e6)throw Error('文件请小于 5 MB');const data=JSON.parse(await file.text()),words=Array.isArray(data)?data:data.words;if(!Array.isArray(words)||!words.length||words.length>10000||!words.every(w=>typeof w.word==='string'&&w.word.trim()&&typeof w.meaning==='string'&&w.meaning.trim()&&(w.example===undefined||typeof w.example==='string')))throw Error('请检查 JSON 格式：需要 word、meaning，可选 example');const old=JSON.stringify(state);if(Array.isArray(data)){let added=0;for(const w of words){if(state.words.some(x=>wordKey(x.word)===wordKey(w.word)))continue;state.words.push({id:'custom-'+(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(16).slice(2)),word:w.word.trim(),meaning:w.meaning.trim(),example:w.example||''});added++}if(!save()){state=JSON.parse(old);return}toast('已导入 '+added+' 个新词')}else{if(!data.progress||!data.days||!words.every(w=>typeof w.id==='string')||new Set(words.map(w=>w.id)).size!==words.length||!Object.values(data.progress).every(p=>p&&Number.isFinite(p.due)&&Number.isFinite(p.interval)&&p.interval>=0)||!Object.values(data.days).every(d=>d&&Number.isInteger(d.reviews)&&d.reviews>=0&&Number.isInteger(d.new)&&d.new>=0))throw Error('备份格式无效');if(!confirm('恢复备份会替换当前词库及学习记录。建议先导出当前备份。继续吗？'))return;state={words,progress:data.progress,days:data.days,goal:Number.isInteger(data.goal)?data.goal:10,reviewRounds:data.reviewRounds||null};normalizeRoundState();mergeSeed();if(!save()){state=JSON.parse(old);return}toast('备份已恢复')}render();list()}catch(err){toast(err.message||'无法读取文件')}finally{e.target.value=''}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});$('#install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null}else toast('iPhone：Safari 分享 → 添加到主屏幕。Android：Chrome 菜单 → 安装应用。')};
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('离线准备失败，请联网后重新打开。'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!revealed&&!$('#learn').hidden)render()});
render();
