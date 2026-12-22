// «Yaz» on a slow line, then the phone puts the app in the background and kills it before the answer: the booking is nowhere
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.AGENT,{db:L.seed()});
try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
let hang=true;await s.context.route(SB+"/rest/v1/appts*",async r=>{if(r.request().method()==="POST"&&hang){const b=JSON.parse(r.request().postData());const x=Array.isArray(b)?b[0]:b;s.db.appts.push(Object.assign({created_by:L.AGENT,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),settled:false,confirmed:false,follow:0},x));return}return r.fallback()});
await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Leyla 050 999 01 02 "+dm+" 19:30 Əli");await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1200);
await p.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,get:()=>true});document.dispatchEvent(new Event("visibilitychange"));window.dispatchEvent(new Event("pagehide"))});await p.waitForTimeout(300);
const cdp=await s.context.newCDPSession(p);cdp.send("Page.crash").catch(()=>{});await new Promise(r=>setTimeout(r,800)); // the process is gone: no handler of the page runs
hang=false;const q=await s.context.newPage();await q.addInitScript(()=>sessionStorage.setItem("seeded","1"));await q.goto(s.base);await q.locator("#tabs:not([hidden])").waitFor({timeout:15000});await q.waitForTimeout(2500);
const ls=await q.evaluate(()=>localStorage.getItem("ruqya.draft.v1")),bx=await q.locator(".draftbox").count(),srv=s.db.appts.some(a=>a.name==="Leyla");
check(srv&&!bx&&!ls,"a booking whose save was cut off by the phone closing the app is kept: on the server "+srv+", draft notices "+bx+", stored draft "+ls);
}finally{await s.close()}};
