// scrolling the booking window with the finger starting on a text field focuses the field (keyboard opens)
const L=require("../lib"),{check}=L;
module.exports=async()=>{const s=await L.open(L.OWNER,{db:L.seed(),touch:true,viewport:{width:360,height:560}});
try{const p=s.page;p.setDefaultTimeout(6000);await p.locator("#tabs:not([hidden])").waitFor({timeout:15000});await p.waitForTimeout(1500);await p.click("#fab");await p.locator("#f-note").waitFor();await p.waitForTimeout(1200);
const st0=await p.evaluate(()=>document.querySelector("#sheet").scrollTop);
const b=await p.locator("#f-name").boundingBox(),x=b.x+30,y=b.y+b.height/2;const c=await s.context.newCDPSession(p);
await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await c.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y-i*12}]});await p.waitForTimeout(16)}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await p.waitForTimeout(400);
const r=await p.evaluate(()=>[document.querySelector("#sheet").scrollTop,document.activeElement&&document.activeElement.id]);
check(r[0]>st0+20,"(the window scrolled: "+st0+" → "+r[0]+")");check(!/^f-/.test(r[1]),"a scroll does not put the cursor into the field it started on: focus on #"+r[1]+" after scrolling "+(r[0]-st0)+" px");
}finally{await s.close()}};
