// Publica las fechas de MuniTrack en el Google Calendar de cada persona.
// Permiso pedido: solo crear un calendario nuevo y manejar ESE calendario. No puede ver ni tocar los demás.
import{evento,ZONA}from'./evento.ts';
const URL_=Deno.env.get('SUPABASE_URL')!,APP='https://nachojjj.github.io/MuniTrack/',VUELTA=URL_+'/functions/v1/munitrack-calendar';
const KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||'';
const ID=(Deno.env.get('GOOGLE_CLIENT_ID')||'').trim(),SECRETO=(Deno.env.get('GOOGLE_CLIENT_SECRET')||'').trim();
const SCOPE='https://www.googleapis.com/auth/calendar.app.created',CAL='https://www.googleapis.com/calendar/v3/calendars';
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
async function db(path:string,method='GET',body?:unknown,prefer=''){
 const h:Record<string,string>={apikey:KEY,'Content-Type':'application/json'};if(KEY.startsWith('ey'))h.Authorization='Bearer '+KEY;if(prefer)h.Prefer=prefer;
 const r=await fetch(URL_+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw new Error(path.split('?')[0]+' '+r.status+' '+await r.text());
 const t=await r.text();return t?JSON.parse(t):null}
async function token(p:Record<string,string>){
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:ID,client_secret:SECRETO,...p})});
 return{ok:r.ok,...await r.json()}}
async function g(t:string,url:string,method='GET',body?:unknown){
 const r=await fetch(url,{method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const x=await r.text();return{s:r.status,d:x?JSON.parse(x):null}}
const hex=async(s:string)=>[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function calendario(t:string,uid:string,perro:string){
 const r=await g(t,CAL,'POST',{summary:perro||'MuniTrack',timeZone:ZONA});if(r.s>299)throw new Error('crear calendario '+r.s);
 await db('mt_google_ev?user_id=eq.'+uid,'DELETE');await db('mt_google?user_id=eq.'+uid,'PATCH',{cal:r.d.id});return r.d.id as string}
// compara lo que hay en la app con lo ya enviado y manda solo las diferencias
async function publicar(p:any,evs:any[],perro:string){
 const k=await token({grant_type:'refresh_token',refresh_token:p.refresh});
 if(!k.ok){if(k.error==='invalid_grant')return db('mt_google?user_id=eq.'+p.user_id,'PATCH',{error:'reconectar'});throw new Error('permiso '+k.error)}
 const t=k.access_token;let cal=p.cal||await calendario(t,p.user_id,perro);
 for(let vuelta=0;vuelta<2;vuelta++){
  const antes=new Map<string,string>((await db('mt_google_ev?select=ev,huella&user_id=eq.'+p.user_id)).map((x:any)=>[x.ev,x.huella]));let perdido=false;
  for(const e of evs){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(e.data.f||'')||(e.data.ok&&!antes.has(e.id)))continue;
   const b=evento(e.data,perro,APP),huella=await hex(JSON.stringify(b)),id='md'+await hex(e.id),vieja=antes.get(e.id);antes.delete(e.id);
   if(vieja===huella)continue;
   const u=`${CAL}/${encodeURIComponent(cal)}/events`;let r=await g(t,u+'/'+id,'PUT',b);
   if(r.s===404)r=await g(t,u,'POST',{id,...b});
   if(r.s===404){perdido=true;break} // la persona borró el calendario: se crea otro
   if(r.s>299)throw new Error('evento '+r.s);
   await db('mt_google_ev','POST',{user_id:p.user_id,ev:e.id,huella},'resolution=merge-duplicates')}
  if(perdido){cal=await calendario(t,p.user_id,perro);continue}
  for(const ev of antes.keys()){
   const r=await g(t,`${CAL}/${encodeURIComponent(cal)}/events/md${await hex(ev)}`,'DELETE');
   if(r.s>299&&r.s!==404&&r.s!==410)throw new Error('borrar '+r.s);
   await db(`mt_google_ev?user_id=eq.${p.user_id}&ev=eq.${encodeURIComponent(ev)}`,'DELETE')}
  return}}
async function todos(){const l:any[]=[];for(;;){const x=await db(`mt_docs?select=id,data&col=eq.ev&order=id&limit=1000&offset=${l.length}`);l.push(...x);if(x.length<1000)return l}}
async function actualizar(){
 for(let n=0;n<5;n++){
  // una sola actualización a la vez; si entra un cambio mientras corre, da otra vuelta
  const lim=new Date(Date.now()-120000).toISOString(),[c]=await db(`mt_google_cola?id=eq.1&falta=is.true&or=(corre.is.null,corre.lt.${lim})`,'PATCH',{corre:new Date().toISOString()},'return=representation');
  if(!c)return;
  let mal=false;
  const[cf]=await db('mt_docs?select=data&col=eq.config&id=eq.main'),evs=await todos();
  for(const p of await db('mt_google?select=*&error=is.null'))try{await publicar(p,evs,cf?.data?.n||'')}catch(e){mal=true;console.error(String(e))}
  await db('mt_google_cola?id=eq.1','PATCH',{corre:null,...(mal?{}:{hecho:c.pide})});
  if(mal)return}}
const volver=(r:string)=>new Response(null,{status:302,headers:{Location:APP+'#calendar-'+r}});
Deno.serve(async req=>{
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':req.headers.get('Access-Control-Request-Headers')||'authorization,apikey,content-type,x-client-info'};
 const out=(o:unknown,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'Content-Type':'application/json'}});
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  if(req.method==='GET'){ // Google devuelve a la persona acá
   const u=new URL(req.url).searchParams,pase=u.get('state')||'',code=u.get('code');
   if(!UUID.test(pase))return volver('error');
   const[p]=await db(`mt_google_pase?pase=eq.${pase}&vence=gt.${new Date().toISOString()}`,'DELETE',undefined,'return=representation');
   if(!p||!code)return volver('error');
   const k=await token({grant_type:'authorization_code',code,redirect_uri:VUELTA});
   if(!k.ok||!k.refresh_token||!String(k.scope).includes(SCOPE)){console.error('conectar: '+(k.error||'permiso incompleto'));return volver('error')}
   await db('mt_google','POST',{user_id:p.user_id,refresh:k.refresh_token,error:null},'resolution=merge-duplicates');
   await db('mt_google_cola?id=eq.1','PATCH',{pide:new Date().toISOString()});
   await actualizar().catch(e=>console.error(String(e)));
   return volver('ok')}
  const q=await req.json().catch(()=>({}));
  if(q.actualizar){await actualizar();return out({listo:1})}
  // conectar y desconectar: solo con la sesión iniciada
  const r=await fetch(URL_+'/auth/v1/user',{headers:{apikey:KEY,Authorization:req.headers.get('Authorization')||''}}),uid=r.ok?(await r.json()).id:'';
  if(!uid||!(await db('mt_miembros?user_id=eq.'+uid)).length)return out({error:'sin sesión'},401);
  if(q.conectar){
   if(!ID||!SECRETO)return out({falta:1});
   const[p]=await db('mt_google_pase','POST',{user_id:uid},'return=representation');
   return out({url:'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:ID,redirect_uri:VUELTA,response_type:'code',scope:SCOPE,access_type:'offline',prompt:'consent',state:p.pase})})}
  if(q.desconectar){
   const[p]=await db('mt_google?user_id=eq.'+uid);
   if(p){const k=await token({grant_type:'refresh_token',refresh_token:p.refresh});
    if(k.ok){if(p.cal)await g(k.access_token,CAL+'/'+encodeURIComponent(p.cal),'DELETE');await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',body:new URLSearchParams({token:p.refresh})})}
    await db('mt_google?user_id=eq.'+uid,'DELETE')}
   return out({listo:1})}
  return out({error:'pedido inválido'},400)
 }catch(e){console.error(String(e));return out({error:'no se pudo'},500)}
});
