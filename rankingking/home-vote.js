/* RankingKing home poll. Uses the existing comments login, never a second account. */
(() => {
  "use strict";
  function start() {
    const root = document.getElementById("homeVote");
    const auth = window.RKAuth;
    // 기능 플래그가 켜진 빌드에서만 RPC를 호출한다(미설치 Supabase 함수 404 방지).
    if (!root || root.dataset.enabled !== "1" || !auth) return;
    const date = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit"});
    const args = {p_day:root.dataset.day, p_product:root.dataset.product};
    if (date.format() !== args.p_day) return;
    const find = s => root.querySelector(s);
    const choice = [...root.querySelectorAll("[data-vote]")];
    const form = find("form"), input = find("textarea"), remove = find("[data-remove]");
    const status = find("[role='status']"), count = find("[data-count]"), notes = find("ul");
    let busy = false, epoch = 0;
    function render(data) {
      const yes = Number(data.yes), no = Number(data.no);
      count.hidden = !(yes + no > 0);
      count.textContent = count.hidden ? "" : `살래요 ${yes}표 · 안 살래요 ${no}표`;
      choice.forEach(b => b.setAttribute("aria-pressed", String(data.mine === (b.dataset.vote === "yes"))));
      form.hidden = typeof data.mine !== "boolean" || !auth.session();
      remove.hidden = !data.hasNote;
      find("[data-note-label]").textContent = data.hasNote ? "한 줄 이유 다시 쓰기 (선택)" : "한 줄 이유 남기기 (선택)";
      notes.replaceChildren();
      (Array.isArray(data.notes) ? data.notes : []).forEach(text => {
        if (typeof text !== "string") return;
        const li = document.createElement("li");
        li.textContent = text;
        notes.append(li);
      });
      notes.hidden = !notes.children.length;
      root.hidden = false;
    }
    async function refresh() {
      const seq = ++epoch;
      try {
        const {data,error} = await auth.sb.rpc("rk_home_vote_state",args);
        if (seq === epoch && !error && data) render(data);
      } catch {}
    }
    async function submit(action, value, reason) {
      if (busy) return;
      if (!auth.session()) { auth.open("login"); return; }
      if (date.format() !== args.p_day) {
        status.textContent = "날짜가 바뀌었어요. 페이지를 새로고침해 주세요."; return;
      }
      busy = true;
      const seq = ++epoch;
      const controls = [...choice, ...form.querySelectorAll("button"), input];
      controls.forEach(el => { el.disabled = true; });
      try {
        const {data,error} = await auth.sb.rpc("rk_home_vote_submit",{
          ...args, p_choice:value, p_action:action, p_note:reason
        });
        if (seq !== epoch) return;
        if (error || !data) {
          status.textContent = error?.code === "22023" && action === "note"
            ? "링크와 연락처를 빼고 80자 안으로 적어 주세요."
            : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
          return;
        }
        render(data);
        status.textContent = action === "vote" ? "투표했어요."
          : action === "note" ? "의견을 받았어요. 운영자 확인 후 익명으로 보여요." : "한 줄 의견을 지웠어요.";
        if (action !== "vote") input.value = "";
      } catch {
        if (seq === epoch) status.textContent = "연결이 끊겼어요. 잠시 후 다시 시도해 주세요.";
      } finally {
        busy = false;
        controls.forEach(el => { el.disabled = false; });
      }
    }
    choice.forEach(b => b.addEventListener("click", () => submit("vote",b.dataset.vote === "yes",null)));
    form.addEventListener("submit", event => {
      event.preventDefault();
      const reason = input.value.trim();
      if (reason) submit("note",null,reason);
      else status.textContent = "한 줄 이유를 먼저 적어 주세요.";
    });
    remove.addEventListener("click", () => submit("remove_note",null,null));
    auth.onChange(() => {
      // Defer Supabase calls until its auth callback releases its session lock.
      ++epoch; form.hidden = true; input.value = ""; status.textContent = "";
      choice.forEach(b => b.setAttribute("aria-pressed","false"));
      setTimeout(refresh,0);
    });
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start);
  else start();
})();
