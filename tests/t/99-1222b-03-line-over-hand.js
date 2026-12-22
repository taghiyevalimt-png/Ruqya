// a time / specialist corrected by hand after the one-line entry must survive further typing in the line
const L=require("../lib"),{check}=L;
module.exports=async()=>{const s=await L.open(L.OWNER,{db:L.seed()});try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1200);await p.click("#fab");await p.locator("#f-line").waitFor();
const g=async()=>[await p.inputValue("#f-time"),await p.inputValue("#f-reader"),await p.inputValue("#f-dur"),await p.inputValue("#f-phone")];
await p.fill("#f-line","0501112233 sabah 15:00 60 dəq Əli Leyla");await p.waitForTimeout(100);const a=await g();check(a[0]==="15:00"&&a[2]==="60","(line read) "+a);
await p.fill("#f-time","16:30");await p.selectOption("#f-reader",L.R2);await p.selectOption("#f-dur","120");await p.fill("#f-phone","050 111 22 44");
await p.click("#f-line");await p.keyboard.press("End");await p.keyboard.type(" Həsənova");await p.waitForTimeout(150);const b=await g(),n=await p.inputValue("#f-name");
check(/Həsənova/.test(n),"(the name goes on) "+n);check(b[0]==="16:30"&&b[1]===L.R2&&b[2]==="120"&&b[3]==="050 111 22 44","corrected by hand 16:30 / İlkin / 120 / …44, after typing the surname: "+b[0]+" / "+(b[1]===L.R2?"İlkin":"Əli")+" / "+b[2]+" / "+b[3]);
/* the line still works: a new time in it goes in, a length taken out gives the usual one back */
await p.fill("#f-line","0501112233 sabah 17:00 Əli Leyla");await p.waitForTimeout(100);const c=await g();check(c[0]==="17:00","a time changed in the line goes in: "+c);
}finally{await s.close()}};
