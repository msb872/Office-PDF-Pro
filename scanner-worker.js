let cvPromise;
async function getCV(){
 if(!cvPromise)cvPromise=(async()=>{
  importScripts('https://docs.opencv.org/4.x/opencv.js');
  const end=Date.now()+45000;
  while(Date.now()<end){let c=self.cv;try{if(c&&typeof c.then==='function')c=await c;}catch(e){}
   if(c&&c.Mat&&c.findContours)return c;await new Promise(r=>setTimeout(r,200));}
  throw Error('کتابخانه تشخیص تصویر بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.');
 })();
 return cvPromise;
}
self.onmessage=async e=>{
 const bitmap=e.data.bitmap;let mats=[];
 try{
  const cv=await getCV(),scale=Math.min(1,900/bitmap.width,1200/bitmap.height),w=Math.round(bitmap.width*scale),h=Math.round(bitmap.height*scale);
  const can=new OffscreenCanvas(w,h);can.getContext('2d').drawImage(bitmap,0,0,w,h);bitmap.close();
  const imageData=can.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);const src=typeof cv.matFromImageData==='function'?cv.matFromImageData(imageData):cv.imread(can),gray=new cv.Mat(),blur=new cv.Mat(),edges=new cv.Mat(),hier=new cv.Mat();mats.push(src,gray,blur,edges,hier);
  cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(gray,blur,new cv.Size(5,5),0);
  let best=null,areaBest=0;
  for(const [lo,hi] of [[35,110],[60,160]]){
   cv.Canny(blur,edges,lo,hi);const vec=new cv.MatVector();mats.push(vec);
   cv.findContours(edges,vec,hier,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE);
   const arr=[];
   for(let i=0;i<vec.size();i++){const c=vec.get(i),a=Math.abs(cv.contourArea(c));if(a>w*h*.07)arr.push({c,a});else c.delete();}
   arr.sort((a,b)=>b.a-a.a);
   for(const it of arr.slice(0,8)){const p=new cv.Mat();cv.approxPolyDP(it.c,p,.02*cv.arcLength(it.c,true),true);
    if(p.rows===4&&cv.isContourConvex(p)&&it.a>areaBest){const d=p.data32S,pts=[0,1,2,3].map(k=>({x:d[2*k],y:d[2*k+1]}));const bx=(Math.max(...pts.map(q=>q.x))-Math.min(...pts.map(q=>q.x)))*(Math.max(...pts.map(q=>q.y))-Math.min(...pts.map(q=>q.y)));if(bx>0&&it.a/bx>.4){best=pts;areaBest=it.a;}}
    p.delete();it.c.delete();
   }
   arr.slice(8).forEach(it=>it.c.delete());if(best&&areaBest>w*h*.18)break;
  }
  // Fallback for notebooks and busy backgrounds: segment the bright, low-saturation paper area.
  if(!best){
   const rgb=new cv.Mat(),hsv=new cv.Mat(),mask=new cv.Mat(),closed=new cv.Mat();
   cv.cvtColor(src,rgb,cv.COLOR_RGBA2RGB);cv.cvtColor(rgb,hsv,cv.COLOR_RGB2HSV);
   const lo=new cv.Mat(hsv.rows,hsv.cols,hsv.type()),hi=new cv.Mat(hsv.rows,hsv.cols,hsv.type());
   const kclose=cv.Mat.ones(13,13,cv.CV_8U),v2=new cv.MatVector(),h2=new cv.Mat();
   mats.push(rgb,hsv,mask,closed,lo,hi,kclose,v2,h2);
   lo.setTo(new cv.Scalar(0,0,145));hi.setTo(new cv.Scalar(180,115,255));
   cv.inRange(hsv,lo,hi,mask);cv.morphologyEx(mask,closed,cv.MORPH_CLOSE,kclose);
   cv.findContours(closed,v2,h2,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE);
   let largest=null,largestArea=w*h*.09;
   for(let i=0;i<v2.size();i++){
    const c=v2.get(i),a=Math.abs(cv.contourArea(c));
    if(a>largestArea){if(largest)largest.delete();largest=c.clone();largestArea=a;}
    c.delete();
   }
   if(largest){
    const hull=new cv.Mat(),poly=new cv.Mat();mats.push(hull,poly);
    cv.convexHull(largest,hull,true,true);
    cv.approxPolyDP(hull,poly,.025*cv.arcLength(hull,true),true);
    if(poly.rows===4&&cv.isContourConvex(poly)){
     const d=poly.data32S;best=[0,1,2,3].map(k=>({x:d[2*k],y:d[2*k+1]}));
    }else{
     const rect=cv.minAreaRect(hull),cx=rect.center.x,cy=rect.center.y,hw=rect.size.width/2,hh=rect.size.height/2,ang=rect.angle*Math.PI/180,co=Math.cos(ang),si=Math.sin(ang);
     best=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>({x:cx+x*co-y*si,y:cy+x*si+y*co}));
    }
    largest.delete();
   }
  }
  if(!best)throw Error('لبه‌های کاغذ مشخص نشدند. برگه را روی سطحی تیره‌تر قرار دهید و همه لبه‌ها را در تصویر نگه دارید.');
  const cx=best.reduce((s,p)=>s+p.x,0)/4,cy=best.reduce((s,p)=>s+p.y,0)/4;best.sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx));let k=0;for(let i=1;i<4;i++)if(best[i].x+best[i].y<best[k].x+best[k].y)k=i;best=best.slice(k).concat(best.slice(0,k));if(best[1].x<best[3].x)best=[best[0],best[3],best[2],best[1]];
  const [tl,tr,br,bl]=best,ow=Math.min(2200,Math.round(Math.max(Math.hypot(br.x-bl.x,br.y-bl.y),Math.hypot(tr.x-tl.x,tr.y-tl.y))/scale)),oh=Math.min(3000,Math.round(Math.max(Math.hypot(tr.x-br.x,tr.y-br.y),Math.hypot(tl.x-bl.x,tl.y-bl.y))/scale));
  const sp=cv.matFromArray(4,1,cv.CV_32FC2,[tl.x,tl.y,tr.x,tr.y,br.x,br.y,bl.x,bl.y]),dp=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,ow*scale-1,0,ow*scale-1,oh*scale-1,0,oh*scale-1]),M=cv.getPerspectiveTransform(sp,dp),dst=new cv.Mat();mats.push(sp,dp,M,dst);cv.warpPerspective(src,dst,M,new cv.Size(Math.round(ow*scale),Math.round(oh*scale)),cv.INTER_LINEAR,cv.BORDER_REPLICATE);
  const out=new OffscreenCanvas(dst.cols,dst.rows),ctx=out.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(dst.data),dst.cols,dst.rows),0,0);const result=await createImageBitmap(out);postMessage({ok:true,bitmap:result},[result]);
 }catch(err){try{bitmap.close()}catch(e){}postMessage({ok:false,error:err.message||'خطای تشخیص'});}
 finally{for(const m of mats)try{m.delete()}catch(e){}}
};