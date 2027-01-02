const $=id=>document.getElementById(id);
let db=null, view='hoy', filtro='todo', busca='', sel='', mes='', dia='', gst=null;
const pref=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('munitrack:'+k));localStorage.setItem('munitrack:'+k,JSON.stringify(v))}catch(e){return null}};
const ancho=matchMedia('(min-width:900px)');
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function el(t,props,...kids){const e=Object.assign(document.createElement(t),props);e.append(...kids.filter(k=>k!=null&&k!==''));return e}
const F=(e,f)=>{e.dataset.f=f;return e};
// redibuja sin perder el foco del teclado (data-f identifica cada control)
function swap(box,nodes){const a=document.activeElement,f=box.contains(a)&&a.dataset.f,sl=box.scrollLeft;box.replaceChildren(...nodes.filter(Boolean));if(sl)box.scrollLeft=sl;if(f)[...box.querySelectorAll('[data-f]')].find(n=>n.dataset.f===f)?.focus({preventScroll:true})}
function sure(b,text,fn){let t;const base=b.textContent,off=()=>{clearTimeout(t);delete b.dataset.sure;b.textContent=base};
 b.onclick=e=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent=text;t=setTimeout(off,4000);return}off();fn(e)};return b}
const btn=(t,fn,cls='')=>el('button',{type:'button',textContent:t,className:cls,onclick:fn});
const ico=(k,cls='ic')=>{const s=el('span',{className:cls});s.innerHTML=pix(T[k].ic,T[k].co);return s};

// ---------- fechas: siempre "2027-01-11" y "22:00" ----------
const hoy=()=>new Date().toLocaleDateString('sv'), ahora=()=>new Date().toTimeString().slice(0,5);
const ms=f=>Date.parse(f+'T00:00:00Z'), dias=(a,b)=>Math.round((ms(b)-ms(a))/864e5), mas=(f,n)=>new Date(ms(f)+n*864e5).toISOString().slice(0,10);
const esF=f=>/^\d{4}-\d{2}-\d{2}$/.test(f||'')&&!isNaN(ms(f));
const DIA=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const SEM=['dom','lun','mar','mié','jue','vie','sáb'], MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const corta=f=>+f.slice(8)+'/'+ +f.slice(5,7)+(f.slice(0,4)===hoy().slice(0,4)||Math.abs(dias(f,hoy()))<60?'':'/'+f.slice(0,4));
const larga=f=>SEM[new Date(ms(f)).getUTCDay()]+' '+corta(f);
const pl=(n,a,b)=>n+' '+(n===1?a:b);
const rel=f=>{const d=dias(hoy(),f);return d===0?'hoy':d===1?'mañana':d===-1?'ayer':d>0?'faltan '+pl(d,'día','días'):'hace '+pl(-d,'día','días')};
// años, meses y días cumplidos
function edad(a,b){let y=+b.slice(0,4)-+a.slice(0,4),m=+b.slice(5,7)-+a.slice(5,7),d=+b.slice(8)-+a.slice(8);
 if(d<0){m--;d+=new Date(Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,0)).getUTCDate()}if(m<0){y--;m+=12}return{y,m,d}}
function edadT(a,b){const{y,m,d}=edad(a,b),p=[y&&pl(y,'año','años'),m&&pl(m,'mes','meses'),(d||(!y&&!m))&&pl(d,'día','días')].filter(Boolean);
 return p.length>1?p.slice(0,-1).join(', ')+' y '+p.at(-1):p[0]}
const num=s=>{const n=parseFloat(String(s??'').replace(',','.'));return n>0&&n<1000?Math.round(n*1000)/1000:''};
const nu=n=>String(n).replace('.',',');

// ---------- datos ----------
const T={
 sintoma:{n:'Síntoma o algo raro',c:'Síntomas',ic:THERM,co:ORG},
 visita:{n:'Visita al veterinario',c:'Visitas',ic:HEALTH,co:RED},
 nota:{n:'Nota',c:'Notas',ic:NOTE,co:SKY},
 peso:{n:'Peso',c:'Peso',ic:SCALE,co:BLUE},
 cuidado:{n:'Cuidado diario',c:'Cuidados',ic:CLOCK,co:PINK},
 despa:{n:'Desparasitación',c:'Dosis',ic:PILL,co:GREEN},
 pulgas:{n:'Pulgas y garrapatas',c:'Dosis',ic:BUG,co:BRN},
 vacuna:{n:'Vacuna',c:'Vacunas',ic:SYR,co:TEAL},
 castra:{n:'Castración',c:'Castración',ic:CUT,co:PUR},
 otro:{n:'Otra fecha',c:'Otras',ic:CAL,co:GRY}};
const UN=['ml','comprimido','pipeta'];
const evs=()=>db?db.all('ev').filter(([,d])=>T[d.t]&&esF(d.f)):[], cuidados=()=>db?db.all('cuidado').filter(([,c])=>esF(c.f)&&Array.isArray(c.hs)):[], pregs=()=>db?db.all('preg'):[];
const conf=()=>db?.get('config/main')||{}, perro=()=>conf().n||'Tu perro';
const yo=()=>db.get('config/'+db.uid)?.n, quien=q=>q===db.uid?'vos':db.get('config/'+q)?.n||'la otra persona';
const merge=(key,data)=>({t:'merge',key,data}), del=key=>({t:'del',key}), set=(key,data)=>({t:'set',key,data});
const orden=(a,b)=>b[1].f.localeCompare(a[1].f)||(b[1].h||'').localeCompare(a[1].h||'')||(b[1].o||0)-(a[1].o||0);
const hechos=()=>evs().filter(([,d])=>d.ok).sort(orden), futuros=()=>evs().filter(([,d])=>!d.ok).sort((a,b)=>-orden(a,b));
const pesos=()=>{const m={};for(const[id,d]of hechos())if(num(d.kg)&&(d.t==='peso'||!m[d.f]))m[d.f]={id,f:d.f,kg:num(d.kg)};return Object.values(m).sort((a,b)=>a.f.localeCompare(b.f))};
const abiertos=()=>hechos().filter(([,d])=>d.t==='sintoma'&&d.ab&&!d.fin);
const dosis=d=>d.ml?nu(d.ml)+' '+(d.un||'ml')+(d.un&&d.un!=='ml'&&d.ml>1?'s':''):'';
const titulo=d=>d.t==='vacuna'||d.t==='sintoma'||d.t==='otro'||d.t==='cuidado'?d.n||T[d.t].n:d.t==='peso'?nu(d.kg)+' kg':d.t==='visita'?'Visita'+(d.vet?' con '+d.vet:' al veterinario'):d.t==='despa'?'Desparasitación interna':T[d.t].n;
// visita: todo lo que dijo va junto (hal y txt son los nombres viejos)
const dicho=d=>[d.dijo,d.hal,d.txt].filter(Boolean).join('\n');
const VIS=[['hizo','Qué le hizo o le dio',HEALTH,RED],['dijo','Qué dijo',SAY,SKY],['ind','Qué indicaciones dejó',LIST,GREEN]];
const resumen=d=>d.t==='visita'?d.mot||dicho(d)||d.hizo||d.ind:d.t==='vacuna'?[d.marca,d.vet&&'la dio '+d.vet].filter(Boolean).join(', '):d.t==='despa'||d.t==='pulgas'?[d.farm,dosis(d),d.kg&&'con '+nu(d.kg)+' kg'].filter(Boolean).join(', '):d.txt||'';

// turnos de un cuidado en un día
const marcaId=(c,d,h)=>c+'|'+d+'|'+h;
const turnos=(c,d)=>d<c.f||(c.hasta&&d>c.hasta)||(c.fin&&d>c.fin)?[]:[...c.hs].sort().filter(h=>d>c.f||h>=(c.h1||''));
const marcaDe=(id,d,h)=>{const k='marca/'+marcaId(id,d,h);return db.get(k)&&marcas.get(marcaId(id,d,h))};
let marcas=new Map();
const activo=c=>!c.fin&&(!c.hasta||c.hasta>=hoy());

// ---------- hoy ----------
let verDias=false;
function drawHero(){
 const c=conf(),p=pesos().at(-1),n=esF(c.nace)&&c.nace<=hoy()?dias(c.nace,hoy()):null;
 const par=(x,u)=>el('span',{},el('b',{textContent:x}),u),b=F(el('button',{type:'button',id:'edad'}),'edad');
 // mantener apretado o pasar el mouse muestra el total de días
 const texto=()=>{const e=n===null?null:edad(c.nace,hoy());b.replaceChildren(...(!e?['¿Cuándo nació?']:verDias?[par(n,n===1?'día':'días')]:
  [e.y&&par(e.y,e.y===1?'año':'años'),e.m&&par(e.m,e.m===1?'mes':'meses'),(e.d||n===0)&&par(e.d,e.d===1?'día':'días')].filter(Boolean)));
  b.setAttribute('aria-label',n===null?'Completar la fecha de nacimiento':'Edad: '+edadT(c.nace,hoy())+', '+pl(n,'día','días')+' en total')};
 const ver=v=>{if(n===null||v===verDias)return;b.style.minWidth=b.offsetWidth+'px';verDias=v;texto()};texto();
 b.onpointerenter=e=>{if(e.pointerType==='mouse')ver(true)};b.onpointerdown=e=>{if(e.pointerType!=='mouse')ver(true)};
 b.onpointerleave=b.onpointerup=b.onpointercancel=e=>{if(e.type==='pointerup'&&e.pointerType==='mouse')return;ver(false)};
 b.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&n!==null){e.preventDefault();ver(!verDias)}};b.onblur=()=>ver(false);b.oncontextmenu=e=>e.preventDefault();
 b.onclick=()=>{if(n===null)openCfg()};
 const k=F(el('button',{type:'button',id:'kilos',onclick:()=>p?go('libreta'):openForm('peso')},p?par(nu(p.kg),'kg'):'Anotar peso'),'kilos');if(p)k.setAttribute('aria-label','Peso: '+nu(p.kg)+' kilos. Ver la evolución');
 swap($('hero'),[el('img',{src:LOGO,alt:''}),el('div',{className:'nom',textContent:perro()}),el('div',{className:'dt'},b,k)])}
const LOGO=document.querySelector('.brand img').src;
function drawAbiertos(){
 swap($('abiertos'),abiertos().map(([id,d])=>el('div',{className:'card prob'},el('div',{className:'r'},ico('sintoma'),
  F(el('button',{type:'button',className:'nm',onclick:()=>irA(id)},d.n,el('small',{textContent:'Problema abierto, empezó '+(dias(d.f,hoy())?rel(d.f):'hoy')})),'ab'+id),
  F(btn('Se resolvió',()=>cerrar(id)),'re'+id)))))}
const cerrar=id=>{db.write(merge('ev/'+id,{fin:hoy()}));info('"'+db.get('ev/'+id).n+'" quedó resuelto.')};
function turno(id,c,d,h){
 const m=marcaDe(id,d,h),pas=d<hoy()||h<=ahora(),k=marcaId(id,d,h);
 const b=F(el('button',{type:'button',className:'tu'+(m?' si':pas?' ya':'')},el('span',{className:'box',textContent:m?'✓':'',ariaHidden:'true'}),
  el('span',{},el('b',{textContent:(d<hoy()?'Ayer ':'')+h}),el('small',{textContent:m?cap(quien(m.q))+(m.d.o?', '+new Date(m.d.o).toTimeString().slice(0,5):''):pas?'Falta marcarlo':'Más tarde'}))),'t'+k);
 b.setAttribute('aria-pressed',String(!!m));b.setAttribute('aria-label',c.n+', '+(d<hoy()?'ayer ':'')+h+(m?', hecho por '+quien(m.q):', sin marcar'));
 if(m){let t;b.onclick=()=>{if(b.dataset.sure){clearTimeout(t);return db.write(del('marca/'+k))}b.dataset.sure=1;const s=b.querySelector('small'),o=s.textContent;s.textContent='¿Desmarcar?';t=setTimeout(()=>{delete b.dataset.sure;s.textContent=o},4000)}}
 else b.onclick=()=>{db.write({t:'add',key:'marca/'+k,data:{c:id,d,h,o:Date.now()}});navigator.vibrate?.(25);[...document.querySelectorAll('.tu')].find(x=>x.dataset.f==='t'+k)?.classList.add('pum')};
 return b}
function semana(id,c){ // últimos 7 días: lleno, a medias o sin registrar
 const s=el('div',{className:'sem'});let t=0,n=0;
 for(let i=6;i>=0;i--){const d=mas(hoy(),-i),l=turnos(c,d).filter(h=>d<hoy()||h<=ahora()||marcaDe(id,d,h)),x=l.filter(h=>marcaDe(id,d,h)).length;t+=x;n+=l.length;
  s.append(el('i',{className:!l.length?'n':x===l.length?'t':x?'p':'',title:corta(d)+': '+(l.length?x+' de '+l.length:'no tocaba')}))}
 s.append(el('span',{textContent:n?t+' de '+n+' en la última semana':'Empieza '+rel(c.f)}));return s}
function drawCuid(){
 const l=cuidados().filter(([,c])=>activo(c)),ay=mas(hoy(),-1);
 const filas=l.map(([id,c])=>{
  // un turno de anoche sin marcar sigue a la vista hasta 12 horas después
  const ts=[...turnos(c,ay).filter(h=>!marcaDe(id,ay,h)&&Date.now()-new Date(ay+'T'+h).getTime()<432e5).map(h=>[ay,h]),...turnos(c,hoy()).map(h=>[hoy(),h])];
  return el('li',{className:'cu'},el('div',{className:'r'},F(el('button',{type:'button',className:'nm',ariaLabel:'Editar '+c.n,onclick:()=>openForm('cuidado',c,id)},c.n,el('small',{textContent:cada(c)+(c.av?'':', sin aviso')+(c.hasta?', hasta el '+corta(c.hasta):'')})),'c'+id)),
   ts.length?el('div',{className:'turnos'},...ts.map(([d,h])=>turno(id,c,d,h))):null,semana(id,c))});
 swap($('cuid'),[el('div',{className:'lh'},el('h2',{textContent:'Cuidados de hoy'}),F(btn('+ Cuidado',()=>openForm('cuidado'),'link'),'nc')),
  filas.length?el('ul',{},...filas):null]);
 // sin cuidados activos queda al final y en una línea; con alguno, sube arriba de las fechas
 $('hoy').classList.toggle('concu',!!filas.length)}
const cada=c=>c.hs.length===1?'Una vez por día':'Cada '+24/c.hs.length+' horas';
function futuro([id,d]){
 const n=dias(hoy(),d.f),det=d.t==='visita'?d.mot:resumen(d),q=d.t==='visita'&&futuros().find(x=>x[1].t==='visita')[0]===id?pregs().length:0;
 const fal=el('span',{className:'falta'+(n<0?' mal':n<=7?' pronto':''),ariaHidden:'true'},...(n===0?['Hoy']:n===1?['Mañana']:[n<0?'hace':'',el('b',{textContent:Math.abs(n)}),n===-1?'día':'días']));
 const nm=F(el('button',{type:'button',className:'nm',onclick:()=>openForm(d.t,d,id)},titulo(d),el('small',{className:'cu2',textContent:cap(DIA[new Date(ms(d.f)).getUTCDay()])+' '+corta(d.f)+(d.h?', '+d.h+' h':'')}),det?el('small',{textContent:det}):null),'p'+id);
 nm.setAttribute('aria-label',titulo(d)+', '+rel(d.f)+', '+larga(d.f)+(d.h?' a las '+d.h:'')+'. Editar');
 let pq=null;if(q){pq=F(btn('Ver '+pl(q,'pregunta','preguntas'),openPregs,'npq'),'q'+id);pq.insertAdjacentHTML('afterbegin',pix(SAY,SKY))}
 return el('li',{className:'px1'},fal,el('div',{style:'flex:1;min-width:0'},nm,pq),
  F(el('button',{type:'button',className:'tilde',ariaLabel:'Marcar como hecha: '+titulo(d),title:'Marcar como hecha',onclick:()=>openForm(d.t,{...d,f:n>0?hoy():d.f,ok:1,plan:d.f},id)},el('i')),'h'+id))}
function drawProx(){
 const l=futuros(),sin=gst&&!gst.error&&!gst.mio;
 swap($('prox'),[el('div',{className:'lh'},el('h2',{textContent:'Próximas fechas'}),F(btn('Ver calendario',()=>{$('cald').showModal()},'link mov'),'vc')),
  l.length&&(sin||gst?.mal)?el('div',{style:'padding:0 14px 12px'},el('p',{className:'nota ojo'},gst.mal?'Google Calendar se desconectó, así que estas fechas no te avisan. ':'Estas fechas todavía no te avisan. ',F(btn('Conectar Google Calendar',openCfg,'link'),'gc'))):null,
  l.length?el('ul',{},...l.map(futuro)):el('p',{className:'mut empty',textContent:'No hay nada agendado. Anotá la próxima vacuna, dosis o visita.'})])}
function drawPregs(){
 const l=pregs(),box=$('pregs'),inp=box.querySelector('input'),v=inp?.value||'';
 const i=F(el('input',{maxLength:200,value:v,placeholder:'Escribí una pregunta',ariaLabel:'Pregunta nueva',enterKeyHint:'done'}),'pi');
 const f=el('form',{},i,el('button',{className:'on',textContent:'Anotar'}));
 f.onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(!t||!db)return;i.value='';db.write(set('preg/'+nid(),{txt:t,o:Date.now()}))};
 swap(box,[el('section',{className:'card list pq'},el('div',{className:'lh'},el('h2',{textContent:'Preguntas para el veterinario'})),l.length?el('ul',{style:'margin-bottom:10px'},...l.map(([id,p])=>el('li',{},el('span',{},p.txt,p.r?el('small',{textContent:p.r}):null),F(bin(p.txt,()=>db.write(del('preg/'+id))),'b'+id)))):null,
  l.length?el('div',{className:'ab'},F(btn('Abrir para responder en la visita',openPregs,'wide'),'ap')):null,f)])}
// una pregunta con su respuesta. Se usa igual en la lista grande y dentro de la visita; la respuesta se guarda sola
function pregunta([id,p]){
 const box=el('div',{className:'qr'});let t;
 const armar=()=>{const a=el('textarea',{id:'r'+id,className:'crece',rows:1,maxLength:2000,value:db.get('preg/'+id)?.r??p.r??'',placeholder:'Qué respondió'}),g=()=>{clearTimeout(t);if(db.get('preg/'+id)&&(db.get('preg/'+id).r||'')!==a.value.trim())db.write(merge('preg/'+id,{r:a.value.trim()}))};
  a.oninput=()=>{clearTimeout(t);t=setTimeout(g,600)};a.onblur=g;box.guardar=g;box.className='qr';
  const x=el('button',{type:'button',className:'x',textContent:'✕',ariaLabel:'Descartar: '+p.txt,title:'Descartar',onclick:()=>{g();const v=db.get('preg/'+id)||p;box.guardar=null;db.write(del('preg/'+id));box.className='qr no';
   const u=btn('Deshacer',()=>{db.write(set('preg/'+id,v));p=v;armar();box.querySelector('textarea').focus()});box.replaceChildren(el('span',{textContent:'Pregunta descartada'}),u);u.focus()}});
  box.replaceChildren(el('label',{htmlFor:'r'+id,textContent:p.txt}),x,a)};
 armar();return box}
function openPregs(){const l=pregs();$('pqb').replaceChildren(...l.map(pregunta));$('pqd').showModal();$('pqd').querySelector('.x').focus()}
$('pqv').onclick=()=>{$('pqd').querySelectorAll('.qr').forEach(q=>q.guardar?.());$('pqd').close();const v=futuros().find(([,d])=>d.t==='visita'&&d.f<=mas(hoy(),1));v?openForm('visita',{...v[1],f:hoy(),ok:1},v[0]):openForm('visita')};
function bin(name,fn){const b=el('button',{type:'button',className:'bin',ariaLabel:'Borrar '+name});let t;const ic=()=>{delete b.dataset.sure;b.innerHTML=pix(BIN,BLUE)};ic();
 b.onclick=()=>{if(b.dataset.sure){clearTimeout(t);return fn()}b.dataset.sure=1;b.textContent='¿Borrar?';t=setTimeout(ic,4000)};return b}

// ---------- calendario ----------
function drawCal(){
 mes=mes||hoy().slice(0,7);const ini=mes+'-01',des=(new Date(ms(ini)).getUTCDay()+6)%7,n=new Date(Date.UTC(+mes.slice(0,4),+mes.slice(5),0)).getUTCDate(),por={};
 for(const e of evs())(por[e[1].f]=por[e[1].f]||[]).push(e);
 const mover=k=>{const d=new Date(Date.UTC(+mes.slice(0,4),+mes.slice(5)-1+k,1));mes=d.toISOString().slice(0,7);dia='';drawCal()};
 document.querySelectorAll('.mcal').forEach((box,x)=>{
  const g=el('div',{className:'mg'},...['L','M','M','J','V','S','D'].map(t=>el('span',{textContent:t,ariaHidden:'true'})),...Array.from({length:des},()=>el('span')));
  for(let i=1;i<=n;i++){const f=mes+'-'+String(i).padStart(2,'0'),l=por[f]||[];
   const b=F(el('button',{type:'button',className:(f===hoy()?'hoy ':'')+(f===dia?'sel':''),onclick:()=>{dia=f===dia?'':f;drawCal()}},String(i),
    el('em',{},...l.slice(0,3).map(([,d])=>{const s=el('i',{className:d.ok?'':'f'});s.style.setProperty('--c',T[d.t].co[1]);return s}))),'d'+f);
   b.setAttribute('aria-label',larga(f)+(l.length?': '+l.map(([,d])=>titulo(d)+(d.ok?'':', falta')).join('; '):''));g.append(b)}
  const det=dia.startsWith(mes)?el('div',{className:'md'},el('b',{textContent:cap(larga(dia))+', '+rel(dia)}),
   ...(por[dia]||[]).map(([id,d])=>el('button',{type:'button',className:'e',onclick:()=>{$('cald').close();d.ok?irA(id):openForm(d.t,d,id)}},ico(d.t),el('span',{},titulo(d),el('small',{className:'mut',style:'display:block;font-weight:400',textContent:d.ok?'Hecho':'Falta'})))),
   btn(dia>hoy()?'Agendar algo ese día':'Anotar algo ese día',()=>{$('cald').close();openTipos(dia)})):null;
  swap(box,[el('div',{className:'mh'},F(el('button',{type:'button',textContent:'‹',ariaLabel:'Mes anterior',onclick:()=>mover(-1)}),'m-'),el('h2',{textContent:cap(MES[+mes.slice(5)-1])+' '+mes.slice(0,4)}),F(el('button',{type:'button',textContent:'›',ariaLabel:'Mes siguiente',onclick:()=>mover(1)}),'m+')),g,
   el('p',{className:'mut',style:'margin-top:6px;font-size:12px',textContent:'Cuadrado lleno: hecho. Hueco: falta.'}),det])})}

// ---------- historia ----------
const FIL={todo:['Todo',PAW,BRN],visita:['Visitas'],sintoma:['Síntomas'],cuidado:['Cuidados'],dosis:['Vacunas y dosis',SYR,TEAL,['vacuna','despa','pulgas','castra']],peso:['Peso'],nota:['Notas',NOTE,SKY,['nota','otro']]};
const pasa=d=>filtro==='todo'||(FIL[filtro][3]||[filtro]).includes(d.t);
const todas=()=>[...hechos(),...cuidados().filter(([,c])=>c.f<=hoy()).map(([id,c])=>[id,{...c,t:'cuidado',h:c.h1}])].sort(orden);
function filasDe(id,d){ // lo que muestra la ficha
 const c=conf(),r=[];const p=(a,b,i)=>{if(b)r.push([a,b,i])};
 if(d.t==='visita'){p('Quién lo atendió',d.vet);p('Motivo',d.mot);for(const[n,t,ic,co]of VIS)p(t,n==='dijo'?dicho(d):d[n],[ic,co]);p('Peso ese día',d.kg&&nu(d.kg)+' kg');for(const x of d.preg||[])typeof x==='string'?p(x,'Sin respuesta anotada','pre'):p(x.p,x.r,'pre')}
 if(d.t==='vacuna'){p('Marca',d.marca);p('Fecha de aplicación',cap(larga(d.f)));p('Fecha de vencimiento',d.prox&&cap(larga(d.prox))+', '+rel(d.prox));p('Quién se la administró',d.vet)}
 if(d.t==='despa'||d.t==='pulgas'){p('Fármaco',d.farm);p('Peso',d.kg&&nu(d.kg)+' kg');p('Dosis',dosis(d));p('Próxima dosis',d.prox&&cap(larga(d.prox)));p('Quién se la dio',d.vet)}
 if(d.t==='castra')p('Quién la hizo',d.vet);
 if(d.t==='sintoma')p('Estado',d.fin?'Resuelto el '+corta(d.fin)+(dias(d.f,d.fin)?', duró '+pl(dias(d.f,d.fin),'día','días'):', el mismo día'):d.ab?'Sigue abierto':'Fue algo puntual');
 if(d.t==='cuidado'){p('Cada cuánto',cada(d)+', a las '+[...d.hs].sort().join(', '));p('Estado',d.fin?'Terminado el '+corta(d.fin):d.hasta&&d.hasta<hoy()?'Terminó el '+corta(d.hasta):'En curso');
  const fin=[d.fin,d.hasta,hoy()].filter(Boolean).sort()[0];let t=0,n=0;for(let f=d.f;f<=fin;f=mas(f,1))for(const h of turnos(d,f)){if(f===hoy()&&h>ahora()&&!marcaDe(id,f,h))continue;n++;if(marcaDe(id,f,h))t++}p('Registrado',n&&t+' de '+pl(n,'turno','turnos'))}
 if(d.t!=='visita')p('Detalles',d.txt);if(esF(c.nace)&&c.nace<=d.f)p('Edad ese día',edadT(c.nace,d.f));return r}
// enlaces en los dos sentidos: síntoma <-> visita <-> cuidado o próxima fecha
function lazos(id,d){const r=[],e=evs(),p=(t,x)=>x&&r.push([t,...x]);
 (d.por||[]).forEach(k=>p('Fue por',e.find(x=>x[0]===k)));e.filter(x=>x[1].por?.includes(id)).sort(orden).forEach(x=>p(x[1].ok?'Lo vieron en':'Lo van a ver en',x));
 const dc=d.de&&e.find(x=>x[0]===d.de);if(dc)p(d.t==='cuidado'?'Lo indicaron en':'Viene de',dc);
 cuidados().filter(x=>x[1].de===id).forEach(([k,c])=>p('Cuidado indicado',[k,{...c,t:'cuidado'}]));
 if(d.hj)p(d.t==='vacuna'?'Se renueva':'Lo que sigue',e.find(x=>x[0]===d.hj));return r}
function ficha(id,d){
 const f=filasDe(id,d),l=lazos(id,d),b=[];
 if(d.t==='sintoma'&&d.ab)b.push(d.fin?btn('Volver a abrir',()=>db.write(merge('ev/'+id,{fin:''}))):btn('Se resolvió',()=>cerrar(id),'on'));
 if(d.t==='sintoma'&&!d.fin)b.push(btn('Cargar la visita',()=>openForm('visita',{por:[id]})));
 if(d.t==='visita')b.push(btn('Sumar cuidado diario',()=>openForm('cuidado',{de:id})));
 b.push(btn('Editar',()=>openForm(d.t,d,id)));
 return el('div',{className:'fch'},el('dl',{},...f.map(([a,x,i])=>{const t=el('dt',{});if(Array.isArray(i))t.innerHTML=pix(...i);t.append(a);return el('div',{className:i==='pre'?'pre':i?'gr2':''},t,el('dd',{textContent:x}))})),
  l.length?el('div',{className:'lk'},...l.map(([t,k,x])=>{const q=el('button',{type:'button',onclick:()=>{if(x.ok||x.t==='cuidado')return irA(k);$('fd').close();openForm(x.t,x,k)}},ico(x.t,''),el('span',{},el('small',{textContent:t}),titulo(x)+', '+corta(x.f)));return q})):null,el('div',{className:'bt'},...b))}
// la ficha completa: panel al costado en PC, ventana a todo el ancho en el teléfono
const detalle=(id,d)=>{const es=estado(d);return[el('div',{className:'fcab'},ico(d.t),el('div',{},el('h2',{textContent:titulo(d)}),el('p',{textContent:cap(DIA[new Date(ms(d.f)).getUTCDay()])+' '+corta(d.f)+(d.h&&d.t!=='cuidado'?', '+d.h+' h':'')}),es?el('span',{className:'tag '+es[0],textContent:es[1]}):null)),ficha(id,d)]};
const estado=d=>d.t==='sintoma'&&d.ab&&!d.fin?['mal','Abierto']:d.t==='sintoma'&&d.fin?['ok','Resuelto']:d.t==='cuidado'&&activo(d)?['pronto','En curso']:null;
const X=[6,22,22,6];
const mapc=el('div'),roads=el('div',{ariaHidden:'true'}),dog=el('img',{id:'dog',src:LOGO,alt:''});$('map').append(roads,mapc,dog);
let hsig='';
function drawHist(force){
 const t=todas(),sig=JSON.stringify([t,evs().filter(([,d])=>!d.ok),filtro,busca,sel,ancho.matches,hoy(),conf(),marcas.size]);if(!force&&sig===hsig)return;hsig=sig;
 swap($('hf'),Object.entries(FIL).map(([k,[n,ic,co]])=>{const s=el('span');s.innerHTML=pix(ic||T[k].ic,co||T[k].co);return F(el('button',{type:'button',className:filtro===k?'on':'',ariaPressed:String(filtro===k),onclick:()=>{filtro=k;sel='';drawHist()}},s,n),'f'+k)}));
 const q=norm(busca),l=t.filter(([,d])=>pasa(d)&&(!q||norm([titulo(d),T[d.t].n,d.mot,d.hizo,dicho(d),d.ind,d.vet,d.farm,d.marca,...(d.preg||[]).map(x=>x.p?x.p+' '+x.r:x)].join(' ')).includes(q)));
 if(ancho.matches&&!l.some(([id])=>id===sel))sel=l[0]?.[0]||'';
 const c=conf(),nace=esF(c.nace)?c.nace:'',items=[...l],libre=filtro==='todo'&&!q;
 // cumplemeses del primer año y después cumpleaños: señales en el camino
 if(nace&&libre)for(let m=1;m<400;m++){const d=new Date(Date.UTC(+nace.slice(0,4),+nace.slice(5,7)-1+m,1)),u=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(u,+nace.slice(8)));const f=d.toISOString().slice(0,10);
  if(f>hoy())break;if(m<12||m%12===0)items.push(['h'+m,{t:'hito',f,h:'',o:-1,n:'Cumplió '+(m%12?pl(m,'mes','meses'):pl(m/12,'año','años'))}])}
 items.sort(orden);
 const out=[];let ol=null,zm='',n=0;const pos=()=>X[n++%4];
 const nodo=(cls,big)=>{const li=el('li',{className:cls});li._x=pos();return li};
 const deco=(li,i)=>{const[k,m,co]=[['tree',TREE,['#a4c5af','#89a477','#546756']],['bush',BUSH,['#a4c5af','#89a477','#546756']],['bone',BONE,['#f1f6f0','#d5d6db','#bbc3d0']]][i%3];const s=el('span',{className:'dec '+k,ariaHidden:'true'});s.innerHTML=pix(m,co);li.append(s);return s};
 {const li=nodo('hoyn');const s=F(el('button',{type:'button',className:'stop big',ariaLabel:'Ir al principio',onclick:()=>elegir('')}),'hoy');s.innerHTML=pix(PAW,BRN);li.append(s,el('span',{className:'hito',textContent:'Hoy'+(nace?', '+edadT(nace,hoy()):'')}));out.push(ol=el('ol',{},li))}
 items.forEach(([id,d],i)=>{
  if(d.f.slice(0,7)!==zm){zm=d.f.slice(0,7);const z=el('div',{className:'zona',id:'z'+zm},el('h2',{},cap(MES[+zm.slice(5)-1])+' '+zm.slice(0,4)));ol=el('ol');out.push(z,ol)}
  const li=nodo(d.t==='hito'?'':id===sel?'sel':'');li.dataset.id=id;
  if(d.t==='hito'){const s=el('span',{className:'stop',ariaHidden:'true'});s.style.setProperty('--c',ORG[1]);s.innerHTML=pix(FLAG,ORG);li.append(s,el('span',{className:'hito',textContent:d.n}));const x=deco(li,i);x.style.cssText='right:18px;margin-top:6px'}
  else{const s=F(el('button',{type:'button',className:'stop',tabIndex:-1,ariaHidden:'true',onclick:()=>elegir(id)}),'s'+id),e=estado(d);s.style.setProperty('--c',T[d.t].co[1]);s.innerHTML=pix(T[d.t].ic,T[d.t].co);if(e?.[0]==='mal')s.append(el('span',{className:'al',textContent:'!'}));
   const lz=lazos(id,d).filter(z=>/Fue por|Lo vieron/.test(z[0])),res=resumen(d);
   const cab=F(el('button',{type:'button',onclick:()=>elegir(id)},el('span',{className:'cu1'},el('span',{textContent:cap(larga(d.f))+(d.h&&d.t!=='cuidado'?', '+d.h:'')}),el('span',{textContent:rel(d.f)})),el('h3',{textContent:titulo(d)}),res?el('p',{className:'s',textContent:res}):null,
    lz.length?el('p',{className:'s mut',textContent:lz[0][0]+': '+titulo(lz[0][2])}):null,e?el('span',{className:'tag '+e[0],textContent:e[1]}):null),'e'+id);
   const b=el('article',{className:'bub'},cab);b.style.setProperty('--c',T[d.t].co[1]);li.append(s,el('div',{className:'p'},b));
   if(ancho.matches&&i%2){const x=deco(li,(i>>1)+1);x.style.cssText='left:calc(var(--g) + 480px + '+(i*53%70)+'px);margin-top:14px'}}
  ol.append(li)});
 if(!l.length)out.push(el('div',{className:'bub',style:'margin:0 0 20px var(--g);padding:12px'},el('p',{style:'margin:0',textContent:t.length?'No hay nada con ese filtro.':'Acá se va armando su historia. Empezá por la última visita al veterinario o una nota.'}),el('div',{style:'margin-top:10px'},t.length?btn('Mostrar todo',()=>{filtro='todo';busca=$('hq').value='';drawHist()},'wide'):btn('Agregar lo primero',()=>openTipos(),'on wide'))));
 if(nace&&libre){const li=nodo('inicio'),s=el('span',{className:'stop big',ariaHidden:'true'});s.style.setProperty('--c',ORG[1]);s.innerHTML=pix(HOME,ORG);li.append(s,el('span',{className:'hito',textContent:'Nació el '+larga(nace)}));out.push(el('ol',{},li))}
 swap(mapc,out);
 const ms_=[...new Set(items.map(([,d])=>d.f.slice(0,7)))];$('hm').hidden=ms_.length<2;$('hm').replaceChildren(new Option('Ir a…',''),...ms_.map(m=>new Option(cap(MES[+m.slice(5)-1])+' '+m.slice(0,4),m)));
 const e=l.find(([id])=>id===sel);
 if(e){const[id,d]=e,b=el('article',{className:'bub'},...detalle(id,d));b.style.setProperty('--c',T[d.t].co[1]);swap($('ficha'),[b])}else $('ficha').replaceChildren();
 if($('fd').open){if(e&&!ancho.matches)swap($('fdb'),detalle(...e));else $('fd').close()}
 camino()}
// el camino se dibuja uniendo las paradas ya ubicadas en pantalla
function camino(){
 if($('historia').hidden)return;const o=mapc.getBoundingClientRect(),m=$('map').getBoundingClientRect(),dx=-m.left-$('map').clientLeft,dy=-m.top-$('map').clientTop,P=[];
 for(const li of mapc.querySelectorAll('li')){const s=li.querySelector('.stop'),big=s.classList.contains('big'),r=li.getBoundingClientRect();s.style.left=li._x-(big?4:0)+'px';s.style.top=r.top+dy+'px';P.push([li._x+24,r.top+dy+(big?28:24)])}
 const A=[],B=[],R=(x,y,w,h)=>{for(const[l,c,g]of[[A,'a',11],[B,'b',8]]){const d=el('div',{className:'road '+c});d.style.cssText=`left:${x-g}px;top:${y-g}px;width:${w+2*g}px;height:${h+2*g}px`;l.push(d)}};
 for(let i=1;i<P.length;i++){const[x,y]=P[i-1],[u,v]=P[i],q=Math.round((y+v)/2);if(x===u)R(x,y,0,v-y);else{R(x,y,0,q-y);R(Math.min(x,u),q,Math.abs(x-u),0);R(u,q,0,v-q)}}
 roads.replaceChildren(...A,...B);
 const li=[...mapc.querySelectorAll('li')].find(x=>x.dataset.id===sel)||mapc.querySelector('li');
 mapc.querySelectorAll('.aqui').forEach(x=>x.classList.remove('aqui'));
 // centrado en la parada, sin contar los 5px de relieve de abajo
 if(li){const s=li.querySelector('.stop'),lado=s.classList.contains('big')?56:48;s.classList.add('aqui');dog.style.left=parseFloat(s.style.left)+(lado-52)/2+'px';dog.style.top=parseFloat(s.style.top)+(lado-5-52)/2+1.5+'px'}}
function abrirF(){const e=todas().find(([id])=>id===sel);if(!e)return;$('fdb').replaceChildren(...detalle(...e));if(!$('fd').open)$('fd').showModal();$('fdb').scrollTop=0;$('fd').querySelector('.x').focus()}
function elegir(id){
 const k=()=>[...mapc.querySelectorAll('li')].find(x=>x.dataset.id===id),y=k()?.getBoundingClientRect().top;
 sel=id;drawHist();if(id&&!ancho.matches)abrirF();const z=k()?.getBoundingClientRect().top;
 if(y!=null&&z!=null)scrollBy(0,z-y); // abrir una parada no mueve la que se tocó
 if(!id)scrollTo({top:0})}
function irA(id){document.querySelectorAll('dialog[open]').forEach(d=>d.close());filtro='todo';busca=$('hq').value='';go('historia');sel=id;drawHist(1);[...mapc.querySelectorAll('li')].find(x=>x.dataset.id===id)?.scrollIntoView({block:'center'});if(!ancho.matches)abrirF()}
new ResizeObserver(camino).observe(mapc);document.fonts?.ready.then(camino);
$('hq').oninput=()=>{busca=$('hq').value;sel='';drawHist()};
$('hm').onchange=()=>{const z=$('z'+$('hm').value);$('hm').value='';if(z)scrollTo({top:z.nextElementSibling.getBoundingClientRect().top+scrollY-64,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};

// ---------- libreta ----------
// el estado sale de la próxima fecha agendada: nadie lo carga a mano
function estadoLib(ult,prox){if(!prox)return ult?['','Sin próxima fecha']:['','Sin registrar'];const n=dias(hoy(),prox);return n<0?['mal','Vencida '+rel(prox)]:n<=14?['pronto',n===0?'Es hoy':n===1?'Es mañana':cap(rel(prox))]:['ok','Al día']}
let lsig='';
const reg=(id,d,fuerte,det)=>el('li',{},el('button',{type:'button',className:'reg',onclick:()=>openForm(d.t,d,id)},el('time',{textContent:corta(d.f)}),el('b',{textContent:fuerte}),d.ok?el('span'):el('span',{className:'tag pronto',textContent:'Falta'}),det?el('small',{textContent:det}):null));
const regs=l=>el('ul',{className:'regs'},...l);
function grupo(k,tit,l,ic,cuerpo){
 const u=l.filter(x=>x[1].ok).sort(orden)[0],p=l.filter(x=>!x[1].ok).sort((a,b)=>-orden(a,b))[0],e=k==='castra'&&u?['ok','Hecha']:estadoLib(u,p?.[1].f);
 const d=el('details',{open:(pref('lib')||['despa','vacuna']).includes(k)});d.style.setProperty('--k',T[ic].co[1]);
 const s=F(el('summary',{},ico(ic),el('span',{className:'t'},tit,el('small',{textContent:u?'Última: '+larga(u[1].f):p?'Agendada: '+larga(p[1].f):'Todavía nada anotado'})),el('span',{className:'tag '+e[0],textContent:e[1]})),'s'+k);
 s.onclick=()=>{const o=(pref('lib')||['despa','vacuna']).filter(x=>x!==k);if(!d.open)o.push(k);pref('lib',o)};
 d.append(s,el('div',{className:'in'},...cuerpo(u?.[1],p?.[1])));return d}
function drawLib(){
 const e=evs(),sig=JSON.stringify([e,hoy()]);if(sig===lsig)return;lsig=sig;
 const de=t=>e.filter(([,d])=>d.t===t).sort(orden),otra=(t,d,tx)=>F(btn(tx,()=>openForm(t,d||{}),'wide'),'n'+t+(d?.n||''));
 const dos=t=>(u,p)=>[de(t).length?regs(de(t).map(([id,d])=>reg(id,d,dosis(d)||d.farm||'Dosis sin anotar',[dosis(d)&&d.farm,d.kg&&'Peso: '+nu(d.kg)+' kg'].filter(Boolean).join('. ')))):el('p',{className:'mut',style:'margin-top:12px',textContent:'Cada dosis guarda fecha, fármaco, peso y cantidad.'}),otra(t,{farm:u?.farm||p?.farm||'',un:u?.un},'Anotar o agendar dosis')];
 const vs={};de('vacuna').forEach(x=>(vs[norm(x[1].n)]=vs[norm(x[1].n)]||[]).push(x));
 const vp=de('vacuna').filter(([,d])=>!d.ok);
 swap($('lib'),[
  grupo('vacuna','Vacunas',de('vacuna'),'vacuna',()=>[...Object.values(vs).map(l=>{const pr=l.filter(x=>!x[1].ok).sort((a,b)=>-orden(a,b))[0],es=estadoLib(l.find(x=>x[1].ok),pr?.[1].f);return el('div',{},el('div',{className:'sub'},el('b',{textContent:l[0][1].n}),el('span',{className:'tag '+es[0],textContent:es[1]})),
    regs(l.map(([id,d])=>reg(id,d,d.ok?d.marca||'Aplicada':'Próxima aplicación',[d.prox&&'Vence el '+corta(d.prox),d.vet&&'La administró '+d.vet].filter(Boolean).join('. ')))))}),
   vs&&Object.keys(vs).length?null:el('p',{className:'mut',style:'margin-top:12px',textContent:'Cada vacuna guarda marca, aplicación, vencimiento y quién la administró.'}),otra('vacuna',null,'Anotar o agendar vacuna')].filter(Boolean)),
  grupo('despa','Desparasitación interna',de('despa'),'despa',dos('despa')),
  grupo('pulgas','Pulgas y garrapatas',de('pulgas'),'pulgas',dos('pulgas')),
  grupo('castra','Castración',de('castra'),'castra',()=>[de('castra').length?regs(de('castra').map(([id,d])=>reg(id,d,d.vet||'Castración',d.txt))):el('p',{className:'mut',style:'margin-top:12px',textContent:'La fecha conviene definirla con el veterinario.'}),de('castra').length?'':otra('castra',null,'Anotar o agendar')])]);
 drawPeso()}
function drawPeso(){
 const p=pesos(),box=$('peso'),u=p.at(-1),a=p.at(-2);
 const cab=[el('div',{className:'lh',style:'padding:0 0 4px'},el('h2',{textContent:'Peso'}),F(btn('+ Peso',()=>openForm('peso'),'link'),'np'))];
 if(!u)return swap(box,[...cab,el('p',{className:'mut',textContent:'Anotá el primer peso y acá vas a ver cómo crece.'})]);
 const dif=a?Math.round((u.kg-a.kg)*1000)/1000:0;
 cab.push(el('div',{className:'pk'},el('b',{textContent:nu(u.kg)+' kg'}),el('span',{className:'mut',textContent:(a?cap((dif===0?'igual que':nu(Math.abs(dif))+' kg '+(dif>0?'más':'menos')+' que')+' el '+corta(a.f)):'')})));
 if(p.length>1)cab.push(grafico(p));
 cab.push(regs([...p].reverse().slice(0,8).map(x=>reg(x.id,db.get('ev/'+x.id),nu(x.kg)+' kg',esF(conf().nace)&&conf().nace<=x.f?edadT(conf().nace,x.f):''))));
 swap(box,cab)}
function grafico(p){
 const W=440,H=210,L=40,R=52,Tp=16,B=30,x0=ms(p[0].f),x1=ms(p.at(-1).f),mn=Math.min(...p.map(q=>q.kg)),mx=Math.max(...p.map(q=>q.kg));
 let st=[.1,.2,.5,1,2,5,10].find(s=>(mx-mn||.5)/s<=4)||20;const lo=Math.max(0,Math.floor((mn-.001)/st)*st),hi=Math.ceil((mx+.001)/st)*st;
 const X_=f=>L+(ms(f)-x0)/(x1-x0||1)*(W-L-R),Y=k=>Tp+(hi-k)/(hi-lo)*(H-Tp-B);let g='';
 for(let k=lo;k<=hi+1e-6;k+=st)g+=`<line x1="${L}" x2="${W-R}" y1="${Y(k)}" y2="${Y(k)}" stroke="#bbc3d0"/><text x="${L-7}" y="${Y(k)+4}" text-anchor="end">${nu(Math.round(k*10)/10)}</text>`;
 const pts=p.map(q=>[X_(q.f),Y(q.kg)]),sq=([x,y],r=5)=>`<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" fill="#de9f47" stroke="#14233a" stroke-width="2"/>`;
 g+=`<polyline points="${pts.map(q=>q.join()).join(' ')}" fill="none" stroke="#405273" stroke-width="2.5" stroke-linejoin="round"/>`+pts.map(q=>sq(q)).join('');
 g+=`<text x="${L}" y="${H-8}">${corta(p[0].f)}</text><text x="${W-R}" y="${H-8}" text-anchor="end">${corta(p.at(-1).f)}</text><text class="v" x="${pts.at(-1)[0]+10}" y="${pts.at(-1)[1]+4}">${nu(p.at(-1).kg)}</text><line class="cr" y1="${Tp}" y2="${H-B}" stroke="#14233a" visibility="hidden"/>`;
 const d=el('div',{className:'gr'});d.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso en kilos del ${corta(p[0].f)} al ${corta(p.at(-1).f)}: de ${nu(p[0].kg)} a ${nu(p.at(-1).kg)} kg. Los valores están en la lista.">${g}</svg>`;
 const tip=el('div',{className:'tip',hidden:true}),cr=d.querySelector('.cr'),s=d.firstChild;d.append(tip);
 const mv=e=>{const r=s.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,i=pts.reduce((b,q,j)=>Math.abs(q[0]-x)<Math.abs(pts[b][0]-x)?j:b,0);cr.setAttribute('x1',pts[i][0]);cr.setAttribute('x2',pts[i][0]);cr.setAttribute('visibility','visible');
  tip.textContent=corta(p[i].f)+': '+nu(p[i].kg)+' kg';tip.hidden=false;const h=tip.offsetWidth/2;tip.style.left=Math.min(r.width-h,Math.max(h,pts[i][0]/W*r.width))+'px'};
 s.onpointermove=s.onpointerdown=mv;s.onpointerleave=()=>{tip.hidden=true;cr.setAttribute('visibility','hidden')};return d}

// ---------- agregar y editar ----------
let ed=null;
function openTipos(f){if(!db?.ready)return info('Todavía no se cargaron los datos.');ed=null;$('edh').textContent=f?'¿Qué es? '+cap(larga(f)):'¿Qué querés anotar?';$('eback').hidden=true;$('ef').hidden=true;$('etipos').hidden=false;
 $('etipos').replaceChildren(...Object.keys(T).filter(k=>!(f>hoy()&&/nota|sintoma|peso/.test(k))).map(k=>el('button',{type:'button',onclick:()=>openForm(k,f?{f}:{},null,f||true)},ico(k,''),el('span',{textContent:T[k].n}))));
 if(!$('ed').open)$('ed').showModal()}
const campo=(name,label,o={})=>{const{tag='input',hint,...p}=o,i=Object.assign(el(tag,{name}),p);return el('label',{},label,i,hint?el('span',{textContent:hint}):null)};
const opciones=(name,leg,list,val,multi)=>{const f=el('fieldset',{},el('legend',{textContent:leg})),c=el('div',{className:'chips'});f.append(c);f.val=multi?[...(val||[])]:val;
 const pinta=()=>swap(c,list.map(([v,t])=>{const on=multi?f.val.includes(v):f.val===v;return F(el('button',{type:'button',textContent:t,className:on?'on':'',ariaPressed:String(on),onclick:()=>{f.val=multi?on?f.val.filter(x=>x!==v):[...f.val,v]:v;pinta();f.onval?.()}}),String(v))}));pinta();f.dataset.n=name;return f};
const SINT=['Diarrea','Vómito','No quiso comer','Picazón','Decaído','Tos'];
function openForm(t,d={},id=null,desde){
 if(!db?.ready)return;
 // lo escrito y no guardado de una visita se recupera, aunque se cierre o se actualice la app
 const bo=t==='visita'?pref('borrador'):null,rec=bo&&bo.id===(id||'')&&bo.d;
 if(rec)d={...d,...(id?{}:{f:rec.f,h:rec.h,ok:rec.ok,por:[...new Set([...(d.por||[]),...(rec.por||[])])].filter(k=>db.get('ev/'+k))}),...Object.fromEntries(['vet','mot','hizo','dijo','ind','prox','ph'].map(n=>[n,rec[n]||d[n]||'']))};
 if(rec)d.hal=d.txt='';
 ed={t,id,d};const e=$('ef'),q=n=>e.elements[n],N=id?(d.ok&&!db.get('ev/'+id)?.ok?'Registrar: ':'Editar: '):'';
 $('edh').textContent=N?N+T[t].n.toLowerCase():T[t].n;$('eback').hidden=!desde;$('eback').onclick=()=>openTipos(desde===true?'':desde);$('etipos').hidden=true;e.hidden=false;
 const vets=[...new Set(evs().map(([,x])=>x.vet).filter(Boolean))],farms=[...new Set(evs().filter(([,x])=>x.t===t).map(([,x])=>x.farm).filter(Boolean))],vacs=[...new Set([...evs().filter(([,x])=>x.t==='vacuna').map(([,x])=>x.n),'Antirrábica'])];
 const dl=(i,l)=>el('datalist',{id:i},...l.map(x=>new Option(x,x))),K=[],add=(...x)=>K.push(...x.filter(Boolean));
 const con=(c,i)=>{c.querySelector('input').setAttribute('list',i);return c};
 const vet=l=>con(campo('vet',l,{value:d.vet||'',maxLength:60}),'dlv'),txt=(n,l,r)=>campo(n,l,{tag:'textarea',value:d[n]||'',maxLength:3000,rows:r||3});
 const kg=(l,o)=>campo('kg',l,{value:d.kg?nu(d.kg):'',inputMode:'decimal',maxLength:7,...o});
 const esCu=t==='cuidado',puede=!/nota|sintoma|peso|cuidado/.test(t);
 if(!esCu)add(el('div',{className:'two'},campo('f','Fecha',{type:'date',value:d.f||hoy(),...(puede?{}:{max:hoy()})}),campo('h','Hora, si importa',{type:'time',value:d.h||''})));
 const ok=puede?opciones('ok','¿Ya pasó?',[[1,'Sí'],[0,'Todavía no']],id||d.ok!=null?(d.ok?1:0):(d.f||hoy())>hoy()?0:1):null,av=el('p',{className:'nota'});
 if(ok)add(ok,av);
 if(rec)add(el('p',{className:'nota'},'Recuperé lo que habías escrito sin guardar. ',btn('Descartarlo',()=>{pref('borrador',null);const o=id&&db.get('ev/'+id);openForm('visita',o||{},id,desde)},'link')));
 if(t==='sintoma'){const s=opciones('ns','¿Qué pasó?',SINT.map(x=>[x,x]),SINT.includes(d.n)?d.n:'');s.onval=()=>{q('n').value=s.val};add(s,campo('n','O escribilo',{value:d.n||'',maxLength:60}),txt('txt','Detalles'),el('label',{className:'check'},el('input',{type:'checkbox',name:'ab',checked:id?!!d.ab:true}),'Seguirlo como problema abierto hasta que se resuelva'))}
 if(t==='visita'){add(vet('¿Quién lo atendió?'));
  const ab=abiertos().filter(([k])=>k!==id),pv=evs().filter(([k])=>d.por?.includes(k)&&!ab.some(x=>x[0]===k)),l=[...ab,...pv];if(l.length)add(opciones('por','¿Fue por un problema ya anotado?',l.map(([k,x])=>[k,x.n+', '+corta(x.f)]),d.por,true));
  add(campo('mot','Motivo',{tag:'textarea',className:'crece',value:d.mot||'',maxLength:1000,rows:1}));
  for(const[n,tt,ic,co]of VIS){const s=el('span',{className:'ic'});s.innerHTML=pix(ic,co);
   const a=el('textarea',{name:n,id:'v'+n,className:'crece',value:n==='dijo'?dicho(d):d[n]||'',maxLength:4000,rows:3}),b=el('section',{className:'blq'},el('label',{htmlFor:'v'+n},s,tt),a);
   add(b)}
  if(pregs().length){const s=el('span',{className:'ic'});s.innerHTML=pix(NOTE,ORG);add(el('section',{className:'blq'},el('h3',{},s,'Las preguntas que tenían'),el('p',{className:'mut',textContent:'Las que respondas quedan en esta visita. Las que dejes vacías siguen en la lista para la próxima.'}),...pregs().map(pregunta)))}
  add(el('div',{className:'two'},campo('prox','Próximo control',{type:'date',value:d.prox||''}),campo('ph','Hora del control',{type:'time',value:d.ph||''})))}
 if(t==='nota')add(txt('txt','Nota',5));
 if(t==='peso')add(kg('Peso en kilos',{placeholder:'Ej.: 1,8'}),txt('txt','Detalles',2));
 if(t==='vacuna')add(con(campo('n','Vacuna',{value:d.n||'',maxLength:60}),'dln'),campo('marca','Marca',{value:d.marca||'',maxLength:60}),campo('prox','Fecha de vencimiento',{type:'date',value:d.prox||'',hint:'Queda agendada sola como próxima fecha.'}),vet('¿Quién se la administró?'),txt('txt','Detalles',2),dl('dln',vacs));
 const dn=el('p',{className:'nota'});
 if(t==='despa'||t==='pulgas'){add(con(campo('farm','Fármaco',{value:d.farm||'',maxLength:60}),'dlf'),el('div',{className:'two'},kg('Peso (kg)'),campo('ml','Cantidad',{value:d.ml?nu(d.ml):'',inputMode:'decimal',maxLength:7})),opciones('un','Medida',UN.map(x=>[x,x]),d.un||(t==='pulgas'?'pipeta':'ml')),dn,campo('prox','Próxima dosis',{type:'date',value:d.prox||'',hint:'Queda agendada sola como próxima fecha.'}),vet('¿Quién se la dio?'),txt('txt','Detalles',2),dl('dlf',farms))}
 if(t==='castra')add(vet('¿Quién la hace?'),txt('txt','Detalles'));
 if(t==='otro')add(campo('n','¿Qué es?',{value:d.n||'',maxLength:80}),txt('txt','Detalles',2));
 const hrs=el('p',{className:'nota'});let cu;
 if(esCu){add(campo('n','¿Qué hay que hacer?',{value:d.n||'',maxLength:80,placeholder:'Ej.: ¿Tomó la medicación renal?',hint:'Así te va a llegar escrito en el aviso.'}));
  cu=opciones('cada','¿Cada cuánto?',[[24,'Una vez por día'],[12,'Cada 12 h'],[8,'Cada 8 h'],[6,'Cada 6 h'],[4,'Cada 4 h'],[3,'Cada 3 h'],[2,'Cada 2 h']],d.hs?24/d.hs.length:24);
  add(cu,el('div',{className:'two'},campo('f','Empieza el',{type:'date',value:d.f||hoy()}),campo('h1','A las',{type:'time',value:d.h1||'22:00'})),hrs,el('label',{className:'check'},el('input',{type:'checkbox',name:'av',checked:id?!!+d.av:true}),'Avisar al teléfono a esa hora'),campo('hasta','Termina el, si ya se sabe',{type:'date',value:d.hasta||''}))}
 add(dl('dlv',vets),el('p',{id:'eerr',role:'alert'}));
 const pie=el('div',{className:'pie'},el('button',{className:'on',id:'esave',textContent:'Guardar'}));
 if(id&&esCu&&!d.fin)pie.append(sure(btn('Dar por terminado'),'Tocá de nuevo para terminarlo',()=>{db.write(merge('cuidado/'+id,{fin:hoy()}));$('ed').close();info('Terminaste "'+d.n+'". Queda en la historia.')}));
 if(id)pie.append(sure(btn('Borrar',null,'danger'),'Tocá de nuevo para borrar',()=>borrar(t,id)));
 e.replaceChildren(...K,pie);
 // textos que acompañan mientras se completa
 const pistas=()=>{
  if(ok){const f=q('f').value,x=ok.val;av.textContent=x?'':esF(f)?'Va a Próximas fechas y a Google Calendar.':'';if(x&&f>hoy())av.textContent='Esa fecha todavía no llegó. Cambiala o elegí "Todavía no".';
   [...e.querySelectorAll('[name=prox],[name=ph]')].forEach(i=>i.parentElement.hidden=!x);e.querySelectorAll('.blq').forEach(b=>b.hidden=!x)}
  if(t==='despa'||t==='pulgas'){const fm=norm(q('farm').value),u=hechos().find(([k,x])=>k!==id&&x.t===t&&x.ml&&(!fm||norm(x.farm)===fm))?.[1],p=pesos().at(-1),k=num(q('kg').value),l=[];
   if(u)l.push('Última vez, el '+corta(u.f)+': '+dosis(u)+(u.kg?' con '+nu(u.kg)+' kg':'')+(u.farm?' de '+u.farm:'')+'.');
   const cambio=p&&k&&p.kg!==k&&!(ok.val&&q('f').value<p.f);if(cambio)l.push('Su último peso es '+nu(p.kg)+' kg, no '+nu(k)+'. Confirmá la dosis con el veterinario o el prospecto.');else if(p&&!k)l.push('Su último peso es '+nu(p.kg)+' kg, del '+corta(p.f)+'.');
   dn.textContent=l.join(' ');dn.className='nota'+(cambio?' ojo':'')}
  if(esCu){const h=horas(q('h1').value,cu.val);hrs.textContent=h.length?'Turnos: '+[...h].sort().join(', ')+'.':''}};
 const guardaB=()=>{if(t!=='visita')return;const x={f:q('f').value,h:q('h').value,ok:ok.val,por:e.querySelector('[data-n=por]')?.val||[]};for(const n of['vet','mot','hizo','dijo','ind','prox','ph'])x[n]=q(n).value;
  pref('borrador',['vet','mot','hizo','dijo','ind'].some(n=>x[n].trim())?{id:id||'',d:x}:null)};
 if(ok)ok.onval=()=>{ok.tocado=1;pistas()};if(cu)cu.onval=pistas;
 e.oninput=ev=>{$('eerr').textContent='';if(ok&&ev.target.name==='f'&&!ok.tocado&&esF(q('f').value)){const w=q('f').value>hoy()?0:1;if(w!==ok.val)[...ok.querySelectorAll('button')].find(b=>b.dataset.f===String(w))?.click(),ok.tocado=0}pistas();guardaB()};
 pistas();if(!$('ed').open)$('ed').showModal();e.scrollTop=0;
 const p=e.querySelector({sintoma:'',nota:'[name=txt]',peso:'[name=kg]',cuidado:'[name=n]',otro:'[name=n]'}[t]||'x');if(p&&!id)p.focus();else $('ed').querySelector('.x').focus({preventScroll:true})}
const horas=(h,c)=>/^\d\d:\d\d$/.test(h||'')?Array.from({length:24/c},(_,i)=>String((+h.slice(0,2)+i*c)%24).padStart(2,'0')+h.slice(2)):[];
$('ef').onsubmit=ev=>{ev.preventDefault();
 const e=$('ef'),{t,id,d}=ed,v=n=>(e.elements[n]?.value||'').trim(),op=n=>e.querySelector('fieldset[data-n="'+n+'"]')?.val,mal=(m,n)=>{$('eerr').textContent=m;e.elements[n]?.focus();$('eerr').scrollIntoView({block:'nearest'})};
 if(!esF(v('f')))return mal('Falta la fecha.','f');
 if(t==='cuidado'){if(!v('n'))return mal('Escribí qué hay que hacer.','n');const hs=horas(v('h1'),op('cada'));if(!hs.length)return mal('Falta la hora.','h1');if(v('hasta')&&v('hasta')<v('f'))return mal('La fecha de fin es anterior al comienzo.','hasta');
  db.write(set('cuidado/'+(id||nid()),{...d,n:cap(v('n')),hs,h1:v('h1'),f:v('f'),hasta:v('hasta'),av:e.elements.av.checked?'1':'',fin:d.fin||'',o:id&&d.h1===v('h1')&&d.hs.length===hs.length?d.o:Date.now(),t:undefined,h:undefined}));
  $('ed').close();const np=e.elements.av.checked&&$('cpush').ariaChecked!=='true';info(np?'Guardado. Para que avise en este equipo, tocá la campana y activá los avisos.':'Guardado: '+cap(v('n')));return}
 const o={...d,t,f:v('f'),h:v('h'),ok:op('ok')??1,o:d.o||Date.now()};delete o.plan;
 if(o.ok&&o.f>hoy())return mal('Esa fecha todavía no llegó.'+(op('ok')!=null?' Cambiala o elegí "Todavía no".':''),'f');
 for(const n of['n','vet','mot','hizo','dijo','ind','txt','marca','farm','prox','ph'])if(e.elements[n])o[n]=v(n);
 for(const n of['kg','ml'])if(e.elements[n]){o[n]=num(v(n));if(v(n)&&!o[n])return mal((n==='kg'?'El peso':'La cantidad')+' tiene que ser un número, por ejemplo 1,8.',n)}
 if(t==='sintoma'){if(!o.n)return mal('Contá qué pasó.','n');o.n=cap(o.n);o.ab=e.elements.ab.checked?1:0;if(!o.ab)o.fin=''}
 if(t==='nota'&&!o.txt)return mal('La nota está vacía.','txt');
 if(t==='peso'&&!o.kg)return mal('Falta el peso.','kg');
 if((t==='vacuna'||t==='otro')&&!o.n)return mal(t==='vacuna'?'Falta el nombre de la vacuna.':'Escribí qué es.','n');if(o.n)o.n=cap(o.n);
 if(t==='visita'){o.hal=o.txt='';pref('borrador',null)}if(t==='visita')o.por=op('por')||d.por||[];if(op('un'))o.un=op('un');
 if(!o.ok)o.prox=o.ph='';
 if(o.prox&&o.prox<=o.f)return mal('La próxima fecha tiene que ser posterior.','prox');
 const ops=[],k=id||nid();
 if(t==='visita'&&o.ok){e.querySelectorAll('.qr').forEach(q=>q.guardar?.());const l=pregs().filter(([,p])=>p.r);o.preg=[...(d.preg||[]),...l.map(([,p])=>({p:p.txt,r:p.r}))];ops.push(...l.map(([x])=>del('preg/'+x)))}
 // la próxima fecha se agenda sola y sigue atada a este registro
 const hj=d.hj&&db.get('ev/'+d.hj);
 if(o.prox){if(!hj||!hj.ok){if(!hj)o.hj=nid()+'p';ops.push(set('ev/'+o.hj,{...(hj||{}),t,f:o.prox,h:o.ph||'',ok:0,n:o.n||'',farm:o.farm||'',un:o.un||'',vet:t==='visita'?o.vet:hj?.vet||'',de:k,o:hj?.o||Date.now()+1}))}}
 else if(hj&&!hj.ok){ops.push(del('ev/'+d.hj));o.hj=''}
 const pa=o.de&&db.get('ev/'+o.de);if(pa?.hj===k&&!o.ok&&(pa.prox!==o.f||(pa.ph||'')!==o.h))ops.push(merge('ev/'+o.de,{prox:o.f,ph:o.h}));
 db.write(set('ev/'+k,o),...ops);$('ed').close();
 if(view==='historia'&&o.ok)irA(k);info(o.ok?'Guardado: '+titulo(o)+(o.prox?'. Lo próximo quedó para el '+corta(o.prox)+'.':''):'Agendado para el '+corta(o.f)+': '+titulo(o))};
function borrar(t,id){const ops=[del((t==='cuidado'?'cuidado/':'ev/')+id)];
 if(t==='cuidado')for(const k of marcas.keys())if(k.startsWith(id+'|'))ops.push(del('marca/'+k));
 const d=db.get('ev/'+id);if(t!=='cuidado'&&d){if(d.hj&&db.get('ev/'+d.hj)&&!db.get('ev/'+d.hj).ok)ops.push(del('ev/'+d.hj));const p=d.de&&db.get('ev/'+d.de);if(p?.hj===id)ops.push(merge('ev/'+d.de,{prox:'',ph:'',hj:''}))}
 if(sel===id)sel='';db.write(...ops);$('ed').close();info('Borrado.')}

// ---------- resumen para el veterinario ----------
function resumenVet(){const c=conf(),L=[],b=(t,l)=>l.length&&L.push('',t,...l.map(x=>'- '+x)),h=hechos(),lim=mas(hoy(),-60);
 L.push(perro()+(esF(c.nace)?', '+edadT(c.nace,hoy())+' (nació el '+corta(c.nace)+')':''),'Resumen del '+corta(hoy()));
 b('Peso',pesos().slice(-5).reverse().map(p=>corta(p.f)+': '+nu(p.kg)+' kg'));
 b('Problemas abiertos',abiertos().map(([,d])=>d.n+', desde el '+corta(d.f)+(d.txt?': '+d.txt:'')));
 b('Síntomas resueltos, últimos 60 días',h.filter(([,d])=>d.t==='sintoma'&&!(d.ab&&!d.fin)&&d.f>=lim).map(([,d])=>corta(d.f)+': '+d.n+(d.fin?', hasta el '+corta(d.fin):'')+(d.txt?'. '+d.txt:'')));
 b('Cuidados y medicación actual',cuidados().filter(([,x])=>activo(x)).map(([,x])=>x.n+', '+cada(x).toLowerCase()+', desde el '+corta(x.f)));
 b('Vacunas',h.filter(([,d])=>d.t==='vacuna').map(([,d])=>d.n+(d.marca?' ('+d.marca+')':'')+', '+corta(d.f)+(d.prox?', vence el '+corta(d.prox):'')));
 b('Desparasitación, pulgas y garrapatas',h.filter(([,d])=>d.t==='despa'||d.t==='pulgas').slice(0,8).map(([,d])=>corta(d.f)+': '+titulo(d)+(resumen(d)?', '+resumen(d):'')));
 b('Última visita',h.filter(([,d])=>d.t==='visita').slice(0,1).map(([,d])=>corta(d.f)+(d.vet?', '+d.vet:'')+[d.mot,d.hizo,dicho(d),d.ind].filter(Boolean).map(x=>'. '+x).join('')));
 b('Para preguntar',pregs().map(([,p])=>p.txt));return L.join('\n')}
$('resu').onclick=()=>{$('rtxt').textContent=resumenVet();$('rmsg').textContent='';$('rshare').hidden=!navigator.share;$('red').showModal()};
$('rcopy').onclick=async()=>{try{await navigator.clipboard.writeText($('rtxt').textContent);$('rmsg').textContent='Copiado.'}catch(e){getSelection().selectAllChildren($('rtxt'));$('rmsg').textContent='Quedó seleccionado: copialo con Ctrl + C.'}};
$('rshare').onclick=()=>navigator.share({title:'Resumen de '+perro(),text:$('rtxt').textContent}).catch(()=>{});

// ---------- configuración ----------
const say=t=>$('cmsg').textContent=t;
const face=(id,m,c)=>$(id).querySelector('.ri').innerHTML=pix(m,c);
face('gcal',CAL,BLUE);face('exp',BARS,GREEN);face('bak',DOWN,BLUE);face('imp',UP,BLUE);face('out',EXIT,RED);
function openCfg(){if(!db)return;const c=conf();$('cn').value=c.n||'';$('cb').value=c.nace||'';$('cb').max=hoy();$('cy').value=yo()||'';say('');$('cfg').showModal();$('cfg').querySelector('.x').focus();google()}
document.querySelectorAll('.gear').forEach(b=>{b.innerHTML=pix(GEAR,BLUE);b.onclick=openCfg});
$('cf1').onsubmit=e=>{e.preventDefault();if(!db?.ready)return;const d={n:$('cn').value.trim(),nace:$('cb').value};
 if(d.nace&&d.nace>hoy())return say('La fecha de nacimiento no puede ser futura.');
 db.write(db.get('config/main')?merge('config/main',d):set('config/main',d),set('config/'+db.uid,{n:$('cy').value.trim()}));say('Guardado.')};
// cada persona conecta su propio Google Calendar
async function google(){const r=await db.sb.from('mt_google').select('user_id,error');
 if(r.error)gst={error:1};else{const m=r.data.find(x=>x.user_id===db.uid),o=r.data.find(x=>x.user_id!==db.uid);gst={mio:!!m&&!m.error,mal:!!m?.error,otro:!!o&&!o.error}}
 const[b,s]=$('gcal').querySelectorAll('b,small');b.textContent=gst.mio?'Conectado':gst.mal?'Volver a conectar':'Conectar mi Google Calendar';
 s.textContent=gst.error?'No se pudo consultar. Revisá la conexión.':(gst.mio?'Las fechas van a un calendario aparte. Tocá para desconectar.':'Crea un calendario aparte y te avisa una semana antes, el día anterior y el mismo día.')+(gst.otro?' La otra persona ya lo conectó.':' La otra persona todavía no lo conectó.');drawProx()}
const llamar=async b=>{const{data,error}=await db.sb.functions.invoke('munitrack-calendar',{body:b});if(error)throw error;return data};
let gt=0;$('gcal').onclick=async()=>{if(!db||!gst)return;
 if(gst.mio&&Date.now()-gt>4000){gt=Date.now();return say('Si seguís, se borra de tu Google el calendario del perro. Tocá de nuevo para desconectar.')}
 $('gcal').disabled=true;say('Un momento…');
 try{if(gst.mio){await llamar({desconectar:1});await google();say('Desconectado.')}
  else{const r=await llamar({conectar:1});if(r.url){location.href=r.url;return}say(r.falta?'Falta un paso único en Google antes de poder conectar.':'No se pudo conectar. Probá de nuevo.')}}
 catch(e){say('No se pudo conectar. Revisá la conexión.')}finally{$('gcal').disabled=false}};
$('out').onclick=async()=>{if(!db)return;if(navigator.onLine)await pushOff().catch(()=>{});db.signOut()};
function download(name,type,text){const a=el('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
$('exp').onclick=()=>{const q=s=>'"'+String(s??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"',R=['Fecha;Hora;Tipo;Qué;Estado;Veterinario;Fármaco o marca;Peso (kg);Dosis;Próxima fecha;Motivo;Qué le hizo o le dio;Qué dijo;Indicaciones;Detalles'];
 evs().sort(orden).forEach(([,d])=>R.push([d.f,d.h,T[d.t].n,titulo(d),d.ok?d.t==='sintoma'&&d.ab&&!d.fin?'abierto':'hecho':'falta',d.vet,d.farm||d.marca,d.kg&&nu(d.kg),dosis(d),d.prox,d.mot,d.hizo,d.t==='visita'?dicho(d):'',d.ind,d.t==='visita'?'':d.txt].map(q).join(';')));
 cuidados().forEach(([,c])=>R.push([c.f,c.h1,'Cuidado diario',c.n,activo(c)?'en curso':'terminado','','','','','','','',cada(c),''].map(q).join(';')));
 download('munitrack.csv','text/csv;charset=utf-8','\ufeff'+R.join('\n'))};
const COLS=['config','ev','cuidado','marca','preg'];
$('bak').onclick=()=>download('respaldo-munitrack-'+hoy()+'.json','application/json',JSON.stringify({munitrack:1,...Object.fromEntries(COLS.map(c=>[c,db.all(c).map(([id,d])=>[id,d])]))}));
$('imp').onclick=()=>$('impf').click();
$('impf').onchange=async()=>{const f=$('impf').files[0];$('impf').value='';if(!f||!db?.ready)return;
 try{const d=JSON.parse(await f.text());if(!d.munitrack)throw 0;const ops=[];
  for(const c of COLS)for(const[id,x]of d[c]||[])if(typeof id==='string'&&id&&id.length<=80&&x&&typeof x==='object'&&!Array.isArray(x)&&!db.get(c+'/'+id))ops.push({t:'add',key:c+'/'+id,data:x});
  if(ops.length)db.write(...ops);say(ops.length?'Listo: se recuperaron '+ops.length+' registros.':'No faltaba nada de ese respaldo.')}catch(e){say('No se pudo recuperar: ese archivo no es un respaldo de MuniTrack.')}};

// ---------- avisos al teléfono ----------
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const getSub=async()=>{const r=await navigator.serviceWorker.getRegistration();return r?r.pushManager.getSubscription():null};
const saveSub=s=>{const j=s.toJSON();return db.sb.from('mt_equipos').upsert({endpoint:j.endpoint,user_id:db.uid,p256dh:j.keys.p256dh,auth:j.keys.auth})};
const psay=t=>$('pmsg').textContent=t;
async function pushState(){const s=canPush?await getSub().catch(()=>null):null,ok=canPush&&Notification.permission!=='denied',on=!!s&&Notification.permission==='granted';
 $('cpush').ariaChecked=String(on);$('cpush').disabled=!ok&&!on;$('ptest').hidden=!on;
 $('pst').textContent=!canPush?'Este navegador no permite avisos. En Android usá Chrome.':!ok?'Están bloqueados. Habilitá las notificaciones de MuniTrack en los ajustes del teléfono o del navegador.':'';
 document.querySelectorAll('.bell').forEach(b=>{b.innerHTML=pix(BELL,on?ORG:GRY);b.classList.toggle('off',!on);b.ariaLabel='Avisos: '+(on?'activados':'desactivados')});return on}
document.querySelectorAll('.bell').forEach(b=>{b.innerHTML=pix(BELL,GRY);b.onclick=()=>{if(!db)return;psay('');pushState();$('pd').showModal();$('cpush').focus()}});
async function pushOn(){
 if(await Notification.requestPermission()!=='granted'){await pushState();throw new Error('No diste permiso para los avisos.')}
 const fail=new Error('No se pudieron activar. Revisá la conexión y probá de nuevo.');
 const{data,error}=await db.sb.functions.invoke('munitrack-avisos',{body:{clave:1}});if(error||!data?.clave)throw fail;
 const k=Uint8Array.from(atob(data.clave.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const reg=await navigator.serviceWorker.ready;let s;try{s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k})}catch(e){console.error(e);throw fail}
 const r=await saveSub(s);if(r.error){await s.unsubscribe();throw fail}await pushState()}
async function pushOff(){const s=canPush&&await getSub();if(!s)return;await db.sb.from('mt_equipos').delete().eq('endpoint',s.endpoint);await s.unsubscribe()}
$('cpush').onclick=async()=>{const b=$('cpush');b.disabled=true;psay('Un momento…');let t='';try{b.ariaChecked==='true'?await pushOff():await pushOn()}catch(e){t=e.message}b.disabled=false;await pushState();psay(t)};
$('ptest').onclick=async()=>{const{error}=await db.sb.from('mt_avisos').insert({para:db.uid,titulo:'MuniTrack: aviso de prueba',texto:'Los avisos funcionan en este equipo.'});psay(error?'No se pudo mandar. Revisá la conexión.':'Enviado. Tiene que llegar en unos segundos.')};

// ---------- navegación ----------
const VIEWS={hoy:'nh',historia:'ni',libreta:'nl'};
let skip=false;
function marcarNav(){const on=$('ed').open&&!ed?.id;$('plus').classList.toggle('cur',on);for(const[v,b]of Object.entries(VIEWS)){$(b).classList.toggle('cur',!on&&v===view);v===view?$(b).setAttribute('aria-current','page'):$(b).removeAttribute('aria-current')}}
function go(to,back){
 if(to===view)return;
 if(!back){if(to==='hoy'){skip=true;history.back()}else history[view==='hoy'?'pushState':'replaceState']({v:to},'')}
 view=to;for(const v of Object.keys(VIEWS))$(v).hidden=v!==to;marcarNav();if(to==='historia'){dog.style.transition='none';drawHist(1);requestAnimationFrame(()=>dog.style.transition='')}scrollTo(0,0)}
for(const[v,b]of Object.entries(VIEWS))$(b).onclick=()=>go(v);
// atrás del teléfono: primero cierra la ventana abierta, después vuelve a Hoy
addEventListener('popstate',()=>{if(skip){skip=false;return}const d=document.querySelector('dialog[open]');if(d){d.close();if(view!=='hoy')history.pushState({v:view},'');return}go('hoy',true)});
$('plus').onclick=()=>openTipos();
document.querySelectorAll('dialog').forEach(d=>{d.querySelector('.x').onclick=()=>d.close();d.addEventListener('pointerdown',e=>{if(e.target!==d||d.id==='ed')return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()})});
new MutationObserver(marcarNav).observe($('ed'),{attributes:true,attributeFilter:['open']});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||!$('gate').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==='n'||e.key==='N'){e.preventDefault();openTipos()}
 else if('123'.includes(e.key))go(Object.keys(VIEWS)[e.key-1]);
 else if(view==='historia'&&/^Arrow(Up|Down)$/.test(e.key)){const l=[...mapc.querySelectorAll('li')].map(x=>x.dataset.id).filter(x=>x&&!/^h\d+$/.test(x)),i=l.indexOf(sel)+(e.key==='ArrowDown'?1:-1);if(!l[i])return;e.preventDefault();elegir(l[i]);[...mapc.querySelectorAll('li')].find(x=>x.dataset.id===l[i])?.scrollIntoView({block:'center'})}});
const MONO={
 nh:['......##......','.....####.....','....######....','...########...','..##########..','.############.','##############','..##########..','..###....###..','..###....###..','..###....###..','..###....###..'],
 ni:['.###........','#####.......','##########..','#####....#..','.###....###.','.......#####','.......#####','.###....###.','#####....#..','##########..','#####.......','.###........'],
 plus:['.....##.....','....####....','....####....','....####....','.##########.','############','############','.##########.','....####....','....####....','....####....','.....##.....'],
 nl:['###########.','############','####....####','####....####','##........##','##........##','####....####','####....####','############','############','..........##','###########.']};
for(const[id,m]of Object.entries(MONO)){let d='';m.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='#')d+='M'+x+' '+y+'h1v1h-1z'}));
 $(id).querySelector('span').innerHTML='<svg class="pi" viewBox="0 0 '+m[0].length+' '+m.length+'" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="'+d+'"/></svg>'}

// ---------- dibujo general y arranque ----------
let infoT;const info=t=>{const p=document.querySelector('.info');p.textContent=t;p.hidden=false;clearTimeout(infoT);infoT=setTimeout(()=>p.hidden=true,6000)};
let holding=false,queued=false,tsig='';
// mientras hay un dedo o el mouse apoyado no se redibuja: si no, un toque rápido se pierde
addEventListener('pointerdown',()=>holding=true,true);for(const e of['pointerup','pointercancel'])addEventListener(e,()=>setTimeout(()=>holding=false),true);
function render(){if(!db)return;
 if(holding){if(!queued){queued=true;setTimeout(()=>{queued=false;render()},60)}return}
 marcas=new Map(db.all('marca').map(([id,d,q])=>[id,{d,q}]));
 const sig=JSON.stringify([COLS.map(c=>db.all(c)),hoy(),ahora(),gst]);if(sig===tsig)return;tsig=sig;
 if(!verDias)drawHero();drawAbiertos();drawCuid();drawProx();drawPregs();drawCal();drawLib();drawHist()}
ancho.addEventListener('change',()=>drawHist(1));setInterval(render,20000);
const hide=()=>$('splash').hidden=true;setTimeout(hide,3500);
(async()=>{
 db=await connect();if(!db){hide();return}
 db.onClash((id,d,q)=>info('Ojo: '+quien(q)+' ya había marcado las '+d.h+(d.o?', a las '+new Date(d.o).toTimeString().slice(0,5):'')+'. Fijate de no repetir.'));
 const slow=setTimeout(()=>{if(!db.ready)$('msg').textContent='Está tardando. Revisá la conexión.'},10000);
 let first=true;db.on(()=>{if(db.ready&&first){first=false;clearTimeout(slow);$('msg').textContent='';setTimeout(hide,300)}render()});
 const r=location.hash;if(r.startsWith('#calendar-')){history.replaceState(null,'','./');openCfg();say(r.endsWith('ok')?'Listo: tu Google Calendar quedó conectado.':'No se pudo conectar. Probá de nuevo y aceptá el permiso que pide Google.')}else google().catch(()=>{});
 const on=await pushState();if(on)getSub().then(s=>s&&saveSub(s)).catch(()=>{});
})();
if('serviceWorker'in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.ver==='hoy'&&db){document.querySelectorAll('dialog[open]').forEach(d=>d.close());go('hoy')}})}
