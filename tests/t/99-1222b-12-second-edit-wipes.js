// an edit of a booking failed (its typing is offered: «Geri aç»); another edit of the same booking, saved well, wipes it
const L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports=async()=>{const s=await L.open(L.OWNER,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
let cut=true;await s.context.route(SB+"/rest/v1/appts*",r=>r.request().method()==="PATCH"&&cut?r.fulfill({status:500,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:'{"code":"XX000","message":"busy"}'}):r.fallback());
const ed=async(sel,v)=>{await p.locator("#cal .ev").first().click();await p.waitForTimeout(400);await p.click('[data-act="edit-appt"]');await p.locator(sel).waitFor();await p.fill(sel,v);await p.click('#sheet [data-act="save-appt"]');await p.waitForTimeout(1500)};
await ed("#f-note","uzun vacib qeyd");check(await p.locator(".draftbox").count()===1,"(the failed edit is offered)");cut=false;
await ed("#f-phone","050 111 22 99");check(/99$/.test(s.db.appts[0].phone),"(second edit saved)");
check(await p.locator(".draftbox").count()===1,"the first, still unsaved note is still offered: "+await p.evaluate(()=>localStorage.getItem("ruqya.draft.v1")));
}finally{await s.close()}};
