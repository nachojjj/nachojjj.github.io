// Guardado: copia en el equipo (sirve sin internet) + Supabase. Los cambios pendientes se envían al volver la conexión.
// base = lo que confirmó la nube; view = base + cambios todavía sin enviar (lo que se ve en pantalla)
window.connect=(()=>{
const NS='munitrack:';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(NS+k))??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(NS+k,JSON.stringify(v));return true}catch(e){return false}};

function connect(){return new Promise(resolve=>{
 const $=id=>document.getElementById(id), gate=$('gate'), say=t=>$('gmsg').textContent=t;
 if(!window.supabase){$('msg').textContent='No se pudo cargar la app. Revisá la conexión y recargá.';return resolve(null)}
 // storageKey propio: cerrar sesión acá no la cierra en MuniFlow ni en MuniList
 const sb=window.supabase.createClient(CONFIG.url,CONFIG.key,{auth:{storageKey:NS+'sesion'}});
 let started=false;
 const start=uid=>{if(started)return;started=true;gate.hidden=true;store('uid',uid);resolve(makeStore(sb,uid))};
 sb.auth.onAuthStateChange((_,session)=>{if(session)setTimeout(()=>start(session.user.id),0)});
 sb.auth.getSession().then(({data})=>{
  if(data.session)return start(data.session.user.id);
  const last=load('uid');
  if(last&&!navigator.onLine)return start(last);
  $('splash').hidden=true;gate.hidden=false});
 const creds=()=>({email:$('mail').value.trim(),password:$('pass').value});
 $('login').onsubmit=async e=>{e.preventDefault();
  say('Ingresando…');
  const{error}=await sb.auth.signInWithPassword(creds());
  if(error)say(/confirm/i.test(error.message)?'Falta confirmar el correo: abrí el mail que te llegó y tocá el enlace.':/invalid/i.test(error.message)?'Correo o contraseña incorrectos.':'No se pudo ingresar. Revisá la conexión.')};
})}

function makeStore(sb,uid){
 const BK='base:'+uid, QK='pend:'+uid;
 let base=load(BK,{}), queue=load(QK,[]), view={}, synced=false, sending=false, last=0, touched=null, clash=null;
 const subs=new Set(), msg=t=>document.getElementById('msg').textContent=t;
 let slow=0;const note=()=>{const s=document.getElementById('sync');
  if(!queue.length){clearTimeout(slow);slow=0;s.hidden=true;return}
  if(!slow)slow=setTimeout(()=>{s.textContent=navigator.onLine?'Guardando tus cambios…':'Sin conexión. Tus cambios se envían cuando vuelva.';s.hidden=false},4000)};
 function apply(m,op){const k=op.key,cur=m[k],q=uid;
  if(op.t==='merge'){if(cur)m[k]={...cur,d:{...cur.d,...op.data}}}
  else if(op.t==='set')m[k]={q,...cur,d:op.data};
  else if(op.t==='add'){if(!cur)m[k]={q,d:op.data}}
  else if(op.t==='del')delete m[k];}
 const paint=()=>{view={...base};queue.forEach(o=>apply(view,o));store(BK,base);note();subs.forEach(f=>f())};
 const persist=()=>{if(!store(QK,queue))msg('El equipo no deja guardar sin conexión.')};
 const ROW=r=>[r.col+'/'+r.id,{d:r.data,v:r.v,q:r.quien}];
 function take(row){const[k,x]=ROW(row);if(base[k]?.v>x.v)return;base[k]=x;touched?.add(k)}
 const drop=k=>{delete base[k];touched?.add(k)};
 async function send(op){
  const i=op.key.indexOf('/'),col=op.key.slice(0,i),id=op.key.slice(i+1),T=()=>sb.from('mt_docs');let r;
  if(op.t==='merge')r=await sb.rpc('mt_merge',{p_col:col,p_id:id,p_patch:op.data});
  else if(op.t==='set')r=await T().upsert({col,id,data:op.data}).select();
  else if(op.t==='add')r=await T().upsert({col,id,data:op.data},{ignoreDuplicates:true}).select();
  else r=await T().delete().eq('col',col).eq('id',id);
  if(r.error)return r;
  if(op.t==='del')drop(op.key);
  else if(r.data?.length)r.data.forEach(take);
  else if(op.t==='add'){ // ya estaba: queda lo de quien lo anotó primero, y se avisa
   const o=await T().select('*').eq('col',col).eq('id',id);if(o.error)return o;
   if(o.data[0]){take(o.data[0]);if(o.data[0].quien!==uid)clash?.(id,o.data[0].data,o.data[0].quien)}}
  else drop(op.key); // lo borraron desde otro equipo
  return r}
 async function flush(){
  if(sending)return;sending=true;
  while(queue.length){
   let r;try{r=await send(queue[0])}catch(e){r={error:e}}
   if(r.error){console.error(r.error);
    // un dato inválido no puede trabar los cambios que vienen atrás
    if(/^(22|23)/.test(r.error.code||'')){queue.shift();persist();msg('Un cambio no se pudo guardar porque tenía un dato inválido.');continue}
    if(navigator.onLine&&r.error.code)msg('No se pudo guardar en la nube. Tu cambio queda en este equipo.');break}
   queue.shift();persist();paint();
  }
  sending=false;note()}
 async function refresh(){
  if(touched)return;last=Date.now();await flush();if(touched)return;touched=new Set();
  try{
   const next={};
   for(let n=0;;n+=1000){const r=await sb.from('mt_docs').select('*').order('col').order('id').range(n,n+999);if(r.error)return;
    r.data.forEach(row=>{const[k,x]=ROW(row);next[k]=x});if(r.data.length<1000)break}
   for(const k of touched)if(base[k])next[k]=base[k];else delete next[k];
   base=next;synced=true
  }catch(e){console.error(e)}finally{touched=null;paint()}}
 function write(...ops){ops.forEach(o=>queue.push(o));persist();paint();flush()}
 const ch=sb.channel('munitrack').on('postgres_changes',{event:'*',schema:'public',table:'mt_docs'},p=>{
  if(p.eventType==='DELETE')drop(p.old.col+'/'+p.old.id);else take(p.new);paint()});
 ch.subscribe(s=>{if(s==='SUBSCRIBED'&&synced)refresh()});
 addEventListener('online',refresh);addEventListener('offline',note);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>3000)refresh()});
 setInterval(()=>{if(queue.length&&navigator.onLine)flush()},15000);
 setTimeout(()=>{paint();refresh()},0);
 return{sb,uid,write,refresh,get ready(){return synced||Object.keys(base).length>0},get synced(){return synced},
  get:k=>view[k]?.d,
  all:col=>Object.entries(view).filter(([k])=>k.startsWith(col+'/')).map(([k,x])=>[k.slice(col.length+1),x.d,x.q]).sort((a,b)=>(a[1].o||0)-(b[1].o||0)),
  onClash:f=>{clash=f},
  on:f=>{subs.add(f);f()},
  async signOut(){
   await flush();
   if(queue.length&&!confirm('Hay cambios sin sincronizar que se van a perder. ¿Cerrar sesión igual?'))return false;
   await sb.auth.signOut({scope:'local'});
   ['uid',BK,QK].forEach(k=>localStorage.removeItem(NS+k));location.reload()}
 }}
return connect;
})();
