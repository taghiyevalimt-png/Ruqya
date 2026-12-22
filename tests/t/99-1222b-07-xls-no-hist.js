// Excel opened from «Bugün» (the patients' history was not asked for yet) or while the history fails: no «Yeni pasiyent» rows, not a word
const zlib=require("zlib"),fs=require("fs"),L=require("../lib"),{check}=L;const SB="https://ldkhdeehrrajvgrtieal.supabase.co";
function text(buf){let i=0,o="";while(buf.readUInt32LE(i)===0x04034b50){const m=buf.readUInt16LE(i+8),c=buf.readUInt32LE(i+18),n=buf.readUInt16LE(i+26),x=buf.readUInt16LE(i+28),d=buf.slice(i+30+n+x,i+30+n+x+c);o+=(m===8?zlib.inflateRawSync(d):d).toString("utf8");i+=30+n+x+c}return o}
module.exports=async()=>{for(const mode of ["today","fail"]){const s=await L.open(L.OWNER,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(40000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);
if(mode==="fail")await s.context.route(SB+"/rest/v1/rpc/ruqya_hist*",r=>r.fulfill({status:503,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:'{"code":"XX000","message":"busy"}'}));
else{await p.evaluate(()=>localStorage.setItem("ruqya.stsec","today"));await p.reload();await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200)}
await p.click('#tabs [data-tab="stats"]');await p.waitForTimeout(600);await p.click('[data-act="xls"]');await p.locator("a[download]").waitFor();
const [dl]=await Promise.all([p.waitForEvent("download"),p.click("a[download]")]);const t=text(fs.readFileSync(await dl.path()));
if(mode==="today")check(/Yeni pasiyent/.test(t)&&!/sayılmayıb/.test(t),"opened from «Bugün»: the file has the «Yeni pasiyent» rows");
else check(/Yeni pasiyent/.test(t)&&/sayılmayıb/.test(t),"history not loaded: the file says that new / returning patients are not counted");
}finally{await s.close()}}};
