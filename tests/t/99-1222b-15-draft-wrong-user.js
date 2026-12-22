// a booking on its way when its writer signs out; the next person signs in, then the save fails: whose draft is it?
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.OWNER,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(8000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
let rel;const gate=new Promise(r=>rel=r);await s.context.route(SB+"/rest/v1/appts*",async r=>{if(r.request().method()==="POST"){await gate;return r.abort("connectionreset")}return r.fallback()});
await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Leyla 050 999 01 02 "+dm+" 19:30 Əli");await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(800);
await p.evaluate(k=>{localStorage.removeItem(k);window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:null}))},L.tokenKey);await p.waitForTimeout(800);
await p.fill('input[type="email"]',"agent@ruqya.az");await p.fill('input[type="password"]',"x12345678");await p.click('[data-act="login"]');await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1000);
rel();await p.waitForTimeout(2000);const l=await p.evaluate(()=>JSON.parse(localStorage.getItem("ruqya.draft.v1")||"[]").map(x=>[x.u,x.w?"on its way":"offered",x.v.name]));
check(l.length===1&&l[0][0]===L.OWNER&&l[0][1]==="offered","the draft belongs to its writer only: "+JSON.stringify(l.map(x=>[x[0]===L.OWNER?"writer":"NEXT PERSON",x[1],x[2]])));
}finally{await s.close()}};
