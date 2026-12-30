// Pure competition rules. No DOM, network, or Firebase.
export const SIDES = ['red','blue'];
export const SIDE_NAMES = {red:'紅方',blue:'藍方'};
export const ACTION_NAMES = {punch:'拳擊軀幹',bodyKick:'踢擊軀幹',headKick:'踢擊頭部',penalty:'扣分',endRound:'結束回合'};
const POINTS = {punch:1,bodyKick:2,headKick:3};
const other = s => s === 'red' ? 'blue' : 'red';
const zero = () => ({red:0,blue:0});
export function initialState(){
  return {round:1, completedRounds:0, scores:zero(), penalties:zero(), rounds:[{round:1,...zero(),closed:false}], finished:false, winner:null, method:null};
}
export function canApply(s,a){
  if(s.finished) return {ok:false,reason:'比賽已結束，請先重開比賽。'};
  if(!a || !Object.hasOwn(ACTION_NAMES,a.type)) return {ok:false,reason:'無效的計分動作。'};
  if(a.type !== 'endRound' && !SIDES.includes(a.side)) return {ok:false,reason:'請指定紅方或藍方。'};
  if(a.type === 'endRound' && s.round > 3) return {ok:false,reason:'延長回合採先得分者獲勝。'};
  return {ok:true,reason:''};
}
function finish(s, winner, method){
  s.finished=true; s.winner=winner; s.method=method;
  s.rounds.at(-1).closed=true;
}
function leader(s){ return s.scores.red>s.scores.blue?'red':s.scores.red<s.scores.blue?'blue':null; }
function checkGap(s){
  if(s.completedRounds>=2 && Math.abs(s.scores.red-s.scores.blue)>=12){
    finish(s,leader(s),'分差勝'); return true;
  }
  return false;
}
export function applyAction(previous,action){
  const valid=canApply(previous,action);
  if(!valid.ok) throw Error(valid.reason);
  const s=structuredClone(previous);
  if(action.type==='endRound'){
    s.rounds.at(-1).closed=true;
    s.completedRounds++;
    if(checkGap(s)) return s;
    if(s.completedRounds===3 && leader(s)){
      finish(s,leader(s),'分數勝'); return s;
    }
    s.round++;
    s.rounds.push({round:s.round,...zero(),closed:false});
    return s;
  }
  const penalty=action.type==='penalty';
  const side=penalty?other(action.side):action.side;
  const points=penalty?1:POINTS[action.type];
  if(penalty) s.penalties[action.side]++;
  s.scores[side]+=points;
  s.rounds.at(-1)[side]+=points;
  if(penalty && s.penalties[action.side]>=5) finish(s,side,'犯規勝');
  else if(!checkGap(s) && s.round>3 && leader(s)) finish(s,leader(s),'分數勝');
  return s;
}
export function replay(events=[]){
  return events.reduce((s,a)=>applyAction(s,a),initialState());
}
export function describe(s){
  return {round:s.round>3?'延長回合':`第 ${s.round} 回合`,score:`${s.scores.red} : ${s.scores.blue}`,penalties:`紅方扣分 ${s.penalties.red} 次｜藍方扣分 ${s.penalties.blue} 次`,result:s.finished?`${SIDE_NAMES[s.winner]}・${s.method}`:'尚未結束'};
}
export function roundRobin(teams){
  const ids=Object.keys(teams);
  if(ids.length!==4) throw Error('需要四隊');
  const pairs=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];
  return Object.fromEntries(pairs.map(([r,b],i)=>[`m${i+1}`,newMatch(`m${i+1}`,ids[r],ids[b])]));
}
export function newMatch(id,red,blue,stage='循環賽'){
  return {id,stage,red,blue,court:'',status:'未開始',state:initialState()};
}
export function standings(teams={},matches={}){
  const rows=Object.entries(teams).map(([id,t])=>({id,name:t.name,player:t.player,played:0,wins:0,losses:0,pointsFor:0,pointsAgainst:0,diff:0}));
  const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
  for(const m of Object.values(matches)){
    if(m.stage!=='循環賽'||m.status!=='已結束'||!m.state?.finished||!byId[m.red]||!byId[m.blue]) continue;
    const r=byId[m.red],b=byId[m.blue],sr=m.state.scores.red,sb=m.state.scores.blue;
    r.played++;b.played++;r.pointsFor+=sr;r.pointsAgainst+=sb;b.pointsFor+=sb;b.pointsAgainst+=sr;
    if(m.state.winner==='red'){r.wins++;b.losses++;}else{b.wins++;r.losses++;}
  }
  rows.forEach(r=>r.diff=r.pointsFor-r.pointsAgainst);
  // Explicit deterministic tiebreakers: wins, score differential, points scored, team ID.
  rows.sort((a,b)=>b.wins-a.wins||b.diff-a.diff||b.pointsFor-a.pointsFor||a.id.localeCompare(b.id));
  return rows.map((r,i)=>({...r,rank:i+1,qualified:i<2}));
}
export function createDemo(){
  const teams={t1:{name:'赤焰',player:'林曜'},t2:{name:'蒼浪',player:'周澄'},t3:{name:'鉑星',player:'許星'},t4:{name:'玄翼',player:'陳羽'}};
  return {meta:{name:'逐風盃・跆拳道對打賽',sport:'跆拳道',version:1},teams,matches:roundRobin(teams),events:{},courts:{c1:{name:'場地一',match:''},c2:{name:'場地二',match:''}}};
}
