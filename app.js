import {watch,configured} from './db.js';
import {standings,createDemo} from './rules.js';
import {esc,name,player,blank,matchCard,header,footer,statusClass} from './ui.js';
const $=s=>document.querySelector(s);
const tabs=[['home','首頁'],['schedule','賽程'],['courts','場地'],['live','即時分數'],['results','成績'],['ranking','排名'],['search','查詢']];
let data=null,online=false,last=null,query='',tab='home';
const matchId=new URLSearchParams(location.search).get('match');
const messages=msg=>{$('#message').textContent=msg;$('#message').hidden=!msg};
const list=()=>Object.values(data?.matches||{}).sort((a,b)=>a.id.localeCompare(b.id));
function table(){
  const rank=standings(data?.teams,data?.matches);
  return rank.length?`<div class="table-wrap"><table><thead><tr><th>名次</th><th>隊伍／選手</th><th>場</th><th>勝</th><th>敗</th><th>得分</th><th>失分</th><th>分差</th><th>資格</th></tr></thead><tbody>${rank.map(r=>`<tr><td>${r.rank}</td><td><strong>${esc(r.name)}</strong><br><small>${esc(r.player)}</small></td><td>${r.played}</td><td>${r.wins}</td><td>${r.losses}</td><td>${r.pointsFor}</td><td>${r.pointsAgainst}</td><td>${r.diff>0?'+':''}${r.diff}</td><td>${r.qualified?'<span class="tag done">晉級</span>':'—'}</td></tr>`).join('')}</tbody></table></div><p class="muted">僅統計已結束循環賽；依勝場、分差、總得分及隊伍代號排序。未全數完成時為暫定排名。</p>`:blank('尚無排名資料');
}
function scheduleRow(m){
  return `<div class="schedule-row"><span class="schedule-id">${esc(m.id.toUpperCase())}<small>${esc(m.stage)}</small></span><div><strong>${name(data,m.red)} <span class="muted">vs</span> ${name(data,m.blue)}</strong><small>${player(data,m.red)} ／ ${player(data,m.blue)}</small></div><span class="tag ${statusClass(m.status)}">${esc(m.status)}</span><b>${m.state.scores.red} : ${m.state.scores.blue}</b>${m.status==='進行中'?`<a href="?match=${m.id}">大字模式</a>`:''}</div>`;
}
const heading=(title,subtitle='')=>`<div class="section-head"><h2>${title}</h2>${subtitle?`<p>${subtitle}</p>`:''}</div>`;
function render(){
  header(data,online,last);
  const matches=list(), live=matches.filter(m=>m.status==='進行中'), completed=matches.filter(m=>m.status==='已結束');
  if(matchId){
    $('#tabs').hidden=true;
    $('#content').innerHTML=`<a class="button secondary back" href="index.html">← 回到全部</a>${data?.matches?.[matchId]?matchCard(data,data.matches[matchId],{detail:true,large:true}):blank('找不到這場比賽或資料尚未載入。')}`;
    return;
  }
  $('#tabs').innerHTML=tabs.map(([id,label])=>`<button data-tab="${id}" aria-current="${tab===id?'page':'false'}" class="${tab===id?'active':''}">${label}</button>`).join('');
  let html='';
  if(tab==='home'){
    html=`<section class="hero"><div class="hero-copy"><span class="eyebrow">跆拳道對打賽</span><h2>每一分，都在此刻。</h2><p>四隊單循環，雙場地同步，前兩名進入決賽。</p><a href="score.html" class="button primary">計分台登入</a></div><div class="hero-mark" aria-hidden="true">紅<span>×</span>藍</div></section><div class="metrics"><div><small>進行中</small><strong>${live.length}</strong></div><div><small>已完成</small><strong>${completed.length}</strong></div><div><small>總場次</small><strong>7</strong></div></div><div class="home-grid">${tabs.slice(1).map(([id,label])=>`<button class="nav-card" data-tab="${id}"><strong>${label}</strong><span>→</span></button>`).join('')}</div>${heading('現場即時比分')}${live.length?`<div class="match-grid">${live.map(m=>matchCard(data,m)).join('')}</div>`:blank('目前沒有進行中的比賽')}`;
  }else if(tab==='schedule'){
    html=heading('賽程','循環賽 6 場，前兩名決賽')+`<div class="panel">${matches.map(scheduleRow).join('')||blank('等待賽事資料')}${!data?.matches?.m7?'<div class="schedule-row"><span class="schedule-id">M7</span><strong>決賽｜待定</strong></div>':''}</div>`;
  }else if(tab==='courts'){
    const waiting=matches.filter(m=>m.status==='未開始');
    html=heading('雙場地')+`<div class="match-grid">${Object.entries(data?.courts||{c1:{name:'場地一'},c2:{name:'場地二'}}).map(([id,c],i)=>`<div class="panel"><h3>${esc(c.name)}</h3>${c.match&&data?.matches?.[c.match]?matchCard(data,data.matches[c.match]):blank('目前空閒')}<p class="muted">預計下一場：${waiting[i]?`${name(data,waiting[i].red)} vs ${name(data,waiting[i].blue)}`:'待定'}（依賽程預覽）</p></div>`).join('')}</div>`;
  }else if(tab==='live'){
    html=heading('即時分數')+(live.length?`<div class="match-grid">${live.map(m=>matchCard(data,m,{detail:true})).join('')}</div>`:blank('目前沒有進行中的比賽'));
  }else if(tab==='results'){
    html=heading('比賽成績')+(completed.length?`<div class="match-grid">${completed.map(m=>matchCard(data,m,{detail:true})).join('')}</div>`:blank('尚未有已完成的比賽'));
  }else if(tab==='ranking'){
    html=heading('循環賽排名')+table();
  }else if(tab==='search'){
    html=heading('隊伍及選手查詢')+`<div class="panel"><label for="query">輸入隊名或選手名</label><input id="query" type="search" placeholder="例如：赤焰" value="${esc(query)}"><div id="search-results"></div></div>`;
  }
  const wasFocused=document.activeElement?.id==='query';
  const cursor=wasFocused?document.activeElement.selectionStart:null;
  $('#content').innerHTML=html;
  if(tab==='search'){renderSearch();if(wasFocused){$('#query').focus();try{$('#query').setSelectionRange(cursor,cursor)}catch{}}}
}
function renderSearch(){
  const q=query.trim().toLowerCase();
  let html='';
  if(!q) html=blank('輸入關鍵字開始查詢');
  else{
    const found=standings(data?.teams,data?.matches).filter(t=>[t.name,t.player].some(v=>String(v).toLowerCase().includes(q)));
    html=found.map(t=>`<div class="query-team"><h3>${esc(t.name)} · ${esc(t.player)}</h3><p>目前第 ${t.rank} 名｜${t.wins} 勝 ${t.losses} 敗</p>${list().filter(m=>m.red===t.id||m.blue===t.id).map(scheduleRow).join('')}</div>`).join('')||blank('找不到符合的隊伍或選手');
  }
  $('#search-results').innerHTML=html;
}
document.addEventListener('click',e=>{const target=e.target.closest('[data-tab]');if(target){tab=target.dataset.tab;render();}});
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;renderSearch()}});
footer();render();
if(configured) watch({onData:(d,t)=>{data=d;last=t;messages(d?'':'等待計分員初始化賽事資料。');render()},onConnection:c=>{online=c;render()},onError:e=>messages('資料讀取失敗：'+e.message)}).catch(e=>messages(e.message));
else {data=createDemo();messages('Firebase 尚未設定，以下是唯讀的初始賽程預覽（不是即時資料）。');render();}
