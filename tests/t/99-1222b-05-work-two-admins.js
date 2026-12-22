// two admins set the hours of two different specialists; the second phone has not heard of the first change yet
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed();db.app_settings=[{id:"work",value:{r:{}},updated_at:"2026-12-01T00:00:00Z"}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);
await p.click('#tabs [data-tab="readers"]');await p.click('[data-act="set-sec"][data-id="spec"]').catch(()=>{});
db.app_settings[0].value={r:{[L.R1]:{1:["09:00","15:00"]}}}; // the other admin, a moment ago
await p.click('[data-act="work"][data-id="'+L.R2+'"]');await p.click('[data-act="work-save"]');await p.waitForTimeout(1200);
const r=db.app_settings.find(x=>x.id==="work").value.r;check(r[L.R2]&&r[L.R1],"both specialists keep their hours: Əli "+JSON.stringify(r[L.R1])+", İlkin "+(r[L.R2]?"saved":"missing"));
}finally{await s.close()}};
