// Atomic, pure tournament mutations, consumed by db.js's root transaction.
import {createDemo,replay,canApply,standings,newMatch} from './rules.js';
export const eventList=(data,id)=>Object.entries(data.events?.[id]||{}).sort(([a],[b])=>a.localeCompare(b)).map(([,e])=>e);
const fail=msg=>{throw Error(msg)};
function sync(data,m){
  m.state=replay(eventList(data,m.id));
  m.status=m.state.finished?'已結束':'進行中';
  if(m.state.finished && data.courts[m.court]?.match===m.id) data.courts[m.court].match='';
}
function reserve(data,m,court){
  if(!data.courts[court]) fail('請選擇場地。');
  if(data.courts[court].match && data.courts[court].match!==m.id) fail('這個場地目前有比賽進行中。');
  m.court=court; data.courts[court].match=m.id;
}
function deleteLast(data,id){
  const entries=Object.keys(data.events?.[id]||{}).sort();
  if(!entries.length) fail('尚未有計分紀錄。');
  delete data.events[id][entries.at(-1)];
}
export function mutate(current,op,time=Date.now()){
  if(op.type==='reset') return {...createDemo(),meta:{...createDemo().meta,updatedAt:time}};
  if(!current?.matches) fail('請先重設示範資料。');
  const d=structuredClone(current);
  d.events ||= {};
  if(op.type==='final'){
    if(d.matches.m7) fail('決賽已建立。');
    if(Object.values(d.matches).filter(m=>m.stage==='循環賽'&&m.status==='已結束').length!==6) fail('6 場循環賽尚未完成。');
    const ranks=standings(d.teams,d.matches);
    d.matches.m7=newMatch('m7',ranks[0].id,ranks[1].id,'決賽');
  }else{
    const m=d.matches[op.id]; if(!m) fail('比賽不存在。');
    if(op.type==='start'){
      if(m.status!=='未開始') fail('這場比賽已經開始。');
      reserve(d,m,op.court);m.status='進行中';
    }else if(op.type==='action'){
      if(m.status!=='進行中') fail('比賽未開始或已結束。');
      const checked=canApply(m.state,op.action);if(!checked.ok) fail(checked.reason);
      const entries=d.events[m.id] ||= {};
      const last=Object.keys(entries).sort().at(-1);
      const n=last?Number(last.slice(1))+1:1;
      entries['e'+String(n).padStart(8,'0')]={...op.action,time,matchId:m.id};
      sync(d,m);
    }else if(op.type==='undo'){
      if(m.status!=='進行中') fail('請先重開已結束的比賽。');
      deleteLast(d,m.id);sync(d,m);
    }else if(op.type==='reopen'){
      if(m.status!=='已結束') fail('僅能重開已結束的比賽。');
      if(m.stage==='循環賽'&&d.matches.m7) fail('決賽已建立。請先撤回未開始的決賽。');
      reserve(d,m,op.court||m.court);deleteLast(d,m.id);sync(d,m);
    }else if(op.type==='removeFinal'){
      if(m.id!=='m7'||m.status!=='未開始') fail('只能撤回未開始的決賽。');
      delete d.matches.m7;
    }else fail('無效操作。');
  }
  d.meta.updatedAt=time; return d;
}
