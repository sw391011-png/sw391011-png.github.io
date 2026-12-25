/* Isolated browser harness: no external APIs, publishing or analytics. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const vm = require("node:vm");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "growth-card.js"), "utf8");
const date = "2026-12-25T08:15:04+09:00";
const payload = {
  updatedAt: "2026-12-25T08:43:47+09:00",
  rows: [
    { mall: "daiso", label: "다이소", tabLabel: "일간", rank: 1, id: "123", name: "수납 정리용품 <img onerror=evil()> 아주 긴 상품 이름으로 줄바꿈·말줄임이 필요한 경우", price: 3000, updatedAt: date },
    { mall: "oliveyoung", label: "올리브영", tabLabel: "판매랭킹", rank: 1, id: "456", name: "메이크업 퍼프 3개입", price: 14000, updatedAt: date },
    { mall: "musinsa", label: "무신사", tabLabel: "실시간", rank: 1, id: "789", name: "아우터 상품", price: 89900, updatedAt: date }
  ]
};
const ctx = { window: {}, URL, Intl };
vm.runInNewContext(source, ctx);
const api = ctx.window.RKGrowthCard;
assert.equal(api.dateKST("2026-12-24T16:00:00Z"), "2026-12-25");
assert.equal(api.dateKST("2026-02-30"), "");
assert.equal(api.dateKST("not-a-date"), "");
assert.equal(api.dateKST("2026-12-25"), "2026-12-25");
assert.equal(api.shareURL("copy_link"), "https://sw391011-png.github.io/rankingking/?utm_source=rankingking_share&utm_medium=referral&utm_campaign=ranking_card&utm_content=copy_link");
assert.equal(api.cardRows(payload).length, 3);
assert.equal(api.cardRows({rows:[{...payload.rows[0], rank:2}]}).length, 0);
assert.equal(api.cardRows({rows:[{...payload.rows[0], updatedAt:"unknown"}]}).length, 0);
assert.equal(api.cardRows({rows:[payload.rows[0],payload.rows[0]]}).length, 1);
assert.equal(api.cardRows({rows:[{...payload.rows[0], price:0}]} )[0].priceText, "판매가 미확인");
assert.equal(api.cardRows({rows:[{...payload.rows[0], originalPrice:"$3"}]} )[0].priceText, "약 3,000원");

const html = `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel=stylesheet href="/growth-card.css"><body style="margin:0;font-family:system-ui,sans-serif"><div id="app"></div>
<script src="/growth-card.js"></script><script>
window.testPayload = ${JSON.stringify(payload).replace(/</g, "\\u003c")};
window.testMode = "ready";
window.RKGrowthData = {getCardRows: async()=>{if(window.testMode==="error")throw Error("test");return window.testMode==="empty"?{rows:[]}:window.testPayload;}};
window.events=[];window.rkTrack=(name,p)=>window.events.push({name,...p});
window.copied = null;window.shared=null;
Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async s=>{if(window.testMode==="copyfail")throw Error("blocked");window.copied=s;}}});
Object.defineProperty(navigator,"share",{configurable:true,value:async p=>{if(window.testMode==="cancelshare")throw new DOMException("cancel","AbortError");window.shared={url:p.url,type:p.files[0].type};}});
Object.defineProperty(navigator,"canShare",{configurable:true,value:p=>window.testMode!=="fallback"&&window.testMode!=="copyfail"&&p.files.length===1});
document.execCommand=()=>false;
RKGrowthCard.mount(document.getElementById("app"));RKGrowthCard.mount(document.getElementById("app"));
</script></body></html>`;
(async () => {
  const server = http.createServer((req,res) => {
    if (req.url.startsWith("/growth-card.js")) res.setHeader("Content-Type","application/javascript").end(source);
    else if (req.url.startsWith("/growth-card.css")) res.setHeader("Content-Type","text/css").end(fs.readFileSync(path.join(root,"growth-card.css")));
    else res.setHeader("Content-Type","text/html; charset=utf-8").end(html);
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
    const page=await browser.newPage({viewport:{width:320,height:900},acceptDownloads:true});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/?private=do-not-share#personal`);
    assert.equal(await page.locator(".rkgc-panel .rkgc-title").count(),1);
    assert.equal(await page.getByRole("button",{name:"PNG 저장",exact:true}).isDisabled(),true);
    await page.evaluate(()=>window.testMode="empty");
    await page.getByRole("button",{name:"카드 만들기"}).click();
    await page.getByRole("status").getByText("확인 가능한", {exact:false}).waitFor();
    assert.equal(await page.locator("figure").isHidden(),true);
    await page.evaluate(()=>window.testMode="error");
    await page.getByRole("button",{name:"카드 만들기"}).click();
    await page.getByRole("status").getByText("카드를 만들지 못했어요", {exact:false}).waitFor();
    await page.evaluate(()=>window.testMode="ready");
    await page.getByRole("button",{name:"카드 만들기"}).click();
    await page.locator("figure").waitFor({state:"visible"});
    assert.match(await page.locator("canvas").getAttribute("aria-label"), /다이소 일간 1위/);
    assert.equal(await page.locator("img").count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const png=await page.locator("canvas").evaluate(c=>({width:c.width,height:c.height,data:c.toDataURL("image/png")}));
    assert.equal(png.width,1080);assert.equal(png.height,1350);assert.match(png.data,/^data:image\/png;base64,iVBORw0KGgo/);
    if(process.env.CARD_PREVIEW) fs.writeFileSync(process.env.CARD_PREVIEW,Buffer.from(png.data.split(",")[1],"base64"));
    const dl=page.waitForEvent("download");
    await page.getByRole("button",{name:"PNG 저장",exact:true}).click();
    const saved=await dl;assert.match(saved.suggestedFilename(),/랭킹킹-몰별-1위-2026-12-25\.png/);
    await page.getByRole("button",{name:"카드 공유"}).click();
    const shared=await page.evaluate(()=>window.shared);
    assert.equal(shared.type,"image/png");assert.match(shared.url,/utm_content=card_share/);assert.ok(!shared.url.includes("private"));
    await page.evaluate(()=>{window.testMode="cancelshare";window.shared=null;});
    await page.getByRole("button",{name:"카드 공유"}).click();
    assert.match(await page.getByRole("status").innerText(),/취소/);
    assert.equal(await page.evaluate(()=>window.shared),null);
    await page.evaluate(()=>window.testMode="fallback");
    const fb=page.waitForEvent("download");await page.getByRole("button",{name:"카드 공유"}).click();await fb;
    assert.match(await page.evaluate(()=>window.copied),/utm_content=card_share/);
    await page.getByRole("button",{name:"링크 복사"}).click();
    assert.match(await page.evaluate(()=>window.copied),/utm_content=copy_link/);
    await page.evaluate(()=>window.testMode="copyfail");
    await page.getByRole("button",{name:"링크 복사"}).click();
    await page.getByRole("textbox",{name:"공유 링크 직접 복사"}).waitFor();
    assert.match(await page.getByRole("textbox",{name:"공유 링크 직접 복사"}).inputValue(),/utm_content=copy_link/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.setViewportSize({width:1440,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log("PASS: rank/date/price guards, clean URL, no data, error retry, PNG dimensions/download, safe text, native share/cancel, save/link fallback, blocked copy, 320/1440 widths and no page errors");
  } finally { if(browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
