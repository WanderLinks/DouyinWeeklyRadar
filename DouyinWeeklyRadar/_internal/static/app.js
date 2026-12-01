const $=id=>document.getElementById(id);const esc=(s='')=>String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));const lines=id=>$(id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let submissionData=[],weeklyJobToken='',submissionJobToken='',weeklyPaused=false,submissionPaused=false;
$('weeklyTab').addEventListener('click',()=>switchModule('weekly'));$('submissionTab').addEventListener('click',()=>switchModule('submission'));$('login').addEventListener('click',()=>openLogin('douyin'));$('verify').addEventListener('click',()=>verifyLogin('douyin'));$('xhsLogin').addEventListener('click',()=>openLogin('xhs'));$('xhsVerify').addEventListener('click',()=>verifyLogin('xhs'));$('continue').addEventListener('click',showBatch);$('check').addEventListener('click',check);$('weeklyPause').addEventListener('click',()=>togglePause('weekly'));$('weeklyCancel').addEventListener('click',()=>cancelJob('weekly'));$('submissionCheck').addEventListener('click',checkSubmissions);$('submissionPause').addEventListener('click',()=>togglePause('submission'));$('submissionCancel').addEventListener('click',()=>cancelJob('submission'));$('shutdown').addEventListener('click',shutdownApp);
function switchModule(kind){for(const name of ['weekly','submission','device','goal','video']){$(name+'Module').hidden=name!==kind;$(name+'Tab').classList.toggle('active',name===kind)}if(kind==='device')loadFlow();if(kind==='goal')loadGoal();window.scrollTo({top:0,behavior:'smooth'})}function showBatch(){$('batchPanel').hidden=false;$('batchPanel').scrollIntoView({behavior:'smooth',block:'center'})}
async function shutdownApp(){if(!confirm('确定退出大疆社媒审核工具？'))return;try{await fetch('/api/shutdown',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});document.body.innerHTML='<main style="padding:80px;text-align:center"><h2>程序已退出</h2><p>可以关闭此页面。</p></main>'}catch(e){setStatus('退出失败：'+e.message,true)}}
async function openLogin(kind){const endpoint=kind==='xhs'?'/api/xhs-login':'/api/login',button=kind==='xhs'?'xhsLogin':'login';setLoginState(kind,'正在打开登录窗口…');$(button).disabled=true;try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),d=await r.json();if(!r.ok)throw new Error(d.error||'无法打开登录窗口');setLoginState(kind,'请在 Chrome 中完成登录，然后点击“验证登录”。')}catch(e){setLoginState(kind,e.message,true)}finally{$(button).disabled=false}}
async function verifyLogin(kind){const endpoint=kind==='xhs'?'/api/xhs-login-status':'/api/login-status',button=kind==='xhs'?'xhsVerify':'verify';setLoginState(kind,'正在验证登录状态…');$(button).disabled=true;try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),d=await r.json();if(!r.ok||!d.logged_in)throw new Error('尚未检测到登录，请在 Chrome 中完成登录后重试。');setLoginState(kind,'登录成功，状态已保存。',false,true);showBatch()}catch(e){setLoginState(kind,e.message,true)}finally{$(button).disabled=false}}
function progressToken(){return(globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g,'')}
function beginProgress(wrapId,fillId,labelId,token){const wrap=$(wrapId),fill=$(fillId),label=$(labelId);let stopped=false;wrap.hidden=false;fill.style.width='1%';fill.setAttribute('aria-valuenow','1');label.textContent='正在准备读取…';const poll=async()=>{if(stopped)return;try{const r=await fetch('/api/progress?token='+encodeURIComponent(token),{cache:'no-store'}),d=await r.json();const percent=Math.max(1,Math.min(100,Number(d.percent)||0));fill.style.width=percent+'%';fill.setAttribute('aria-valuenow',String(percent));label.textContent=d.message||`读取进度 ${percent}%`}catch(e){/* 下一轮自动重试 */}};poll();const timer=setInterval(poll,500);return(success,message,complete=true)=>{stopped=true;clearInterval(timer);if(success&&complete){fill.style.width='100%';fill.setAttribute('aria-valuenow','100')}label.textContent=message||(success?'读取完成':'读取中断')}}
function setJobControls(kind,running){const pause=$(kind==='weekly'?'weeklyPause':'submissionPause'),cancel=$(kind==='weekly'?'weeklyCancel':'submissionCancel'),wrap=$(kind==='weekly'?'weeklyControls':'submissionControls');wrap.hidden=!running;pause.disabled=!running;cancel.disabled=!running;if(kind==='weekly')weeklyPaused=false;else submissionPaused=false;pause.textContent='暂停'}
async function sendJobControl(kind,action){const token=kind==='weekly'?weeklyJobToken:submissionJobToken;if(!token)return;const r=await fetch('/api/progress-control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({progress_token:token,action})}),d=await r.json();if(!r.ok)throw new Error(d.error||'操作失败');return d}
async function togglePause(kind){const isPaused=kind==='weekly'?weeklyPaused:submissionPaused,button=$(kind==='weekly'?'weeklyPause':'submissionPause'),label=$(kind==='weekly'?'weeklyProgressLabel':'submissionProgressLabel');button.disabled=true;try{await sendJobControl(kind,isPaused?'resume':'pause');if(kind==='weekly')weeklyPaused=!isPaused;else submissionPaused=!isPaused;button.textContent=isPaused?'暂停':'继续';label.textContent=isPaused?'正在继续读取…':'将在当前链接读取结束后暂停…'}catch(e){label.textContent=e.message||String(e)}finally{button.disabled=false}}
async function cancelJob(kind){const cancel=$(kind==='weekly'?'weeklyCancel':'submissionCancel'),pause=$(kind==='weekly'?'weeklyPause':'submissionPause'),label=$(kind==='weekly'?'weeklyProgressLabel':'submissionProgressLabel');cancel.disabled=true;pause.disabled=true;try{await sendJobControl(kind,'cancel');label.textContent='正在取消，将保留已完成的结果…'}catch(e){label.textContent=e.message||String(e);cancel.disabled=false;pause.disabled=false}}
async function check(){if(operationBusy)return;const thresholds=readThresholds();if(!thresholds)return;const urls=lines('urls');if(!urls.length){setStatus('请至少输入一个抖音或小红书主页链接。',true);return}if(urls.length>50){setStatus('单次最多检测 50 个主页链接。',true);return}const progress_token=progressToken(),finishProgress=beginProgress('weeklyProgress','weeklyProgressFill','weeklyProgressLabel',progress_token);weeklyJobToken=progress_token;setJobControls('weekly',true);setOperationBusy(true);setStatus(`正在检测 ${urls.length} 个账号…`);try{const r=await fetch('/api/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({urls,cookie:$('cookie').value,progress_token,interaction_thresholds:thresholds})}),d=await r.json();if(!r.ok)throw new Error(d.error||'检测失败');renderWeekly(d);if(d.cancelled){setStatus(`已取消 · 保留 ${d.total}/${d.requested_total} 个账号结果`);finishProgress(true,`已取消 · 保留 ${d.total}/${d.requested_total} 个账号结果`,false)}else{setStatus(`检测完成 · ${new Date(d.checked_at).toLocaleString('zh-CN')}`);finishProgress(true,`已读取 ${urls.length}/${urls.length} 个账号 · 完成`)}}catch(e){setStatus(e.message||String(e),true);finishProgress(false,e.message||'读取中断')}finally{setJobControls('weekly',false);weeklyJobToken='';setOperationBusy(false)}}
function setLoginState(kind,t,e=false,ok=false){const el=$(kind==='xhs'?'xhsLoginState':'loginState');el.textContent=t;el.className='login-state'+(e?' error':ok?' ok':'')}function setStatus(t,e=false){$('status').textContent=t;$('status').className=e?'error':''}function stateBadge(a){if(a.data_status!=='ok')return'<span class="badge warn">无法确认</span>';return a.has_updates?'<span class="badge hot">有更新</span>':'<span class="badge muted">无更新</span>'}
function renderWeekly(d){$('results').hidden=false;for(const [id,key] of [['total','total'],['updated','updated_accounts'],['unavailable','unavailable_accounts']])$(id).textContent=d[key];$('exportExcel').href='/api/export?token='+encodeURIComponent(d.export_token);snapshotHeads(d,['account','work']);$('accountRows').innerHTML=d.accounts.map(a=>`<tr><td>${esc(a.platform)}</td><td>${sourceLink(a.account_url,a.account_name)}</td><td>${esc(a.data_status)}</td><td>${stateBadge(a)}</td><td>${valueText(a.recent_count)}</td><td>${valueText(a.over_interaction_1_count)}</td><td>${valueText(a.over_interaction_2_count)}</td><td>${valueText(a.interaction_unknown_count)}</td><td>${esc((a.warnings||[]).join('；'))}</td></tr>`).join('');$('workRows').innerHTML=d.accounts.flatMap(a=>(a.works||[]).map(w=>`<tr><td>${esc(a.platform)}</td><td>${esc(a.account_name)}</td><td>${esc(w.published_at||'未知')}</td><td>${esc(w.description)}</td><td>${esc((w.tags||[]).join(' '))}</td>${['likes_exact','comments','favorites','shares','interaction_total'].map(k=>`<td>${valueText(w[k])}</td>`).join('')}<td>${interactionBadge(w.over_interaction_1)}</td><td>${interactionBadge(w.over_interaction_2)}</td><td>${sourceLink(w.url,'查看')}</td></tr>`)).join('')||'<tr><td colspan="13">没有可展示的近 7 天作品</td></tr>'}
async function checkSubmissions(){
if(operationBusy)return;
const urls=lines('submissionUrls'),device_tags=lines('deviceTags'),campaign_tags=lines('campaignTag');
if(!urls.length){setSubmissionStatus('请至少输入一个投稿作品链接。',true);return}
if(!campaign_tags.length){setSubmissionStatus('请至少输入一个本次活动 Tag。',true);return}
const progress_token=progressToken(),finishProgress=beginProgress('submissionProgress','submissionProgressFill','submissionProgressLabel',progress_token);
submissionJobToken=progress_token;setJobControls('submission',true);setOperationBusy(true);
setSubmissionStatus(`正在逐个读取 ${urls.length} 个投稿，小红书会复用同一登录页面…`);
try{
const r=await fetch('/api/submission-check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({urls,campaign_tags,device_tags,progress_token})}),d=await r.json();
if(!r.ok)throw new Error(d.error||'投稿审核失败');renderSubmissions(d);
if(d.login_required){setSubmissionStatus(`保留 ${d.total}/${d.requested_total} 条已完成结果。${d.login_required}`,true);finishProgress(true,d.login_required,false)}
else if(d.cancelled){setSubmissionStatus(`已取消 · 保留 ${d.total}/${d.requested_total} 个投稿结果`);finishProgress(true,`已取消 · 保留 ${d.total}/${d.requested_total} 个投稿结果`,false)}
else{setSubmissionStatus(d.goal_error||'投稿审核完成 · Tag 通过的作品勾选“确认水印”后自动计入月度目标',Boolean(d.goal_error));finishProgress(true,`已读取 ${d.total}/${urls.length} 个投稿 · 完成`)}
}catch(e){setSubmissionStatus(e.message||String(e),true);finishProgress(false,e.message||'读取中断')}
finally{setJobControls('submission',false);submissionJobToken='';setOperationBusy(false)}
}
function setSubmissionStatus(t,e=false){$('submissionStatus').textContent=t;$('submissionStatus').className=e?'error':''}function platformClass(p){return p==='抖音'?'douyin':p==='小红书'?'xhs':p==='B站'?'bilibili':p==='视频号'?'weixin':'muted'}
function metricText(s){const m=s.metrics||{};if(s.platform==='视频号')return `点赞 ${valueText(m.likes)} + 评论 ${valueText(m.comments)} + 爱心 ${valueText(m.hearts)}`;if(s.platform==='B站')return `点赞 ${valueText(m.likes)} + 投币 ${valueText(m.coins)} + 评论 ${valueText(m.comments)} + 收藏 ${valueText(m.collects)} + 分享 ${valueText(m.shares)}`;return `点赞 ${valueText(m.likes)} + 评论 ${valueText(m.comments)} + 收藏 ${valueText(m.collects)} + 分享 ${valueText(m.shares)}`}
function automaticResult(s){const label=s.submission_status||(!s.tag_data_available?'待复核':!s.tag_ok?'不满足投稿条件':s.over_200===true?'优质作品':'满足投稿条件');return[label,label==='优质作品'||label==='满足投稿条件'?'pass':label==='不满足投稿条件'||label==='已删除'?'fail':'pending']}
function interactionBadge(value,status){return status==='deleted'?'<span class="badge hot">已删除</span>':value===true?'<span class="badge ok">是</span>':value===false?'<span class="badge hot">否</span>':'<span class="badge warn">待复核</span>'}
let lastSubmissionReport=null;
let wecomPreview=null;

async function wecomRequest(path, payload, onSuccess) {
  const buttons = ['wecomAuthorize', 'wecomPreview', 'wecomWrite'].map($);
  buttons.forEach(button => button.disabled = true);
  $('wecomStatus').textContent = '正在与企微连接…';
  try {
    const response = await fetch(path, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '企微请求失败');
    onSuccess(data);
  } catch (error) {
    $('wecomStatus').textContent = error.message;
  } finally {
    buttons[0].disabled = buttons[1].disabled = false;
    buttons[2].disabled = !wecomPreview;
  }
}

$('wecomAuthorize').addEventListener('click', () => wecomRequest('/api/wecom-authorize', {}, data => {
  $('wecomStatus').textContent = data.authorized ? '企微已授权，可以预览。' : '请在企业微信授权页面扫码，完成后点击预览回填。';
}));

$('wecomPreview').addEventListener('click', () => {
  wecomPreview = null;
  $('wecomCells').hidden = true;
  const export_token = lastSubmissionReport?.export_token || '';
  wecomRequest('/api/wecom-fill', {export_token}, data => {
    $('wecomStatus').textContent = data.updates.length
      ? `匹配到 ${data.rows} 行，拟填写 ${data.updates.length} 格。核对后可确认写入。`
      : '没有可写入的空白格。已有值、重复匹配或无法确认的结果已跳过。';
    if (!data.updates.length) return;
    wecomPreview = {export_token, preview_token: data.token};
    $('wecomValues').textContent = data.updates.map(item => `${item.range}  ${item.value}`).join('\n');
    $('wecomCells').hidden = false;
  });
});

$('wecomWrite').addEventListener('click', () => {
  if (!wecomPreview) return;
  const payload = wecomPreview;
  wecomPreview = null;
  $('wecomCells').hidden = true;
  wecomRequest('/api/wecom-fill', payload, data => {
    $('wecomStatus').textContent = `已写入并核验 ${data.written} 格。`;
  });
});

function renderSubmissions(d){
wecomPreview=null;$('wecomWrite').disabled=true;$('wecomCells').hidden=true;
lastSubmissionReport=d;submissionData=d.submissions||[];$('submissionResults').hidden=false;
$('submissionTotal').textContent=d.total;$('tagPassed').textContent=d.tag_passed;$('interactionPassed').textContent=d.interaction_passed;
$('interaction10000Passed').textContent=d.interaction_10000_passed||0;
$('exportSubmissionExcel').href='/api/submission-export?token='+encodeURIComponent(d.export_token);
$('submissionRows').innerHTML=submissionData.map((s,i)=>{
const [label,cls]=automaticResult(s),confirmed=s.watermark_status==='confirmed';
const tagText=(s.tags||[]).map(x=>'#'+x).join(' ')||'未读取到 Tag',author=[s.author_name,s.author_id].filter(Boolean).join(' · ')||'博主信息未读取';
const countNote=s.counted_month?`已计入 ${s.counted_month}，重复审核不再累计`:!s.work_key?'未获得唯一作品 ID，暂不计数':!s.goal_eligible?'Tag 或作品状态未通过，暂不计数':'确认水印后自动计入月度目标';
return `<tr><td><span class="badge ${platformClass(s.platform)}">${esc(s.platform)}</span></td><td class="desc-cell">${sourceLink(s.resolved_url||s.original_url,s.title||'打开作品')}<div class="cell-note">${esc(author)} · ${s.content_status==='deleted'?'已删除':s.content_status==='available'?'可读取':'无法读取'}</div><div class="cell-note">${esc((s.description||'').slice(0,100))}</div></td><td class="tags-cell">${esc(tagText)}<div>${s.device_tag_ok?'<span class="badge ok">设备 Tag ✓</span>':'<span class="badge warn">缺设备 Tag</span>'} ${s.campaign_tag_ok?'<span class="badge ok">活动 Tag ✓</span>':'<span class="badge warn">缺活动 Tag</span>'}</div></td><td><strong>${s.interaction_available?s.interaction_count:'无法确认'}</strong><div class="metrics-detail">${esc(metricText(s))}</div></td><td>${interactionBadge(s.over_200,s.content_status)}</td><td>${interactionBadge(s.over_10000,s.content_status)}</td><td><label class="watermark-check"><input type="checkbox" data-watermark="${i}" ${confirmed?'checked':''} ${!s.review_id||(!s.goal_eligible&&!confirmed)?'disabled':''}> 已打开视频并确认水印</label><div class="cell-note">${esc(countNote)}</div></td><td><span class="review-status ${cls}">${label}</span></td><td class="cell-note">${esc((s.warnings||[]).join('；')||'互动量公式：'+(s.interaction_formula||''))}</td></tr>`;
}).join('');
if(d.login_required)setSubmissionStatus(`已保留 ${d.total}/${d.requested_total} 条结果。${d.login_required}`,true);
if(d.goal_error)setSubmissionStatus(d.goal_error,true);
}
let operationBusy=false;
function setOperationBusy(b){operationBusy=b;for(const id of ['check','videoCheck','submissionCheck','threshold1','threshold2','cookie','urls','videoUrls'])$(id).disabled=b}
function readThresholds(){const v=['threshold1','threshold2'].map(id=>Number($(id).value));if(v.some((x,i)=>!$(i?'threshold2':'threshold1').value.trim()||!Number.isSafeInteger(x)||x<0)){alert('两个阈值均需填写非负整数');return null}return v}
function valueText(v){return v===null||v===undefined||v===''?'未知（未获取统计）':esc(v)}
function safeSource(url){try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)&&['douyin.com','xiaohongshu.com','xhslink.com','xhslink.cn','bilibili.com','b23.tv','weixin.qq.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d))?u.href:''}catch{return ''}}
function sourceLink(url,label){const u=safeSource(url);return u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label||'打开')} ↗</a>`:esc(label||'链接不可用')}
function snapshotHeads(d,kinds){const t=d.interaction_thresholds||[200,10000];for(const kind of kinds)for(let i=1;i<=2;i++){const el=$(kind+'Threshold'+i+'Head');if(el)el.textContent='互动 > '+t[i-1]}}
$('videoTab').addEventListener('click',()=>switchModule('video'));
$('videoCheck').addEventListener('click',async()=>{if(operationBusy)return;const thresholds=readThresholds(),urls=lines('videoUrls');if(!thresholds)return;if(!urls.length||urls.length>50){$('videoStatus').textContent='请输入 1 至 50 条作品链接或整段分享文本';return}setOperationBusy(true);$('videoStatus').textContent='正在读取视频数据…';try{const r=await fetch('/api/videos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({urls,cookie:$('cookie').value,interaction_thresholds:thresholds})}),d=await r.json();if(!r.ok)throw Error(d.error||'读取失败');$('videoResults').hidden=false;for(const [id,key] of [['videoTotal','total'],['videoSucceeded','succeeded'],['videoFailed','failed']])$(id).textContent=d[key];snapshotHeads(d,['video']);$('exportVideoExcel').href='/api/video-export?token='+encodeURIComponent(d.export_token);$('videoRows').innerHTML=(d.videos||[]).map(v=>`<tr><td>${esc(v.id)}<div>${esc(v.description)}</div></td><td>${sourceLink(v.author_url,v.author_name)}</td><td>${esc(v.published_at||'未知')}</td><td>${esc((v.tags||[]).join(' '))}</td>${['likes','comments','favorites','shares','plays','interaction_total'].map(k=>`<td>${k==='interaction_total'&&(v[k]===null||v[k]===undefined)?'无法确认':valueText(v[k])}</td>`).join('')}<td>${v.over_interaction_1==null?'无法确认':interactionBadge(v.over_interaction_1)}</td><td>${v.over_interaction_2==null?'无法确认':interactionBadge(v.over_interaction_2)}</td><td>${esc(v.data_status)} ${esc(v.error||v.reason||(v.warnings||[]).join('；'))}</td><td>${sourceLink(v.url,'打开')} ${safeSource(v.url)?`<button type="button" data-copy-url="${esc(safeSource(v.url))}">复制视频链接</button>`:''}</td></tr>`).join('');$('videoStatus').textContent='读取完成。未知表示未获取统计，不代表 0。'}catch(e){$('videoStatus').textContent=e.message}finally{setOperationBusy(false)}});
$('videoRows').addEventListener('click',async e=>{const b=e.target.closest('[data-copy-url]');if(b)try{await navigator.clipboard.writeText(b.dataset.copyUrl);b.textContent='已复制'}catch{$('videoStatus').textContent='复制失败，请打开作品后复制地址'}});
