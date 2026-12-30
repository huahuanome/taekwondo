import {replay,canApply,describe,createDemo,standings,roundRobin,newMatch} from './rules.js';
import {mutate,eventList} from './tournament.js';
const act=(type,side)=>({type,...(side?{side}:{})});
const p=(side,type='headKick')=>act(type,side);
const end=act('endRound');
const times=(n,x)=>Array.from({length:n},()=>x);
const check=(actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('預期 '+JSON.stringify(expected)+'；實際 '+JSON.stringify(actual));};
const tests=[];
function test(name,fn){try{fn();tests.push({name,ok:true});}catch(e){tests.push({name,ok:false,error:e.message});}}
test('按一次「扣分」，是對手加 1 分',()=>{const s=replay([act('penalty','red')]);check([s.scores.red,s.scores.blue,s.penalties.red],[0,1,1]);});
test('第二回合結束時領先 12 分，比賽直接結束並顯示「分差勝」',()=>{const s=replay([...times(4,p('red')),end,end]);check([s.finished,s.winner,s.method,describe(s).result],[true,'red','分差勝','紅方・分差勝']);});
test('扣分第 5 次時，對手直接獲勝',()=>{const s=replay(times(5,act('penalty','blue')));check([s.finished,s.winner,s.method,s.penalties.blue],[true,'red','犯規勝',5]);});
test('三種得分各為 1、2、3 分',()=>check(replay([p('red','punch'),p('red','bodyKick'),p('red')]).scores.red,6));
test('三回合完整比賽：計分累計並判分數勝',()=>{const s=replay([p('red'),end,p('blue','bodyKick'),end,p('red','punch'),end]);check([s.finished,s.method,s.winner,s.scores,s.rounds.map(r=>[r.red,r.blue])],[true,'分數勝','red',{red:4,blue:2},[[3,0],[0,2],[1,0]]]);});
test('已結束不可再計分',()=>check(canApply(replay(times(5,act('penalty','red'))),p('red')).ok,false));
test('復原一般得分',()=>{const events=[p('red'),p('blue')];check(replay(events.slice(0,-1)).scores,{red:3,blue:0});});
test('復原剛結束的動作，恢復進行中',()=>{const events=times(5,act('penalty','red'));const s=replay(events.slice(0,-1));check([s.finished,s.penalties.red,s.scores.blue],[false,4,4]);});
test('第一回合達 12 分也不能提前結束',()=>check(replay([...times(4,p('red')),end]).finished,false));
test('第二回合結束時 11 分未達分差勝；第三回合 +1 立即結束',()=>{const e=[...times(3,p('red')),p('red','bodyKick'),end,end];check(replay(e).finished,false);check(replay([...e,p('red','punch')]).method,'分差勝');});
test('第一回合犯規第 4 次尚未結束',()=>check(replay(times(4,act('penalty','red'))).finished,false));
test('平手三回合進入延長回合，下一分分數勝',()=>{const e=[end,end,end];check(replay(e).round,4);check(replay([...e,p('blue','punch')]).winner,'blue');});
test('拒絕不存在的方位與計分動作',()=>{check(canApply(replay(),act('headKick','green')).ok,false);check(canApply(replay(),act('unknown','red')).ok,false);});
const teams=createDemo().teams;
function finished(id,red,blue,r,b,winner='red',stage='循環賽'){return {...newMatch(id,red,blue,stage),status:'已結束',state:{...replay(),finished:true,winner,scores:{red:r,blue:b}}}}
test('四隊產生六組不重複配對',()=>{const v=Object.values(roundRobin(teams));check(v.length,6);check(new Set(v.map(m=>[m.red,m.blue].sort().join(':'))).size,6);});
test('排名第一比序：勝場優先',()=>{const m={a:finished('a','t1','t2',4,3),b:finished('b','t1','t3',1,0),c:finished('c','t4','t2',10,0)};check(standings(teams,m)[0].id,'t1');});
test('排名第二比序：分差',()=>{const m={a:finished('a','t1','t2',2,1),b:finished('b','t3','t4',7,0)};check(standings(teams,m)[0].id,'t3');});
test('排名第三比序：總得分',()=>{const m={a:finished('a','t1','t2',2,1),b:finished('b','t3','t4',7,6)};check(standings(teams,m)[0].id,'t3');});
test('排名第四比序：隊伍代號穩定排序',()=>check(standings(teams,{}).map(r=>r.id),['t1','t2','t3','t4']));
test('排名只計入已完成循環賽，決賽不納入',()=>{const m={a:finished('a','t1','t2',2,1),b:{...newMatch('b','t3','t4'),status:'進行中'},c:finished('c','t3','t4',9,0,'red','決賽')};check(standings(teams,m).map(r=>r.played),[1,0,0,1]);});
test('同場地禁止同時開賽；另一場地可開始',()=>{let d=mutate(createDemo(),{type:'start',id:'m1',court:'c1'});let rejected=false;try{mutate(d,{type:'start',id:'m2',court:'c1'})}catch{rejected=true}check(rejected,true);d=mutate(d,{type:'start',id:'m2',court:'c2'});check(d.courts.c2.match,'m2');});
test('事件紀錄與分數同步、結束釋放場地，再重開能復原',()=>{let d=mutate(createDemo(),{type:'start',id:'m1',court:'c1'});for(let i=0;i<5;i++)d=mutate(d,{type:'action',id:'m1',action:act('penalty','blue')},100+i);check([eventList(d,'m1').length,d.matches.m1.status,d.courts.c1.match,d.matches.m1.state.scores.red],[5,'已結束','',5]);d=mutate(d,{type:'reopen',id:'m1',court:'c2'});check([eventList(d,'m1').length,d.matches.m1.status,d.courts.c2.match],[4,'進行中','m1']);});
test('完整六場後決賽由排名前二建立',()=>{let d=createDemo();for(const id of Object.keys(d.matches)){d=mutate(d,{type:'start',id,court:'c1'});for(let i=0;i<5;i++)d=mutate(d,{type:'action',id,action:act('penalty','blue')});}const rank=standings(d.teams,d.matches);d=mutate(d,{type:'final'});check([d.matches.m7.red,d.matches.m7.blue,d.matches.m7.stage],[rank[0].id,rank[1].id,'決賽']);});
test('未完成六場不得產生決賽；重置清除所有事件',()=>{let d=createDemo();let rejected=false;try{mutate(d,{type:'final'})}catch{rejected=true}check(rejected,true);d=mutate(d,{type:'start',id:'m1',court:'c1'});d=mutate(d,{type:'action',id:'m1',action:p('red')});d=mutate(d,{type:'reset'});check([Object.keys(d.events).length,d.matches.m1.status,d.courts.c1.match],[0,'未開始','']);});
export {tests};
if(typeof document==='undefined'){for(const t of tests)console.log(t.ok?'PASS':'FAIL',t.name,t.error||'');console.log(`${tests.filter(t=>t.ok).length}/${tests.length} passed`);if(tests.some(t=>!t.ok))process.exitCode=1;}
