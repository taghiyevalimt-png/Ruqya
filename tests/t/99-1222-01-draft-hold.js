// a reserve («⏳ Rezerv») that did not reach the server comes back from «Geri aç» as an ordinary booking
const L=require("../lib"),{check}=L;
module.exports=async()=>{const d=L.bakuToday(7),dm=+d.slice(8,10)+"."+d.slice(5,7);const s=await L.open(L.AGENT,{db:L.seed()});
try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
s.ctl.offline=true;
await p.click("#fab");await p.locator("#f-line").waitFor();await p.fill("#f-line","Rezervli 050 999 01 02 "+dm+" 19:30 Əli");await p.check("#f-hold");await p.selectOption("#f-holdd","7");
await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500);s.ctl.offline=false;await p.waitForTimeout(300);
await p.click('.draftbox [data-act="draft-open"]');await p.waitForTimeout(500);
const st=await p.evaluate(()=>[document.querySelector("#f-hold").checked,document.querySelector("#f-holdd").value]);
await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500);
const r=s.db.appts.find(a=>a.name==="Rezervli");
check(r&&r.status==="hold"&&st[0]&&st[1]==="7","the reserve reopened from the draft stays a reserve: form "+JSON.stringify(st)+", server status "+(r&&r.status)+", hold_until "+(r&&r.hold_until));
}finally{await s.close()}};
