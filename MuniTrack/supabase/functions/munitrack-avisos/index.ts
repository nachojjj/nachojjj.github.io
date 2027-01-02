// Manda los avisos de MuniTrack. No necesita contraseña: solo envía un aviso que la base ya creó, y una única vez.
// También recibe el botón "Ya está" del aviso: el número del aviso es secreto, solo lo conocen los teléfonos que lo recibieron.
import{encrypt,newKeys,vapid}from'./webpush.ts';
const URL_=Deno.env.get('SUPABASE_URL')!;
const KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||'';
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
async function db(path:string,method='GET',body?:unknown,prefer=''){
 const h:Record<string,string>={apikey:KEY,'Content-Type':'application/json'};if(KEY.startsWith('ey'))h.Authorization='Bearer '+KEY;if(prefer)h.Prefer=prefer;
 const r=await fetch(URL_+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw new Error(path.split('?')[0]+' '+r.status+' '+await r.text());
 const t=await r.text();return t?JSON.parse(t):null}
async function claves(){
 let[k]=await db('mt_claves?id=eq.1');
 if(!k){await db('mt_claves','POST',{id:1,...await newKeys()},'resolution=ignore-duplicates');[k]=await db('mt_claves?id=eq.1')}
 return k}
Deno.serve(async req=>{
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':req.headers.get('Access-Control-Request-Headers')||'authorization,apikey,content-type,x-client-info'};
 const out=(o:unknown,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'Content-Type':'application/json'}});
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const q=await req.json().catch(()=>({}));
  if(q.clave)return out({clave:(await claves()).publica});
  if(q.hecho){
   if(!UUID.test(q.hecho)||!UUID.test(q.u||''))return out({error:'pedido inválido'},400);
   const[a]=await db(`mt_avisos?select=accion&id=eq.${q.hecho}&accion=not.is.null&creado=gt.${new Date(Date.now()-86400000).toISOString()}`),[m]=await db('mt_miembros?user_id=eq.'+q.u);
   if(!a||!m)return out({error:'el aviso venció'},404);
   const{c,d,h}=a.accion;
   await db('mt_docs','POST',{col:'marca',id:`${c}|${d}|${h}`,data:{c,d,h,o:Date.now()},quien:q.u},'resolution=ignore-duplicates');
   return out({listo:1})}
  if(!UUID.test(q.id||''))return out({error:'pedido inválido'},400);
  const lim=new Date(Date.now()-600000).toISOString();
  const[a]=await db(`mt_avisos?id=eq.${q.id}&enviado=is.null&creado=gt.${lim}`,'PATCH',{enviado:new Date().toISOString()},'return=representation');
  if(!a)return out({enviados:0});
  const k=await claves(),eq=await db('mt_equipos?select=*'+(a.para?'&user_id=eq.'+a.para:''));
  const res=await Promise.all(eq.map(async(e:any)=>{try{
   const msg=JSON.stringify({titulo:a.titulo,texto:a.texto,marca:a.marca,...(a.accion?{hecho:a.id,u:e.user_id}:{})});
   const r=await fetch(e.endpoint,{method:'POST',body:await encrypt(msg,e.p256dh,e.auth),signal:AbortSignal.timeout(10000),
    headers:{TTL:'14400',Urgency:'high','Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',Authorization:await vapid(e.endpoint,k.publica,k.privada,'https://nachojjj.github.io/MuniTrack/')}});
   await r.body?.cancel();
   // el equipo desinstaló la app o quitó el permiso
   if(r.status===404||r.status===410)await db('mt_equipos?endpoint=eq.'+encodeURIComponent(e.endpoint),'DELETE');
   return r.status}catch(x){return String(x).slice(0,80)}}));
  await db('mt_avisos?id=eq.'+a.id,'PATCH',{resultado:res.join(', ')||'sin equipos'});
  return out({enviados:res.filter(s=>typeof s==='number'&&s<300).length})
 }catch(e){console.error(e);return out({error:'no se pudo enviar'},500)}
});
