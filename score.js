import {watch,watchAuth,configured,login,logout,write} from './db.js';
import {ACTION_NAMES,canApply} from './rules.js';
import {eventList} from './tournament.js';
import {esc,name,matchCard,blank,header,footer,time} from './ui.js';
const $=s=>document.querySelector(s);
let data=null,online=false,last=null,user=null,chosen='',court='c1',busy=false,resetConfirm=false;
const message=msg=>{$('#message').textContent=msg;$('#message').hidden=!msg};
const disabled=condition=>condition?'disabled':'';
function errorText(e){return ({'auth/invalid-credential':'登入失敗：電子郵件或密碼不正確。','auth/wrong-password':'密碼錯誤。','auth/user-not-found':'找不到計分員帳號。','auth/operation-not-allowed':'Firebase 尚未啟用電子郵件／密碼登入。','auth/network-request-failed':'網路連線失敗。','auth/unauthorized-domain':'請在 Firebase Authentication 加入目前網域。','PERMISSION_DENIED':'資料庫拒絕寫入，請確認已登入且安全性規則已發布。'})[e.code]||e.message;}
function render(){
  header(data,online,last);
  $('#login-panel').hidden=!!user;$('#dashboard').hidden=!user;
  $('#login-form button').disabled=!configured||busy;
  if(!user)return;
  const matches=Object.values(data?.matches||{}).sort((a,b)=>a.id.localeCompare(b.id));
  if(!matches.some(m=>m.id===chosen))chosen=matches[0]?.id||'';
  const m=data?.matches?.[chosen], lock=!online||busy;
  const courtOptions=Object.entries(data?.courts||{}).map(([id,c])=>`<option value="${id}" ${court===id?'selected':''} ${c.match&&c.match!==chosen?'disabled':''}>${esc(c.name)}${c.match&&c.match!==chosen?'（使用中）':''}</option>`).join('');
  const finalReady=matches.filter(m=>m.stage==='循環賽'&&m.status==='已結束').length===6&&!data?.matches?.m7;
  const log=m?eventList(data,m.id).slice().reverse():[];
  const actionBtns=m?['red','blue'].map(side=>`<div class="action-side ${side}"><h3>${side==='red'?'紅方':'藍方'}・${name(data,m[side])}</h3>${[['punch','拳擊軀幹 +1'],['bodyKick','踢擊軀幹 +2'],['headKick','踢擊頭部 +3'],['penalty','扣分（對手 +1）']].map(([type,label])=>`<button class="${type==='penalty'?'danger-outline':side}" data-op="action" data-side="${side}" data-type="${type}" ${disabled(lock||m.status!=='進行中'||!canApply(m.state,{type,side}).ok)}>${label}</button>`).join('')}</div>`).join(''):'';
  $('#dashboard').innerHTML=`<div class="toolbar"><div><h2>現場計分台</h2><small>${esc(user.email)}</small></div><div class="toolbar-actions"><a class="button secondary" href="index.html" target="_blank" rel="noopener">觀眾頁 ↗</a><button data-op="logout" class="secondary" ${disabled(busy)}>登出</button></div></div>
  <div class="panel"><label for="match-select">選擇比賽</label><select id="match-select" ${disabled(busy||!matches.length)}>${matches.map(x=>`<option value="${x.id}" ${x.id===chosen?'selected':''}>${esc(x.id.toUpperCase())} · ${name(data,x.red)} vs ${name(data,x.blue)}（${esc(x.status)}）</option>`).join('')}</select><label for="court">指定場地（開始／重開時使用）</label><select id="court" ${disabled(busy)}>${courtOptions}</select><div class="button-row">${m?.status==='未開始'?`<button class="primary" data-op="start" ${disabled(lock||!data.courts?.[court]||!!data.courts[court].match)}>開始比賽</button>`:''}${m?.status==='已結束'?`<button data-op="reopen" class="primary" ${disabled(lock||!data.courts?.[court]||!!data.courts[court].match||(m.stage==='循環賽'&&!!data.matches.m7))}>重開比賽（撤回結束動作）</button>`:''}${finalReady?`<button data-op="final" class="primary" ${disabled(lock)}>產生決賽</button>`:''}${data?.matches?.m7?.status==='未開始'?`<button data-op="removeFinal" class="secondary" ${disabled(lock)}>撤回未開始的決賽</button>`:''}</div>${m?.status==='已結束'&&m.stage==='循環賽'&&data?.matches?.m7?'<p class="muted">決賽已建立，若需要修正循環賽，須先撤回未開始的決賽。</p>':''}</div>
  ${m?`<div class="score-layout"><div>${matchCard(data,m,{detail:true,large:true})}<div class="panel"><div class="action-grid">${actionBtns}</div><div class="button-row"><button class="primary" data-op="action" data-type="endRound" ${disabled(lock||m.status!=='進行中'||!canApply(m.state,{type:'endRound'}).ok)}>結束第 ${m.state.round} 回合</button><button class="secondary" data-op="undo" ${disabled(lock||m.status!=='進行中'||!log.length)}>↶ 復原上一步</button></div></div></div><div class="panel log"><h3>計分紀錄</h3>${log.length?log.map(e=>`<div><strong>${esc(ACTION_NAMES[e.type])}${e.side?' · '+(e.side==='red'?'紅方':'藍方'):''}</strong><small>${time(e.time)}</small></div>`).join(''):blank('尚無計分紀錄')}</div></div>`:blank('尚未建立賽事資料。請重設示範資料。')}
  <div class="panel reset-panel"><h3>賽事管理</h3><button class="danger-outline" data-op="askReset" ${disabled(lock)}>重設示範資料</button>${resetConfirm?`<div class="confirmation" role="alert"><p>這會清除所有比分、紀錄與決賽，還原四隊六場未開始。確定嗎？</p><div class="button-row"><button class="danger" data-op="reset" ${disabled(lock)}>確認重設</button><button class="secondary" data-op="cancelReset">取消</button></div></div>`:''}</div>`;
}
async function run(op){busy=true;message('');render();try{const snapshot=await write(op);data=snapshot;last=Date.now();if(op.type==='reset')resetConfirm=false;if(op.type==='final')chosen='m7';}catch(e){message(errorText(e));}finally{busy=false;render()}}
$('#login-form').addEventListener('submit',async e=>{e.preventDefault();busy=true;render();message('');try{await login($('#email').value,$('#password').value);$('#password').value=''}catch(err){message(errorText(err))}finally{busy=false;render()}});
$('#dashboard').addEventListener('change',e=>{if(e.target.id==='match-select'){chosen=e.target.value;const m=data.matches[chosen];court=m.court||Object.keys(data.courts).find(c=>!data.courts[c].match)||'c1';render()}if(e.target.id==='court'){court=e.target.value;render()}});
$('#dashboard').addEventListener('click',async e=>{
  const b=e.target.closest('[data-op]');if(!b||b.disabled)return;
  const type=b.dataset.op;
  if(type==='logout'){try{await logout();message('')}catch(err){message(errorText(err))}return;}
  if(type==='askReset'){resetConfirm=true;render();return;}
  if(type==='cancelReset'){resetConfirm=false;render();return;}
  if(type==='reset'&&!resetConfirm)return;
  await run({type,id:type==='removeFinal'?'m7':chosen,court,action:{type:b.dataset.type,...(b.dataset.side?{side:b.dataset.side}:{})}});
});
footer();render();
if(configured){
  watchAuth(u=>{user=u;render()}).catch(e=>message(errorText(e)));
  watch({onData:(d,t)=>{data=d;last=t;render()},onConnection:c=>{online=c;render()},onError:e=>message(errorText(e))}).catch(e=>message(errorText(e)));
}else message('尚未設定 Firebase。請在 config.js 填入 Firebase 網頁應用程式設定後重新開啟此頁。');
