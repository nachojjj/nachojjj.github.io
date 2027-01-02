// Cifrado y firma de avisos web (normas RFC 8291 y RFC 8292), sin librerías.
const enc=new TextEncoder();
export const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const bytes=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const cat=(...a:Uint8Array[])=>{const r=new Uint8Array(a.reduce((t,x)=>t+x.length,0));let p=0;for(const x of a){r.set(x,p);p+=x.length}return r};
async function hkdf(salt:Uint8Array,ikm:Uint8Array,info:Uint8Array,len:number){
 const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,len*8))}
const EC={name:'ECDH',namedCurve:'P-256'},DS={name:'ECDSA',namedCurve:'P-256'};
export async function encrypt(text:string,p256dh:string,auth:string,test?:{keys:CryptoKeyPair,salt:Uint8Array}){
 const ua=bytes(p256dh),keys=test?.keys??await crypto.subtle.generateKey(EC,true,['deriveBits']) as CryptoKeyPair,salt=test?.salt??crypto.getRandomValues(new Uint8Array(16));
 const as=new Uint8Array(await crypto.subtle.exportKey('raw',keys.publicKey));
 const peer=await crypto.subtle.importKey('raw',ua,EC,false,[]);
 const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:peer},keys.privateKey,256));
 const ikm=await hkdf(bytes(auth),secret,cat(enc.encode('WebPush: info\0'),ua,as),32);
 const cek=await hkdf(salt,ikm,enc.encode('Content-Encoding: aes128gcm\0'),16),nonce=await hkdf(salt,ikm,enc.encode('Content-Encoding: nonce\0'),12);
 const k=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
 const body=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},k,cat(enc.encode(text),new Uint8Array([2]))));
 return cat(salt,new Uint8Array([0,0,16,0,as.length]),as,body)}
export async function newKeys(){const k=await crypto.subtle.generateKey(DS,true,['sign','verify']) as CryptoKeyPair;
 return{publica:b64(new Uint8Array(await crypto.subtle.exportKey('raw',k.publicKey))),privada:await crypto.subtle.exportKey('jwk',k.privateKey)}}
export async function vapid(endpoint:string,publica:string,privada:JsonWebKey,sub:string){
 const j=(o:unknown)=>b64(enc.encode(JSON.stringify(o)));
 const head=j({typ:'JWT',alg:'ES256'})+'.'+j({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+12*3600,sub});
 const k=await crypto.subtle.importKey('jwk',privada,DS,false,['sign']);
 return`vapid t=${head}.${b64(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,enc.encode(head))))}, k=${publica}`}
