#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""quickjs + 최소 DOM 스텁으로 app.js/worldcup.js 초기화·룰렛·투표·월드컵 흐름을 검사."""
import os, json, quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
menus = open(os.path.join(ROOT, 'menus.js'), encoding='utf-8').read()
app = open(os.path.join(ROOT, 'app.js'), encoding='utf-8').read()
wc = open(os.path.join(ROOT, 'worldcup.js'), encoding='utf-8').read()

HARNESS = r'''
var __els = {};
function El(id){
  this.id = id; this.innerHTML=''; this.textContent=''; this.hidden=false; this.value=''; this.disabled=false;
  this.style={}; this.children=[]; this._h={}; this.title=''; this.href=''; this.width=0; this.height=0;
  var self=this;
  this.classList={add:function(){},remove:function(){},toggle:function(){},contains:function(){return false}};
  this.addEventListener=function(t,f){self._h[t]=f;};
  this.setAttribute=function(){}; this.removeAttribute=function(){};
  this.appendChild=function(){}; this.querySelectorAll=function(){return [];};
  this.closest=function(){return null;}; this.focus=function(){};
  this.getBoundingClientRect=function(){return {width:360};};
  this.scrollIntoView=function(){};
  this.offsetWidth=100;
  this.parentNode = null;
}
function getEl(id){
  if(!__els[id]){
    __els[id]=new El(id);
    if(id==='wheel'){
      __els[id].getContext=function(){
        var noop=function(){};
        return {clearRect:noop,beginPath:noop,arc:noop,fill:noop,stroke:noop,moveTo:noop,closePath:noop,
          fillText:noop,save:noop,restore:noop,translate:noop,rotate:noop,setTransform:noop,
          createLinearGradient:function(){return {addColorStop:noop}}};
      };
      __els[id].parentNode=new El('stage');
    }
  }
  return __els[id];
}
var document = {
  readyState:'complete',
  getElementById:getEl,
  querySelectorAll:function(){return [];},
  addEventListener:function(){},
  createElement:function(){return new El('x');},
  body:{appendChild:function(){},removeChild:function(){}},
  fonts:{ready:{then:function(){}}}
};
var __clock=1000;
var __raf=[];
function requestAnimationFrame(fn){__raf.push(fn);}
function flushRaf(steps){
  steps=steps||200;
  for(var i=0;i<steps && __raf.length;i++){
    var q=__raf; __raf=[];
    __clock+=220;
    for(var j=0;j<q.length;j++) q[j](__clock);
  }
}
var performance={now:function(){return __clock;}};
var localStorage={_d:{},getItem:function(k){return this._d[k]===undefined?null:this._d[k];},setItem:function(k,v){this._d[k]=String(v);},removeItem:function(k){delete this._d[k];}};
var navigator={};
var location={search:'',pathname:'/lunch/',origin:'http://localhost',href:'http://localhost/lunch/'};
var history={replaceState:function(){}};
var window=this;
window.addEventListener=function(){};
window.matchMedia=function(){return {matches:false};};
window.devicePixelRatio=2;
window.document=document;
window.localStorage=localStorage;
window.navigator=navigator;
window.location=location;
window.history=history;
window.performance=performance;
window.requestAnimationFrame=requestAnimationFrame;
window.setTimeout=function(fn){return 0;};
window.clearTimeout=function(){};
window.navigator=navigator;
var URLSearchParams = function(qs){
  this.map={};
  var s=String(qs||'').replace(/^\?/,'');
  if(s){s.split('&').forEach(function(p){var b=p.split('=');this.map[decodeURIComponent(b[0])]=decodeURIComponent(b.slice(1).join('=')||'');},this);}
};
URLSearchParams.prototype.get=function(k){return this.map.hasOwnProperty(k)?this.map[k]:null;};
window.URLSearchParams=URLSearchParams;
'''

TAIL = r'''
var out = {
  daily: getEl('dailyGrid').innerHTML.length,
  voteRows: (getEl('voteList').innerHTML.match(/vote-row/g)||[]).length,
  poolText: getEl('poolText').innerHTML,
  wheelCount: getEl('wheelCount').textContent,
  itemsUrl: getEl('itemsUrl').textContent,
  menuIndex: getEl('menuIndex').innerHTML.length
};
'''

WC_HARNESS = HARNESS + TAIL
APP_TEST = r'''
var out = {
  daily: getEl('dailyGrid').innerHTML.length,
  voteRows: (getEl('voteList').innerHTML.match(/vote-row/g)||[]).length,
  poolText: getEl('poolText').innerHTML,
  wheelCount: getEl('wheelCount').textContent,
  itemsUrl: getEl('itemsUrl').textContent,
  menuIndex: getEl('menuIndex').innerHTML.length
};
// 룰렛 돌리기
getEl('spinBtn2')._h.click();
flushRaf(200);
out.result = getEl('resultName').textContent;
out.share = getEl('shareMsg').textContent;
out.map = getEl('mapLink').href;
out.recent = getEl('recentList').innerHTML.length;
// 투표 +1
getEl('voteList')._h.click({target:{closest:function(){return {getAttribute:function(){return out.result;}};}}});
flushRaf(20);
out.voteBadge = getEl('voteBadge').textContent;
out.voteUrl = getEl('itemsUrl').textContent;
// 일일 추천 → 룰렛 세팅
out.dailyCards = (getEl('dailyGrid').innerHTML.match(/daily-card/g)||[]).length;
out.autoPreset = getEl('chips-preset').innerHTML.length>0;
out.balanceHidden = getEl('balanceBanner').hidden;
JSON.stringify(out);
'''

WC_TEST = r'''
getEl('startBtn')._h.click();
var rounds=[];
for(var i=0;i<40;i++){
  if(!getEl('wcMatch').innerHTML) break;
  rounds.push(getEl('wcRound').textContent);
  var m = getEl('wcMatch').innerHTML.match(/data-pick="([^"]+)"/);
  if(!m) break;
  getEl('wcMatch')._h.click({target:{closest:function(){return {getAttribute:function(){return m[1].replace(/&amp;/g,'&');}};}}});
}
JSON.stringify({rounds:rounds.slice(0,6), champ:getEl('wcChamp').innerHTML.length, resultShown:!getEl('resultCard').hidden, share:getEl('wcShareText').textContent});
'''

def run(name, pre, code):
    ctx = quickjs.Context()
    try:
        ctx.eval(pre)
        ctx.eval(menus)
        ctx.eval(code if name != 'app' else app + APP_TEST)
        if name == 'app':
            return json.loads(ctx.eval('JSON.stringify(out)'))
        return json.loads(ctx.eval(WC_TEST))
    except Exception as e:
        print(name, 'ERROR:', e)
        return None


print('app:', json.dumps(run('app', WC_HARNESS, ''), ensure_ascii=False, indent=1))
# worldcup 는 별도 컨텍스트
ctx = quickjs.Context()
try:
    ctx.eval(WC_HARNESS)
    ctx.eval(menus)
    ctx.eval(wc)
    print('worldcup:', json.dumps(json.loads(ctx.eval(WC_TEST)), ensure_ascii=False, indent=1))
except Exception as e:
    print('worldcup ERROR:', e)

# ── 추가 시나리오: 투표 링크 · 상황 필터 · 식단 균형 ──
def scenario(seed_js, code_js, label):
    ctx = quickjs.Context()
    try:
        ctx.eval(HARNESS)
        for js in seed_js:
            ctx.eval(js)
        ctx.eval(menus)
        ctx.eval(app)
        print(label + ':', json.dumps(json.loads(ctx.eval(code_js)), ensure_ascii=False, indent=1))
    except Exception as e:
        print(label, 'ERROR:', e)

SC_CHECK = r'''
JSON.stringify({
  items: (getEl('candList').innerHTML.match(/cand-item/g)||[]).length,
  votes: (getEl('voteList').innerHTML.match(/vote-row/g)||[]).length,
  badge: getEl('voteBadge').textContent,
  hint: getEl('voteHint').innerHTML,
  pool: getEl('poolText').innerHTML,
  wheels: getEl('wheelCount').textContent,
  presetOn: getEl('chips-preset').innerHTML.indexOf('preset on') !== -1
});
'''

scenario(["location.search='?items=%EA%B9%80%EC%B9%98%EC%B0%8C%EA%B0%9C,%EC%A0%9C%EC%9C%A1%EB%B3%B6%EC%9D%8C&v=%EA%B9%80%EC%B9%98%EC%B0%8C%EA%B0%9C:3,%EC%A0%9C%EC%9C%A1%EB%B3%B6%EC%9D%8C:2'"],
         SC_CHECK, 'vote-link')

scenario(["location.search='?sit=%ED%95%B4%EC%9E%A5'"],
         r'''JSON.stringify({items:(getEl('candList').innerHTML.match(/cand-item/g)||[]).length,pool:getEl('poolText').innerHTML,preset:getEl('chips-preset').innerHTML.indexOf('preset on')!==-1});''',
         'sit-filter')

RECENT = [{"n":"김치찌개","t":0},{"n":"순대국","t":0},{"n":"돼지국밥","t":0}]
scenario(["localStorage.setItem('lunch_recent_v1', %s)" % json.dumps(json.dumps(RECENT)),
          "var d=Date.now(); var r=JSON.parse(localStorage.getItem('lunch_recent_v1')); r[0].t=d-3*86400000; r[1].t=d-2*86400000; r[2].t=d-86400000; localStorage.setItem('lunch_recent_v1', JSON.stringify(r));"],
         r'''JSON.stringify({hidden:getEl('balanceBanner').hidden, text:getEl('balanceText').textContent, sub:getEl('balanceSub').textContent, btn:!getEl('balanceBtn').hidden});''',
         'balance')
