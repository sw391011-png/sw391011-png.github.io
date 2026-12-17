/* 카드마다 붙은 신선도 표시(<time class="rk-fresh">)를 보는 날짜에 맞춰 바꿉니다.
   정적 HTML에는 '12월 17일 8:06 기준'처럼 날짜가 들어 있고, 오늘이나 어제 수집분이면
   '오늘 아침 8:06 기준' · '어제 아침 8:06 기준'으로 읽기 쉽게 바꿉니다(한국 시간 기준). */
(function () {
  function kstDay(t) {
    var d = new Date(t + 9 * 3600000);
    return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  }
  function part(h) {
    if (h < 6) return "새벽";
    if (h < 12) return "아침";
    if (h < 18) return "오후";
    return "저녁";
  }
  function run() {
    var nodes = document.querySelectorAll("time.rk-fresh[datetime]");
    if (!nodes.length) return;
    var now = Date.now(), today = kstDay(now), yday = kstDay(now - 86400000);
    for (var i = 0; i < nodes.length; i++) {
      var t = Date.parse(nodes[i].getAttribute("datetime"));
      if (!isFinite(t)) continue;
      var day = kstDay(t);
      var k = new Date(t + 9 * 3600000);
      var h = k.getUTCHours(), m = k.getUTCMinutes();
      var clock = (h > 12 ? h - 12 : h) + ":" + (m < 10 ? "0" : "") + m;
      if (day === today) nodes[i].textContent = "오늘 " + part(h) + " " + clock + " 기준";
      else if (day === yday) nodes[i].textContent = "어제 " + part(h) + " " + clock + " 기준";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  window.RKFresh = run;
})();
