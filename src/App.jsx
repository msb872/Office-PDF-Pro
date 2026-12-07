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
  { id:"scan", title:"اسکن با دوربین", desc:"ثبت تصویر مدرک و تبدیل به PDF", icon:ScanLine }
];
function saveBlob(blob, name) { const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1500); }
export default function App() {
  const [dark,setDark]=useState(false), [active,setActive]=useState("home"), [files,setFiles]=useState([]), [busy,setBusy]=useState(false), [message,setMessage]=useState(""), [ocrText,setOcrText]=useState(""), [watermark,setWatermark]=useState("Office & PDF Pro"), [rotation,setRotation]=useState(90), [wordText,setWordText]=useState("");
  const input=useRef(null), camera=useRef(null);\n  const [installPrompt,setInstallPrompt]=useState(null), [installHelp,setInstallHelp]=useState(false);\n  useEffect(()=>{\n    const onPrompt=(event)=>{event.preventDefault();setInstallPrompt(event);};\n    const onInstalled=()=>{setInstallPrompt(null);setInstallHelp(false);setMessage("برنامه با موفقیت روی دستگاه نصب شد.");};\n    window.addEventListener("beforeinstallprompt",onPrompt);\n    window.addEventListener("appinstalled",onInstalled);\n    return ()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);};\n  },[]);\n  async function installApp(){\n    if(!installPrompt){setInstallHelp(true);return;}\n    installPrompt.prompt();\n    await installPrompt.userChoice;\n    setInstallPrompt(null);\n  }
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
    {active!=="home"&&active!=="about"&&<div className="panel"><div className="panel-head"><h2>{title}</h2><p>{tools.find(t=>t.id===active)?.desc}</p></div>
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