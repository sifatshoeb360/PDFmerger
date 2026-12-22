const $=s=>document.querySelector(s),H=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const IDRE=/(?<![A-Z0-9])([A-Z]\d{8}|[A-Z]{2}\d{7})(?!\d)/;
const S={pp:[],fc:[],busy:false,docs:new Map(),manualOrder:false};
const fidOf=n=>{const m=n.toUpperCase().replace(/[^A-Z0-9]+/g,' ').match(IDRE);return m?m[1]:''};
const sq=s=>(s||'').toUpperCase().replace(/[^A-Z]/g,'');
const tokset=s=>(s||'').toUpperCase().replace(/[^A-Z ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
let BASE='';const log=t=>{BASE=t;$('#st').textContent=t},stage=t=>{$('#st').textContent=BASE+' · '+t};
const TO=(pr,ms,what)=>{let id;return Promise.race([pr,new Promise((_,j)=>{id=setTimeout(()=>j(new Error('timeout (>'+ms/1000+'s) while '+what)),ms)})]).finally(()=>clearTimeout(id))};
async function rec(w,o){stage('reading text…');try{return await TO(w.recognize(o),60000,'reading text')}catch(e){try{W&&W.terminate()}catch(_){}W=null;throw e}}
const tick=()=>new Promise(r=>setTimeout(r,0));
const hostedAsset=name=>new URL('assets/engines/'+name,document.baseURI).href;
async function fetchAsset(name){const r=await fetch(hostedAsset(name));if(!r.ok)throw Error('Could not load '+name+' ('+r.status+'). Check the hosted app files.');return new Uint8Array(await r.arrayBuffer())}
async function gunz(data){const b=typeof data==='string'?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):new Uint8Array(data);return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
let pdfW=null;async function initPdf(){if(pdfW)return;pdfW=URL.createObjectURL(new Blob([await gunz(await fetchAsset('pdf-worker.gz'))],{type:'text/javascript'}));try{pdfjsLib.GlobalWorkerOptions.workerPort=new Worker(pdfW)}catch(e){pdfjsLib.GlobalWorkerOptions.workerSrc=pdfW}}
// ---- MRZ ----
const cd=s=>{let t=0,w=[7,3,1];[...s].forEach((c,i)=>{t+=(c==='<'?0:/\d/.test(c)?+c:c.charCodeAt(0)-55)*w[i%3]});return t%10};
const toL={0:'O',1:'I',5:'S',8:'B',2:'Z',6:'G'},toD={O:0,D:0,Q:0,I:1,L:1,S:5,B:8,Z:2,G:6};
const dg=s=>[...s].map(c=>toD[c]!==undefined?toD[c]:c).join('');
function fixNo(raw,chk){raw=raw.replace(/</g,'').padEnd(9,'<').slice(0,9);for(const p of [1,2]){const s=[...raw].map((c,i)=>i<p?(toL[c]||c):(toD[c]!==undefined?toD[c]:c)).join('');if(/^[A-Z]{1,2}\d+$/.test(s)&&s.length===9&&String(cd(s))===chk)return s}return ''}
function parseMrz(txt){const L=txt.toUpperCase().split('\n').map(l=>l.replace(/[^A-Z0-9<]/g,'')).filter(l=>l.length>=30);
 for(let i=L.length-1;i>=1;i--){const r2=L[i],country=r2.match(/BGD|BG[A-Z0-9]D/),bi=country?country.index:-1;let no='';if(bi>=10)no=fixNo(r2.slice(bi-10,bi-1),r2[bi-1]);if(!no){const l2=r2.padEnd(44,'<');no=fixNo(l2.slice(0,9),l2[9])}if(!no)continue;
  const rest=bi>=10?r2.slice(bi+country[0].length):'',nm=L[i-1].replace(/^P<?BGD/,'').split('<<');
  const dob=dg(rest.slice(0,6)),dobOk=rest.length>6&&/^\d{6}$/.test(dob)&&String(cd(dob))===dg(rest[6]);
  const e=dg(rest.slice(8,14)),expOk=rest.length>14&&/^\d{6}$/.test(e)&&String(cd(e))===dg(rest[14]);
  const yy=+dob.slice(0,2),B=dobOk?new Date((yy>(new Date().getFullYear()%100)?1900:2000)+yy,+dob.slice(2,4)-1,+dob.slice(4,6)):null;
  const comp=rest.length>30&&String(cd(no+cd(no)+dg(rest.slice(0,7))+dg(rest.slice(8,30))))===dg(rest[30]);
  return{comp,no,l1:L[i-1].replace(/[^A-Z]/g,''),name:((nm[1]||'').replace(/</g,' ').trim()+' '+nm[0].replace(/</g,' ').trim()).trim(),dob:B,exp:expOk?new Date(2000+ +e.slice(0,2),+e.slice(2,4)-1,+e.slice(4,6)):null}}return null}
// ---- OCR ----
let W=null;
async function ocr(){if(W)return W;stage('starting OCR engine (first time takes a while)…');const core=await gunz(await fetchAsset('tesseract-core.gz'));
 const modelUrl=hostedAsset('eng.traineddata.gz'),workerCode=await fetch(hostedAsset('tesseract-worker.js')).then(r=>{if(!r.ok)throw Error('Could not load OCR worker.');return r.text()});
 const shim=`const _i=self.importScripts.bind(self);self.importScripts=(...u)=>u.some(x=>x==='https://x/c.js')?undefined:_i(...u);const _f=self.fetch.bind(self);const MODEL=${JSON.stringify(modelUrl)};self.fetch=(u,...a)=>/eng\\.traineddata/.test(u)?_f(MODEL,...a):_f(u,...a);\n`;
 const wp=URL.createObjectURL(new Blob([shim,core,'\n;',workerCode],{type:'text/javascript'}));
 W=await TO(Tesseract.createWorker('eng',1,{workerPath:wp,corePath:'https://x/c.js',langPath:'https://x',workerBlobURL:false,cacheMethod:'none',gzip:true,logger:m=>stage((m.status||'')+' '+Math.round((m.progress||0)*100)+'%'),errorHandler:e=>{S.werr=(e&&e.message)||String(e)}}),120000,'starting the OCR engine');return W}
const MZ={tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<',tessedit_pageseg_mode:'6'},TX={tessedit_char_whitelist:'',tessedit_pageseg_mode:'6'};
async function pdfDoc(f){if(!f._pj){await initPdf();f._pj=await pdfjsLib.getDocument({data:(await f.arrayBuffer()).slice(0)}).promise}return f._pj}
async function pdfCanvas(f,pg,sc){const page=await(await pdfDoc(f)).getPage(pg+1),v=page.getViewport({scale:sc}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await page.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c}
const bmpOf=async(p,scale=2.4)=>{if(p.kind==='pdf')return pdfCanvas(p.file,p.page,scale);const b=await createImageBitmap(p.file),k=Math.min(1,1428/b.width),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close&&b.close();return c};
function rotCanvas(src,r){const sw=r%180?src.height:src.width,sh=r%180?src.width:src.height,c=document.createElement('canvas');c.width=sw;c.height=sh;const x=c.getContext('2d');x.translate(sw/2,sh/2);x.rotate(r*Math.PI/180);x.drawImage(src,-src.width/2,-src.height/2);return c}
const VARS=[['grayscale(1) contrast(1.4)',2],['grayscale(1)',1.5],['grayscale(1) contrast(2) brightness(1.1)',2.5]];
function consensus(F){const r={...F[0]};for(const k of ['dob','exp']){const M=new Map();F.forEach(m=>{if(m[k]){const t=+m[k],e=M.get(t)||{n:0,c:false,d:m[k]};e.n++;e.c=e.c||m.comp;M.set(t,e)}});
  const checked=[...M.values()].filter(e=>e.n>=2||e.c);const candidates=checked.length?checked:(M.size===1?[...M.values()]:[]);r[k]=candidates.length===1?candidates[0].d:null}
 const N=new Map();F.forEach(m=>N.set(m.no,(N.get(m.no)||0)+1));r.no=[...N].sort((a,b)=>b[1]-a[1])[0][0];return r}
async function readMrz(p,names){const w=await ocr(),src=await bmpOf(p);await w.setParameters(MZ);let best=null,bestC=null,bestScore=-1;
 for(const r of (src.width>src.height?[90,270,0,180]:[0,180,90,270])){const c=rotCanvas(src,r),sw=c.width,sh=c.height,F=[];
  // Start with a focused strip around the MRZ; widen only if DOB/expiry are still missing.
  for(const frac of [.22,.34]){const ch=Math.round(sh*frac);
   for(const v of VARS){const k=Math.min(v[1],2600/sw),o=document.createElement('canvas');o.width=Math.round(sw*k);o.height=Math.round(ch*k);
    const ox=o.getContext('2d');ox.filter=v[0];ox.drawImage(c,0,sh-ch,sw,ch,0,0,o.width,o.height);
    const {data}=await rec(w,o);const m=parseMrz(data.text);if(m)F.push(m);
    else{const ls=data.text.split('\n').filter(l=>l.length>=25);if(ls.length)p.raw=ls.slice(-2).join(' / ');if(!F.length&&!/<<|BGD/.test(data.text))break}}
   if(F.length){const partial=consensus(F);if(partial.dob&&partial.exp)break}}
  if(F.length){const m=consensus(F);m.rot=r;let score=(m.no?1:0)+(m.dob?2:0)+(m.exp?2:0)+(p.fid&&m.no===p.fid?0.15:0);if(score>bestScore){best=m;bestC=c;bestScore=score}if(score>=5)break}}
 if(best){if(names)best.vl=await readVal(w,bestC);return best}return null}
async function readVal(w,c){await w.setParameters(TX);const W0=c.width,H0=c.height,regions=H0>=W0?[{x:0,y:0,w:W0,h:Math.round(H0*.52)},{x:0,y:Math.round(H0*.48),w:W0,h:Math.round(H0*.52)}]:[{x:0,y:0,w:Math.round(W0*.52),h:H0},{x:Math.round(W0*.48),y:0,w:Math.round(W0*.52),h:H0}],out=[];
 const normalize=t=>(t||'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').split(/\s+/).filter(Boolean);
 const extract=(lines,kind)=>{const stops=new Set(['FATHER','MOTHER','LEGAL','PERMANENT','EMERGENCY','RELATIONSHIP','ADDRESS','TELEPHONE','SURNAME','GIVEN','DATE','NATIONALITY','PERSONAL','SEX','PLACE','ISSUING','AUTHORITY','EXPIRY','PREVIOUS','NAME']);
  for(let li=0;li<lines.length;li++){const a=normalize(lines[li]);let start=-1,len=0;
   if(kind==='father'){for(let i=0;i<a.length;i++)if(['FATHER','FATHERS'].includes(a[i])&&a.slice(i+1,i+4).includes('NAME')){start=i+1+a.slice(i+1,i+4).indexOf('NAME');len=1;break}}
   else{for(let i=0;i<a.length;i++)if(a[i]==='NAME'&&!a.slice(Math.max(0,i-3),i).some(x=>['FATHER','FATHERS','MOTHER','MOTHERS','EMERGENCY','CONTACT','LEGAL','GUARDIAN','GIVEN'].includes(x))){start=i;len=1;break}}
   if(start>=0){let end=start+len;while(end<a.length&&!stops.has(a[end]))end++;let val=a.slice(start+len,end).join(' ');if(val.length>=2)return val;
    const next=normalize(lines[li+1]||'');if(next.length&&!next.some(x=>stops.has(x)))return next.join(' ')} }
  if(kind==='name'){const part=label=>{for(let li=0;li<lines.length;li++){const a=normalize(lines[li]),i=a.indexOf(label);if(i>=0){let start=i+1;if(label==='GIVEN'&&a[start]==='NAME')start++;let end=start;while(end<a.length&&!stops.has(a[end]))end++;if(end>start)return a.slice(start,end).join(' ')}}return ''};const sn=part('SURNAME'),gn=part('GIVEN');const rest=gn?part('NAME'):'';if(sn||gn)return [sn,rest||gn].filter(Boolean).join(' ')}return ''};
 for(const q of regions)for(const binary of [false,true]){const k=Math.min(2.2,2200/q.w),o=document.createElement('canvas');o.width=Math.max(1,Math.round(q.w*k));o.height=Math.max(1,Math.round(q.h*k));const x=o.getContext('2d',{willReadFrequently:binary});x.filter=binary?'grayscale(1) contrast(1.7)':'grayscale(1) contrast(1.25)';x.drawImage(c,q.x,q.y,q.w,q.h,0,0,o.width,o.height);if(binary){const im=x.getImageData(0,0,o.width,o.height),d=im.data;for(let i=0;i<d.length;i+=4){const g=.3*d[i]+.59*d[i+1]+.11*d[i+2],v=g<145?0:255;d[i]=d[i+1]=d[i+2]=v}x.putImageData(im,0,0)}const {data}=await rec(w,o),lines=data.text.split('\n');let name=extract(lines,'name'),father=extract(lines,'father');out.push({s:[sq(name),sq(father)],r:[name,father]})}return out}
// ---- ingest ----
async function addPP(files){for(const f of files){const n=f.name,id=fidOf(n);
  if(/\.pdf$/i.test(n)){const d=await pdfDoc(f);for(let i=0;i<d.numPages;i++)S.pp.push({file:f,name:n+(d.numPages>1?' p'+(i+1):''),kind:'pdf',page:i,fid:id,id:d.numPages>1?'':id,src:id?'filename':''})}
  else if(/\.(jpe?g|png)$/i.test(n))S.pp.push({file:f,name:n,kind:'img',fid:id,id,src:id?'filename':'',url:URL.createObjectURL(f)})}}
const pd=s=>{const m=(s||'').match(/(\d\d)[\/\-](\d\d)[\/\-](\d{4})/);return m?new Date(+m[3],+m[2]-1,+m[1]):null};
async function addFC(files){for(const f of files){if(!/\.pdf$/i.test(f.name))continue;const d=await pdfDoc(f),fid=fidOf(f.name);
  for(let i=0;i<d.numPages;i++){const pg=await d.getPage(i+1),tc=await pg.getTextContent(),it=tc.items.map(x=>x.str.trim().toUpperCase()),t=it.join(' ').replace(/\s+/g,' ');
   const R=t.match(/MEDICAL REPORT FOR FOREIGN WORKER (.+?) (BGD\/\S+) (.+?) (MALE|FEMALE) (\d{1,2}) ([A-Z]{1,2}\d{7,8})\b/);
   let id=R?R[6]:'',w=0;if(!id){const m=t.match(/PASSPORT\s*NO\.?\s*[:\-]?\s*([A-Z]{1,2}\s?\d{7,8})/);if(m)id=m[1].replace(/\s/g,'')}
   if(!IDRE.test(id)){id='';const all=[...new Set([...t.matchAll(new RegExp(IDRE.source,'g'))].map(x=>x[1]))];if(all.length===1){id=all[0];w=1}}
   const ap=t.match(/APPROVAL DATE\s*:\s*(\S+)/),vu=t.match(/VALID UNTIL\s*:\s*(\S+)/),mc=t.match(/MC REF\. NO\s*:\s*(\d+)/),ce=t.match(/.*\bFIT (.+?) (?:PROF DR|DR) /);
   S.fc.push({file:f,page:i,name:f.name+(d.numPages>1?' p'+(i+1):''),id,weak:w,fid,pname:R?R[1]:'',reg:R?R[2]:'',pfather:R?R[3]:'',age:R?+R[5]:null,appr:pd(ap&&ap[1]),valid:pd(vu&&vu[1]),mc:mc?mc[1]:'',center:ce?sq(ce[1]).slice(0,12):'',fit:it.includes('FIT')&&!it.some(x=>/^UN\s?FIT$/.test(x))})}}}
// ---- matching ----
function match(){const A=S.fc.filter(f=>!f.del),cnt=a=>a.reduce((m,x)=>(x&&m.set(x,(m.get(x)||0)+1),m),new Map());
 const pc=cnt(S.pp.map(p=>p.id)),fcn=cnt(A.map(f=>f.id));S.dupP=[...pc].filter(x=>x[1]>1).map(x=>x[0]);S.dupF=[...fcn].filter(x=>x[1]>1).map(x=>x[0]);
 const cc=cnt(A.map(f=>f.center));S.maj=[...cc].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
 const used=new Set();S.pp.forEach(p=>{p.fc=null;p.how='';if(!p.nolink&&p.id&&pc.get(p.id)===1&&fcn.get(p.id)===1){const i=S.fc.findIndex(f=>!f.del&&f.id===p.id);if(i>=0){p.fc=i;p.how='passport no';used.add(i)}}});
 S.pp.forEach(p=>{if(p.fc==null&&p.man!=null&&S.fc[p.man]&&!S.fc[p.man].del&&!used.has(p.man)){p.fc=p.man;p.how='manual';used.add(p.man)}});S.free=S.fc.map((f,i)=>i).filter(i=>!S.fc[i].del&&!used.has(i))}
const fmt=d=>d?d.toISOString().slice(0,10):'';
function checks(p){const w=[],ok=[],f=p.fc!=null?S.fc[p.fc]:null;if(!f)return{w,ok};
 if(p.fid&&p.id&&p.fid!==p.id)w.push('filename no '+p.fid+' ≠ passport no '+p.id);
 if(f.weak)w.push('fit card number read without label, please check');if(f.fid&&f.id&&f.fid!==f.id)w.push('fit card filename '+f.fid+' ≠ its passport no');
 if(f.id&&p.id&&f.id!==p.id)w.push('fit card is for '+f.id+', this passport is '+p.id+' — wrong card linked?');
 f.fit?ok.push('FIT'):w.push('fit card not clearly FIT');
 const cf=z=>z.replace(/[IL]/g,'1'),tk=t=>t.split(/\s+/).filter(x=>sq(x).length>=2).map(x=>cf(sq(x)));
 if(f.pname&&(p.l1||p.vl)){const m1=p.l1&&tk(f.pname).every(x=>cf(p.l1).includes(x)),m2=p.vl&&p.vl.some(L=>L[0]&&tk(f.pname).every(x=>cf(L[0]).includes(x)));
  const nn=pick(p,0,f.pname);m1||m2?ok.push('name'):nn.val&&nn.cnt>=3?w.push('FIT CARD name spelling differs: passport "'+nn.val+'" · fit card "'+f.pname+'" — passport is the main document, fit card may need correcting'):w.push('NAME not confirmed: fit card "'+f.pname+'" · passport MRZ line "'+(p.mname||'?')+'" (differs or unreadable — zoom and check)')}
 if(p.vl&&f.pfather){const compact=t=>cf(sq(t)).replace(/\s+/g,'');const has=(i,t)=>compact(p.vl.map(L=>L[i]||'').join(' ')).includes(compact(t))||t.split(/\s+/).filter(sq).every(x=>p.vl.some(L=>L[i]&&cf(L[i]).includes(cf(sq(x)))));
  const fn=pick(p,1,f.pfather);if(has(1,f.pfather))ok.push("father's name");else if(fn.val&&fn.cnt>=3)w.push('FIT CARD father\'s name spelling differs: passport "'+fn.val+'" · fit card "'+f.pfather+'" — passport is the main document, fit card may need correcting');else w.push("FATHER'S NAME not confirmed: fit card \""+f.pfather+'" · passport OCR saw "'+(p.vl.map(L=>L[1]||'').sort((a,b)=>b.length-a.length)[0]||'nothing')+'" (differs or unreadable — zoom and check)')}
 else if(!p.vl&&f.pfather)w.push("father's name not checked (OCR off)");
 if(p.dob&&f.appr&&f.age!=null){let a=f.appr.getFullYear()-p.dob.getFullYear();if(f.appr<new Date(f.appr.getFullYear(),p.dob.getMonth(),p.dob.getDate()))a--;a===f.age?ok.push('age'):w.push('AGE: passport DOB '+fmt(p.dob)+' gives '+a+', fit card says '+f.age)}
 if(f.reg){const r=f.reg.split('/');if(r[2]&&p.id&&r[2]!==p.id.slice(0,3))w.push('registration code '+r[2]+' vs passport '+p.id.slice(0,3));
  const m=(r[3]||'').match(/^(\d{4})(\d\d)(\d\d)/);if(m&&f.appr){const d=new Date(+m[1],+m[2]-1,+m[3]),g=(f.appr-d)/864e5;if(g<0||g>30)w.push('registration date '+fmt(d)+' vs approval '+fmt(f.appr))}}
 if(f.valid&&(f.valid-new Date())/864e5<60)w.push('medical valid until '+fmt(f.valid)+' (<60 days)');
 if(p.exp&&(p.exp-new Date())/864e5<365)w.push('passport expires '+fmt(p.exp)+' (<12 months)');return{w,ok}}

// ---- visa data ----
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],dmy=d=>d?String(d.getDate()).padStart(2,'0')+'-'+MON[d.getMonth()]+'-'+d.getFullYear():'';
const ts=z=>(z||'').toUpperCase().replace(/[^A-Z ]/g,' ').split(/\s+/).filter(x=>x.length>=2).sort().join(' ');
function pick(p,idx,fit){const C=(p.vr||[]).map(L=>L[idx]||'').filter(Boolean);if(!C.length)return{val:'',ver:false,cnt:0};let best='',bs=-1;
 for(const c of C){let n=C.filter(o=>ts(o)===ts(c)).length;if(fit&&ts(c)===ts(fit))n+=5;if(n>bs){bs=n;best=c}}
 const cnt=C.filter(o=>ts(o)===ts(best)).length;return{val:best,ver:!!((fit&&ts(best)===ts(fit))||cnt>=3),cnt}}
function rowData(p){const f=p.fc!=null?S.fc[p.fc]:null,notes=[],bad={};let name,father;
 const n=pick(p,0,f&&f.pname),fa=pick(p,1,f&&f.pfather);
 if(n.val&&p.l1&&!n.ver&&n.cnt>=2&&tk2(n.val).every(x=>p.l1.replace(/[IL]/g,'1').includes(x)))n.ver=true;
 if(p.xn!=null){name=p.xn;}else if(n.val){name=n.val;if(!n.ver){bad.name=1;notes.push('NAME not confirmed (read "'+n.val+'"'+(f&&f.pname?', fit card says "'+f.pname+'"':'')+') — check on the passport')}else if(f&&f.pname&&ts(n.val)!==ts(f.pname))notes.push('FIT CARD name spelling differs: "'+f.pname+'" (passport value used; fit card may need correcting)')}
 else{name=f?f.pname:'';bad.name=1;notes.push(f&&f.pname?'NAME taken from fit card, passport not read':'NAME not read')}
 if(p.xf!=null){father=p.xf}else if(fa.val){father=fa.val;if(!fa.ver){bad.father=1;notes.push("FATHER'S NAME not confirmed (read \""+fa.val+'"'+(f&&f.pfather?', fit card says "'+f.pfather+'"':'')+') — check on the passport')}else if(f&&f.pfather&&ts(fa.val)!==ts(f.pfather))notes.push('FIT CARD father\'s name spelling differs: "'+f.pfather+'" (passport value used; fit card may need correcting)')}
 else{father=f?f.pfather:'';bad.father=1;notes.push(f&&f.pfather?"FATHER'S NAME taken from fit card, passport not read":"FATHER'S NAME not read")}
 if(!p.mrz){bad.no=1;notes.push('PP NO. not checked against the MRZ')}if(!p.dob){bad.dob=1;notes.push('DOB not read from MRZ')}if(!p.exp){bad.exp=1;notes.push('EXPIRY not read from MRZ')}
 if(p.exp&&(p.exp-new Date())/864e5<365)notes.push('passport expires within 12 months');
 return{name,father,no:p.id,dob:p.dob,exp:p.exp,bad,notes}}
function pdate(t){t=(t||'').trim();let m=t.match(/^(\d{1,2})[\/\-. ](\d{1,2}|[A-Za-z]{3})[\/\-. ](\d{4})$/);if(m){const mo=isNaN(m[2])?MON.findIndex(x=>x.toUpperCase()===m[2].toUpperCase()):+m[2]-1;if(mo>=0&&mo<12)return new Date(+m[3],mo,+m[1])}m=t.match(/^(\d{4})-(\d\d)-(\d\d)$/);return m?new Date(+m[1],+m[2]-1,+m[3]):null}
const tk2=t=>t.split(/\s+/).filter(x=>x.length>=2).map(x=>x.replace(/[IL]/g,'1'));
// minimal xlsx writer (zip, stored)
function crc32(b){let c,t=crc32.t;if(!t){t=crc32.t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>24&255];
 for(const [name,txt] of files){const nb=enc.encode(name),d=enc.encode(txt),crc=crc32(d);
  const lh=new Uint8Array([0x50,0x4b,3,4,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(d.length),...u32(d.length),...u16(nb.length),0,0]);parts.push(lh,nb,d);
  cen.push(new Uint8Array([0x50,0x4b,1,2,20,0,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(d.length),...u32(d.length),...u16(nb.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(off)]),nb);off+=lh.length+nb.length+d.length}
 let cs=0;cen.forEach(x=>cs+=x.length);const end=new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cs),...u32(off),0,0]);return new Blob([...parts,...cen,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const esc=x=>String(x??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function makeXlsx(rows){const H=['SL','NAME',"FATHER'S NAME",'PP NO.','DOB','PP EXP. DATE','CHECK (remove column before sending)'],col='ABCDEFG',serial=d=>Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(1899,11,30))/864e5);
 const cell=(c,r,v,st)=>v===''||v==null?`<c r="${col[c]}${r}" s="${st}"/>`:typeof v==='number'?`<c r="${col[c]}${r}" s="${st}"><v>${v}</v></c>`:`<c r="${col[c]}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
 let x=`<row r="1">${H.map((h,i)=>cell(i,1,h,1)).join('')}</row>`;
 rows.forEach((d,k)=>{const r=k+2,b=d.bad;x+=`<row r="${r}">${cell(0,r,k+1,3)}${cell(1,r,d.name,b.name?5:2)}${cell(2,r,d.father,b.father?5:2)}${cell(3,r,d.no,b.no?6:3)}${cell(4,r,d.dob?serial(d.dob):'',b.dob?7:4)}${cell(5,r,d.exp?serial(d.exp):'',b.exp?7:4)}${cell(6,r,d.notes.join('; '),d.notes.length?5:2)}</row>`});
 const hdr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const sheet=hdr+`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="3" width="30" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/><col min="5" max="6" width="16" customWidth="1"/><col min="7" max="7" width="70" customWidth="1"/></cols><sheetData>${x}</sheetData></worksheet>`;
 const bd='<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
 const xf=(f,fl,al,nf)=>`<xf numFmtId="${nf||0}" fontId="${f}" fillId="${fl}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${nf?' applyNumberFormat="1"':''}><alignment horizontal="${al}" vertical="center"/></xf>`;
 const styles=hdr+`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\-mmm\\-yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Cambria"/></font><font><b/><sz val="11"/><name val="Cambria"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFC7A6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(1,2,'center')}${xf(0,0,'left')}${xf(0,0,'center')}${xf(0,0,'center',164)}${xf(0,3,'left')}${xf(0,3,'center')}${xf(0,3,'center',164)}</cellXfs></styleSheet>`;
 return zip([['[Content_Types].xml',hdr+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',hdr+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Passport data" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]])}
function excel(){let ps=S.pp.filter(p=>p.id);const order=$('#ord').value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);if(order.length&&!S.manualOrder)ps=ps.map((p,i)=>[p,i]).sort((a,b)=>{const x=order.indexOf(a[0].id),y=order.indexOf(b[0].id);return(x<0?9e9:x)-(y<0?9e9:y)||a[1]-b[1]}).map(z=>z[0]);
 const rows=ps.map(rowData),a=document.createElement('a');a.href=URL.createObjectURL(makeXlsx(rows));a.download='passport_data.xlsx';a.click();const n=rows.filter(r=>Object.keys(r.bad).length).length,m=rows.filter(r=>r.notes.length).length;log(`Excel saved: ${rows.length} rows. ${n} row(s) have orange cells to check against the passport; ${m} row(s) have a remark in the CHECK column.`)}
// ---- UI ----
const INFO=/^(different medical|medical valid|passport expires)/;
function rowStatus(p){if(p.fc==null)return'missing';const c=checks(p),v=rowData(p);return(c.w.some(x=>!INFO.test(x))||(p.done&&Object.keys(v.bad).length))?'review':'ready'}
const LBL={ready:'Ready',review:'Review',missing:'No fit card'};
function render(){match();const st=S.pp.map(rowStatus),n={ready:0,review:0,missing:0};st.forEach(x=>n[x]++);const F=S.filter||'all',A=S.fc.filter(f=>!f.del);
 const rows=S.pp.map((p,i)=>{if(F!=='all'&&F!==st[i])return'';const f=p.fc!=null?S.fc[p.fc]:null,c=checks(p),vd=rowData(p);
  const sel=f?'':`<select data-m="${i}"><option value="">Link an unmatched fit card…</option>${S.free.map(k=>`<option value=${k}>${H(S.fc[k].id||'?')} · ${H(S.fc[k].name)}</option>`).join('')}</select><br><button class="lnk" data-fadd="${i}">＋ Add fit card file</button>`;
  const fcell=f?`<span class=ok>✔ ${p.how}</span> <button class=lnk data-unl="${i}">Unlink</button> <button class="lnk red" data-fdel="${p.fc}">Remove card</button><br><a href=# data-f="${p.fc}">${H(f.name)}</a><br><small>${H(f.pname)} / ${H(f.pfather)}</small>`:`<span class=miss>✖ No fit card</span><br>${sel}`;
  return`<tr class="r-${st[i]}"><td class=n>${i+1}<span class="pill ${st[i]}">${LBL[st[i]]}</span></td>
<td><input class="pn ${p.id?'':'bad'}" data-id="${i}" value="${H(p.id)}" placeholder="type no."><br><a href=# data-v="${i}">${H(p.name)}</a><br><small>${p.src||'unknown'}</small>${!p.id&&p.raw?'<br><small class=wn>OCR saw: '+H(p.raw)+'</small>':''}</td>
<td><input class="vd ${vd.bad.name?'bad':''}" data-vn="${i}" value="${H(vd.name)}" placeholder="NAME"><br><input class="vd ${vd.bad.father?'bad':''}" data-vf="${i}" value="${H(vd.father)}" placeholder="FATHER'S NAME"><br><input class="vd2 ${vd.bad.dob?'bad':''}" data-vd="${i}" value="${H(dmy(vd.dob))}" placeholder="DOB"> <input class="vd2 ${vd.bad.exp?'bad':''}" data-ve="${i}" value="${H(dmy(vd.exp))}" placeholder="EXPIRY"></td>
<td>${fcell}</td><td>${c.ok.length?'<div class=ok2>✔ '+c.ok.join(' · ')+'</div>':''}${vd.notes.filter(x=>!INFO.test(x)&&!x.startsWith('FIT CARD')&&!c.w.some(y=>y.slice(0,6)===x.slice(0,6))).map(x=>'<div class="wn err">'+H(x)+'</div>').join('')}${c.w.map(x=>'<div class="wn '+(INFO.test(x)?'info':/^(NAME|FATHER|AGE|fit card is for|filename|registration)/.test(x)?'err':'')+'">'+H(x)+'</div>').join('')}</td>
<td class=act><div class="row-actions"><button class="sm ord-btn" data-order-up="${i}" ${i===0||F!=='all'?'disabled':''} title="Move passport and its fit card up · no reprocessing" aria-label="Move row ${i+1} up">↑</button><button class="sm ord-btn" data-order-down="${i}" ${i===S.pp.length-1||F!=='all'?'disabled':''} title="Move passport and its fit card down · no reprocessing" aria-label="Move row ${i+1} down">↓</button><button class=sm data-r="${i}" title="Rotate 90°">⟳</button> <button class="sm" data-pdel="${i}" title="Remove this passport">✕</button></div></td></tr>`}).join('');
 const orph=S.free.map(k=>`<div class=oc><b>${H(S.fc[k].id||'number not found')}</b> · ${H(S.fc[k].pname)}<br><a href=# data-f="${k}">${H(S.fc[k].name)}</a><br><button class=lnk data-padd="${k}">＋ Add passport file</button> <button class="lnk red" data-fdel="${k}">Remove</button></div>`).join('');
 const ok=S.pp.filter(p=>p.fc!=null).length;
 $('#out').innerHTML=`<div class=chips><div class=chip><b>${S.pp.length}</b><span>Passports</span></div><div class=chip><b>${A.length}</b><span>Fit cards</span></div><div class="chip ok"><b>${n.ready}</b><span>Ready</span></div><div class="chip rv"><b>${n.review}</b><span>Need review</span></div><div class="chip ms"><b>${n.missing}</b><span>No fit card</span></div>${S.dupP.length||S.dupF.length?`<div class="chip ms"><b>${S.dupP.length+S.dupF.length}</b><span>Duplicates: ${H([...S.dupP,...S.dupF].join(', '))}</span></div>`:''}
<div class=flt><small>Show</small>${[['all','All'],['review','Need review'],['missing','No fit card']].map(([k,l])=>`<button class="sm ${F===k?'on':''}" data-flt="${k}">${l}</button>`).join('')}</div></div>
<div class=tw><table><thead><tr><th>#<th>Passport<th>Visa data (editable)<th>Fit card<th>Checks<th>Order / actions</tr></thead><tbody>${rows||'<tr><td colspan=6 style="padding:22px;text-align:center;color:#64748b">Nothing to show here.</td></tr>'}</tbody></table></div>`+
 (orph?`<div class=card style="margin-top:14px"><div class=step>Fit cards without a passport (${S.free.length})</div><div class=orph>${orph}</div></div>`:'')+
 `<div class=bar><button id=go class="pri ${ok?'':'disabled'}" ${ok?'':'disabled'}>Download merged PDF (${ok*2} pages)</button><button id=xl class=pri>Download Excel (visa data)</button><button id=csv>CSV report</button>${n.review?`<small>${n.review} row(s) still need review — merge works, but check the orange fields first.</small>`:''}</div>`}
async function view(kind,i){const o=$('#ov');o.innerHTML='<div>loading…</div>';o.style.display='block';let el;
 if(kind==='p'){const p=S.pp[i];if(p.kind==='img'){el=new Image();el.src=p.url;el.style.transform=`rotate(${p.rot||0}deg)`}else{el=await pdfCanvas(p.file,p.page,1.6);if(p.rot)el=rotCanvas(el,p.rot)}}else{const f=S.fc[i];el=await pdfCanvas(f.file,f.page,1.6)}
 el.className='zoom';o.innerHTML='';o.appendChild(el);el.onclick=()=>el.classList.toggle('big')}
$('#ov').onclick=e=>{if(e.target.id==='ov')e.target.style.display='none'};
function movePassport(i,delta){const j=i+delta;if(i<0||j<0||j>=S.pp.length)return;const [p]=S.pp.splice(i,1);S.pp.splice(j,0,p);S.manualOrder=true;render();log('Output order changed. Existing OCR/data was kept; no files were reprocessed. · ক্রম বদলেছে—আগের OCR ফল রাখা হয়েছে, কোনো ফাইল আবার পড়া হয়নি।')}
function applyOutputOrder(){const order=$('#ord').value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);if(!order.length){log('Enter passport numbers above, or use row ↑ ↓ to arrange pages. · নম্বর লিখুন, অথবা সারির ↑ ↓ ব্যবহার করুন।');return}S.pp=S.pp.map((p,i)=>({p,i})).sort((a,b)=>{const x=order.indexOf(a.p.id),y=order.indexOf(b.p.id);return(x<0?9e9:x)-(y<0?9e9:y)||a.i-b.i}).map(x=>x.p);S.manualOrder=true;render();log('Order applied to loaded rows. You can edit the list and apply again; OCR was not run. · তালিকার ক্রম প্রয়োগ হয়েছে—আবার বদলে Apply করতে পারবেন; OCR চলেনি।')}
document.addEventListener('click',e=>{const t=e.target;if(t.dataset.v!==undefined){e.preventDefault();view('p',+t.dataset.v)}if(t.dataset.f!==undefined){e.preventDefault();view('f',+t.dataset.f)}
 if(t.dataset.orderUp!==undefined){movePassport(+t.dataset.orderUp,-1);return}if(t.dataset.orderDown!==undefined){movePassport(+t.dataset.orderDown,1);return}if(t.id==='apply-order'){applyOutputOrder();return}if(t.dataset.r!==undefined){const p=S.pp[+t.dataset.r];p.rot=((p.rot||0)+90)%360;render()}if(t.id==='go')build();if(t.id==='xl')excel();rowClick(t);if(t.id==='csv')csv()});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.m!==undefined){S.pp[+t.dataset.m].man=t.value===''?null:+t.value;render()}
 if(t.dataset.vn!==undefined){S.pp[+t.dataset.vn].xn=t.value.toUpperCase().replace(/\s+/g,' ').trim();render()}if(t.dataset.vf!==undefined){S.pp[+t.dataset.vf].xf=t.value.toUpperCase().replace(/\s+/g,' ').trim();render()}
 if(t.dataset.vd!==undefined){S.pp[+t.dataset.vd].dob=pdate(t.value);render()}if(t.dataset.ve!==undefined){S.pp[+t.dataset.ve].exp=pdate(t.value);render()}
 if(t.dataset.id!==undefined){const p=S.pp[+t.dataset.id];p.id=t.value.toUpperCase().replace(/[^A-Z0-9]/g,'');p.src='typed';render()}});
async function process(ppf,fcf){if(S.busy)return;S.busy=true;$('#run').disabled=true;try{
 const previousCount=S.pp.length;log('reading files…');await initPdf();await addPP(ppf);await addFC(fcf);render();
 const deep=$('#deep').checked,names=$('#names').checked,reread=$('#reread')&&$('#reread').checked,newPassports=S.pp.slice(previousCount);
 const candidates=newPassports.length?newPassports:(!ppf.length&&!fcf.length&&reread?S.pp:[]);
 const todo=candidates.filter(p=>(deep||names||!p.id)&&(reread||!p.done||(deep&&!p.readDeep)||(names&&!p.readNames)));let k=0;
 for(const p of todo){if(S.stop){S.fatal='Stopped.';break}const t0=Date.now();log(`Reading passport ${++k}/${todo.length}: ${p.name}`+(S.last?` (previous took ${S.last}s)`:''));await tick();
  try{const m=await readMrz(p,names);p.done=1;p.readDeep=deep;p.readNames=names;if(m){p.mrz=m.no;p.mname=m.name;p.l1=m.l1;p.exp=m.exp;p.dob=m.dob;p.rot=m.rot;p.vl=m.vl&&m.vl.map(x=>x.s);p.vr=m.vl&&m.vl.map(x=>x.r);if(!p.id||p.id!==m.no){if(p.id&&p.id!==m.no)p.fid=p.id;p.id=m.no;p.src='MRZ'}else p.src='filename + MRZ ✔'}else p.src=p.id?'filename (MRZ unreadable)':'unreadable — type it'}catch(e){p.src='OCR error: '+((e&&e.message)||String(e));if(!W){S.fatal='OCR engine could not start: '+((e&&e.message)||String(e))+'. Untick both boxes to match by file name only.';break}}
  S.last=Math.round((Date.now()-t0)/1000);if(k%3===0)render()}
 S.pp.forEach(p=>{if(p.rot==null&&p.kind==='img')p.rot=0});const completion='Done. Check the ⚠ lines, then download.'+((ppf.length||fcf.length)&&previousCount?' Existing passport data was kept; only newly added passport pages were processed.':'');log(S.fatal||completion);S.fatal=null;render()}catch(e){log('Error: '+((e&&e.message)||String(e)))}S.busy=false;$('#run').disabled=false}
async function run(){const a=[...$('#fp').files],b=[...$('#ff').files];$('#fp').value='';$('#ff').value='';['#dp','#df'].forEach(x=>$(x).classList.remove('has'));$('#fpt').textContent='JPG · PNG · PDF (one file or many pages)';$('#fft').textContent='PDF (one file or many pages)';await process(a,b)}
$('#run').onclick=()=>{S.stop=false;run()};$('#stop').onclick=()=>{S.stop=true;log('Stopping after the current passport…')};
$('#test').onclick=async()=>{const t0=Date.now();try{log('OCR self-test…');const c=document.createElement('canvas');c.width=900;c.height=140;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,140);x.fillStyle='#000';x.font='bold 60px monospace';x.fillText('PASSPAIR TEST 12345',20,90);const w=await ocr();await w.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:'6'});const {data}=await rec(w,c);log('OCR self-test OK in '+Math.round((Date.now()-t0)/1000)+'s. Read: "'+data.text.trim()+'"')}catch(e){log('OCR self-test FAILED: '+((e&&e.message)||String(e))+(S.werr?' / '+S.werr:''))}};

// ---- free merger ----
const M={pages:[],busy:false};const mlog=t=>{$('#mst').textContent=t};
function thumbOf(src){const k=Math.min(1,300/Math.max(src.width,src.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(src.width*k));c.height=Math.max(1,Math.round(src.height*k));c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c}
async function addMergeFiles(){
 if(M.busy)return;M.busy=true;const addBtn=$('#madd');if(addBtn)addBtn.disabled=true;
 try{
  const files=[...$('#mf').files],np=[];
  if(!files.length){mlog('Choose files first.');return}
  for(const f of files){
   const n=f.name;mlog('Reading '+n+'…');await tick();
   if(/\.pdf$/i.test(n)){
    const d=await pdfDoc(f);for(let i=0;i<d.numPages;i++)np.push({kind:'pdf',file:f,name:n,page:i,rot:0})
   }else if(/\.(jpe?g|png|webp|bmp|gif)$/i.test(n)){
    const bm=await createImageBitmap(f),thumb=thumbOf(bm);np.push({kind:'img',file:f,name:n,page:0,rot:0,thumb,auto:/\.gif$/i.test(n)?'GIF: first frame only':''});bm.close&&bm.close()
   }else if(/\.(docx|xlsx|pptx)$/i.test(n)){
    const fmt=n.split('.').pop().toLowerCase();
    const converted=await window.ppOfficeToPdf(f,fmt,t=>mlog(t));
    const officeSoFar=M.pages.filter(x=>x.officeOriginal).length+np.filter(x=>x.officeOriginal).length;
    if(officeSoFar+converted.labels.length>250)throw new Error('The merger limit is 250 Office preview pages total. Remove some Office files or convert them to PDF first.');
    const d=await pdfDoc(converted.file);
    for(let i=0;i<d.numPages;i++){
     const pg=await d.getPage(i+1),v=pg.getViewport({scale:1});
     np.push({kind:'pdf',file:converted.file,name:n,page:i,rot:0,officeOriginal:f,officeLabel:converted.labels[i]||((fmt.toUpperCase())+' page '+(i+1)),officeType:fmt})
    }
   }else throw new Error('Unsupported file type: '+n+'. Use PDF, JPG/PNG/WebP/BMP/GIF or DOCX/XLSX/PPTX.');
  }
  let k=0;for(const p of np){
   mlog(`Preparing page ${++k}/${np.length}: ${p.name}`+(p.kind==='pdf'?' p'+(p.page+1):''));await tick();
   if(!p.thumb){const src=await bmpOf(p,.85);p.thumb=thumbOf(src)}
  }
  let pos=parseInt($('#mpos').value);if(isNaN(pos)||pos>M.pages.length||pos<0)pos=M.pages.length;
  M.pages.splice(pos,0,...np);$('#mf').value='';$('#mpos').value='';mrender();
  const officeN=new Set(np.filter(p=>p.officeOriginal).map(p=>p.officeOriginal)).size;
  mlog(`${M.pages.length} pages ready. Check order/rotation, then download.`+(officeN?` ${officeN} Office source file(s) will be attached unchanged.`:''));
 }catch(e){const msg=(e&&e.message)||String(e),blocked=/opaque origin|sandboxed iframe|Worker error/i.test(msg),tip=(location.protocol==='file:'||location.origin==='null')?'Open the downloaded offline HTML directly in Chrome or Edge.':'Open the deployed GitHub Pages URL directly in a browser tab; repository previews and embedded viewers can block Office Workers.';mlog('Could not add files: '+(blocked?'Office preview is blocked in this embedded/sandboxed view. '+tip+' Files stay on this device.':msg))}
 finally{M.busy=false;if(addBtn)addBtn.disabled=false}
}
let MZIndex=-1,MZCanvas=null,MZFit=1,MZScale=1,MZRender=0;function mzoomScale(){if(!MZCanvas)return;const stage=$('#mzoom-stage'),w=Math.max(100,stage.clientWidth-32),h=Math.max(100,stage.clientHeight-32);MZFit=Math.min(w/MZCanvas.width,h/MZCanvas.height,1);MZScale=Math.max(.5,Math.min(4,MZScale));MZCanvas.style.width=Math.round(MZCanvas.width*MZFit*MZScale)+'px';MZCanvas.style.height=Math.round(MZCanvas.height*MZFit*MZScale)+'px';$('#mzoom-level').textContent=Math.round(MZScale*100)+'%'}
async function mzoom(i){if(i<0||i>=M.pages.length)return;const ticket=++MZRender;MZIndex=i;const modal=$('#mzoom'),stage=$('#mzoom-stage'),p=M.pages[i];modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('#mzoom-title').textContent=`Page ${i+1} of ${M.pages.length} · ${p.name}${p.kind==='pdf'?' · PDF page '+(p.page+1):''}`;stage.textContent='Rendering page preview…';$('#mzoom-level').textContent='';MZCanvas=null;MZScale=1;try{let c;if(p.kind==='img'){const b=await createImageBitmap(p.file);c=document.createElement('canvas');c.width=b.width;c.height=b.height;c.getContext('2d',{alpha:false}).drawImage(b,0,0);b.close&&b.close()}else c=await pdfCanvas(p.file,p.page,3);if(ticket!==MZRender)return;if(p.rot)c=rotCanvas(c,p.rot);MZCanvas=c;c.className='mzoom-image';stage.replaceChildren(c);await new Promise(r=>requestAnimationFrame(r));mzoomScale()}catch(e){stage.textContent='Could not render this page: '+((e&&e.message)||e)}}
function mzoomClose(){MZRender++;const modal=$('#mzoom');if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.style.overflow='';const stage=$('#mzoom-stage');if(stage)stage.replaceChildren();MZCanvas=null;MZIndex=-1}
function mselectionUI(){const selected=M.pages.filter(p=>p.selected).length;$('#msel-count .selection-count').textContent=`${selected} selected`;$('#msel-all').disabled=!M.pages.length||selected===M.pages.length;$('#msel-none').disabled=!selected;$('#mrot-sel').disabled=!selected;$('#mdel-sel').disabled=!selected;$('#mgo').textContent=selected?`Download ${selected} selected page(s) · নির্বাচিত পৃষ্ঠা PDF করুন`:'Download merged PDF · PDF নামান'}
function mrender(){const g=$('#mgrid'),fileCount=new Set(M.pages.map(p=>p.officeOriginal||p.file)).size;$('#mcount').textContent=`${fileCount} file(s) · ${M.pages.length} page(s) in list`;mselectionUI();g.innerHTML='';M.pages.forEach((p,i)=>{const d=document.createElement('div');d.className='pg'+(p.selected?' selected':'');d.draggable=true;d.dataset.i=i;const pick=document.createElement('label');pick.className='pg-pick';pick.innerHTML=`<input type=checkbox data-mselect="${i}" ${p.selected?'checked':''}><span>Select</span>`;d.appendChild(pick);const thumb=rotCanvas(p.thumb,p.rot);thumb.className='page-thumb';thumb.title='Double-click to enlarge';thumb.setAttribute('role','button');thumb.setAttribute('aria-label',`Open page ${i+1} larger`);thumb.tabIndex=0;d.appendChild(thumb);const l=document.createElement('div');l.innerHTML=`<b>${i+1}</b> ${H(p.name.slice(0,22))}${p.kind==='pdf'?' p'+(p.page+1):''}${p.officeLabel?'<br><small>'+H(p.officeLabel)+'</small>':''}${p.auto?'<br><small>'+H(p.auto)+'</small>':''}`;d.appendChild(l);g.appendChild(d)});removeLegacyPreviewButtons(g)}
function removeLegacyPreviewButtons(root){root.querySelectorAll('.pg button').forEach(b=>{const glyph=(b.textContent||'').trim(),meta=((b.title||'')+' '+(b.getAttribute('aria-label')||'')).toLowerCase();if(b.hasAttribute('data-mzoom')||/^[⤢⛶↗]$/u.test(glyph)||/(full.?screen|zoom|enlarge|preview)/.test(meta))b.remove()})}
$('#mf').addEventListener('change',()=>{if($('#mf').files&&$('#mf').files.length)addMergeFiles()});
document.addEventListener('change',e=>{const x=e.target.closest&&e.target.closest('[data-mselect]');if(!x)return;const i=+x.dataset.mselect,p=M.pages[i],card=x.closest('.pg');if(!p)return;p.selected=x.checked;if(card)card.classList.toggle('selected',p.selected);mselectionUI()});
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('button')||e.target,mv=(i,j)=>{if(j<0||j>=M.pages.length)return;const[x]=M.pages.splice(i,1);M.pages.splice(j,0,x);mrender()};
 if(t.id==='msel-all'){M.pages.forEach((p,i)=>{p.selected=true;const c=$(`#mgrid .pg[data-i="${i}"]`);if(c){c.classList.add('selected');const x=c.querySelector('[data-mselect]');if(x)x.checked=true}});mselectionUI();return}if(t.id==='msel-none'){M.pages.forEach((p,i)=>{p.selected=false;const c=$(`#mgrid .pg[data-i="${i}"]`);if(c){c.classList.remove('selected');const x=c.querySelector('[data-mselect]');if(x)x.checked=false}});mselectionUI();return}if(t.id==='mrot-sel'){M.pages.forEach((p,i)=>{if(!p.selected)return;p.rot=((p.rot||0)+90)%360;p.auto='';const card=$(`#mgrid .pg[data-i="${i}"]`),old=card&&card.querySelector('.page-thumb');if(old){const canvas=rotCanvas(p.thumb,p.rot);canvas.className='page-thumb';canvas.title='Double-click to enlarge';canvas.setAttribute('role','button');canvas.setAttribute('aria-label',`Open page ${i+1} larger`);canvas.tabIndex=0;old.replaceWith(canvas)}});return}if(t.id==='mdel-sel'){const n=M.pages.filter(p=>p.selected).length;if(n){M.pages=M.pages.filter(p=>!p.selected);mrender();mlog(`${n} selected page(s) deleted from the merge list.`)}return}
 if(t.id==='mzoom-close'||t.id==='mzoom'){mzoomClose();return}if(t.id==='mzoom-prev'){mzoom(MZIndex-1);return}if(t.id==='mzoom-next'){mzoom(MZIndex+1);return}if(t.id==='mzoom-plus'){MZScale=Math.min(4,MZScale*1.25);mzoomScale();return}if(t.id==='mzoom-minus'){MZScale=Math.max(.5,MZScale/1.25);mzoomScale();return}if(t.id==='mzoom-fit'){MZScale=1;mzoomScale();return}
 if(t.id==='madd')addMergeFiles();if(t.id==='mgo')mbuild();if(t.id==='mclear'){M.pages=[];mrender();mlog('Cleared.')}
 if(t.id==='tA'||t.id==='tB'){const a=t.id==='tA';$('#tabA').style.display=a?'':'none';$('#tabB').style.display=a?'none':'';$('#tA').classList.toggle('on',a);$('#tB').classList.toggle('on',!a)}});
let MD=null;document.addEventListener('dblclick',e=>{const d=e.target.closest&&e.target.closest('.merge-grid .pg');if(d&&!e.target.closest('button'))mzoom(+d.dataset.i)});document.addEventListener('wheel',e=>{if(!e.ctrlKey||!e.target.closest?.('#mzoom-stage')||!$('#mzoom')?.classList.contains('open'))return;e.preventDefault();MZScale=Math.max(.5,Math.min(4,MZScale*Math.exp(-e.deltaY*.002)));mzoomScale()},{passive:false});document.addEventListener('keydown',e=>{if(e.target.classList?.contains('page-thumb')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const d=e.target.closest('.pg');if(d)mzoom(+d.dataset.i);return}if(!$('#mzoom')?.classList.contains('open'))return;if(e.key==='Escape'){mzoomClose();return}if(e.key==='ArrowLeft')mzoom(MZIndex-1);if(e.key==='ArrowRight')mzoom(MZIndex+1)});window.addEventListener('resize',()=>{if(MZCanvas&&$('#mzoom')?.classList.contains('open'))mzoomScale()});
document.addEventListener('dragstart',e=>{const d=e.target.closest&&e.target.closest('.pg');if(d){const i=+d.dataset.i;MD=M.pages[i].selected?M.pages.map((p,j)=>p.selected?j:-1).filter(j=>j>=0):[i];e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(i))}catch(_){}}});
document.addEventListener('dragover',e=>{const d=e.target.closest&&e.target.closest('.pg');if(d&&MD!=null){e.preventDefault();document.querySelectorAll('.pg.over').forEach(x=>x.classList.remove('over'));d.classList.add('over')}});
document.addEventListener('drop',e=>{const d=e.target.closest&&e.target.closest('.pg');if(d&&MD!=null){e.preventDefault();const target=+d.dataset.i,ids=[...MD],set=new Set(ids);if(set.has(target)){MD=null;document.querySelectorAll('.pg.over').forEach(x=>x.classList.remove('over'));return}const moving=ids.map(i=>M.pages[i]),at=Math.max(0,target-ids.filter(i=>i<target).length);M.pages=M.pages.filter((_,i)=>!set.has(i));M.pages.splice(Math.min(at,M.pages.length),0,...moving);MD=null;mrender()}});
document.addEventListener('dragend',()=>{MD=null;document.querySelectorAll('.pg.over').forEach(x=>x.classList.remove('over'))});

async function mbuild(){
 if(!M.pages.length){mlog('Nothing to merge.');return}
 const pages=M.pages.some(p=>p.selected)?M.pages.filter(p=>p.selected):M.pages,b=$('#mgo');b.disabled=true;
 try{
  const out=await PDFLib.PDFDocument.create();let n=0;
  for(const p of pages){mlog(`Merging ${++n}/${pages.length}…`);await tick();
   if(p.kind==='pdf'){const d=await srcDoc(p.file);const[pg]=await out.copyPages(d,[p.page]);if(p.rot)pg.setRotation(PDFLib.degrees((pg.getRotation().angle+p.rot)%360));out.addPage(pg)}
   else await addImg(out,{file:p.file,name:p.name,rot:p.rot})
  }
  const originals=[...new Set(pages.map(p=>p.officeOriginal).filter(Boolean))];
  for(let i=0;i<originals.length;i++){const f=originals[i];mlog(`Attaching original Office file ${i+1}/${originals.length}…`);await tick();const ext=f.name.split('.').pop().toLowerCase(),mime={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}[ext]||'application/octet-stream';await out.attach(new Uint8Array(await f.arrayBuffer()),f.name,{mimeType:mime,description:'Unchanged original Office source; included with locally rendered PDF pages.'})}
  const bytes=await out.save(),pageCount=out.getPageCount();
  mlog(pageCount===pages.length?`✔ ${pageCount} page(s) merged${M.pages.some(p=>p.selected)?' from selection':''}${originals.length?` · ${originals.length} unchanged Office original(s) attached`:''}.`:`⚠ page count ${pageCount} ≠ ${pages.length}`);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));a.download=M.pages.some(p=>p.selected)?'merged-selected-pages.pdf':'merged.pdf';a.click()
 }catch(e){mlog('Merge error: '+((e&&e.message)||String(e)))}finally{b.disabled=false}
}
function rowClick(t){const d=t.dataset;
 if(d.flt){S.filter=d.flt;render()}
 if(d.unl!==undefined){const p=S.pp[+d.unl];p.nolink=true;p.man=null;render()}
 if(d.fdel!==undefined&&confirm('Remove this fit card from the list?')){const k=+d.fdel;S.fc[k].del=true;S.pp.forEach(p=>{if(p.man===k)p.man=null});render()}
 if(d.pdel!==undefined&&confirm('Remove this passport from the list?')){S.pp.splice(+d.pdel,1);render()}
 if(d.fadd!==undefined){S.tgt=+d.fadd;$('#rowfc').value='';$('#rowfc').click()}
 if(d.padd!==undefined){S.tgt=+d.padd;$('#rowpp').value='';$('#rowpp').click()}}
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='rowfc'&&t.files[0]){const i=S.tgt,n0=S.fc.length;await process([],[t.files[0]]);const p=S.pp[i];if(p&&p.fc==null){const k=S.fc.findIndex((f,j)=>j>=n0&&!f.del);if(k>=0){p.nolink=false;p.man=k;render()}}}
 if(t.id==='rowpp'&&t.files[0]){const k=S.tgt,n0=S.pp.length;await process([t.files[0]],[]);const p=S.pp.slice(n0).find(x=>x.fc==null);if(p&&S.fc[k]&&!S.fc[k].del){p.man=k;render()}}
 if(t.id==='fp'||t.id==='ff'){const x=t.id==='fp'?'#fpt':'#fft',d=t.id==='fp'?'#dp':'#df';$(x).textContent=t.files.length?t.files.length+' file(s) selected':(t.id==='fp'?'JPG · PNG · PDF (one file or many pages)':'PDF (one file or many pages)');$(d).classList.toggle('has',!!t.files.length)}});
// ---- merge ----
async function srcDoc(f){if(!S.docs.has(f))S.docs.set(f,await PDFLib.PDFDocument.load(await f.arrayBuffer(),{ignoreEncryption:true}));return S.docs.get(f)}
async function addImg(out,p){const bytes=new Uint8Array(await p.file.arrayBuffer()),png=/\.png$/i.test(p.name),jpg=/\.jpe?g$/i.test(p.name);let im;
 if(png)im=await out.embedPng(bytes);else if(jpg)im=await out.embedJpg(bytes);else{const bm=await createImageBitmap(p.file),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);cx.drawImage(bm,0,0);bm.close&&bm.close();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.96));if(!blob)throw new Error('Browser could not convert '+p.name);im=await out.embedJpg(new Uint8Array(await blob.arrayBuffer()))}
 const bm=await createImageBitmap(p.file);if(bm.width!==im.width||bm.height!==im.height){const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);cx.drawImage(bm,0,0);bm.close&&bm.close();im=await out.embedJpg(new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/jpeg',.95))).arrayBuffer()))}else bm.close&&bm.close();
 let r=p.rot||0;if(p.rot==null&&im.width>im.height)r=90;const sw=r%180!==0,Wd=595,Hh=Math.round(Wd*(sw?im.width/im.height:im.height/im.width)),pg=out.addPage([Wd,Hh]);
 const [x,y,w,h,a]={0:[0,0,Wd,Hh,0],90:[0,Hh,Hh,Wd,-90],180:[Wd,Hh,Wd,Hh,180],270:[Wd,0,Hh,Wd,90]}[r];pg.drawImage(im,{x,y,width:w,height:h,rotate:PDFLib.degrees(a)})}
async function build(){const b=$('#go');b.disabled=true;try{const out=await PDFLib.PDFDocument.create(),order=$('#ord').value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
 let ps=S.pp.map((p,i)=>i).filter(i=>S.pp[i].fc!=null);if(order.length&&!S.manualOrder)ps.sort((a,b)=>{const x=order.indexOf(S.pp[a].id),y=order.indexOf(S.pp[b].id);return(x<0?9e9:x)-(y<0?9e9:y)||a-b});
 const exp=[];let n=0;for(const i of ps){const p=S.pp[i],f=S.fc[p.fc];log(`merging ${++n}/${ps.length}`);await tick();
  if(p.kind==='img')await addImg(out,p);else{const d=await srcDoc(p.file);const[pg]=await out.copyPages(d,[p.page]);if(p.rot)pg.setRotation(PDFLib.degrees((pg.getRotation().angle+p.rot)%360));out.addPage(pg)}
  const d=await srcDoc(f.file);const[fp]=await out.copyPages(d,[f.page]);out.addPage(fp);exp.push(p.id)}
 const bytes=await out.save(),blob=new Blob([bytes],{type:'application/pdf'});log('verifying final PDF…');const doc=await pdfjsLib.getDocument({data:bytes.slice(0)}).promise;let bad=[];
 if(doc.numPages!==ps.length*2)bad.push('page count '+doc.numPages);
 for(let k=0;k<ps.length;k++){const t=(await(await doc.getPage(2*k+2)).getTextContent()).items.map(x=>x.str).join('').toUpperCase().replace(/\s+/g,'');if(!t.includes(exp[k]))bad.push('page '+(2*k+2)+' ≠ '+exp[k])}
 log(bad.length?'⚠ VERIFY FAILED: '+bad.join('; '):`✔ ${doc.numPages} pages. Every even page shows the passport number of the page before it.`);
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='passport_fitcard_merged.pdf';a.click()}catch(e){log('Merge error: '+e.message)}b.disabled=false}
function csv(){const r=[['No','Passport No','Source','Passport file','MRZ name','Fit card file','Fit card name','Fit card father','OK','Warnings']];S.pp.forEach((p,i)=>{const f=p.fc!=null?S.fc[p.fc]:null,c=checks(p);r.push([i+1,p.id,p.src,p.name,p.mname||'',f?f.name:'MISSING',f?f.pname:'',f?f.pfather:'',c.ok.join(' | '),c.w.join(' | ')])});
 const t='\ufeff'+r.map(x=>x.map(c=>'"'+String(c??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download='report.csv';a.click()}
