"use strict";
const $=id=>document.getElementById(id);
const sep={tab:"\t",enter:"\r",newline:"\n",space:" ",comma:",",pipe:"|",none:""};
const symbols={tab:"TAB",enter:"ENTER",newline:"LF",space:"SPACE",comma:",",pipe:"|",none:""};
qrcode.stringToBytes=s=>Array.from(new TextEncoder().encode(s));
let codeType="qr", mode="login", matrix=null, items=[], workbook=null, rawRows=[], fileToken=0, importing=false;
const MAX_ROWS=200, MAX_COLS=30, MAX_FILE=5*1024*1024;
const safeName=s=>String(s||"qr-code").normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^[.-]+|[.-]+$/g,"").slice(0,55)||"qr-code";
function element(tag,classes,text){const el=document.createElement(tag);if(classes)el.className=classes;if(text!==undefined)el.textContent=text;return el}
function makeField(label,placeholder="",type="text"){
  const wrap=element("label","field",label), input=element("input");
  input.type=type;input.setAttribute("aria-label",label);input.placeholder=placeholder;input.className="value";input.autocomplete="off";input.spellcheck=false;input.maxLength=1000;
  if(type==="password"){
    const row=element("div","password-row");const toggle=element("button","","Show");toggle.type="button";toggle.setAttribute("aria-label","Show password");toggle.addEventListener("click",()=>{const show=input.type==="password";input.type=show?"text":"password";toggle.textContent=show?"Hide":"Show";toggle.setAttribute("aria-label",show?"Hide password":"Show password")});row.append(input,toggle);wrap.append(row);
  }else wrap.append(input);
  input.addEventListener("input",refresh);return wrap;
}
function addField(){
  const n=$("fields").children.length;if(n>=MAX_COLS)return;
  const row=element("div","custom-field");const field=makeField("Field "+(n+1),"Enter value");const remove=element("button","remove","×");remove.type="button";remove.setAttribute("aria-label","Remove field");remove.addEventListener("click",()=>{if($("fields").children.length>1){row.remove();[...$("fields").children].forEach((r,i)=>{r.querySelector("label").firstChild.nodeValue="Field "+(i+1);r.querySelector("input").setAttribute("aria-label","Field "+(i+1))});refresh()}});row.append(field,remove);$("fields").append(row);
}
function setMode(next){
  mode=next;fileToken++;importing=false;matrix=null;items=[];workbook=null;rawRows=[];
  $("fields").replaceChildren();$("fields").className=next==="box"?"dimensions":"";
  $("label").value="";$("file").value="";$("table-wrap").replaceChildren();$("table-wrap").hidden=true;$("sheet-wrap").hidden=true;$("import-status").textContent="One code per row. Arrange the columns in scanner tab order.";
  $("separator").value="tab";$("suffix").value="none";
  if(next==="login"){$("fields").append(makeField("Username","Enter username"),makeField("Password","Enter password","password"))}
  if(next==="box"){for(const k of ["Length","Height","Breadth"]){let f=makeField(k,"E.g. 28");f.querySelector("input").inputMode="decimal";$("fields").append(f)}}
  if(next==="custom"){addField();addField()}
  $("label-wrap").hidden=next==="login";
  $("add-field").hidden=next!=="custom";$("login-warning").hidden=next!=="login";$("field-panel").hidden=next==="bulk";$("bulk-panel").hidden=next!=="bulk";
  $("single-downloads").hidden=next==="bulk";$("bulk-downloads").hidden=next!=="bulk";
  $("empty").querySelector("p").textContent=next==="bulk"?"Import a spreadsheet to preview the first 12 codes.":"Enter your fields to see a live code preview.";
  document.querySelectorAll(".mode").forEach(b=>{b.classList.toggle("active",b.dataset.mode===next);b.setAttribute("aria-pressed",String(b.dataset.mode===next))});
  refresh();
}
function payload(values){return values.join(sep[$("separator").value])+sep[$("suffix").value]}
function setCodeType(next){
  codeType=next;
  document.querySelectorAll(".symbology").forEach(b=>{b.classList.toggle("active",b.dataset.code===next);b.setAttribute("aria-pressed",String(b.dataset.code===next))});
  $("preview-title").textContent=next==="barcode"?"Your barcode":"Your QR code";
  $("type-hint").textContent=next==="barcode"?"Code 128 supports ASCII text and Tab/Enter. Use QR for longer values or non-ASCII characters.":"QR codes support longer text and Unicode.";
  $("qr-frame").classList.toggle("barcode",next==="barcode");
  $("batch-preview").classList.toggle("barcode",next==="barcode");
  refresh();
}
function createMatrix(value){
  if(codeType==="barcode"){
    if(!/^[\x00-\x7F]+$/.test(value))throw Error("Code 128 supports ASCII characters only. Select QR Code for accented letters or other Unicode.");
    let obj={};JsBarcode(obj,value,{format:"CODE128",displayValue:false});
    const bars=obj.encodings.map(e=>e.data).join("");
    if(bars.length>600)throw Error("This barcode would be too wide for reliable printing. Select QR Code or shorten the data.");
    return {bars};
  }
  const qr=qrcode(0,"M");qr.addData(value,"Byte");qr.make();const n=qr.getModuleCount();return Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>qr.isDark(r,c)))
}
function barcodeGeometry(m){return {width:m.bars.length+20,height:Math.max(52,Math.ceil(m.bars.length*.18))+12}}
function barcodeRuns(bars,fn){for(let i=0;i<bars.length;){if(bars[i]==="0"){i++;continue}let start=i;while(i<bars.length&&bars[i]==="1")i++;fn(start,i-start)}}
function svgText(m){
  if(m.bars){const g=barcodeGeometry(m);let d="";barcodeRuns(m.bars,(i,w)=>d+="M"+(i+10)+" 6h"+w+"v"+(g.height-12)+"h-"+w+"z");return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+g.width+' '+g.height+'" width="'+g.width*3+'" height="'+g.height*3+'" shape-rendering="crispEdges" role="img" aria-label="Code 128 barcode"><rect width="'+g.width+'" height="'+g.height+'" fill="white"/><path d="'+d+'" fill="#000"/></svg>'}
  const n=m.length+8;let d="";for(let r=0;r<m.length;r++)for(let c=0;c<m.length;c++)if(m[r][c])d+="M"+(c+4)+" "+(r+4)+"h1v1h-1z";return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" width="'+n*12+'" height="'+n*12+'" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="'+n+'" height="'+n+'" fill="white"/><path d="'+d+'" fill="#000"/></svg>'
}
function showSVG(el,m){el.replaceChildren();let doc=new DOMParser().parseFromString(svgText(m),"image/svg+xml");el.append(document.importNode(doc.documentElement,true))}
function asCanvas(m,size=1000){
  const canvas=document.createElement("canvas");
  if(m.bars){const g=barcodeGeometry(m),scale=Math.max(3,Math.floor(size/g.width));canvas.width=g.width*scale;canvas.height=g.height*scale;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";barcodeRuns(m.bars,(i,w)=>ctx.fillRect((i+10)*scale,6*scale,w*scale,(g.height-12)*scale));return canvas}
  const n=m.length+8,scale=Math.max(2,Math.floor(size/n));canvas.width=canvas.height=n*scale;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";m.forEach((row,r)=>row.forEach((dark,c)=>{if(dark)ctx.fillRect((c+4)*scale,(r+4)*scale,scale,scale)}));return canvas
}
function pngBlob(m){return new Promise((resolve,reject)=>asCanvas(m).toBlob(b=>b?resolve(b):reject(new Error("PNG export failed.")),"image/png"))}
function save(blob,filename){const url=URL.createObjectURL(blob),a=element("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function fail(message){$("error").textContent=message;$("error").hidden=false}
function status(ready,text){$("state").classList.toggle("ready",ready);$("state").textContent=text}
function toggleDownloads(ready){for(const id of ["png","svg","pdf","zip","batch-pdf"])$(id).disabled=!ready}
function refresh(){
  matrix=null;items=[];$("error").hidden=true;$("error").textContent="";$("qr-frame").replaceChildren();$("batch-preview").replaceChildren();$("qr-label").textContent="";
  $("single-preview").hidden=true;$("batch-preview").hidden=true;$("empty").hidden=false;status(false,"Waiting");toggleDownloads(false);$("payload").textContent="No data encoded yet";
  if(mode==="bulk"){if(!importing)refreshBulk();return}
  const values=[...$("fields").querySelectorAll(".value")].map(x=>x.value);
  if(!values.length||values.some(v=>!v.length))return;
  if(mode==="box"&&values.some(v=>!/^\d+(?:[.,]\d+)?$/.test(v)||Number(v.replace(",", "."))<=0)){fail("Enter positive numeric dimensions. Use the same unit for each.");return}
  try{
    matrix=createMatrix(payload(values));showSVG($("qr-frame"),matrix);
    $("qr-label").textContent=mode==="login"?"":$("label").value.trim();
    $("single-preview").hidden=false;$("empty").hidden=true;
    const between=symbols[$("separator").value]||"no separator", after=symbols[$("suffix").value];
    $("payload").textContent=mode==="login"?"Username  → "+between+" →  ••••••••"+(after?" → "+after:""):"Fields: "+values.length+" · Separator: "+between+(after?" · Suffix: "+after:"");
    status(true,"Ready to scan");toggleDownloads(true);
  }catch(e){fail(codeType==="barcode"?(e.message||"Unable to create Code 128. Use QR Code for this text."):"The fields are too long for one QR code. Shorten them and try again.")}
}
function drawQR(pdf,m,x,y,size){const n=m.length+8,s=size/n;pdf.setFillColor(255);pdf.rect(x,y,size,size,"F");pdf.setFillColor(0);for(let r=0;r<m.length;r++){let c=0;while(c<m.length){if(!m[r][c]){c++;continue}let start=c;while(c<m.length&&m[r][c])c++;pdf.rect(x+(start+4)*s,y+(r+4)*s,(c-start)*s,s,"F")}}}
function drawBarcode(pdf,m,y,maxWidth,height){
  const n=m.bars.length+20,scale=Math.min(.56,maxWidth/n),width=n*scale,x=(210-width)/2;
  pdf.setFillColor(255);pdf.rect(x,y,width,height+4,"F");pdf.setFillColor(0);
  barcodeRuns(m.bars,(i,w)=>pdf.rect(x+(i+10)*scale,y+2,w*scale,height,"F"));
}
function printPDF(entries){
  const p=new jspdf.jsPDF({unit:"mm",format:"a4",compress:true});
  if(entries[0].matrix.bars){
    const single=entries.length===1;
    entries.forEach((it,i)=>{const slot=i%7;if(i&&slot===0)p.addPage();const y=single?80:8+slot*40;drawBarcode(p,it.matrix,y,184,single?35:23);if(it.label){p.setFontSize(single?13:9);p.text(p.splitTextToSize(it.label,180).slice(0,1),105,y+(single?44:32),{align:"center"})}});
    return p.output("blob");
  }
  if(entries.length===1){const it=entries[0];drawQR(p,it.matrix,55,72,100);if(it.label){p.setFontSize(15);p.text(p.splitTextToSize(it.label,160),105,184,{align:"center"})}}
  else entries.forEach((it,i)=>{const slot=i%12;if(i&&slot===0)p.addPage();const col=slot%3,row=Math.floor(slot/3),x=11+col*63,y=8+row*70;drawQR(p,it.matrix,x+6,y,48);p.setFontSize(9);const lines=p.splitTextToSize(it.label||"Code "+(i+1),58).slice(0,2);p.text(lines,x+30,y+53,{align:"center"})});
  return p.output("blob");
}
function singleName(){const kind=codeType==="barcode"?"barcode":"qr";return mode==="login"?"login-"+kind:safeName($("label").value||mode+"-"+kind)}
function singleAction(format){if(!matrix)return;const m=matrix,name=singleName(),label=mode==="login"?"":$("label").value.trim();try{if(format==="svg")save(new Blob([svgText(m)],{type:"image/svg+xml"}),name+".svg");else if(format==="pdf")save(printPDF([{matrix:m,label}]),name+".pdf");else pngBlob(m).then(b=>save(b,name+".png")).catch(e=>fail(e.message))}catch(e){fail("Export failed. Try another format.")}}
function delimiterOf(text,ext){if(ext==="tsv")return "\t";const counts={",":0,";":0,"\t":0};let quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;continue}quoted=!quoted}else if(!quoted){if(c==="\r"||c==="\n")break;if(c in counts)counts[c]++}}return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0]}
function parseCSV(input,ext){const text=input.replace(/^\uFEFF/,""),delimiter=delimiterOf(text,ext),rows=[];let row=[],value="",quoted=false;const finishField=()=>{row.push(value);value=""};const finishRow=()=>{finishField();if(row.some(v=>v!==""))rows.push(row);row=[];if(rows.length>MAX_ROWS+1)throw Error("Limit is 200 data rows.");};for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++}else quoted=false}else value+=c}else if(c==='"'&&value===""){quoted=true}else if(c===delimiter){finishField()}else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;finishRow()}else value+=c}if(quoted)throw Error("CSV contains an unclosed quoted field.");if(row.length||value.length)finishRow();return rows}
function getSheetRows(index){const ws=workbook.worksheets[index];if(!ws)throw Error("Worksheet not found.");if(ws.actualRowCount>MAX_ROWS+1||ws.actualColumnCount>MAX_COLS)throw Error("Workbook exceeds 200 rows or 30 columns.");const rows=[];ws.eachRow({includeEmpty:false},row=>{if(row.cellCount>MAX_COLS)throw Error("Workbook exceeds 30 columns.");const vals=[];for(let i=1;i<=row.cellCount;i++){const cell=row.getCell(i);let v=cell.value;if(v&&typeof v==="object"&&("formula" in v||"sharedFormula" in v))v=v.result??"";if(v&&typeof v==="object"&&"hyperlink" in v)v=v.text;if(v&&typeof v==="object"&&"richText" in v)v=v.richText.map(t=>t.text).join("");vals.push(v==null?"":v instanceof Date?v.toISOString().slice(0,10):String(v))}if(vals.some(v=>v!==""))rows.push(vals)});return rows}
function tablePreview(rows,heading){const wrap=$("table-wrap");wrap.replaceChildren();wrap.hidden=!rows.length;if(!rows.length)return;const table=element("table"),thead=element("thead"),tr=element("tr");heading.forEach(v=>tr.append(element("th","",v)));thead.append(tr);table.append(thead);const body=element("tbody");rows.slice(0,5).forEach(row=>{const tr=element("tr");heading.forEach((_,i)=>tr.append(element("td","",row[i]??"")));body.append(tr)});table.append(body);wrap.append(table)}
function refreshBulk(){
  if(!rawRows.length)return;
  try{
    const hasHeader=$("header-row").checked,hasLabel=$("label-column").checked;
    const rows=(hasHeader?rawRows.slice(1):rawRows).filter(r=>r.some(v=>v!==""));
    if(!rows.length)throw Error("No data rows. Check the header setting.");
    if(rows.length>MAX_ROWS)throw Error("Limit is 200 data rows.");
    const width=Math.max(...rawRows.map(r=>r.length));if(width>MAX_COLS)throw Error("Limit is 30 columns.");
    if(width<1+Number(hasLabel))throw Error("Select at least one data column. Disable the label column if needed.");
    let heading=Array.from({length:width},(_,i)=>(hasHeader?rawRows[0][i]:null)||"Column "+(i+1));tablePreview(rows,heading);
    const list=rows.map((row,i)=>{const padded=Array.from({length:width},(_,c)=>row[c]??"");const vals=hasLabel?padded.slice(1):padded;if(!vals.some(v=>v!==""))throw Error("Row "+(i+1+Number(hasHeader))+" has no data.");let m;try{m=createMatrix(payload(vals))}catch(e){throw Error("Row "+(i+1+Number(hasHeader))+": "+(codeType==="barcode"?(e.message||"Invalid Code 128 data."):"Data is too long for a QR code."))}return {matrix:m,label:hasLabel?(row[0]||"Code "+(i+1)):"Code "+(i+1)}});
    items=list;for(const it of list.slice(0,12)){const cell=element("div","batch-code");showSVG(cell,it.matrix);cell.append(element("span","",it.label));$("batch-preview").append(cell)}
    $("empty").hidden=true;$("batch-preview").hidden=false;status(true,list.length+" ready");toggleDownloads(true);
    $("payload").textContent=list.length+" codes · "+(width-Number(hasLabel))+" field(s) each · "+(symbols[$("separator").value]||"no separator")+(symbols[$("suffix").value]?" · suffix "+symbols[$("suffix").value]:"");
    $("import-status").textContent=list.length+" valid rows. "+(list.length>12?"Previewing first 12. All included in export.":"All rows previewed.");
  }catch(e){fail(e.message);$("import-status").textContent="Review file and column settings. No codes exported."}
}
async function loadFile(){
  const file=$("file").files[0],token=++fileToken;rawRows=[];workbook=null;importing=true;$("table-wrap").replaceChildren();$("table-wrap").hidden=true;$("sheet-wrap").hidden=true;refresh();$("import-status").textContent="Reading file locally…";
  try{
    if(!file){$("import-status").textContent="Choose a file.";return}if(file.size>MAX_FILE)throw Error("Choose a file under 5 MB.");
    const ext=file.name.split(".").pop().toLowerCase();
    if(ext==="xlsx"){const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());if(token!==fileToken)return;workbook=wb;$("sheet-select").replaceChildren();wb.worksheets.forEach((s,i)=>{let o=element("option","",s.name);o.value=String(i);$("sheet-select").append(o)});$("sheet-wrap").hidden=wb.worksheets.length<2;rawRows=getSheetRows(0)}
    else if(ext==="csv"||ext==="tsv"){const t=await file.text();if(token!==fileToken)return;rawRows=parseCSV(t,ext)}
    else throw Error("Use a CSV, TSV or XLSX file.");
    if(!rawRows.length)throw Error("File does not contain any rows.");
    importing=false;refresh();
  }catch(e){if(token!==fileToken)return;rawRows=[];importing=false;refresh();fail(e.message||"Unable to read the file.");$("import-status").textContent="Import unsuccessful."}
  finally{if(token===fileToken)importing=false}
}
async function downloadZip(){if(!items.length)return;const snapshot=items.slice();$("zip").disabled=true;$("zip").textContent="Preparing ZIP…";try{const zip=new JSZip();for(let i=0;i<snapshot.length;i++){const it=snapshot[i];zip.file(String(i+1).padStart(3,"0")+"-"+safeName(it.label)+".png",await pngBlob(it.matrix))}save(await zip.generateAsync({type:"blob"}),snapshot[0].matrix.bars?"barcodes.zip":"qr-codes.zip")}catch{fail("ZIP export failed. Try a smaller batch.")}finally{$("zip").textContent="↓ Download PNG ZIP";$("zip").disabled=!items.length}}
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
document.querySelectorAll(".symbology").forEach(b=>b.addEventListener("click",()=>setCodeType(b.dataset.code)));
$("reset").addEventListener("click",()=>setMode(mode));$("add-field").addEventListener("click",()=>{addField();refresh();$("fields").lastElementChild.querySelector("input").focus()});
["label","separator","suffix","header-row","label-column"].forEach(id=>$(id).addEventListener(id==="label"?"input":"change",refresh));
["png","svg","pdf"].forEach(id=>$(id).addEventListener("click",()=>singleAction(id)));
$("file").addEventListener("change",loadFile);$("sheet-select").addEventListener("change",()=>{try{rawRows=getSheetRows(Number($("sheet-select").value));refresh()}catch(e){rawRows=[];refresh();fail(e.message)}});
$("template").addEventListener("click",()=>save(new Blob(["Label,Length,Height,Breadth\r\nBox 2,28,16,14\r\nBox 4,34,26,18\r\n"],{type:"text/csv"}),"qr-import-template.csv"));
$("zip").addEventListener("click",downloadZip);$("batch-pdf").addEventListener("click",()=>{if(items.length){try{save(printPDF(items),items[0].matrix.bars?"barcode-print-sheet.pdf":"qr-print-sheet.pdf")}catch{fail("PDF export failed.")}}});
setMode("login");
