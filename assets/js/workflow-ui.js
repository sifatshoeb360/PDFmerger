
(()=>{
 const $=s=>document.querySelector(s), make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 // Make queued file selection transparent without reading file contents.
 const fmt=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
 function updatePick(id,label){const input=$(id),out=$(label);if(!input||!out)return;const files=[...input.files];if(!files.length)return;const total=files.reduce((a,f)=>a+f.size,0),names=files.slice(0,2).map(f=>f.name).join(', ')+(files.length>2?` +${files.length-2} more`: '');out.textContent=`${files.length} file(s) · ${fmt(total)} · ${names} · ফাইল বাছাই হয়েছে`}
 document.addEventListener('change',e=>{if(e.target.id==='fp')setTimeout(()=>updatePick('#fp','#fpt'),0);if(e.target.id==='ff')setTimeout(()=>updatePick('#ff','#fft'),0)});
 // Place low-frequency output-order/diagnostic controls behind an explicit optional section.
 const ord=$('#ord')?.parentElement;
 const test=$('#test');
 const adv=$('.advanced');
 if(adv){const grid=adv.querySelector('.advanced-grid');if(ord){ord.classList.add('visible-order');const acc=$('.accuracy-note');if(acc)acc.after(ord)}if(test)grid.append(test);
  const read=document.createElement('label');read.className='reread-setting';read.innerHTML='<input id="reread" type="checkbox"><span><b>Re-read existing passport pages · আগে পড়া পৃষ্ঠা আবার পড়ুন</b><small>Only reprocesses pages already analyzed; same single worker and full checks are kept. · কেবল আগের পৃষ্ঠা আবার পড়বে, যাচাই কমবে না।</small></span>';
  // Replace the placeholder? the source markup already includes an input. Keep one control only.
  const existing=grid.querySelector('#reread');if(existing){existing.closest('.reread-setting').innerHTML='<input id="reread" type="checkbox"><span><b>Re-read existing passport pages · আগে পড়া পৃষ্ঠা আবার পড়ুন</b><small>Only reprocesses pages already analyzed; same single worker and full checks are kept. · কেবল আগের পৃষ্ঠা আবার পড়বে, যাচাই কমবে না।</small></span>'}
 }
 // Prevent accidental export when review/missing rows remain; user can consciously continue.
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#go,#xl');if(!b)return;
  const review=document.querySelectorAll('#out tbody tr.r-review').length,missing=document.querySelectorAll('#out tbody tr.r-missing').length;
  if(review||missing){const msg=`Before export / এক্সপোর্টের আগে দেখে নিন:\n\n${review} row(s) need review; ${missing} passport(s) have no matched fit card.\n${review}টি সারি যাচাই দরকার; ${missing}টি পাসপোর্টে মিলানো কার্ড নেই।\n\nThe original pages are not edited, but exported fields may be incomplete. Continue?\nমূল পৃষ্ঠা বদলাবে না, তবে এক্সপোর্টের তথ্য অসম্পূর্ণ হতে পারে। তবুও চালাবেন?`;
   if(!window.confirm(msg)){e.preventDefault();e.stopImmediatePropagation()}}
 },true);
 // The existing engine status is surfaced with assistive-technology status semantics.
 const st=$('#st');if(st){st.setAttribute('role','status');st.setAttribute('aria-live','polite');st.setAttribute('aria-atomic','true')}
 const mg=$('#mgrid'), mgo=$('#mgo'), mclear=$('#mclear');if(mg&&mgo&&mclear){const sync=()=>{const has=mg.children.length>0;mgo.disabled=!has;mclear.disabled=!has};new MutationObserver(sync).observe(mg,{childList:true});sync()}
 // Drag-and-drop file selection for both workflows. Dropped files populate the
 // same native inputs, so the existing validation/processing buttons stay authoritative.
 const fileZones=[['#dp','#fp'],['#df','#ff'],['.merge-upload','#mf']];
 const accepts=(file,input)=>{const rules=(input.accept||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);if(!rules.length)return true;const name=file.name.toLowerCase(),type=(file.type||'').toLowerCase();return rules.some(rule=>rule.startsWith('.')?name.endsWith(rule):rule.endsWith('/*')?type.startsWith(rule.slice(0,-1)):type===rule)};
 for(const [zoneSel,inputSel] of fileZones){const zone=$(zoneSel),input=$(inputSel);if(!zone||!input)continue;
  for(const ev of ['dragenter','dragover'])zone.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();zone.classList.add('drag-over');if(e.dataTransfer)e.dataTransfer.dropEffect='copy'});
  for(const ev of ['dragleave','dragend'])zone.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();if(ev==='dragend'||!zone.contains(e.relatedTarget))zone.classList.remove('drag-over')});
  zone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();zone.classList.remove('drag-over');const dropped=[...(e.dataTransfer?.files||[])],good=dropped.filter(f=>accepts(f,input)),bad=dropped.length-good.length;if(!good.length){const status=input.id==='mf'?$('#mst'):$('#st');if(status)status.textContent=dropped.length?'Unsupported file type. Choose a supported file and try again.':'No files were dropped.';return}const dt=new DataTransfer();if(input.multiple)for(const f of input.files)dt.items.add(f);for(const f of good.slice(0,input.multiple?good.length:1))dt.items.add(f);input.files=dt.files;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));if(bad){const status=input.id==='mf'?$('#mst'):$('#st');if(status)status.textContent=`${good.length} supported file(s) selected; ${bad} unsupported file(s) skipped.`}})
 }
})();
