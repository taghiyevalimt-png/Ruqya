// a delete kept from a signed-out admin is sent by the next person who signs in on this phone
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed();db.appts[0].created_by=L.OWNER;const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await p.click("#cal .ev");await p.waitForTimeout(500);await p.click('[data-act="del-appt"]');await p.waitForTimeout(800);await p.click('[data-act="del-appt"]');await p.waitForTimeout(500);
await p.evaluate(k=>{localStorage.removeItem(k);window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:null}))},L.tokenKey);await p.waitForTimeout(5500);
const as=async id=>{s.ctl.uid=id;await p.evaluate(([k,v])=>localStorage.setItem(k,v),[L.tokenKey,JSON.stringify(L.session(id))]);await p.reload();await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(2500)};
await as(L.AGENT);const ev=await p.locator("#cal .ev").count(),dels=s.ctl.log.filter(x=>/^DELETE .*appts/.test(x)).length,msg=(await p.textContent("body")).match(/yalnız[^.]{0,60}(silə|silir)[^.]*/i);
check(dels===0&&ev===1,"the agent sees the booking and sends nothing for the other person: DELETE requests "+dels+", bookings on his screen "+ev+(msg?", message «"+msg[0]+"»":""));
await as(L.OWNER);check(db.appts.length===0,"the admin's delete goes when he signs in again: left "+db.appts.length);
}finally{await s.close()}};
