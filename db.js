import {firebaseConfig} from './config.js';
import {mutate} from './tournament.js';
export const configured=!!(firebaseConfig.apiKey&&firebaseConfig.databaseURL&&firebaseConfig.projectId);
let sdkPromise;
async function getSdk(){
  if(!configured) throw Error('尚未設定 Firebase，請先填入 config.js。');
  if(!sdkPromise) sdkPromise=Promise.all([
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js')
  ]).then(([a,d,h])=>{const app=a.initializeApp(firebaseConfig);return {d,h,db:d.getDatabase(app),auth:h.getAuth(app)}});
  return sdkPromise;
}
let connected=false;
export async function watch({onData,onConnection,onError}){
  const {d,db}=await getSdk();
  const unsubConnection=d.onValue(d.ref(db,'.info/connected'),s=>{connected=s.val()===true;onConnection?.(connected);},onError);
  const unsubData=d.onValue(d.ref(db),s=>onData?.(s.val(),Date.now()),onError);
  return ()=>{unsubConnection();unsubData()};
}
export async function watchAuth(cb){const {h,auth}=await getSdk();return h.onAuthStateChanged(auth,cb);}
export async function login(email,password){const {h,auth}=await getSdk();return h.signInWithEmailAndPassword(auth,email,password);}
export async function logout(){const {h,auth}=await getSdk();return h.signOut(auth);}
export async function write(op){
  const {d,db,auth}=await getSdk();
  if(!auth.currentUser) throw Error('請先登入。');
  if(!connected) throw Error('目前離線，無法計分。');
  const timestamp=Date.now();let reason='';
  const res=await d.runTransaction(d.ref(db),data=>{
    try{reason='';return mutate(data,op,timestamp);}
    catch(err){reason=err.message;return undefined;}
  },{applyLocally:false});
  if(!res.committed) throw Error(reason||'操作未成功，請重試。');
  return res.snapshot.val();
}
