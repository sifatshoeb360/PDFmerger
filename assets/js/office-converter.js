
(()=>{
 const rawCache=new Map(),urls={};let officeImport=null;const qualityBoost=pages=>pages<=24?2:pages<=80?1.5:1.2;
 const bytes=async id=>{if(rawCache.has(id))return rawCache.get(id);if(!('DecompressionStream'in window))throw Error('Office conversion needs an up-to-date Chrome or Edge browser with gzip decompression support.');const r=await fetch(new URL('assets/office/'+id+'.gz',document.baseURI));if(!r.ok)throw Error('Could not load Office component '+id+' ('+r.status+').');const packed=new Uint8Array(await r.arrayBuffer());const out=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());rawCache.set(id,out);return out};
 const makeUrl=async(id,mime)=>{if(urls[id])return urls[id];urls[id]=URL.createObjectURL(new Blob([await bytes(id)],{type:mime}));return urls[id]};
 async function loadOffice(){if(officeImport)return officeImport;officeImport=(async()=>{
  for(const fmt of ['docx','xlsx','pptx']){window['__PP_OFFICE_WORKER_'+fmt.toUpperCase()+'_URL']=await makeUrl('pp-office-'+fmt+'-worker','text/javascript');window['__PP_OFFICE_WASM_'+fmt.toUpperCase()+'_URL']=await makeUrl('pp-office-'+fmt+'-wasm','application/wasm')}
  const src=new TextDecoder().decode(await bytes('pp-office-bundle')),u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));try{await import(u)}finally{URL.revokeObjectURL(u)}
  if(!window.PPOfficeLib)throw Error('Office renderer did not initialize.');return window.PPOfficeLib
 })();return officeImport}
 async function blobPng(bitmap){const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const x=c.getContext('2d',{alpha:false});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bitmap,0,0);bitmap.close&&bitmap.close();const b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)throw Error('Could not encode an Office page preview.');const a=new Uint8Array(await b.arrayBuffer());c.width=c.height=1;return a}
 async function imagePage(pdf,bm,w,h,crop=false){let canvas=document.createElement('canvas');canvas.width=bm.width;canvas.height=bm.height;let x=canvas.getContext('2d',{alpha:false,willReadFrequently:crop});x.fillStyle='#fff';x.fillRect(0,0,canvas.width,canvas.height);x.drawImage(bm,0,0);bm.close&&bm.close();if(crop){const d=x.getImageData(0,0,canvas.width,canvas.height).data;let l=canvas.width,t=canvas.height,r=-1,b=-1;for(let yy=0;yy<canvas.height;yy+=2)for(let xx=0;xx<canvas.width;xx+=2){const i=(yy*canvas.width+xx)*4;if(d[i]<245||d[i+1]<245||d[i+2]<245){if(xx<l)l=xx;if(yy<t)t=yy;if(xx>r)r=xx;if(yy>b)b=yy}}if(r>=0){l=Math.max(0,l-12);t=Math.max(0,t-12);r=Math.min(canvas.width-1,r+12);b=Math.min(canvas.height-1,b+12);const c=document.createElement('canvas');c.width=r-l+1;c.height=b-t+1;c.getContext('2d').drawImage(canvas,l,t,c.width,c.height,0,0,c.width,c.height);canvas.width=canvas.height=1;canvas=c;x=c.getContext('2d')}}const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!png)throw Error('Could not encode an Office page preview.');const im=await pdf.embedPng(new Uint8Array(await png.arrayBuffer())),pg=pdf.addPage([w,h]),scale=Math.min((w-32)/im.width,(h-32)/im.height),dw=im.width*scale,dh=im.height*scale;pg.drawImage(im,{x:(w-dw)/2,y:(h-dh)/2,width:dw,height:dh});canvas.width=canvas.height=1}
 window.ppOfficeToPdf=async(file,fmt,onProgress=()=>{})=>{
  if(!['docx','xlsx','pptx'].includes(fmt))throw Error('Only modern DOCX, XLSX, and PPTX files are supported.');
  if(file.size>25*1024*1024)throw Error(file.name+' is over the 25 MB per-file limit. Split/compress it, or convert it to PDF first.');
  onProgress('Preparing offline Office renderer… (first use downloads nothing; it is built into this file)');
  const lib=await loadOffice(),buf=await file.arrayBuffer(),pdf=await PDFLib.PDFDocument.create(),labels=[];let pages=0,engine=null;
  const opts={mode:'main',wasmUrl:window['__PP_OFFICE_WASM_'+fmt.toUpperCase()+'_URL'],workerTimeoutMs:120000,resourceLimits:{maxArchiveEntryBytes:32*1024*1024,maxTotalInflatedBytes:128*1024*1024,maxArchiveEntries:4096},xlsxWorksheetLimits:{maxRows:20000,maxCells:250000,maxOwnedUtf8Bytes:16*1024*1024,maxJsonBytes:64*1024*1024}};
  try{
   if(fmt==='docx'){
    onProgress('Reading Word document locally…');engine=await lib.DocxDocument.load(buf,opts);await engine.waitUntilLayoutComplete();const count=engine.pageCount;if(!count)throw Error('Word document produced no pages.');if(count>250)throw Error('This DOCX has '+count+' pages. The browser safety limit is 250 pages per source file.');const q=qualityBoost(count);
    for(let i=0;i<count;i++){onProgress(`Rendering Word page ${i+1}/${count} at high quality…`);await new Promise(r=>setTimeout(r,0));const sz=engine.pageSize(i),bm=await engine.renderPageToBitmap(i,{width:Math.round(1200*q),dpr:1});await imagePage(pdf,bm,sz.widthPt,sz.heightPt);labels.push('Word · page '+(i+1));pages++}
   }else if(fmt==='pptx'){
    onProgress('Reading PowerPoint deck locally…');engine=await lib.PptxPresentation.load(buf,opts);const count=engine.slideCount;if(!count)throw Error('PowerPoint deck produced no slides.');if(count>250)throw Error('This PPTX has '+count+' slides. The browser safety limit is 250 pages per source file.');const q=qualityBoost(count);
    for(let i=0;i<count;i++){onProgress(`Rendering PowerPoint slide ${i+1}/${count} at high quality…`);await new Promise(r=>setTimeout(r,0));const bm=await engine.renderSlideToBitmap(i,{width:Math.round(1200*q),dpr:1});const w=720,h=w*bm.height/bm.width;await imagePage(pdf,bm,w,h);labels.push('PowerPoint · slide '+(i+1));pages++}
   }else{
    onProgress('Reading all Excel worksheets locally…');engine=await lib.XlsxWorkbook.load(buf,opts);const count=engine.sheetCount;if(!count)throw Error('Excel workbook contains no worksheets.');
    const plans=[];let total=0;
    for(let i=0;i<count;i++){const ws=await engine.getWorksheet(i);const rows=Math.max(1,...ws.rows.map(r=>(r.index||0)+1)),cols=Math.max(1,...ws.rows.flatMap(r=>r.cells.map(c=>(c.col||0)+1)));const n=Math.ceil(rows/16)*Math.ceil(cols/6);total+=n;plans.push({i,name:ws.name||`Sheet ${i+1}`,rows,cols})}
    if(total>250)throw Error('This workbook needs '+total+' preview pages. The browser safety limit is 250 pages per Office file; reduce/split it or convert to PDF first.');const q=qualityBoost(total);
    let done=0;for(const sh of plans){for(let r=0;r<sh.rows;r+=16){for(let c=0;c<sh.cols;c+=6){done++;onProgress(`Rendering Excel sheet ${sh.name} · block ${done}/${total} at high quality…`);await new Promise(r=>setTimeout(r,0));const rr=Math.min(16,sh.rows-r),cc=Math.min(6,sh.cols-c),bm=await engine.renderViewportToBitmap(sh.i,{row:r,col:c,rows:rr,cols:cc},{width:Math.round(1200*q),height:Math.round(1600*q),cellScale:2});await imagePage(pdf,bm,842,595,true);labels.push(`Excel · ${sh.name} · rows ${r+1}–${r+rr}, columns ${c+1}–${c+cc}`);pages++}}}
   }
   if(pages!==labels.length||!pages)throw Error('Office conversion did not produce a complete page list.');
   onProgress('Preparing PDF pages…');const bytesOut=await pdf.save(),base=file.name.replace(/\.[^.]+$/,'');const outFile=new File([bytesOut],base+'-pages.pdf',{type:'application/pdf'});
   return{file:outFile,labels}
  }finally{if(engine&&typeof engine.destroy==='function')engine.destroy()}
 };
})();
