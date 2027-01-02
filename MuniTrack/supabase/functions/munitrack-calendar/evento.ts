// Cómo se ve cada fecha en Google Calendar y cuándo avisa.
export const ZONA='America/Argentina/Buenos_Aires';
const nu=(n:unknown)=>String(n).replace('.',',');
const NOMBRES:Record<string,string>={visita:'Veterinario',vacuna:'Vacuna',despa:'Desparasitación interna',pulgas:'Pulgas y garrapatas',castra:'Castración',peso:'Control de peso',sintoma:'Síntoma',nota:'Nota',otro:'Fecha'};
// una semana antes y el día anterior a las 10; el mismo día a las 10, o dos horas antes si es a las 10 o más temprano
export function recordatorios(h:string){
 const s=h?+h.slice(0,2)*60+ +h.slice(3,5):600,mismo=h&&s<=600?120:s-600;
 return[...new Set([mismo,s-600+1440,s-600+7*1440])].map(minutes=>({method:'popup',minutes}))}
export function evento(d:any,perro:string,app:string){
 const h=/^([01]\d|2[0-3]):[0-5]\d$/.test(d.h||'')?d.h:'',ini=`${d.f}T${h||'10:00'}:00`,fin=new Date(Date.parse(ini+'Z')+1800000).toISOString().slice(0,19);
 const det=[d.farm,d.ml&&`${nu(d.ml)} ${d.un||'ml'}`,d.kg&&`para ${nu(d.kg)} kg`].filter(Boolean).join(', ');
 const base=NOMBRES[d.t]||'Fecha',t=d.n?(d.t==='otro'?d.n:`${base}: ${d.n}`):base;
 return{summary:(d.ok?'✓ ':'')+t+(perro?` (${perro})`:''),description:[det,d.mot,d.txt,d.vet&&'Con '+d.vet,!h&&'Sin horario fijo.',app].filter(Boolean).join('\n'),
  start:{dateTime:ini,timeZone:ZONA},end:{dateTime:fin,timeZone:ZONA},status:'confirmed',transparency:'transparent',
  reminders:{useDefault:false,overrides:d.ok?[]:recordatorios(h)}}}
