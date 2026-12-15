// Optional browser QA only. No frontend dependency or remote browser needed.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const files = new Set(require("../publication_manifest.json").files);
const types = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml"};
const root = "/p-curve/";
const server = http.createServer((req,res)=>{
  const url = new URL(req.url, "http://localhost").pathname;
  const file = url.slice(root.length) + (url.endsWith("/")?"index.html":"");
  if(!url.startsWith(root) || !file.startsWith("curve/") || !files.has(file)){
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", (types[path.extname(file)] || "text/plain")+"; charset=utf-8");
  res.end(fs.readFileSync(file));
});
const errors=[];
async function test(browser, width, offline){
  const mobile = width<500;
  const page = await browser.newPage({viewport:{width,height:mobile?844:936},hasTouch:mobile,offline});
  page.setDefaultTimeout(4500);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400) errors.push(r.url());});
  page.on("requestfailed",req=>errors.push(req.url()));
  const visit = async id=>{
    await page.locator('nav [href="#'+id+'"]').click();
    await page.waitForSelector('nav .active[href="#'+id+'"]');
    await check();
  };
  const check = async()=>{
    const sizes = await page.evaluate(()=>[document.body.scrollWidth,document.querySelector("main").scrollWidth,
      document.querySelector("main").clientWidth]);
    assert(sizes[0]<=width && sizes[1]<=sizes[2]+1, width+": overflow "+sizes);
  };
  const click = id=>page.locator('[data-action="'+id+'"]:visible').first().click();
  const save = async(id,ext)=>{
    const waiting = page.waitForEvent("download");
    await click(id);
    const dl = await waiting;
    assert(dl.suggestedFilename().endsWith("."+ext));
    const raw = fs.readFileSync(await dl.path());
    assert(raw.length>50);
    return raw;
  };
  const capture = name=>page.screenshot({path:".public-audit/"+name+".png"});
  await page.goto(offline?pathToFileURL("curve/ide/index.html").href:
    "http://127.0.0.1:"+server.address().port+root+"curve/ide/");
  await page.waitForSelector("#plot circle");
  await check();
  assert(!await page.locator("html").evaluate(el=>el.classList.contains("light")));
  assert.equal(await page.locator("#dock [data-market=ust]").count(),14);
  assert.equal(await page.locator('#dock [data-market=ust][data-tenor="10"]').textContent(),"5.100%");
  assert.equal(await page.locator("#right .metric strong").textContent(),"5.100%");
  if(offline){await page.close();return;}
  if(mobile){
    await page.locator('#tools [data-action="left"]').tap();
    assert(await page.locator("#left").isVisible());
    await click("pick:jgb");
    assert(!await page.locator("#left").isVisible());
    await click("right");
    assert.equal(await page.locator("#market").inputValue(),"jgb");
    await page.keyboard.press("Escape");
  }else{
    await capture("workspace");
    await page.locator("#plot svg").hover();
    assert(await page.locator(".tip").isVisible());
    await page.locator("#plot svg").press("ArrowRight");
    assert.match(await page.locator(".tip").innerText(),/UST/);
    const rect = await page.locator("#split-left").boundingBox();
    await page.mouse.move(rect.x,200);
    await page.mouse.down();
    await page.mouse.move(rect.x+35,200);
    await page.mouse.up();
    assert((await page.locator("#left").boundingBox()).width>250);
    await page.mouse.move(rect.x+35,200);
    await page.mouse.down();
    await page.mouse.move(rect.x,200);
    await page.mouse.up();
    await click("full");
    assert(!await page.locator("#left").isVisible());
    await click("full");
    await click("visible:jgb");await click("visible:euro_area_aaa");
    assert.equal(await page.locator("#plot svg>circle").count(),14);
    await click("range:2");
    assert.equal(await page.locator("#plot svg>circle").count(),await page.locator("#dock tbody tr").count());
    await click("axis:Linear");
    await click("in");await click("out");await click("reset");
    await page.selectOption("#quickdate","1");
    assert.equal(await page.locator("#obs").inputValue(),"1");
    assert.match((await save("csv","csv")).toString(),/2026-11-13/);
    assert.equal(JSON.parse(await save("json","json")).id,"ust");
    assert.match((await save("svg","svg")).toString(),/US Treasury/);
    assert.equal((await save("png","png")).readUInt32BE(),0x89504e47);
    for(const i of [1,2,3,0]){await click("tab:"+i);assert(await page.locator("#dock .scroll").isVisible());}
    await click("fold");assert.equal(await page.locator("#dock table").count(),0);await click("fold");
  }
  await click("theme");
  await page.reload();
  assert(await page.locator("html.light").count());
  await visit("global");
  assert.equal(await page.locator("main tbody tr").count(),14);
  await visit("history");
  assert.equal(await page.locator(".heat tbody tr").count(),3);
  if(!mobile)await capture("history");
  await page.selectOption("#before","2");
  const values=await page.locator("main table:not(.heat) tbody tr").first().locator("td").allTextContents();
  assert(Math.abs((parseFloat(values[2])-parseFloat(values[1]))*100-parseFloat(values[3]))<0.051);
  await page.selectOption("#history-market","cgb");
  assert.equal(await page.locator("#plot").count(),0);
  await visit("analytics");
  await page.selectOption("#scenario","9");
  assert.equal(await page.locator("main tbody tr").count(),11);
  await visit("sources");
  assert.equal(await page.locator("main tbody tr").count(),14);
  await visit("playground");
  await page.frameLocator("iframe").locator("#chart").waitFor();
  await visit("research");
  await page.fill("#notes","Local <test>");
  await page.reload();
  assert.equal(await page.locator("#notes").inputValue(),"Local <test>");
  assert.match((await save("markdown","md")).toString(),/Local <test>/);
  await visit("workspace");
  await page.close();
}
(async()=>{
  const browser = await chromium.launch();
  try{
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    await test(browser,1440,true);
    for(const width of [1440,390,320])await test(browser,width,false);
    assert.deepEqual(errors,[]);
    console.log("PASS Chromium",browser.version(),"offline + Pages prefix, 1440/390/320");
  }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
