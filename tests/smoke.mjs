import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = fileURLToPath(new URL("../", import.meta.url));
const profile = await mkdtemp(join(tmpdir(), "cmska-chrome-"));
const chrome = spawn(process.env.CHROME || "google-chrome", ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--disable-dev-shm-usage", "--remote-debugging-port=0", "--user-data-dir="+profile, "about:blank"], {stdio:"ignore"});
const sleep = ms => new Promise(r=>setTimeout(r,ms));
let socket;
try {
  let port;
  for(let n=0;n<80;n++) {
    try { port=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]; break; } catch { await sleep(150); }
  }
  assert.ok(port,"Chrome did not start");
  const targets=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
  socket=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ socket.onopen=res; socket.onerror=rej; });
  let id=0;
  const pending=new Map();
  socket.onmessage=e=>{ const data=JSON.parse(e.data); if(pending.has(data.id)){const {res,rej}=pending.get(data.id);pending.delete(data.id);data.error?rej(Error(JSON.stringify(data.error))):res(data.result);} };
  const cdp=(method,params={})=>new Promise((res,rej)=>{const n=++id;pending.set(n,{res,rej});socket.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async(expression)=>{const r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true}); if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  for(const [width,height] of [[1440,1000],[929,798],[768,1024],[490,820],[390,844],[320,740]]) {
    await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
    await cdp("Page.navigate",{url:"file://"+root+"index.html"});
    for(let n=0;n<50;n++){if(await evaluate("document.readyState === 'complete' && document.title.includes('ЦМСка')"))break;await sleep(100);}
    await evaluate("document.fonts.ready.then(()=>true)");
    const info=await evaluate("({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,title:document.title,mascot:document.querySelector('.mascot').naturalWidth})");
    console.log(width,info);
    if(info.width!==info.scrollWidth) console.log(await evaluate("[...document.querySelectorAll('body *')].map(el=>({name:el.className?.baseVal ?? el.className,rect:el.getBoundingClientRect()})).filter(({rect})=>rect.right>document.documentElement.clientWidth+1 && rect.width>0).slice(0,16).map(({name,rect})=>({name,right:rect.right,width:rect.width}))"));
    assert.equal(info.width,info.scrollWidth,"Horizontal overflow");
    if(!process.env.ALLOW_MISSING_MASCOT)assert.ok(info.mascot>0,"Mascot failed to load");
    assert.equal(await evaluate("document.querySelectorAll('.feature-grid article').length"),6);
    await evaluate("document.querySelector('[data-demo=page]').focus()");
    await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
    await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
    assert.ok(await evaluate("document.activeElement.dataset.demo === 'seo' && document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'"), "Keyboard focus must be visible");
    await evaluate("document.querySelector('[data-demo=seo]').click()");
    assert.ok((await evaluate("document.getElementById('demoResult').textContent")).includes("метаописаниям"));
    await evaluate("document.querySelector('[data-demo=form]').click()");
    assert.ok((await evaluate("document.getElementById('demoTools').textContent")).includes(".contact-form"));
    await evaluate("document.querySelector('[data-demo=page]').click()");
    await evaluate("document.querySelector('.faq-list summary').click()");
    assert.equal(await evaluate("document.querySelector('.faq-list details').open"),true);
    await evaluate("document.querySelector('.faq-list summary').click()");
    if(width<=640){
      await evaluate("document.querySelector('.menu-toggle').click()");
      assert.equal(await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"),"true");
      await evaluate("document.querySelector('#nav a').click()");
      assert.equal(await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"),"false");
    }
    await sleep(500);
    await evaluate("document.documentElement.style.scrollBehavior='auto';window.scrollTo({top:0,behavior:'instant'})");
    await sleep(100);
    const thirdImage=await evaluate("(()=>{const img=document.querySelector('.how-art img');img.loading='eager';return img.decode().then(()=>({width:img.naturalWidth,src:img.getAttribute('src')}))})()");
    assert.equal(thirdImage.src,"assets/mascot-laptop.webp");
    assert.ok(thirdImage.width>0,"Third mascot must load");
    const howBounds=await evaluate("(()=>{const a=document.querySelector('.how-art').getBoundingClientRect();const t=document.querySelector('.how-heading .section-title').getBoundingClientRect();return {titleRight:t.right,titleBottom:t.bottom,artLeft:a.left,artTop:a.top}})()");
    assert.ok(howBounds.titleRight<=howBounds.artLeft+1 || howBounds.titleBottom<=howBounds.artTop+1,"Typing illustration overlaps the heading");
    const finalImage = await evaluate("(()=>{const img=document.querySelector('.final-art img');img.loading='eager';return img.decode().then(()=>({width:img.naturalWidth,src:img.getAttribute('src')}))})()");
    assert.equal(finalImage.src,"assets/mascot-final.webp");
    assert.ok(finalImage.width>0, "Final mascot must load");
    if(width<=780) {
      const bounds=await evaluate("(()=>{const c=document.querySelector('.final-card .button').getBoundingClientRect();const a=document.querySelector('.final-art').getBoundingClientRect();return {buttonBottom:c.bottom,artTop:a.top}})()");
      assert.ok(bounds.artTop >= bounds.buttonBottom+16,"Mascot and the CTA must not overlap");
      const greetingBounds=await evaluate("(()=>{const b=document.querySelector('.final-bubble').getBoundingClientRect();const a=document.querySelector('.final-art img').getBoundingClientRect();return{bubbleBottom:b.bottom,imageTop:a.top,bubbleRight:b.right,imageLeft:a.left,imageRight:a.right,artRight:document.querySelector('.final-art').getBoundingClientRect().right}})()");
      if(width<=768){
        assert.ok(greetingBounds.imageLeft>=greetingBounds.bubbleRight+3,"Final greeting must stay left of the pointing mascot");
        assert.ok(Math.abs(greetingBounds.imageRight-greetingBounds.artRight)<=1,"Mobile mascot must align right");
      }else{
        assert.ok(greetingBounds.imageTop>=greetingBounds.bubbleBottom+3,"Final greeting must never cover the pointing mascot");
      }
    }
    if(process.env.SCREENSHOTS && [1440,929,768,490,390,320].includes(width)){
      const {data}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
      await writeFile(join(tmpdir(),"cmska-"+width+".png"),Buffer.from(data,"base64"));
      if(width!==1440){
        const rect=await evaluate("(()=>{const r=document.querySelector('.final-card').getBoundingClientRect();return {x:r.left,y:r.top+scrollY,width:r.width,height:r.height,scale:1}})()");
        const {data:cta}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:rect});
        await writeFile(join(tmpdir(),"cmska-final-"+width+".png"),Buffer.from(cta,"base64"));
      }
      if(width===1440){
        const {data:full}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:{x:0,y:0,width,height:info.height,scale:0.65}});
        await writeFile(join(tmpdir(),"cmska-full.png"),Buffer.from(full,"base64"));
        const rect=await evaluate("(()=>{const r=document.querySelector('.final-card').getBoundingClientRect();return {x:r.left,y:r.top+scrollY,width:r.width,height:r.height,scale:1}})()");
        const {data:cta}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:rect});
        await writeFile(join(tmpdir(),"cmska-final.png"),Buffer.from(cta,"base64"));
      }
    }
  }
  // Sweep intermediate widths as well as media-query boundaries.
  const widths=[...new Set([...Array.from({length:81},(_,i)=>320+i*20),355,356,639,640,641,767,768,769,780,781,879,880,881,928,929,930,971,972,973,999,1000,1001,1099,1100,1101])].sort((a,b)=>a-b);
  await cdp("Page.navigate",{url:"file://"+root+"index.html"});
  for(let n=0;n<50;n++){if(await evaluate("document.readyState === 'complete' && document.title.includes('ЦМСка')"))break;await sleep(100);}
  await evaluate("document.fonts.ready.then(()=>true)");
  const swingAnim=await evaluate("document.querySelector('.hero-swing').getAnimations().length");
  assert.ok(swingAnim>0,"Swing animation unavailable");
  for(const width of widths){
    await cdp("Emulation.setDeviceMetricsOverride",{width,height:798,deviceScaleFactor:1,mobile:false});
    // Check the real extremum of the slow swing instead of relying on the current frame.
    await evaluate("(()=>{const anim=document.querySelector('.hero-swing').getAnimations()[0];if(anim){anim.pause();anim.currentTime="+(width%40===0?2250:6750)+";}})()");
    const bounds=await evaluate("(()=>{const a=document.querySelector('.mascot').getBoundingClientRect();const b=document.querySelector('.hero-speech').getBoundingClientRect();const c=document.querySelector('.hero-copy').getBoundingClientRect();const d=document.querySelector('.hero-art').getBoundingClientRect();return {imageTop:a.top,imageBottom:a.bottom,speechBottom:b.bottom,contentRight:c.right,contentBottom:c.bottom,artLeft:d.left,artTop:d.top,artRight:d.right,width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}})()");
    assert.ok(bounds.imageTop >= bounds.speechBottom+3,"Greeting overlaps mascot at "+width+" px: "+JSON.stringify(bounds));
    assert.ok(bounds.contentRight <= bounds.artLeft+1 || bounds.contentBottom <= bounds.artTop+1,"Hero copy overlaps art at "+width+" px");
    assert.ok(bounds.artRight <= bounds.width+1,"Art outside viewport at "+width+" px");
    assert.equal(bounds.width,bounds.scrollWidth,"Horizontal overflow at "+width+" px");
    const layout=await evaluate("(()=>({headings:[...document.querySelectorAll('.section h2,.final-card h2')].map(el=>parseFloat(getComputedStyle(el).fontSize)),sections:[...document.querySelectorAll('.section:not(.demo-section),.final-section')].map(el=>parseFloat(getComputedStyle(el).paddingTop)),demo:parseFloat(getComputedStyle(document.querySelector('.demo-section')).paddingTop)}))()");
    if(width<=768){
      assert.ok(layout.sections.every(n=>n>=104) && layout.demo>=64,"Mobile sections need more vertical breathing room at "+width+" px");
    }else{
      assert.ok(layout.headings.every(n=>n<=44),"Desktop section titles should remain compact at "+width+" px");
    }

    const endBounds=await evaluate("(()=>{const a=document.querySelector('.final-art img').getBoundingClientRect();const b=document.querySelector('.final-bubble').getBoundingClientRect();const c=document.querySelector('.final-card>div:first-child').getBoundingClientRect();const d=document.querySelector('.final-art').getBoundingClientRect();return {imageLeft:a.left,imageRight:a.right,imageTop:a.top,imageBottom:a.bottom,bubbleLeft:b.left,bubbleRight:b.right,bubbleTop:b.top,bubbleBottom:b.bottom,copyRight:c.right,copyBottom:c.bottom,artLeft:d.left,artTop:d.top,artRight:d.right}})()");
    if(width<=768){
      assert.ok(endBounds.imageLeft>=endBounds.bubbleRight+3,"Mobile reply must remain to the left at "+width+" px");
      assert.ok(Math.abs(endBounds.imageRight-endBounds.artRight)<=1,"Mobile mascot must align right at "+width+" px");
    }
    if(width>1100){
      const fingerY=endBounds.imageTop+.24*(endBounds.imageBottom-endBounds.imageTop);
      const bubbleY=(endBounds.bubbleTop+endBounds.bubbleBottom)/2;
      assert.ok(Math.abs(fingerY-bubbleY)<=8,"Desktop reply must align with pointing hand at "+width+" px: "+JSON.stringify(endBounds));
      assert.ok(endBounds.bubbleRight+3<=endBounds.imageLeft,"Desktop reply must remain left of the pointing character");
      assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('.final-bubble')).fontSize)>=17"),"Desktop reply should be larger");
    }
    assert.ok(endBounds.imageTop>=endBounds.bubbleBottom+3 || endBounds.imageLeft>=endBounds.bubbleRight+3 || endBounds.imageRight<=endBounds.bubbleLeft-3 || endBounds.imageBottom<=endBounds.bubbleTop-3,"Final speech overlaps the mascot at "+width+" px: "+JSON.stringify(endBounds));
    assert.ok(endBounds.copyRight<=endBounds.artLeft+1 || endBounds.copyBottom<=endBounds.artTop+1,"Final copy overlaps the artwork at "+width+" px");
    if(width===972 && process.env.SCREENSHOTS){
      await evaluate("window.scrollTo({top:0,behavior:'instant'})");
      const {data}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
      await writeFile(join(tmpdir(),"cmska-972.png"),Buffer.from(data,"base64"));
    }
  }
  console.log("Hero and final CTA sweep passed: "+widths.length+" widths (320–1920 CSS px).");
  await cdp("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await cdp("Page.navigate",{url:"file://"+root+"index.html"});
  for(let n=0;n<50;n++){if(await evaluate("document.readyState === 'complete' && !!document.querySelector('.motion-toggle')"))break;await sleep(100);}
  await evaluate("document.fonts.ready.then(()=>true)");
  assert.ok(await evaluate("getComputedStyle(document.querySelector('.hero-copy h1')).animationName==='cmska-hero-intro' && parseFloat(getComputedStyle(document.querySelector('.hero-copy .hero-lead')).animationDelay)>parseFloat(getComputedStyle(document.querySelector('.hero-copy h1')).animationDelay)"), "Hero intro needs a staggered animation without scrolling");
  await sleep(1450);
  assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('.hero-copy .hero-note')).opacity)>.99"),"Hero intro did not finish");
  await evaluate("document.documentElement.style.scrollBehavior='auto';window.scrollTo({top:210,behavior:'instant'})");
  await sleep(200);
  assert.ok(await evaluate("parseFloat(document.querySelector('.hero-swing').style.getPropertyValue('--parallax-y'))>0"),"Parallax did not respond to scrolling");
  const before=await evaluate("(()=>{const h=document.querySelector('.feature-heading h2');return{opacity:parseFloat(getComputedStyle(h).opacity),prepared:h.classList.contains('scroll-reveal'),visible:h.classList.contains('is-visible')}})()");
  assert.ok(before.prepared && !before.visible && before.opacity<.3,"Off-screen heading not prepared for a visible reveal");
  await evaluate("document.querySelector('.feature-heading h2').scrollIntoView({block:'center',behavior:'instant'})");
  await sleep(200);
  const during=await evaluate("(()=>{const h=document.querySelector('.feature-heading h2');return{opacity:parseFloat(getComputedStyle(h).opacity),animation:getComputedStyle(h).animationName,visible:h.classList.contains('is-visible')}})()");
  assert.ok(during.visible && during.animation==='cmska-float-in' && during.opacity>.12 && during.opacity<.99,"Individual heading did not visibly animate: "+JSON.stringify(during));
  await sleep(1000);
  assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('.feature-heading h2')).opacity)>.99"),"Heading reveal did not finish");
  await evaluate("document.querySelector('.how-heading').scrollIntoView({block:'start',behavior:'instant'})");
  await sleep(1150);
  assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('.how-art')).opacity)>.99"), "Typing mascot did not reveal");
  if(process.env.SCREENSHOTS){
    const {data}=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    await writeFile(join(tmpdir(),"cmska-how.png"),Buffer.from(data,"base64"));
  }
  await evaluate("document.querySelector('.motion-toggle').click()");
  await sleep(70);
  assert.ok(await evaluate("document.documentElement.classList.contains('motion-paused') && document.querySelector('.motion-toggle').getAttribute('aria-pressed')==='true'"),"Motion pause control failed");
  await evaluate("document.querySelector('.motion-toggle').click()");
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  let reducedState;
  for(let n=0;n<15;n++){
    reducedState=await evaluate("({matches:matchMedia('(prefers-reduced-motion: reduce)').matches, animation:getComputedStyle(document.querySelector('.hero-swing')).animationName,toggle:getComputedStyle(document.querySelector('.motion-toggle')).display})");
    if(reducedState.matches && reducedState.animation==='none' && reducedState.toggle==='none')break;
    await sleep(100);
  }
  assert.ok(reducedState.matches && reducedState.animation==='none' && reducedState.toggle==='none',"Reduced motion is not respected: "+JSON.stringify(reducedState));
  console.log("Motion checks passed: scroll reveal, parallax, pause and reduced-motion.");
  console.log("CMSka smoke tests passed.");
} finally {
  socket?.close();
  chrome.kill("SIGTERM");
  await sleep(350);
  await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
