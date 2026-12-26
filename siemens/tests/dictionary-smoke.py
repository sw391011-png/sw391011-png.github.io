"""Run with Python Playwright while a local HTTP server serves repository root.
Set BROWSER to Chromium executable (otherwise Playwright installed browser).
No third-party calls; only same-origin HTML/JS/CSS are loaded."""
import os, sys
from playwright.sync_api import sync_playwright
BASE=os.environ.get("BASE","http://127.0.0.1:8768/siemens/")
tests=0
def ck(v,msg):
 global tests
 assert v,msg
 tests+=1
 print("PASS",msg)
def active(page):
 return page.locator(".view.is-on").get_attribute("id")
def search(page,q):
 page.locator("#global-search-input").fill(q)
 page.locator("#global-search-input").press("Enter")
 page.wait_for_timeout(240)
def nav(page,id):
 page.locator(f'.navbtn[data-view="{id}"]').click()
def back(page):
 page.locator("#dict-home-btn").click()
def modal_close(page):
 page.keyboard.press("Escape")
 ck(not page.locator("#dict-modal").evaluate("(d)=>d.open"),"ESC closes modal")
with sync_playwright() as p:
 args={"args":["--no-sandbox"]}
 if os.environ.get("BROWSER"):args["executable_path"]=os.environ["BROWSER"]
 b=p.chromium.launch(**args)
 for w in [320,1440]:
  c=b.new_context(viewport={"width":w,"height":900},service_workers="block", permissions=["clipboard-read","clipboard-write"])
  page=c.new_page()
  errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  console=[];page.on("console",lambda m:console.append(m.text) if m.type=="error" and "net::" not in m.text and "Failed to load resource" not in m.text else None)
  page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE.rsplit("/siemens/",1)[0]) else r.abort())
  page.goto(BASE,wait_until="domcontentloaded");page.wait_for_timeout(1250)
  ck(active(page)=="view-search",f"{w} default search hub (v3.4 IA)")
  ck(page.locator("#catChips .eqtile").count()==6,"6 equipment tiles")
  nav(page,"knowledge");ck(active(page)=="view-knowledge",f"{w} knowledge hub opens")
  ck(page.locator(".dict-home-card").count()==8,"8 home cards")
  counts=page.evaluate("SiemensSearch.index.reduce((a,x)=>(a[x.type]=(a[x.type]||0)+1,a),{})")
  ck(counts=={"model":28,"language":4,"instruction":30,"datatype":23,"communication":28,"diagnostic":14,"tia":11,"alarm":353},f"{w} index {counts}")
  ck(page.evaluate("SiemensSearch.scanAlarmSection()")==353,"delayed reindex old DB 353")
  ck(page.evaluate("SiemensSearch.index.length")==491,"reindex does not duplicate")
  for sec in ["models","languages","instructions","datatypes","communication","diagnostics","tia"]:
   page.locator(f'[data-section="{sec}-section"]').click()
   ck(page.locator(f"#{sec}-section").is_visible(),sec+" section visible")
   loc=page.locator(f"#{sec}-section [data-open]").first
   if not loc.is_visible():
    page.locator(f"#{sec}-section details summary").first.click()
   loc.click();ck(page.locator("#dict-modal").evaluate("(d)=>d.open"),sec+" modal opens")
   ck(page.locator("#dict-modal .dict-sources a").count()>0,sec+" source link")
   modal_close(page)
   back(page)
  search(page,"TON");ck(page.locator(".dict-search-result").count()==3,"TON/TONR/TP")
  page.locator(".dict-search-result").first.click();page.wait_for_timeout(150);ck(page.locator("#dict-modal").evaluate("(d)=>d.open"),"search item opens modal")
  cb=page.locator("#dict-modal [data-copy-code]").first;cb.click();ck(bool(page.evaluate("navigator.clipboard.readText()")),"example clipboard")
  modal_close(page)
  search(page,"S7-1200");ck(page.locator(".dict-search-result").count()>0,"CPU search")
  ck(page.locator("#search-results button").filter(has_text="개 더 보기").count()>0,"more available")
  more=page.locator("#search-results button").filter(has_text="개 더 보기").first; before=page.locator(".dict-search-result").count();more.click();ck(page.locator(".dict-search-result").count()>before,"more expands")
  search(page,"REAL");page.locator('[data-cat="datatype"].search-chip').click();ck(page.locator(".dict-search-result").filter(has_text="REAL").count()>0,"type filter")
  back(page);page.locator('[data-cat="tia"].search-chip').click();ck("TIA Portal" in page.locator("#search-results").inner_text(),"TIA chip")
  search(page,"<img src=x onerror=alert(1)>");ck(page.locator("#search-results img").count()==0,"query escaped")
  page.locator("#global-search-clear").click();ck(page.locator("#home-section").is_visible(),"clear goes home")
  for q in ["TON","REAL","CPU","LAD","FBD","SCL","STL","OB82","FC","FB","DB"]:search(page,q)
  ck(page.evaluate("JSON.parse(localStorage.siemens_recent_searches).length")==10,"recent cap 10")
  back(page);page.locator('[data-fontsize="large"]').click();ck(page.evaluate("getComputedStyle(document.documentElement).fontSize")=="20px","20px")
  page.locator('[data-fontsize="xlarge"]').click();ck(page.evaluate("getComputedStyle(document.documentElement).fontSize")=="24px","24px")
  ck(page.evaluate("document.documentElement.scrollWidth<=innerWidth"),"large text no page overflow")
  nxt={"dark":"light","light":"high-contrast","high-contrast":"dark"}
  t0=page.evaluate("document.documentElement.dataset.theme")
  page.locator('#btn-theme').click();ck(page.evaluate("document.documentElement.dataset.theme")==nxt[t0],"theme cycle 1 "+nxt[t0])
  page.locator('#btn-theme').click();ck(page.evaluate("document.documentElement.dataset.theme")==nxt[nxt[t0]],"theme cycle 2 "+nxt[nxt[t0]])
  page.locator('#btn-theme').click();ck(page.evaluate("document.documentElement.dataset.theme")==t0,"theme cycle 3 "+t0)
  g=0
  while page.evaluate("document.documentElement.dataset.theme")!="high-contrast" and g<3:
   page.locator('#btn-theme').click();g+=1
  ck(page.evaluate("document.documentElement.dataset.theme")=="high-contrast","high contrast")
  page.reload(wait_until="domcontentloaded");ck(page.evaluate("document.documentElement.dataset.theme")=="high-contrast","theme persists")
  ck(page.evaluate("document.documentElement.dataset.fontsize")=="xlarge","font persists")
  ck(page.evaluate("Object.keys(localStorage).filter(k=>['siemens_theme','siemens_fontsize','siemens_recent_searches'].includes(k)).length")==3,"three storage keys")
  ck(page.evaluate("[...Object.entries(localStorage)].reduce((s,[k,v])=>s+(k.length+v.length)*2,0)<5*1024*1024"),"storage below 5 MiB")
  nav(page,"knowledge");page.wait_for_timeout(150)
  page.locator('[data-fontsize="normal"]').click();page.locator('#btn-theme').click()
  search(page,"F30001");page.locator('[data-cat="alarm"].search-chip').click();ck(page.locator(".dict-search-result").count()>0,"unified alarm search")
  page.locator(".dict-search-result").first.click();page.wait_for_timeout(500);ck(active(page)=="view-search" and page.locator("#detail").get_attribute("aria-hidden")=="false","original alarm modal via unified search")
  page.locator("#detailClose").click()
  page.locator("#q").fill("F30001");page.wait_for_timeout(200);ck(page.locator("#grid .row").count()>0,"old F-code")
  page.locator("#q").fill("80A1");page.wait_for_timeout(200);ck(page.locator("#grid .row").count()>0,"old STATUS")
  page.locator("#q").fill("16#8001");page.wait_for_timeout(200);ck(page.locator("#grid .row").count()>0,"old ErrorID")
  page.locator("#qClear").click();page.wait_for_timeout(250)
  page.locator("#mlfbBox summary").click();page.locator("#mlfbIn").fill("6SL3210-1PE21-1UL0");page.locator("#mlfbBtn").click();ck("G120" in page.locator("#mlfbOut").inner_text(),"old MLFB recognition")
  page.locator("#resetFilters").click();page.wait_for_timeout(200)
  nav(page,"diag");ck(active(page)=="view-diag","diag hub")
  page.locator("#view-diag [data-goto=\"led\"]").click();page.wait_for_timeout(250);ck(page.locator("#ledPanel [data-led-id]").count()>0,"old LED diagnosis")
  page.locator("#ledPanel [data-led-id]").first.click();ck(page.locator("#ledResult").is_visible(),"LED result displays")
  page.locator("#view-led .backbtn").click()
  page.locator("#view-diag [data-goto=\"triage\"]").click();ck(active(page)=="view-triage","legacy triage")
  nav(page,"tools");ck(active(page)=="view-tools","tools hub")
  for name in ["zsw","calc","drive","hmi","hw","dict","log","save"]:
   page.locator(f'#view-tools [data-goto="{name}"]').click();page.wait_for_timeout(200);ck(active(page)=="view-"+name,"legacy "+name)
   page.locator(f'#view-{name} .backbtn').click();page.wait_for_timeout(120)
  page.locator(".brand").click();ck(active(page)=="view-search","brand restores search hub")
  ck(page.evaluate("document.documentElement.scrollWidth<=innerWidth"),f"{w} page no horizontal overflow")
  ck(not errors,f"zero JS exceptions {errors}")
  ck(not console,f"zero app console errors {console}")
  page.screenshot(path=f"/tmp/siemens-final-{w}.png")
  c.close()
 b.close()
 print("TOTAL",tests)
