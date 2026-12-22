// «Tamamilə sil», signed out within the 5 s of «Geri al» (another tab / the sign-in ran out): the delete is forgotten
const L=require("../lib"),{check}=L;
module.exports=async()=>{const s=await L.open(L.OWNER,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
await p.click("#cal .ev");await p.waitForTimeout(500);await p.click('[data-act="del-appt"]');await p.waitForTimeout(800);await p.click('[data-act="del-appt"]');await p.waitForTimeout(500);
const w=await p.evaluate(()=>localStorage.getItem("ruqya.pdel"));check(w&&s.db.appts.length===1,"(waiting delete "+w+")");
await p.evaluate(k=>{const v=localStorage.getItem(k);localStorage.removeItem(k);window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:null}));window.__v=v},L.tokenKey);await p.waitForTimeout(5500);
const w2=await p.evaluate(()=>localStorage.getItem("ruqya.pdel"));
await p.evaluate(k=>localStorage.setItem(k,window.__v),L.tokenKey);await p.reload();await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(2500);
check(s.db.appts.length===0,"the delete goes to the server after the next sign-in: waiting list after sign-out "+w2+", bookings on the server "+s.db.appts.length);
}finally{await s.close()}};
