// two admins give editing rights to two different employees; the second phone has not heard of the first change yet
const L=require("../lib"),{check}=L;
module.exports=async()=>{const db=L.seed(),A2="33333333-3333-4333-8333-333333333333";db.staff.push({id:A2,name:"Nərmin",role:"agent",want:null,created_at:"2026-11-01T00:00:00Z",hide_stats:false});db.app_settings=[{id:"edit_grants",value:{g:{}},updated_at:"2026-12-01T00:00:00Z"}];
const s=await L.open(L.OWNER,{db});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);
await p.click('#tabs [data-tab="readers"]');await p.click('[data-act="set-sec"][data-id="staff"]').catch(()=>{});
db.app_settings[0].value={g:{[A2]:[L.AGENT]}}; // the other admin, a moment ago
await p.click('[data-act="grants"]');await p.click('[data-act="grant-ed"][data-id="'+L.AGENT+'"]'); await p.waitForTimeout(500);await p.locator('#sheet input[data-k="'+A2+'"]').check();await p.click('[data-act="grant-save"]');await p.waitForTimeout(1200);
const g=db.app_settings.find(x=>x.id==="edit_grants").value.g;check(g[L.AGENT]&&g[A2],"both employees keep the rights given: "+JSON.stringify(g));
}finally{await s.close()}};
