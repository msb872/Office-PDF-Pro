import React, { useEffect, useMemo, useRef, useState } from "react";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { createWorker } from "tesseract.js";
import { FileText, ScanLine, Files, FilePlus2, Download, Image as ImageIcon, Languages, Moon, Sun, Info, Trash2, RotateCw, ShieldCheck, Menu, Smartphone } from "lucide-react";

const tools = [
  { id:"merge", title:"ادغام PDF", desc:"ترکیب چند فایل PDF در یک سند", icon:Files },
  { id:"images", title:"تصویر به PDF", desc:"ساخت PDF از عکس‌ها", icon:ImageIcon },
  { id:"number", title:"شماره‌گذاری صفحات", desc:"افزودن شماره به صفحات PDF", icon:FileText },
  { id:"watermark", title:"واترمارک PDF", desc:"افزودن متن دلخواه به صفحات", icon:ShieldCheck },
  { id:"rotate", title:"چرخش صفحات", desc:"چرخاندن صفحات PDF", icon:RotateCw },
  { id:"ocr", title:"استخراج متن OCR", desc:"تشخیص متن فارسی، عربی و انگلیسی", icon:Languages },
  { id:"word", title:"ساخت فایل Word", desc:"تبدیل متن به فایل DOCX", icon:FilePlus2 },
  { id:"scan", title:"اسکن با دوربین", desc:"ثبت تصویر مدرک و تبدیل به PDF", icon:ScanLine },
  { id:"imageEdit", title:"ویرایش تصویر", desc:"تنظیم نور، فیلتر، چرخش و اندازه تصویر", icon:ImageIcon },
  { id:"imageCompress", title:"کاهش حجم تصویر", desc:"فشرده‌سازی با کنترل کیفیت و ابعاد خروجی", icon:FileText },
  { id:"guide", title:"راهنمای استفاده", desc:"راهنمای ابزارهای PDF و تصویر", icon:Info }
];
function saveBlob(blob, name) { const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1500); }
export default function App() {
  const [dark,setDark]=useState(false), [active,setActive]=useState("home"), [files,setFiles]=useState([]), [busy,setBusy]=useState(false), [message,setMessage]=useState(""), [ocrText,setOcrText]=useState(""), [watermark,setWatermark]=useState("Office & PDF Pro"), [rotation,setRotation]=useState(90), [wordText,setWordText]=useState("");
  const input=useRef(null), camera=useRef(null);
  const [installPrompt,setInstallPrompt]=useState(null), [installHelp,setInstallHelp]=useState(false);
  useEffect(()=>{
    const onPrompt=(event)=>{event.preventDefault();setInstallPrompt(event);};
    const onInstalled=()=>{setInstallPrompt(null);setInstallHelp(false);setMessage("برنامه با موفقیت روی دستگاه نصب شد.");};
    window.addEventListener("beforeinstallprompt",onPrompt);
    window.addEventListener("appinstalled",onInstalled);
    return ()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);};
  },[]);
  async function installApp(){
    if(!installPrompt){setInstallHelp(true);return;}
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }
  const title=useMemo(()=>tools.find(t=>t.id===active)?.title || "داشبورد", [active]);
  function pick(accept,multiple=false,source="file") { if(!input.current)return; input.current.accept=accept; input.current.multiple=multiple; input.current.dataset.source=source; input.current.click(); }
  function onFiles(e) { const selected=Array.from(e.target.files||[]); if(!selected.length)return; setFiles(selected); setMessage(selected.length+" فایل انتخاب شد."); e.target.value=""; }
  async function run(action) {
    if(!files.length && action!=="word"){setMessage("ابتدا فایل موردنظر را انتخاب کنید.");return;}
    setBusy(true);setMessage("در حال پردازش…");
    try {
      if(action==="merge"){
        const out=await PDFDocument.create();
        for(const f of files){const src=await PDFDocument.load(await f.arrayBuffer());const pages=await out.copyPages(src,src.getPageIndices());pages.forEach(p=>out.addPage(p));}
        saveBlob(new Blob([await out.save()],{type:"application/pdf"}),"merged.pdf");
      } else if(action==="images"){
        const out=await PDFDocument.create();
        for(const f of files){if(!f.type.startsWith("image/"))continue;const bytes=await f.arrayBuffer();const img=f.type.includes("png")?await out.embedPng(bytes):await out.embedJpg(bytes);const page=out.addPage([img.width,img.height]);page.drawImage(img,{x:0,y:0,width:img.width,height:img.height});}
        saveBlob(new Blob([await out.save()],{type:"application/pdf"}),"images.pdf");
      } else if(["number","watermark","rotate"].includes(action)){
        const out=await PDFDocument.load(await files[0].arrayBuffer());const font=await out.embedFont(StandardFonts.Helvetica);
        out.getPages().forEach((p,i)=>{const {width,height}=p.getSize();if(action==="number")p.drawText(String(i+1),{x:width/2-5,y:18,size:10,font,color:rgb(.25,.3,.4)});if(action==="watermark")p.drawText(watermark,{x:width*.18,y:height*.5,size:28,font,color:rgb(.72,.74,.78),rotate:degrees(-35),opacity:.45});if(action==="rotate")p.setRotation(degrees((p.getRotation().angle+rotation)%360));});
        saveBlob(new Blob([await out.save()],{type:"application/pdf"}),action+".pdf");
      } else if(action==="ocr"){
        const worker=await createWorker("fas+ara+eng");let text="";
        for(const f of files){const result=await worker.recognize(f);text+=result.data.text+"\n\n";}
        await worker.terminate();setOcrText(text);setMessage("OCR انجام شد؛ متن را می‌توانید ویرایش یا کپی کنید.");
      }
    } catch(err){console.error(err);setMessage("پردازش انجام نشد. نوع و سلامت فایل را بررسی کنید.");}
    finally{setBusy(false);}
  }
  async function exportWord(){const doc=new Document({sections:[{children:wordText.split("\n").map(line=>new Paragraph({children:[new TextRun(line)]}))}]});saveBlob(await Packer.toBlob(doc),"document.docx");}
  async function capture(){const f=camera.current?.files?.[0];if(!f)return;setFiles([f]);setActive("images");setMessage("تصویر ثبت شد؛ برای تبدیل به PDF از ابزار تصویر به PDF استفاده کنید.");}
  return <div className={dark?"app dark":"app"}>
    <input ref={input} hidden type="file" onChange={onFiles}/>
    <header className="topbar"><div className="brand"><div className="brandmark">O</div><div><b>Office & PDF Pro</b><small>ابزار حرفه‌ای اسناد</small></div></div><div className="top-actions"><button className="icon-btn" onClick={()=>setDark(!dark)} aria-label="تغییر پوسته">{dark?<Sun/>:<Moon/>}</button><button className="install-btn" onClick={installApp}><Smartphone size={17}/><span>نصب برنامه</span></button><button className="icon-btn mobile-menu" onClick={()=>setActive(active==="home"?"about":"home")}><Menu/></button></div></header>
    <div className="layout"><aside className="sidebar"><button className={active==="home"?"nav active":"nav"} onClick={()=>setActive("home")}>⌂ <span>داشبورد</span></button>{tools.map(t=><button key={t.id} className={active===t.id?"nav active":"nav"} onClick={()=>setActive(t.id)}><t.icon size={18}/><span>{t.title}</span></button>)}<button className={active==="about"?"nav active":"nav"} onClick={()=>setActive("about")}><Info size={18}/><span>درباره برنامه</span></button></aside>
    <main className="content"><section className="welcome"><div><span className="eyebrow">نسخه وب پیش‌رونده · PWA</span><h1>{active==="home"?"همه ابزارهای اسناد، یک‌جا":title}</h1><p>فایل‌های PDF و تصاویر خود را ساده‌تر مدیریت کنید.</p></div><div className="welcome-icon"><FileText size={42}/></div></section>
    {active==="home"&&<><div className="section-head"><h2>ابزارهای کاربردی</h2><span>{tools.length} ابزار</span></div><div className="tool-grid">{tools.map(t=><button className="tool-card" key={t.id} onClick={()=>setActive(t.id)}><div className="tool-icon"><t.icon size={23}/></div><b>{t.title}</b><p>{t.desc}</p><span className="open-tool">باز کردن ←</span></button>)}</div><div className="privacy"><ShieldCheck/><div><b>حریم خصوصی</b><p>پردازش فایل‌ها در مرورگر انجام می‌شود و به سرور برنامه ارسال نمی‌شوند.</p></div></div><div className="install-help"><Smartphone/><div><b>نصب روی موبایل</b><p>برای نصب، دکمه «نصب برنامه» را بزنید. در آیفون از منوی Share گزینه Add to Home Screen و در برخی مرورگرهای اندروید از منوی سه‌نقطه گزینه Install app یا Add to Home screen را انتخاب کنید.</p>{installHelp&&<p className="message">اگر گزینه نصب ظاهر نمی‌شود، صفحه را با Chrome یا Safari و از طریق HTTPS باز کنید؛ در iPhone از منوی Share استفاده کنید.</p>}</div></div></>}
    {active==="imageEdit"&&<div className="panel"><ImageEditor/></div>}
    {active==="imageCompress"&&<div className="panel"><ImageCompressor/></div>}
    {active==="guide"&&<div className="panel guide-panel"><h2>راهنمای استفاده</h2><p>ابزار موردنظر را از منوی کناری یا داشبورد انتخاب کنید.</p><div className="guide-item"><b>ویرایش تصویر</b><p>تصویر را انتخاب کنید؛ سپس روشنایی، کنتراست، تاری، شفافیت، فیلتر، چرخش یا ابعاد را تغییر دهید. پیش‌نمایش با هر تغییر به‌روز می‌شود. در پایان فرمت PNG یا JPG را انتخاب و ذخیره کنید.</p></div><div className="guide-item"><b>کاهش حجم تصویر</b><p>تصویر را انتخاب کنید، حداکثر عرض و ارتفاع و کیفیت خروجی را تعیین کنید و فرمت JPG، WebP یا PNG را برگزینید. حجم و درصد کاهش پس از پردازش نمایش داده می‌شود. PNG معمولاً بدون افت کیفیت ذخیره می‌شود.</p></div><div className="guide-item"><b>حریم خصوصی و محدودیت‌ها</b><p>ویرایش و فشرده‌سازی در مرورگر دستگاه انجام می‌شود و فایل‌ها به سرور برنامه ارسال نمی‌شوند. تصاویر بسیار بزرگ ممکن است به‌دلیل محدودیت حافظه مرورگر یا گوشی پردازش نشوند. خروجی JPG شفافیت را حفظ نمی‌کند.</p></div></div>}
    {active!=="home"&&active!=="about"&&active!=="imageEdit"&&active!=="imageCompress"&&active!=="guide"&&<div className="panel"><div className="panel-head"><h2>{title}</h2><p>{tools.find(t=>t.id===active)?.desc}</p></div>
      {active==="word"?<><label>متن سند</label><textarea value={wordText} onChange={e=>setWordText(e.target.value)} placeholder="متن خود را اینجا بنویسید…" /><button className="primary" onClick={exportWord}><Download size={18}/> دریافت فایل DOCX</button></>:<>
      {active==="scan"?<><p>دوربین را برای ثبت تصویر مدرک باز کنید. در این نسخه، اصلاح گوشه‌ها و پرسپکتیو خودکار هنوز فعال نشده است.</p><input ref={camera} type="file" accept="image/*" capture="environment" onChange={capture}/></>:<><button className="upload" onClick={()=>pick(active==="images"?"image/*":active==="ocr"?"image/*,.pdf":".pdf",active==="merge"||active==="images")}><FilePlus2/> انتخاب {active==="merge"?"فایل‌های PDF":"فایل"}</button><p className="file-count">{files.length?files.map(f=>f.name).join("، "):"هنوز فایلی انتخاب نشده است."}</p></>}
      {active==="watermark"&&<><label>متن واترمارک</label><input value={watermark} onChange={e=>setWatermark(e.target.value)}/></>}
      {active==="rotate"&&<><label>میزان چرخش</label><select value={rotation} onChange={e=>setRotation(Number(e.target.value))}><option value="90">۹۰ درجه</option><option value="180">۱۸۰ درجه</option><option value="270">۲۷۰ درجه</option></select></>}
      <button className="primary" disabled={busy} onClick={()=>run(active)}>{busy?"در حال انجام…":"شروع پردازش"} <Download size={18}/></button>
      {active==="ocr"&&ocrText&&<><label>متن استخراج‌شده (قابل ویرایش)</label><textarea value={ocrText} onChange={e=>setOcrText(e.target.value)}/><button className="secondary" onClick={()=>saveBlob(new Blob([ocrText],{type:"text/plain;charset=utf-8"}),"ocr.txt")}>ذخیره متن TXT</button></>}
      </>}
      {message&&<p className="message">{message}</p>}
    </div>}
    {active==="about"&&<div className="panel about"><div className="avatar">م خ</div><h2>Office & PDF Pro</h2><p>طراحی و توسعه توسط مصیب خانی</p><div className="contact"><span>سازنده: مصیب خانی</span><span>موبایل: +989173206052</span><span>ایمیل: Mosayeb872@gmail.com</span></div><small>ابزار مدیریت اسناد و فایل‌های PDF</small></div>}
    <footer>© Office & PDF Pro · طراحی و توسعه توسط مصیب خانی</footer></main></div>
  </div>;
}

function formatBytes(bytes){if(!Number.isFinite(bytes))return "—";if(bytes<1024)return bytes+" B";if(bytes<1048576)return (bytes/1024).toFixed(1)+" KB";return (bytes/1048576).toFixed(2)+" MB";}
function useLocalImage(){
 const [file,setFile]=useState(null),[src,setSrc]=useState(""),[dimensions,setDimensions]=useState(null);
 useEffect(()=>{if(!file){setSrc("");setDimensions(null);return;}const url=URL.createObjectURL(file),img=new Image();img.onload=()=>setDimensions({width:img.naturalWidth,height:img.naturalHeight});img.src=url;setSrc(url);return()=>URL.revokeObjectURL(url);},[file]);
 return {file,setFile,src,dimensions};
}
function ImageEditor(){
 const {file,setFile,src,dimensions}=useLocalImage(),canvasRef=useRef(null);
 const [brightness,setBrightness]=useState(100),[contrast,setContrast]=useState(100),[blur,setBlur]=useState(0),[opacity,setOpacity]=useState(100),[filter,setFilter]=useState("none"),[rotation,setRotation]=useState(0),[width,setWidth]=useState(""),[height,setHeight]=useState(""),[format,setFormat]=useState("image/png");
 useEffect(()=>{if(!src||!dimensions||!canvasRef.current)return;const img=new Image();img.onload=()=>{const w=Math.max(1,Math.min(12000,Number(width)||dimensions.width)),h=Math.max(1,Math.min(12000,Number(height)||dimensions.height)),swap=rotation%180!==0,c=canvasRef.current;c.width=swap?h:w;c.height=swap?w:h;const ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);ctx.save();ctx.translate(c.width/2,c.height/2);ctx.rotate(rotation*Math.PI/180);let f="brightness("+brightness+"%) contrast("+contrast+"%) blur("+blur+"px)";if(filter==="gray")f+=" grayscale(100%)";if(filter==="invert")f+=" invert(100%)";if(filter==="sepia")f+=" sepia(100%)";ctx.filter=f;ctx.globalAlpha=opacity/100;ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();if(filter==="vignette"){const g=ctx.createRadialGradient(c.width/2,c.height/2,Math.min(c.width,c.height)*.2,c.width/2,c.height/2,Math.max(c.width,c.height)*.72);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,.48)");ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);}};img.src=src;},[src,dimensions,brightness,contrast,blur,opacity,filter,rotation,width,height]);
 function reset(){setBrightness(100);setContrast(100);setBlur(0);setOpacity(100);setFilter("none");setRotation(0);setWidth("");setHeight("");}
 function exportImage(){const c=canvasRef.current;if(c&&src)c.toBlob(blob=>{if(blob)saveBlob(blob,"edited-image."+(format==="image/jpeg"?"jpg":"png"));},format,.92);}
 return <div className="image-tool"><div className="image-tool-heading"><div><h2>ویرایش تصویر</h2><p>تنظیمات را تغییر دهید و نتیجه را در پیش‌نمایش ببینید.</p></div><label className="image-upload">انتخاب تصویر<input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]||null)}/></label></div>
 {dimensions&&<p className="image-meta">{file?.name} · {dimensions.width} × {dimensions.height} px · {formatBytes(file.size)}</p>}
 <div className="image-editor-layout"><div className="image-preview"><canvas ref={canvasRef}/>{!src&&<div className="image-placeholder">ابتدا یک تصویر انتخاب کنید</div>}</div><div className="image-controls">
 <label>روشنایی <output>{brightness}%</output><input type="range" min="0" max="200" value={brightness} onChange={e=>setBrightness(+e.target.value)}/></label>
 <label>کنتراست <output>{contrast}%</output><input type="range" min="0" max="200" value={contrast} onChange={e=>setContrast(+e.target.value)}/></label>
 <label>میزان تاری <output>{blur}px</output><input type="range" min="0" max="20" step=".5" value={blur} onChange={e=>setBlur(+e.target.value)}/></label>
 <label>شفافیت <output>{opacity}%</output><input type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label>
 <label>فیلتر<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="none">بدون فیلتر</option><option value="gray">سیاه و سفید</option><option value="sepia">سپیا</option><option value="invert">نگاتیو</option><option value="vignette">ویگنت</option></select></label>
 <div className="image-size-fields"><label>عرض (px)<input type="number" min="1" max="12000" placeholder={dimensions?.width||"عرض"} value={width} onChange={e=>setWidth(e.target.value)}/></label><label>ارتفاع (px)<input type="number" min="1" max="12000" placeholder={dimensions?.height||"ارتفاع"} value={height} onChange={e=>setHeight(e.target.value)}/></label></div>
 <div className="image-actions"><button className="secondary" onClick={()=>setRotation((rotation+90)%360)} disabled={!src}>چرخش ۹۰ درجه</button><button className="secondary" onClick={reset} disabled={!src}>بازنشانی</button></div>
 <label>فرمت خروجی<select value={format} onChange={e=>setFormat(e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPG</option></select></label>
 <button className="primary" onClick={exportImage} disabled={!src}>ذخیره تصویر ویرایش‌شده <Download size={17}/></button></div></div></div>;
}
function ImageCompressor(){
 const {file,setFile,src,dimensions}=useLocalImage(),canvasRef=useRef(null);
 const [quality,setQuality]=useState(82),[format,setFormat]=useState("image/webp"),[maxWidth,setMaxWidth]=useState(1920),[maxHeight,setMaxHeight]=useState(1920),[result,setResult]=useState(null),[busy,setBusy]=useState(false);
 useEffect(()=>{setResult(null);},[file,quality,format,maxWidth,maxHeight]);
 async function compress(){if(!src||!dimensions)return;setBusy(true);try{const scale=Math.min(1,Math.max(1,+maxWidth||dimensions.width)/dimensions.width,Math.max(1,+maxHeight||dimensions.height)/dimensions.height),w=Math.max(1,Math.round(dimensions.width*scale)),h=Math.max(1,Math.round(dimensions.height*scale)),c=canvasRef.current;c.width=w;c.height=h;const ctx=c.getContext("2d",{alpha:format!=="image/jpeg"});ctx.clearRect(0,0,w,h);if(format==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);}const img=new Image();img.src=src;await img.decode();ctx.drawImage(img,0,0,w,h);const blob=await new Promise(resolve=>c.toBlob(resolve,format,quality/100));if(!blob)throw new Error("مرورگر نتوانست تصویر را با این فرمت خروجی بگیرد.");setResult({blob,width:w,height:h,original:file.size,reduced:Math.max(0,(1-blob.size/file.size)*100)});}catch(err){setResult({error:err.message});}finally{setBusy(false);}}
 function download(){if(result?.blob)saveBlob(result.blob,"compressed-image."+(format==="image/jpeg"?"jpg":format==="image/webp"?"webp":"png"));}
 return <div className="image-tool"><div className="image-tool-heading"><div><h2>کاهش حجم تصویر</h2><p>ابعاد، کیفیت و فرمت خروجی را متناسب با نیازتان تنظیم کنید.</p></div><label className="image-upload">انتخاب تصویر<input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]||null)}/></label></div>
 {dimensions&&<p className="image-meta">{file?.name} · {dimensions.width} × {dimensions.height} px · حجم اولیه: {formatBytes(file.size)}</p>}<canvas ref={canvasRef} className="compress-hidden-canvas"/>
 {src&&<div className="compress-options"><label>حداکثر عرض (px)<input type="number" min="1" max="12000" value={maxWidth} onChange={e=>setMaxWidth(+e.target.value)}/></label><label>حداکثر ارتفاع (px)<input type="number" min="1" max="12000" value={maxHeight} onChange={e=>setMaxHeight(+e.target.value)}/></label><label>کیفیت خروجی <output>{quality}%</output><input type="range" min="10" max="100" value={quality} onChange={e=>setQuality(+e.target.value)}/></label><label>فرمت<select value={format} onChange={e=>setFormat(e.target.value)}><option value="image/webp">WebP</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label><button className="primary" onClick={compress} disabled={busy}>{busy?"در حال فشرده‌سازی…":"محاسبه حجم خروجی"}</button></div>}
 {!src&&<div className="image-placeholder">برای شروع یک تصویر انتخاب کنید.</div>}{result?.error&&<p className="message">{result.error}</p>}
 {result?.blob&&<div className="compression-result"><div><span>حجم اولیه</span><b>{formatBytes(result.original)}</b></div><div><span>حجم خروجی</span><b>{formatBytes(result.blob.size)}</b></div><div><span>کاهش حجم</span><b>{result.reduced.toFixed(1)}%</b></div><p>{result.width} × {result.height} px · {result.blob.type}</p><button className="primary" onClick={download}>دریافت تصویر فشرده <Download size={17}/></button></div>}</div>;
}
