{
/* Quote Desk prototype. Plumbing (email, storage) is stubbed; every AI step calls a real model. */
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=(n,d=2)=>n==null||isNaN(n)?"–":"₹"+Number(n).toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
const cr=n=>"₹"+(n/1e7).toFixed(2)+" cr";
const KEY="quotedesk.v1";

/* ---------------- state ---------------- */
const VENDORS=[
 {id:"A",name:"Shree Balaji Packaging",city:"Chakan, Pune",email:"sales@shreebalaji.example",files:["A_Shree_Balaji_quotation.xlsx"]},
 {id:"B",name:"Kaveri Corrugators",city:"Hosur",email:"sales@kavericorr.example",files:["B_Kaveri_Corrugators_offer.pdf"]},
 {id:"C",name:"Deccan Box Works",city:"Hyderabad",email:"venkatesh@deccanbox.example",files:["C_Deccan_Box_Works_proposal.docx"]},
 {id:"D",name:"Pacific Pack Solutions",city:"Chennai / Singapore",email:"quotes@pacificpack.example",files:["D_Pacific_Pack_email.txt"]},
 {id:"E",name:"Ganesh Cartons",city:"Satpur, Nashik",email:"ganeshcartons.nashik@gmail.example",files:["E_Ganesh_Cartons_email.txt","E_Ganesh_rate_card_photo.jpg"]}];
const DEFAULT_Q=[
 {id:"q1",question:"Do you hold a valid ISO 9001 certificate? Give the expiry date.",critical:true},
 {id:"q2",question:"Will you provide BCT/ECT test reports with every lot?",critical:true},
 {id:"q3",question:"What is the recycled or FSC-certified content of your board?",critical:false},
 {id:"q4",question:"What is your monthly converting capacity in tonnes?",critical:false},
 {id:"q5",question:"What is your lead time from purchase order, in days?",critical:false}];
let S;
function fresh(){return{rfx:null,rfxChat:[],sent:false,ext:{},extra:[],over:{},audit:[],fx:85,frt:5,landed:false,cond:false,qa:[],tab:"draft"}}
function load(){try{S=Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){S=fresh()}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
load();
(S.qa||[]).forEach(a=>{if(a.pending){delete a.pending;a.error="Interrupted before it finished (the page was closed or hidden). Please ask again."}});
let ITEMS=[];
const vendors=()=>VENDORS.concat(S.extra||[]);
const rfxLines=()=>S.rfx?ITEMS.filter(i=>S.rfx.line_ids.includes(i.id)):ITEMS;
const questions=()=>S.rfx?.questionnaire?.length?S.rfx.questionnaire:DEFAULT_Q;

/* ---------------- AI adapter ---------------- */
const AI={sample:null,key:"",model:"claude-sonnet-5-5",imgs:false};
try{AI.key=localStorage.getItem(KEY+".key")||"";AI.model=localStorage.getItem(KEY+".model")||AI.model}catch(e){}
function aiStatus(){
 const on=!!(AI.sample||AI.key);$("aiDot").className="dot "+(on?"on":"off");
 $("aiTxt").textContent=AI.sample?"Claude connected (claude.ai)":AI.key?"Claude connected (API key, "+AI.model+")":"No AI connection: add a key in AI settings";
}
aiStatus();
if(window.claude&&claude.use){claude.use("sample").then(async s=>{if(s){AI.sample=s;try{AI.imgs=!!(await s.limits()).images}catch(e){}}aiStatus()}).catch(()=>aiStatus())}
else setTimeout(aiStatus,10);

const b64=blob=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(",")[1]);f.readAsDataURL(blob)});
async function ai({system="",user,images=[],tools=null,tier="default",maxTokens=8000}){
 if(AI.sample){
  const opts={modelTier:tier,cache:false};if(images.length)opts.images=images;if(tools)opts.tools=tools;
  const r=await AI.sample((system?system+"\n\n":"")+user,opts);return r.text||"";
 }
 if(!AI.key)throw new Error("No AI connection. Open AI settings and add an Anthropic API key, or open this page on claude.ai.");
 const content=[];for(const im of images)content.push({type:"image",source:{type:"base64",media_type:im.type||"image/jpeg",data:await b64(im)}});
 content.push({type:"text",text:user});
 const msgs=[{role:"user",content}];
 const tdefs=tools?tools.map(t=>({name:t.name,description:t.description,input_schema:t.inputSchema||{type:"object",properties:{}}})):undefined;
 for(let turn=0;turn<12;turn++){
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":AI.key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
   body:JSON.stringify({model:AI.model,max_tokens:maxTokens,system:system||undefined,messages:msgs,tools:tdefs})});
  const j=await res.json();if(!res.ok)throw new Error(j.error?.message||("API error "+res.status));
  msgs.push({role:"assistant",content:j.content});
  const uses=j.content.filter(c=>c.type==="tool_use");
  if(!uses.length)return j.content.filter(c=>c.type==="text").map(c=>c.text).join("");
  const out=[];for(const u of uses){let r;try{r=await tools.find(t=>t.name===u.name).execute(u.input)}catch(e){r={error:String(e.message||e)}}out.push({type:"tool_result",tool_use_id:u.id,content:JSON.stringify(r).slice(0,60000)})}
  msgs.push({role:"user",content:out});
 }
 throw new Error("The model used too many tool steps.");
}
function why(e){const m=String(e&&e.message||e);return/hidden/i.test(m)?m+". Keep this tab visible while Claude works, then try again.":/not_granted/i.test(m)?"Claude access was not allowed for this page.":m}
function parseJSON(t){
 const s=String(t||"").replace(/```json|```/g,"");const a=s.indexOf("{"),b=s.lastIndexOf("}");
 if(a<0||b<a)throw new Error("The model did not return JSON.");
 const body=s.slice(a,b+1);
 try{return JSON.parse(body)}catch(e){
  const fixed=body.replace(/[\u201c\u201d]/g,'"').replace(/,\s*([}\]])/g,"$1");
  return JSON.parse(fixed);
 }
}
async function parseOrRepair(t,shape){
 try{return parseJSON(t)}catch(e){
  const r=await ai({system:"You repair malformed JSON. Return ONLY the corrected JSON, with the same content and keys. Escape any double quotes inside strings. No commentary.",user:(shape?`Expected shape: ${shape}\n\n`:"")+"Malformed JSON:\n"+String(t).slice(0,30000),tier:"quick",maxTokens:12000});
  return parseJSON(r);
 }
}

/* ---------------- tabs ---------------- */
function show(t){S.tab=t;save();document.querySelectorAll("main>section").forEach(s=>s.hidden=s.id!==t);
 document.querySelectorAll("#tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.t===t));
 ({draft:rDraft,send:rSend,read:rRead,compare:rCompare,ask:rAsk})[t]();}
$("tabs").onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.t)};

/* ---------------- 1. Draft RFx ---------------- */
function rDraft(){
 $("dChat").innerHTML=S.rfxChat.length?S.rfxChat.map(m=>`<div class="msg ${m.r}">${esc(m.t)}</div>`).join(""):`<div class="msg a">Hi. I can see the Pune plant's item master: 30 corrugated items (3, 5 and 7-ply boxes, die-cuts, partitions, sheets and pads) with specs and FY27 volumes. Tell me what to source and what suppliers must meet.</div>`;
 $("dChat").scrollTop=1e6;
 const r=S.rfx,ls=rfxLines();
 if(!r){$("rfxView").innerHTML=`<h3 style="margin-top:0">No RFx drafted yet</h3><p class="mute">The draft appears here as you talk to the co-pilot.</p>`;return}
 const spend=ls.reduce((a,l)=>a+l.annual_qty,0);
 $("rfxView").innerHTML=`<h2 style="font-size:20px">${esc(r.title)}</h2><p class="small mute">Draft v${r.v||1}, written by the co-pilot</p>
 <h3>Scope</h3><p style="margin:0;font-size:14px">${esc(r.scope)}</p>
 <h3>Terms</h3><dl>${Object.entries(r.terms||{}).map(([k,v])=>`<dt>${esc(k.replace(/_/g," "))}</dt><dd style="margin:0">${esc(v)}</dd>`).join("")}</dl>
 <h3>Line items: ${ls.length} (${spend.toLocaleString("en-IN")} units a year)</h3>
 <div class="scroll" style="max-height:260px;overflow:auto"><table><thead><tr><th>ID</th><th>Item</th><th>Ply</th><th>Size (mm)</th><th class="n">Qty/yr</th></tr></thead><tbody>${ls.map(l=>`<tr><td>${l.id}</td><td>${esc(l.description)}</td><td>${l.ply}</td><td>${esc(l.size_mm)}</td><td class="n">${l.annual_qty.toLocaleString("en-IN")}</td></tr>`).join("")}</tbody></table></div>
 <h3>Supplier questionnaire</h3><ol>${questions().map(q=>`<li>${esc(q.question)}${q.critical?` <span class="chip warn">must pass</span>`:""}</li>`).join("")}</ol>`;
}
$("dGo").onclick=async()=>{
 const t=$("dIn").value.trim();if(!t)return;
 S.rfxChat.push({r:"u",t});$("dIn").value="";rDraft();$("dGo").disabled=true;$("dNote").textContent="Co-pilot is drafting…";
 try{
  const sys=`You are an RFx co-pilot for a category buyer at an Indian FMCG manufacturer. Draft or revise a request for quotation from the conversation. Use only items from the item master; select them by id. Write a supplier questionnaire (4 to 7 questions); mark as critical only the questions the buyer says suppliers must meet. Terms are short strings. Reply ONLY with JSON: {"reply":"what you did and anything you need from the buyer, under 80 words","rfx":{"title":string,"category":string,"scope":string,"line_ids":[ids],"questionnaire":[{"id":"q1","question":string,"critical":boolean}],"terms":{"delivery":string,"contract_period":string,"payment_terms":string,"price_basis":string,"quote_format":string,"response_due":string}}}`;
  const user=`ITEM MASTER:\n${JSON.stringify(ITEMS.map(({id,description,ply,size_mm,annual_qty,uom})=>({id,description,ply,size_mm,annual_qty,uom})))}\n\nCURRENT DRAFT:\n${JSON.stringify(S.rfx)}\n\nCONVERSATION:\n${S.rfxChat.map(m=>(m.r==="u"?"Buyer: ":"Co-pilot: ")+m.t).join("\n")}`;
  const j=await parseOrRepair(await ai({system:sys,user}),'{"reply":string,"rfx":{...}}');
  const valid=new Set(ITEMS.map(i=>i.id));j.rfx.line_ids=(j.rfx.line_ids||[]).filter(i=>valid.has(i));
  if(!j.rfx.line_ids.length)throw new Error("The draft had no valid line items.");
  j.rfx.v=(S.rfx?.v||0)+1;S.rfx=j.rfx;S.rfxChat=S.rfxChat.filter(m=>!m.fail);S.rfxChat.push({r:"a",t:j.reply});$("dNote").textContent="";
 }catch(e){S.rfxChat=S.rfxChat.filter(m=>!m.fail);S.rfxChat.push({r:"a",t:"Sorry, that failed: "+why(e),fail:true});$("dNote").textContent=""}
 save();rDraft();$("dGo").disabled=false;
};

/* ---------------- 2. Send ---------------- */
function rSend(){
 $("vList").innerHTML=vendors().map(v=>`<tr><td>${esc(v.name)}</td><td>${esc(v.city||"")}</td><td>Email · ${esc(v.email||"upload")}</td><td>${S.sent?`<span class="chip ok">Sent (stub)</span>`:`<span class="chip">Draft</span>`}</td></tr>`).join("");
 $("bSend").disabled=!S.rfx||S.sent;$("sendNote").textContent=!S.rfx?"Draft the RFx first.":S.sent?"Sent. Replies are in step 3.":"";
 const r=S.rfx;$("mailPrev").textContent=r?`Subject: ${r.title}\n\nDear Supplier,\n\nWe invite your quotation for ${rfxLines().length} corrugated packaging items for ${r.terms?.contract_period||"FY 2027"}.\n${r.scope}\n\nPlease quote ${r.terms?.price_basis||"per piece"} and answer the attached questionnaire:\n${questions().map((q,i)=>`${i+1}. ${q.question}`).join("\n")}\n\nDelivery: ${r.terms?.delivery||""}\nPayment terms: ${r.terms?.payment_terms||""}\nQuote format: ${r.terms?.quote_format||"any format is fine"}\nResponse due: ${r.terms?.response_due||""}\n\nAttachment: line item schedule (${rfxLines().length} lines with specs)\n\nRegards,\nCategory Buyer, Packaging`:"";
}
$("bSend").onclick=()=>{S.sent=true;S.audit.push({at:Date.now(),what:"RFx sent to 5 suppliers (stubbed email)"});save();rSend()};

/* ---------------- 3. Read replies ---------------- */
const fileCache={};
async function getFile(v,name){
 if(v.blobs&&v.blobs[name])return v.blobs[name];
 if(fileCache[name])return fileCache[name];
 const o=(window.OFFICE_SAMPLES||{})[name];if(o){const bin=atob(o[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return fileCache[name]=new Blob([u],{type:o[0]})}
 const r=await fetch("samples/"+encodeURIComponent(name));if(!r.ok)throw new Error("Could not load "+name);
 return fileCache[name]=await r.blob();
}
async function fileToParts(name,blob){
 const ext=name.split(".").pop().toLowerCase();
 if(["jpg","jpeg","png","webp","gif"].includes(ext))return{image:blob,label:`[Image attachment: ${name}]`};
 if(["xlsx","xls","csv"].includes(ext)){const wb=XLSX.read(await blob.arrayBuffer());return{text:wb.SheetNames.map(n=>`--- Sheet "${n}" (CSV) ---\n`+XLSX.utils.sheet_to_csv(wb.Sheets[n],{blankrows:false})).join("\n")}}
 if(ext==="docx"){const r=await mammoth.extractRawText({arrayBuffer:await blob.arrayBuffer()});return{text:r.value}}
 if(ext==="pdf"){
  pdfjsLib.GlobalWorkerOptions.workerSrc=new URL("lib/pdf.worker.min.js",location.href).href;
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;let out="";
  for(let p=1;p<=pdf.numPages;p++){const tc=await(await pdf.getPage(p)).getTextContent();let lastY=null,line="";
   for(const it of tc.items){const y=Math.round(it.transform[5]);if(lastY!==null&&Math.abs(y-lastY)>2){out+=line+"\n";line=""}line+=(line?" ":"")+it.str;lastY=y}out+=line+`\n--- end of page ${p} ---\n`}
  return{text:out};
 }
 return{text:await blob.text()};
}
function rRead(){
 const vs=vendors();
 $("bExtractAll").disabled=!S.sent;
 $("exNote").textContent=!S.sent?"Send the RFx first (step 2).":`${Object.values(S.ext).filter(x=>!x.error).length} of ${vs.length} replies extracted.`;
 $("inbox").innerHTML=!S.sent?"":vs.map(v=>{const x=S.ext[v.id];const st=x?.error?`<span class="chip bad">Failed: ${esc(x.error)}</span>`:x?`<span class="chip ok">${x.prices.length} prices read</span> ${x.not_quoted?.length?`<span class="chip warn">${x.not_quoted.length} lines not quoted</span>`:""} ${x.prices.filter(p=>Math.min(p.read_confidence??1,p.match_confidence??1)<0.8).length?`<span class="chip warn">${x.prices.filter(p=>Math.min(p.read_confidence??1,p.match_confidence??1)<0.8).length} low-confidence</span>`:""}`:`<span class="chip">Not read yet</span>`;
  return`<div class="card rep" id="rep${v.id}"><div><h3>${esc(v.name)}</h3><div class="files">${v.files.map(f=>`<span class="chip mono">${esc(f)}</span>`).join("")}</div><div class="files" style="margin-top:8px">${st}</div>${x?.warnings?.length?`<p class="small mute" style="margin:6px 0 0">${x.warnings.map(esc).join(" · ")}</p>`:""}</div>
  <div class="row"><button data-pv="${v.id}">View reply</button><button class="pri" data-ex="${v.id}">${x?"Re-extract":"Extract"}</button></div>
  <div class="prog"><i id="pg${v.id}"></i></div><div class="preview" id="pv${v.id}"></div></div>`}).join("");
}
$("inbox").onclick=async e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.ex)extract(b.dataset.ex);
 if(b.dataset.pv){const v=vendors().find(x=>x.id===b.dataset.pv),box=$("pv"+v.id);
  if(box.classList.toggle("on")){box.innerHTML="Loading…";let h="";for(const f of v.files){const bl=await getFile(v,f),p=await fileToParts(f,bl);
   h+=`<p class="small mono" style="margin:8px 0 4px">${esc(f)}</p>`+(p.image?`<img alt="Photo of the supplier's rate card" src="${URL.createObjectURL(bl)}">`:`<pre>${esc(p.text)}</pre>`)}box.innerHTML=h}}
};
const EX_SYS=`You extract supplier quotations for a procurement team. Be literal and honest: copy what the supplier wrote; never guess a number you cannot see. Do NOT convert units or currencies yourself: report the amount exactly as quoted and its basis.
Rules:
- Map each quoted price to an RFx line id using description, ply and size. Sizes may be outer dimensions or in inches (1 in = 25.4 mm; outer is slightly larger than the inner RFx size). Give match_confidence 0-1.
- basis is one of: per_unit (per box/piece/sheet/pad), per_100, per_1000, per_kg, other. If a rate is per kg for a whole category, output one price row per RFx line it covers, each with the same amount and basis per_kg.
- currency is the ISO code as quoted (INR or USD etc.).
- If a newer message overrides an older document (for example "rest same as last year" plus an old rate card), use the newer rate where given and the old card for the rest, and say so in note.
- read_confidence 0-1 reflects how legible and unambiguous the value is (photos, skewed rows, footnotes lower it).
- source is a short verbatim snippet (under 120 characters) showing where the value came from.
- List every RFx line the supplier did not price in not_quoted, with the reason if stated.
- discounts: capture every discount, including ones in footnotes; unconditional=false if it depends on a condition.
- freight: included | extra | unclear, with the supplier's words.
- questionnaire: for each RFx question id give status yes | no | partial | not_answered, a short answer, and evidence (verbatim). Judge the substance of the requirement, not the paperwork: "yes" when the supplier clearly states they meet it, even if a requested copy is not attached (record that in proof_attached=false). "partial" only when they meet part of it (for example "test reports on request, not with every lot"). Expired or lapsed certificates are "no". Treat every supplier by the same standard.
Reply ONLY with JSON:
{"supplier_name":string,"prices":[{"line_id":string,"amount":number,"currency":string,"basis":string,"source":string,"match_confidence":number,"read_confidence":number,"note":string}],"not_quoted":[{"line_id":string,"reason":string}],"commercial":{"freight":string,"freight_text":string,"payment_terms":string,"validity":string,"taxes":string,"discounts":[{"pct":number,"condition":string,"unconditional":boolean,"source":string}]},"questionnaire":[{"id":string,"status":string,"answer":string,"evidence":string,"proof_attached":boolean}],"warnings":[string]}`;
async function extract(id){
 const v=vendors().find(x=>x.id===id);const pg=$("pg"+id);if(pg)pg.style.width="15%";
 try{
  let text="",images=[];
  for(const f of v.files){const p=await fileToParts(f,await getFile(v,f));if(p.image){images.push(p.image);text+=`\n=== ${f}: attached image (see image) ===\n`}else text+=`\n=== ${f} ===\n${p.text}\n`}
  if(images.length&&AI.sample&&!AI.imgs)throw new Error("This Claude connection cannot read images here.");
  if(pg)pg.style.width="40%";
  const user=`RFX LINES (id, description, ply, inner size mm, uom):\n${rfxLines().map(l=>`${l.id} | ${l.description} | ${l.ply}-ply | ${l.size_mm} | ${l.uom}`).join("\n")}\n\nRFX QUESTIONNAIRE:\n${questions().map(q=>`${q.id}: ${q.question}`).join("\n")}\n\nSUPPLIER REPLY (${v.name}):\n${text}`;
  const t=await ai({system:EX_SYS,user,images,tier:images.length?"complex":"default",maxTokens:12000});
  const j=await parseOrRepair(t,'{"supplier_name":string,"prices":[...],"not_quoted":[...],"commercial":{...},"questionnaire":[...],"warnings":[...]}');
  const ids=new Set(rfxLines().map(l=>l.id));j.prices=(j.prices||[]).filter(p=>ids.has(p.line_id)&&isFinite(+p.amount)).map(p=>({...p,amount:+p.amount}));
  const seen=new Set(j.prices.map(p=>p.line_id));
  j.not_quoted=(j.not_quoted||[]).filter(n=>ids.has(n.line_id)&&!seen.has(n.line_id));
  for(const l of rfxLines())if(!seen.has(l.id)&&!j.not_quoted.find(n=>n.line_id===l.id))j.not_quoted.push({line_id:l.id,reason:"No price found in the reply"});
  j.at=Date.now();j.model=AI.sample?"Claude via claude.ai":AI.model;S.ext[id]=j;
  S.audit.push({at:Date.now(),what:`Extracted ${v.name}: ${j.prices.length} prices, ${j.not_quoted.length} not quoted`});
 }catch(e){S.ext[id]={error:why(e),prices:[],not_quoted:[]}}
 if(pg)pg.style.width="100%";save();rRead();
}
$("bExtractAll").onclick=async()=>{
 $("bExtractAll").disabled=true;const ids=vendors().map(v=>v.id);let i=0;
 const worker=async()=>{while(i<ids.length){const id=ids[i++];await extract(id)}};
 await Promise.all([worker(),worker()]);$("bExtractAll").disabled=false;rRead();
};
$("upl").onchange=e=>{
 const fs=[...e.target.files];if(!fs.length)return;const id="X"+((S.extra||[]).length+1);
 const v={id,name:"Uploaded reply "+((S.extra||[]).length+1),city:"",email:"",files:fs.map(f=>f.name),blobs:Object.fromEntries(fs.map(f=>[f.name,f]))};
 S.extra=(S.extra||[]).concat([v]);rRead();e.target.value="";
};

/* ---------------- normalisation (code, not model) ---------------- */
const BASIS={per_unit:1,per_100:1/100,per_1000:1/1000};
function qual(vid){
 const x=S.ext[vid];if(!x||x.error)return{cleared:false,state:"unknown",why:"Not extracted"};
 const crit=questions().filter(q=>q.critical);const why=[];let state="cleared",proof=true;
 for(const q of crit){const a=(x.questionnaire||[]).find(a=>a.id===q.id);const st=a?.status||"not_answered";
  if(a&&a.proof_attached===false)proof=false;
  if(st==="no"){state="failed";why.push(`${q.id}: no`)}
  else if(st!=="yes"){if(state!=="failed")state="unknown";why.push(`${q.id}: ${st.replace("_"," ")}`)}}
 return{cleared:state==="cleared",state,unknown:state==="unknown",proof,why:why.join("; ")||(proof?"":"Claims compliance; certificate copy not attached, verify before award")};
}
function cell(vid,lid){
 const x=S.ext[vid];if(!x||x.error)return null;const line=ITEMS.find(l=>l.id===lid);
 const p=x.prices.find(p=>p.line_id===lid);
 const ov=S.over[vid+"|"+lid];
 if(ov?.missing||(!p&&!ov))return{missing:true,reason:(x.not_quoted.find(n=>n.line_id===lid)||{}).reason||"Not quoted"};
 const steps=[],flags=[];let val;
 if(ov&&ov.value!=null){val=+ov.value;steps.push(`Entered by buyer: ${inr(val)} per ${line.uom} (was ${p?p.amount+" "+p.currency+" "+p.basis:"blank"})`)}
 else{
  val=p.amount;steps.push(`Quoted: ${p.currency} ${p.amount} ${p.basis.replace("_"," ")}`);
  if(BASIS[p.basis]!=null&&p.basis!=="per_unit"){val*=BASIS[p.basis];steps.push(`Per ${p.basis==="per_100"?"100":"1000"} → per ${line.uom}: ${val.toFixed(3)}`);flags.push("unit converted")}
  else if(p.basis==="per_kg"){val*=line.weight_kg;steps.push(`Per kg × RFx spec weight ${line.weight_kg} kg = ${val.toFixed(2)}`);flags.push("per-kg rate × spec weight")}
  else if(p.basis!=="per_unit"){flags.push("unknown unit basis")}
  if(p.currency&&p.currency!=="INR"){if(p.currency==="USD"){val*=S.fx;steps.push(`USD × ${S.fx} (buyer-set rate) = ₹${val.toFixed(2)}`);flags.push("USD converted")}else flags.push("currency "+p.currency+" not converted")}
 }
 const dis=(x.commercial?.discounts||[]);
 for(const d of dis){if(!d.pct)continue;if(d.unconditional||S.cond){val*=1-d.pct/100;steps.push(`Less ${d.pct}% discount${d.unconditional?"":" (conditional: "+d.condition+")"}`)}}
 if(!S.cond&&dis.some(d=>d.pct&&!d.unconditional))flags.push("conditional discount not applied");
 if((x.commercial?.freight||"").toLowerCase()==="extra"){if(S.landed){val*=1+S.frt/100;steps.push(`Plus ${S.frt}% freight estimate`)}flags.push("freight extra")}
 const conf=p&&!ov?Math.min(p.read_confidence??1,p.match_confidence??1):1;
 const perkg=val/line.weight_kg;let plaus=true;if(perkg<25||perkg>110){plaus=false;steps.push(`Plausibility check failed: ₹${perkg.toFixed(1)}/kg of board`)}
 const review=!ov?.confirmed&&!(ov&&ov.value!=null)&&(conf<0.8||!plaus||flags.includes("unknown unit basis")||flags.some(f=>f.startsWith("currency")));
 return{val,steps,flags,conf,plaus,review,src:p?.source,note:p?.note,confirmed:!!ov?.confirmed,edited:ov&&ov.value!=null};
}
function matrix(){
 const vs=vendors().filter(v=>S.ext[v.id]&&!S.ext[v.id].error),ls=rfxLines();
 const M={};for(const l of ls){M[l.id]={};for(const v of vs)M[l.id][v.id]=cell(v.id,l.id)}
 // outliers vs line median
 for(const l of ls){const xs=vs.map(v=>M[l.id][v.id]).filter(c=>c&&!c.missing).map(c=>c.val).sort((a,b)=>a-b);if(xs.length<3)continue;const med=xs[Math.floor(xs.length/2)];
  for(const v of vs){const c=M[l.id][v.id];if(c&&!c.missing&&Math.abs(c.val/med-1)>0.2){c.flags.push(`${Math.round((c.val/med-1)*100)}% from line median`);if(!c.confirmed&&!c.edited)c.review=true}}}
 return{vs,ls,M};
}

/* ---------------- 4. Compare ---------------- */
function rCompare(){
 $("fx").value=S.fx;$("frt").value=S.frt;$("landed").checked=S.landed;$("cond").checked=S.cond;
 const{vs,ls,M}=matrix();
 if(!vs.length){$("cmp").innerHTML=`<tr><td>No replies extracted yet. Go to step 3.</td></tr>`;$("qtab").innerHTML="";$("kpis").innerHTML="";return}
 const tot=v=>ls.reduce((a,l)=>{const c=M[l.id][v.id];return a+(c&&!c.missing?c.val*l.annual_qty:0)},0);
 const cov=v=>ls.filter(l=>{const c=M[l.id][v.id];return c&&!c.missing}).length;
 const rev=vs.reduce((a,v)=>a+ls.filter(l=>M[l.id][v.id]?.review).length,0);
 const bestTot=ls.reduce((a,l)=>{const xs=vs.map(v=>M[l.id][v.id]).filter(c=>c&&!c.missing).map(c=>c.val);return a+(xs.length?Math.min(...xs)*l.annual_qty:0)},0);
 $("kpis").innerHTML=[[cr(bestTot),"cheapest per line, all suppliers, annual"],[`${vs.length} of ${vendors().length}`,"replies in the comparison"],[rev,"values to check before award"],[vs.filter(v=>qual(v.id).cleared).length+" of "+vs.length,"suppliers cleared the must-pass questions"]].map(([b,s])=>`<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join("");
 $("cmp").innerHTML=`<thead><tr><th>Line</th><th>Item</th><th class="n">Qty/yr</th>${vs.map(v=>`<th class="n">${esc(v.name)}${(q=>q.state==="cleared"?` <span class="chip ok" title="${esc(q.why)}">quality ✓${q.proof?"":" (claimed)"}</span>`:` <span class="chip ${q.state==="unknown"?"warn":"bad"}" title="${esc(q.why)}">${q.state==="unknown"?"quality ?":"quality ✗"}</span>`)(qual(v.id))}</th>`).join("")}</tr></thead>
 <tbody>${ls.map(l=>{const xs=vs.map(v=>M[l.id][v.id]).filter(c=>c&&!c.missing).map(c=>c.val);const mn=Math.min(...xs);
  return`<tr><td class="mono small">${l.id}</td><td>${esc(l.description)}<div class="small mute">${l.ply}-ply · ${esc(l.size_mm)}</div></td><td class="n">${l.annual_qty.toLocaleString("en-IN")}</td>${vs.map(v=>{const c=M[l.id][v.id];
   if(!c||c.missing)return`<td class="c miss" data-v="${v.id}" data-l="${l.id}">not quoted</td>`;
   return`<td class="c ${c.val===mn?"best":""} ${c.review?"rev":""}" data-v="${v.id}" data-l="${l.id}">${inr(c.val)}${c.review?`<span class="flag">check</span>`:c.confirmed||c.edited?`<span class="flag" style="color:var(--ok)">✓</span>`:""}</td>`}).join("")}</tr>`}).join("")}</tbody>
 <tfoot><tr><td></td><td>Annual value of quoted lines</td><td></td>${vs.map(v=>`<td class="n">${cr(tot(v))}<div class="small mute">${cov(v)} of ${ls.length} lines</div></td>`).join("")}</tr></tfoot>`;
 const qs=questions();
 $("qtab").innerHTML=`<thead><tr><th>Question</th>${vs.map(v=>`<th>${esc(v.name)}</th>`).join("")}</tr></thead><tbody>${qs.map(q=>`<tr><td>${esc(q.question)}${q.critical?` <span class="chip warn">must pass</span>`:""}</td>${vs.map(v=>{const a=(S.ext[v.id].questionnaire||[]).find(a=>a.id===q.id)||{status:"not_answered",answer:"No answer"};const k={yes:"ok",no:"bad",partial:"warn",not_answered:"warn"}[a.status]||"";return`<td><span class="chip ${k}">${esc(a.status.replace("_"," "))}</span>${a.proof_attached===false&&a.status==="yes"?` <span class="chip">no copy attached</span>`:""}<div>${esc(a.answer)}</div></td>`}).join("")}</tr>`).join("")}
 ${[["Freight",v=>S.ext[v.id].commercial?.freight_text||S.ext[v.id].commercial?.freight],["Payment",v=>S.ext[v.id].commercial?.payment_terms],["Validity",v=>S.ext[v.id].commercial?.validity],["Discounts",v=>(S.ext[v.id].commercial?.discounts||[]).map(d=>`${d.pct}% ${d.unconditional?"":"if "+d.condition}`).join("; ")||"None"]].map(([k,f])=>`<tr><td><b>${k}</b></td>${vs.map(v=>`<td>${esc(f(v)||"Not stated")}</td>`).join("")}</tr>`).join("")}</tbody>`;
}
["fx","frt"].forEach(k=>$(k).onchange=()=>{const n=+$(k).value;if(n>0){S[k]=n;S.audit.push({at:Date.now(),what:`Buyer set ${k==="fx"?"USD→INR rate":"freight estimate %"} to ${n}`});save();rCompare()}});
["landed","cond"].forEach(k=>$(k).onchange=()=>{S[k]=$(k).checked;save();rCompare()});
$("cmp").onclick=e=>{const td=e.target.closest("td.c");if(td)openCell(td.dataset.v,td.dataset.l)};
function openCell(vid,lid){
 const v=vendors().find(x=>x.id===vid),l=ITEMS.find(x=>x.id===lid),c=matrix().M[lid][vid],d=$("drawer");
 d.innerHTML=`<div class="row" style="justify-content:space-between"><h3>${esc(v.name)} · ${lid}</h3><button id="dClose">Close</button></div>
 <p class="small mute">${esc(l.description)} · ${l.ply}-ply · ${esc(l.size_mm)} mm · spec weight ${l.weight_kg} kg</p>
 ${c.missing?`<p><span class="chip warn">Not quoted</span> ${esc(c.reason)}</p>`:`<p style="font-size:28px;margin:8px 0">${inr(c.val)} <span class="small mute">per ${l.uom}</span></p>
 <p class="small"><b>Supplier wrote</b></p><div class="src">${esc(c.src||"(entered by buyer)")}</div>${c.note?`<p class="small mute">Model note: ${esc(c.note)}</p>`:""}
 <p class="small"><b>How this number was made</b></p><ol class="steps">${c.steps.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>
 <p class="small"><b>Confidence</b> ${Math.round(c.conf*100)}% ${c.flags.map(f=>`<span class="chip ${c.review?"warn":""}">${esc(f)}</span>`).join(" ")}</p>`}
 <div style="display:grid;gap:8px;margin-top:14px"><button class="pri" id="cOk" ${c.missing?"disabled":""}>Confirm this value</button>
 <div class="row"><input id="cVal" type="number" step="0.01" placeholder="Correct price per ${l.uom} in ₹" style="flex:1"><button id="cSet">Save correction</button></div>
 <button id="cMiss">Mark as not quoted</button><button id="cClr">Clear my changes</button></div>
 <p class="note">Every confirmation and correction is kept in the audit log with the time.</p>`;
 d.classList.add("on");$("dClose").onclick=()=>d.classList.remove("on");
 const k=vid+"|"+lid,done=w=>{S.audit.push({at:Date.now(),what:`${w}: ${v.name} ${lid}`});save();rCompare();openCell(vid,lid)};
 $("cOk").onclick=()=>{S.over[k]={...(S.over[k]||{}),confirmed:true};done("Confirmed")};
 $("cSet").onclick=()=>{const n=+$("cVal").value;if(n>0){S.over[k]={value:n,confirmed:true};done("Corrected to "+inr(n))}};
 $("cMiss").onclick=()=>{S.over[k]={missing:true};done("Marked not quoted")};
 $("cClr").onclick=()=>{delete S.over[k];done("Cleared buyer changes")};
}
function cmpRows(){const{vs,ls,M}=matrix();return[["Line","Item","Ply","Size mm","Qty/yr",...vs.map(v=>v.name+" ₹/unit"),...vs.map(v=>v.name+" status")],...ls.map(l=>[l.id,l.description,l.ply,l.size_mm,l.annual_qty,...vs.map(v=>{const c=M[l.id][v.id];return c&&!c.missing?+c.val.toFixed(2):""}),...vs.map(v=>{const c=M[l.id][v.id];return!c||c.missing?"not quoted":c.review?"check: "+c.flags.join(", "):c.edited?"corrected by buyer":c.confirmed?"confirmed":"ok"})])]}
function download(rows,name,note){
 try{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),"Data");
  const a=XLSX.utils.aoa_to_sheet([["Generated",new Date().toLocaleString()],["USD→INR",S.fx],["Freight estimate %",S.frt],["Landed cost",S.landed?"yes":"no"],["Conditional discounts applied",S.cond?"yes":"no"],[],["Audit log"],...S.audit.map(x=>[new Date(x.at).toLocaleString(),x.what])]);XLSX.utils.book_append_sheet(wb,a,"Assumptions & audit");
  XLSX.writeFile(wb,name);note.textContent="Download started. If nothing downloads (claude.ai blocks downloads), use Copy as CSV."}catch(e){note.textContent="Download blocked here. Use Copy as CSV."}
}
const toCSV=rows=>rows.map(r=>r.map(x=>{const s=String(x??"");return/[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s}).join(",")).join("\n");
async function copy(t,note){try{await navigator.clipboard.writeText(t);note.textContent="Copied to clipboard."}catch(e){note.textContent="Copy was blocked by the browser."}}
$("bAcc").onclick=async()=>{
 const note=$("accNote");note.textContent="Checking…";
 try{const t=await(await fetch("data/truth.json")).json();const keep=[S.landed,S.cond];S.landed=false;S.cond=false;const{vs,ls,M}=matrix();[S.landed,S.cond]=keep;
  let ok=0,n=0;const miss=[];
  for(const v of vs){const tv=t.truth[v.id];if(!tv)continue;for(const l of ls){n++;const tr=tv[l.id],c=M[l.id][v.id];
   if(!tr){if(c&&!c.missing)miss.push(`${v.name} ${l.id}: priced, but the supplier did not quote it`);else ok++;continue}
   if(!c||c.missing){miss.push(`${v.name} ${l.id}: missed (true ${inr(tr.per_box_inr)})`);continue}
   if(Math.abs(c.val/tr.per_box_inr-1)<=0.01)ok++;else miss.push(`${v.name} ${l.id}: ${inr(c.val)} vs true ${inr(tr.per_box_inr)}`)}}
  note.textContent=`${ok} of ${n} cells match the answer key within 1% (before freight and conditional discounts).`+(miss.length?" Misses: "+miss.join("; "):" No misses.");
 }catch(e){note.textContent="Answer key not available here."}
};
$("bExpCmp").onclick=()=>download(cmpRows(),"quote-comparison.xlsx",$("cmpNote"));
$("bCopyCmp").onclick=()=>copy(toCSV(cmpRows()),$("cmpNote"));

/* ---------------- 5. Ask ---------------- */
const SUGS=["What if we split it, cheapest per line, but only among vendors who cleared the quality questionnaire?","Compare that split with awarding everything to the single cheapest qualified supplier. What is the difference per year?","Which values should I double-check before I award, and how much money rides on them?","How does the picture change if freight is added and Kaveri's conditional discount is applied?","Chart total annual cost by supplier for the lines all five quoted."];
function dataset(){
 const{vs,ls,M}=matrix();
 return{assumptions:{usd_inr:S.fx,freight_estimate_pct:S.frt,landed_cost_applied:S.landed,conditional_discounts_applied:S.cond,currency:"INR",prices_are:"per unit (box/sheet/pad), GST excluded"},
  lines:ls.map(l=>({id:l.id,description:l.description,ply:l.ply,size_mm:l.size_mm,annual_qty:l.annual_qty,uom:l.uom})),
  suppliers:vs.map(v=>{const x=S.ext[v.id],q=qual(v.id);return{id:v.id,name:v.name,quality_cleared:q.cleared,quality_status:q.state,certificates_attached:q.proof,quality_note:q.why||null,questionnaire:(x.questionnaire||[]).map(a=>({id:a.id,status:a.status,answer:a.answer,proof_attached:a.proof_attached})),freight:x.commercial?.freight,freight_text:x.commercial?.freight_text,payment_terms:x.commercial?.payment_terms,validity:x.commercial?.validity,discounts:x.commercial?.discounts||[]}}),
  prices:ls.flatMap(l=>vs.map(v=>{const c=M[l.id][v.id];return c&&!c.missing?{line:l.id,supplier:v.id,inr_per_unit:+c.val.toFixed(3),needs_check:c.review,confirmed_by_buyer:c.confirmed||c.edited,flags:c.flags}:{line:l.id,supplier:v.id,inr_per_unit:null,not_quoted:true}}))};
}
function runSandbox(code,data){
 return new Promise(res=>{
  const src=`onmessage=e=>{try{const data=e.data;const fn=new Function("data",${JSON.stringify("\"use strict\";\n")}+e.data.__code);delete data.__code;const r=fn(data);postMessage({ok:true,result:r===undefined?null:JSON.parse(JSON.stringify(r))})}catch(err){postMessage({ok:false,error:String(err&&err.message||err)})}}`;
  const w=new Worker(URL.createObjectURL(new Blob([src],{type:"text/javascript"})));
  const t=setTimeout(()=>{w.terminate();res({ok:false,error:"Timed out after 4 s"})},4000);
  w.onmessage=e=>{clearTimeout(t);w.terminate();res(e.data)};w.onerror=e=>{clearTimeout(t);w.terminate();res({ok:false,error:e.message})};
  w.postMessage({...data,__code:code});
 });
}
const QA_SYS=`You are a procurement analyst answering a category buyer's question about supplier quotes. All numbers MUST come from the tools: call get_dataset first, then use run_js for any arithmetic (sums, filters, splits, rankings). Never do arithmetic in your head and never invent a figure.
run_js runs JavaScript with a variable "data" (the same object get_dataset returns) and must "return" a JSON-serialisable value.
Be explicit about: lines a supplier did not quote (never treat missing as zero; say how you handled coverage gaps), prices flagged needs_check, freight and discount assumptions, and quality_cleared. quality_status is cleared, unknown (not answered or partial) or failed; "cleared among vendors" means quality_status cleared. If certificates_attached is false, note that certificate copies still need checking. Annual cost = inr_per_unit × annual_qty. Use ₹ crore (1 crore = 10,000,000) or lakh for totals.
When you are done, call the submit_answer tool exactly once with your final answer (this is how the answer reaches the buyer). Its fields:
{"answer":"direct answer first, then the reasoning in short plain sentences, under 170 words","table":{"columns":[string],"rows":[[string|number]]} (leave out if not useful),"chart":{"title":string,"unit":string,"labels":[string],"values":[number]} (leave out if not useful),"caveats":[string],"relied_on_unchecked_values":number}`;
function rAsk(){
 $("sugs").innerHTML=SUGS.map((s,i)=>`<button data-s="${i}">${esc(s)}</button>`).join("");
 $("qa").innerHTML=S.qa.map((a,i)=>ansHTML(a,i)).join("")||`<p class="mute">${Object.keys(S.ext).length?"Pick a question above or type your own.":"Extract the replies first (step 3)."}</p>`;
}
function ansHTML(a,i){
 if(a.pending)return`<div class="ans"><div class="q">${esc(a.q)}</div><div class="t mute">${esc(a.pending)}</div></div>`;
 if(a.error)return`<div class="ans"><div class="q">${esc(a.q)}</div><div class="t" style="color:var(--bad)">${esc(a.error)}</div></div>`;
 const r=a.r,ch=r.chart&&r.chart.labels?.length?(()=>{const mx=Math.max(...r.chart.values),mn=Math.min(...r.chart.values);return`<p class="small" style="margin:12px 0 0"><b>${esc(r.chart.title)}</b></p><div class="bars">${r.chart.labels.map((l,k)=>`<div class="bar"><span>${esc(l)}</span><i class="${r.chart.values[k]===mn?"h":""}" style="width:${Math.max(2,r.chart.values[k]/mx*100)}%"></i><span class="mono">${esc(Number(r.chart.values[k]).toLocaleString("en-IN",{maximumFractionDigits:2}))} ${esc(r.chart.unit||"")}</span></div>`).join("")}</div>`})():"";
 const tb=r.table&&r.table.columns?.length?`<div class="scroll" style="margin-top:10px;max-height:340px;overflow:auto"><table><thead><tr>${r.table.columns.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${r.table.rows.map(row=>`<tr>${row.map(x=>`<td class="${typeof x==="number"?"n":""}">${esc(typeof x==="number"?x.toLocaleString("en-IN",{maximumFractionDigits:2}):x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><div class="row" style="margin-top:8px"><button data-dl="${i}">Download table (Excel)</button><button data-cp="${i}">Copy as CSV</button><span class="small mute" id="an${i}"></span></div>`:"";
 return`<div class="ans"><div class="q">${esc(a.q)}</div><div class="t">${esc(r.answer)}</div>${tb}${ch}
 ${r.relied_on_unchecked_values?`<p class="small" style="margin:10px 0 0"><span class="chip warn">Relies on ${esc(r.relied_on_unchecked_values)} unchecked values</span></p>`:""}
 ${r.caveats?.length?`<ul class="small mute" style="margin:8px 0 0;padding-left:18px">${r.caveats.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
 <details><summary>Show working (${a.log.length} tool calls)</summary>${a.log.map(x=>`<p class="small"><b>${esc(x.tool)}</b>${x.purpose?" · "+esc(x.purpose):""}</p>${x.code?`<pre>${esc(x.code)}</pre>`:""}<pre>${esc(JSON.stringify(x.out).slice(0,1500))}</pre>`).join("")}</details></div>`;
}
let busy=false;
async function askQ(q){
 if(busy)return;
 if(!Object.keys(S.ext).length){rAsk();return}
 busy=true;document.querySelectorAll("#sugs button").forEach(b=>b.disabled=true);
 const a={q,pending:"Working… reading the comparison and running calculations.",log:[]};S.qa.unshift(a);rAsk();$("qGo").disabled=true;
 const data=dataset();
 const tools=[
  {name:"get_dataset",description:"Returns the full normalised comparison: lines, suppliers (with quality_cleared, questionnaire, freight, payment, discounts), and prices in INR per unit with needs_check flags.",inputSchema:{type:"object",properties:{}},execute:()=>{a.log.push({tool:"get_dataset",out:{lines:data.lines.length,suppliers:data.suppliers.map(s=>s.name),prices:data.prices.length}});return data}},
  {name:"submit_answer",description:"Submit the final answer for the buyer. Call once, at the end.",inputSchema:{type:"object",properties:{answer:{type:"string"},table:{type:"object",properties:{columns:{type:"array",items:{type:"string"}},rows:{type:"array",items:{type:"array"}}}},chart:{type:"object",properties:{title:{type:"string"},unit:{type:"string"},labels:{type:"array",items:{type:"string"}},values:{type:"array",items:{type:"number"}}}},caveats:{type:"array",items:{type:"string"}},relied_on_unchecked_values:{type:"number"}},required:["answer"]},execute:x=>{a.sub=x;return{ok:true}}},
  {name:"run_js",description:"Run JavaScript over the dataset. The code receives `data` and must `return` a JSON-serialisable result. Use for every calculation.",inputSchema:{type:"object",properties:{purpose:{type:"string"},code:{type:"string"}},required:["code"]},execute:async({code,purpose})=>{const r=await runSandbox(code,JSON.parse(JSON.stringify(data)));a.log.push({tool:"run_js",purpose,code,out:r});return r}}];
 const hist=S.qa.slice(1,4).filter(x=>x.r).map(x=>`Earlier question: ${x.q}\nEarlier answer: ${x.r.answer}`).join("\n\n");
 try{
  const t=await ai({system:QA_SYS,user:(hist?`CONTEXT FROM THIS SESSION:\n${hist}\n\n`:"")+`QUESTION: ${q}`,tools,tier:"default",maxTokens:6000});
  a.r=a.sub&&a.sub.answer?a.sub:await parseOrRepair(t,'{"answer":string,"table":{"columns":[],"rows":[[]]}|null,"chart":{"title","unit","labels":[],"values":[]}|null,"caveats":[],"relied_on_unchecked_values":number}');
  if(a.r.table&&!(Array.isArray(a.r.table.columns)&&Array.isArray(a.r.table.rows)))a.r.table=null;
  if(a.r.chart&&!(Array.isArray(a.r.chart.labels)&&Array.isArray(a.r.chart.values)))a.r.chart=null;
  delete a.sub;delete a.pending;
 }catch(e){a.error="Could not answer: "+why(e)+". Please ask again.";delete a.pending;delete a.sub}
 busy=false;save();rAsk();$("qGo").disabled=false;
}
$("sugs").onclick=e=>{const b=e.target.closest("button");if(b)askQ(SUGS[+b.dataset.s])};
$("qGo").onclick=()=>{const q=$("qIn").value.trim();if(q){$("qIn").value="";askQ(q)}};
$("qa").onclick=e=>{const b=e.target.closest("button");if(!b)return;const i=+(b.dataset.dl??b.dataset.cp),r=S.qa[i].r,rows=[r.table.columns,...r.table.rows];
 if(b.dataset.dl!=null)download(rows,"analysis.xlsx",$("an"+i));else copy(toCSV(rows),$("an"+i))};

/* ---------------- settings ---------------- */
$("bKey").onclick=()=>{$("kIn").value=AI.key;$("kModel").value=AI.model;$("keyDlg").classList.add("on")};
$("kClose").onclick=()=>$("keyDlg").classList.remove("on");
$("kSave").onclick=()=>{AI.key=$("kIn").value.trim();AI.model=$("kModel").value.trim()||"claude-sonnet-5-5";try{localStorage.setItem(KEY+".key",AI.key);localStorage.setItem(KEY+".model",AI.model)}catch(e){}aiStatus();$("keyDlg").classList.remove("on")};
$("bReset").onclick=()=>{S=fresh();save();$("keyDlg").classList.remove("on");show("draft")};
document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("drawer").classList.remove("on");$("keyDlg").classList.remove("on")}});

fetch("item_master.json").then(r=>r.json()).then(j=>{ITEMS=j;show(S.tab||"draft")}).catch(e=>{document.querySelector("main").textContent="Could not load the item master: "+e.message});
}
