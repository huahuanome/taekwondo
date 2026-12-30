import {describe} from './rules.js';
export const AUTHOR='資通四勤 121271041 張峻曄';
export const VERSION='v1';
export const SOURCE='https://github.com/huahuanome/taekwondo';
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const name=(d,id)=>esc(d?.teams?.[id]?.name||'待定');
export const player=(d,id)=>esc(d?.teams?.[id]?.player||'');
export const statusClass=s=>s==='進行中'?'live':s==='已結束'?'done':'waiting';
export const time=t=>t?new Date(t).toLocaleString('zh-TW',{hour12:false}):'尚未收到資料';
export function footer(){
  document.querySelector('footer').innerHTML=`<span>${AUTHOR}</span><span><a href="${SOURCE}" target="_blank" rel="noopener">原始碼</a>・${VERSION}・<a href="test.html">規則測試</a></span>`;
}
export function header(d,online,last){
  document.querySelector('#event-title').textContent=d?.meta?.name||'逐風盃・跆拳道對打賽';
  document.querySelector('#connection').textContent=online?'● 已連線':'● 離線';
  document.querySelector('#connection').className='connection '+(online?'online':'offline');
  document.querySelector('#last-update').textContent='最後更新 '+time(last);
  document.querySelector('#offline-note').hidden=online;
}
export function matchCard(d,m,{detail=false,large=false}={}){
  const s=m.state,desc=describe(s);
  const winner=m.status==='已結束'?`${name(d,m[s.winner])}・${esc(s.method)}`:'';
  return `<article class="match-card ${large?'large':''}">
    <div class="card-top"><span>${esc(m.stage)} / ${esc(m.id.toUpperCase())}</span><span class="tag ${statusClass(m.status)}">${esc(m.status)}</span></div>
    <div class="match-round">${m.status==='未開始'?'尚未開賽':desc.round}${m.court?' · '+esc(d.courts?.[m.court]?.name||''):''}</div>
    <div class="scoreline">
      <div class="side red"><span class="corner">紅方</span><strong>${name(d,m.red)}</strong><small>${player(d,m.red)}</small><b>${s.scores.red}</b><span>扣分 ${s.penalties.red} 次</span></div>
      <div class="versus">:</div>
      <div class="side blue"><span class="corner">藍方</span><strong>${name(d,m.blue)}</strong><small>${player(d,m.blue)}</small><b>${s.scores.blue}</b><span>扣分 ${s.penalties.blue} 次</span></div>
    </div>
    ${winner?`<div class="winner">獲勝：${winner}</div>`:''}
    ${detail?`<div class="rounds">${Object.values(s.rounds||{}).map(r=>`<div><small>${r.round===4?'延長回合':'第 '+r.round+' 回合'}${r.closed?'':'（進行中）'}</small><strong>${r.red} : ${r.blue}</strong></div>`).join('')}</div>`:''}
    ${m.status==='進行中'&&!large?`<a class="button secondary" href="index.html?match=${encodeURIComponent(m.id)}">單場大字模式 ↗</a>`:''}
  </article>`;
}
export const blank=message=>`<div class="empty"><p>${esc(message)}</p></div>`;
