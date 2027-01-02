// Íconos pixel art: k borde, l luz, m base, d sombra
function pix(map,c,cls){const col={k:'#14233a',l:c[0],m:c[1],d:c[2]};let h='';map.forEach((row,y)=>[...row].forEach((ch,x)=>{if(col[ch])h+=`<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${col[ch]}"/>`}));
 return`<svg class="${cls||'pi'}" viewBox="0 0 ${map[0].length} ${map.length}" aria-hidden="true">${h}</svg>`}
const BLUE=['#96a9c1','#6c81a1','#405273'],PINK=['#fee1b8','#f2b888','#eb9661'],GREEN=['#d4c692','#a6b04f','#819447'],ORG=['#fdd179','#de9f47','#a57855'],PUR=['#bcad9f','#7a5859','#593e47'],TEAL=['#cae6d9','#89a477','#546756'],RED=['#eb9661','#b55945','#734c44'],NAVY=['#6c81a1','#405273','#14233a'],SKY=['#f1f6f0','#a4c5af','#89a477'],BRN=['#a57855','#734c44','#3d3333'],GRY=['#d5d6db','#87857c','#636663'];
const HOME=['......kk......','.....kllk.....','....klmmdk....','...klmmmmdk...','..klmmmmmmdk..','.klmmmmmmmmdk.','kkkmmmmmmmmkkk','..klmmmmmmdk..','..klmkkkkmdk..','..klmkllkmdk..','..klmkllkmdk..','..kkkkkkkkkk..'];
const HEALTH=['kkkkkkkkkkkk','kllllkklllmk','klmmkllkmmdk','klmmkllkmmdk','klkkkllkkkdk','kkllllllllkk','kkllllllllkk','klkkkllkkkdk','klmmkllkmmdk','kmdddkkdddkk','kkkkkkkkkkkk'];
const BARS=['..........kkkk','..........klmk','..........kmmk','.....kkkk.kmdk','.....klmk.kmdk','.....kmmk.kmdk','kkkk.kmdk.kmdk','klmk.kmdk.kmdk','kmmk.kmdk.kmdk','kmdk.kmdk.kmdk','kkkk.kkkk.kkkk'];
const GEAR=['.....kkkk.....','..kk.klmk.kk..','.klmkklmkkmdk.','.kmmmmmmmmmdk.','..kmmmkkmmmk..','kkkmmk..kmmkkk','klmmmk..kmmmdk','kkkmmmkkmmmkkk','..kmmmmmmmmk..','.klmkkmdkkmdk.','..kk.kmdk.kk..','.....kkkk.....'];
const PAW=['...kk..kk...','..kmmkkmmk..','kk.kk..kk.kk','kmk......kmk','.kk..kk..kk.','...kkmmkk...','..klmmmmdk..','.klmmmmmmdk.','.kmmmkkmmdk.','..kkk..kkk..'];
const TAG=['kkkkkkk.....','klllllmk....','klkklmmmk...','klkklmmmmk..','klmmmmmmmmk.','kmmmmmmmmmdk','.kmmmmmmmdk.','..kmmmmmdk..','...kmmmdk...','....kkkk....'];
const BIN=['....kkkk....','.kkkkkkkkkk.','.kllllllllk.','.kkkkkkkkkk.','..klmlmlmk..','..klklklkk..','..klklklkk..','..klklklkk..','..klklklkk..','..kmmmmmmk..','..kkkkkkkk..'];
const BELL=['.....kk.....','....kllk....','...klmmmk...','..klmmmmmk..','..klmmmmmk..','..klmmmmdk..','..klmmmmdk..','.klmmmmmddk.','kllmmmmmmddk','kkkkkkkkkkkk','....kddk....','.....kk.....'];
const DOWN=['....kkkk....','....kmmk....','....kmmk....','.kkkkmmkkkk.','..kmmmmmmk..','...kmmmmk...','....kmmk....','k....kk....k','kk........kk','kmkkkkkkkkmk','kkkkkkkkkkkk'];
const UP=['.....kk.....','....kmmk....','...kmmmmk...','..kmmmmmmk..','.kkkkmmkkkk.','....kmmk....','....kmmk....','k...kkkk...k','kk........kk','kmkkkkkkkkmk','kkkkkkkkkkkk'];
const EXIT=['kkkkkkkk....','kmmmmmmk....','kmmmmmmk.k..','kmmmmmmk.kk.','kmmmkkkkkkkk','kmmmkkkkkkkk','kmmmmmmk.kk.','kmmmmmmk.k..','kmmmmmmk....','kkkkkkkk....'];
const WARN=['.....kk.....','....kllk....','....klmk....','...klkkmk...','...klkkmk...','..kllkkmmk..','..klmkkmdk..','.kllmmmmmdk.','.klmmkkmmdk.','kddddddddddk','kkkkkkkkkkkk'];
const SYR=['.........kk.','........kllk','.......klmk.','....k.klmk..','...kmklmk...','...kkmmk....','..klmmkk....','.klmmmkk....','.kmmmk......','.kkmk.......','kk.k........','k...........'];
const PILL=['.....kkkkk..','....klllmmk.','...klllmmmdk','..klllkmmmdk','.klllkmkmmdk','klllkmmmkddk','kllkdddddkk.','kllddddddk..','kmddddddk...','.kdddddk....','..kkkkk.....'];
const BUG=['k..k....k..k','.k..kkkk..k.','..kkmmmmkk..','.k.klkklk.k.','kkkllkkmmkkk','..klmkkmdk..','kkklmkkmdkkk','..klmkkmdk..','.kkmmkkddkk.','k..kkddkk..k','....kkkk....'];
const SCALE=['.kkkkkkkkkk.','klllllllllmk','klkkkkkkkkmk','klkllkkllkmk','klkllklllkmk','klkkkkkkkkmk','klmmmmmmmmdk','klmmmmmmmmdk','kmmmmmmmmmdk','kdddddddddkk','.kkkkkkkkkk.'];
const NOTE=['kkkkkkkkk...','kllllllmkk..','klkkkkmkmkk.','kllllllkkkkk','klkkkkkkkkmk','kllllllllmmk','klkkkkkkkkmk','kllllllllmmk','klkkkkkklmmk','kmmmmmmmmmdk','kkkkkkkkkkkk'];
const CAL=['..kk....kk..','.kllkkkkllk.','kmkkmmmmkkmk','kmmmmmmmmmdk','kkkkkkkkkkkk','kllllllllllk','klkkllkkllkk','kllllllllllk','klkkllkkllkk','kllllllllllk','kkkkkkkkkkkk'];
const THERM=['....kkkk....','....kllk....','....klkkk...','....kllk....','....kddkkk..','....kddk....','....kddkk...','...kkddkk...','..kmddddmk..','..kmdddddk..','..kkddddkk..','....kkkk....'];
const CUT=['kk........kk','klk......klk','.klk....klk.','..klk..klk..','...klkklk...','....kllk....','....kkkk....','.kkkk..kkkk.','kmmkk..kkmmk','km.mk..km.mk','kmmmk..kmmmk','.kkk....kkk.'];
const CLOCK=['...kkkkkk...','..kllllllk..','.kllllklllk.','kllllkkllllk','kllllkkllllk','kllllkkkkllk','kllllkkkkllk','kllllllllmmk','.klllllllmk.','..kmmmmmmk..','...kkkkkk...'];
const FLAG=['.kk.........','.kkkkkkkkk..','.klllllmmmk.','.kllllmmmk..','.kllmmmmk...','.klmmmmmmk..','.kmmmmmmmdk.','.kkkkkkkkkk.','.kk.........','.kk.........','.kk.........','kkkk........'];
const TREE=['....kkkk....','..kkllmmkk..','.klllmmmmdk.','.kllmmmmmdk.','kllmmmmmmddk','klmmmmmmmddk','kmmmmmmmdddk','.kmmmmddddk.','..kkkddkkk..','....kddk....','....kddk....','....kkkk....'];
const BUSH=['...kkkkkk...','.kkllmmmmkk.','kllmmmmmmmdk','klmmmmmmmmdk','kmmmmmmmdddk','.kkkkkkkkkk.'];
const BONE=['.kk......kk.','kllk....kllk','klllkkkkllmk','.klllllllmk.','.kllmmmmmmk.','kllmkkkkmmmk','kmmk....kmmk','.kk......kk.'];
