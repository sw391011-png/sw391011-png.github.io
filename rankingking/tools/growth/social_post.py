"""X·인스타그램·스레드 게시 — 기본은 dry-run(글과 로그만 만들고 아무 데도 올리지 않음).

    python3 rankingking/tools/growth/social_post.py             # dry-run: 게시 문구와 로그만
    SOCIAL_POST_ENABLED=1 python3 ... social_post.py            # 키가 있는 채널만 실제 게시

실제 게시는 아래 두 조건을 모두 채울 때만 합니다.
  1) 환경변수 SOCIAL_POST_ENABLED=1 (워크플로에서는 저장소 변수 SOCIAL_POST_ENABLED=true 일 때만 넘김)
  2) 채널별 키가 모두 있음
     X        : X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET  (글쓰기는 사용자 토큰이 필요)
     Instagram: IG_USER_ID, IG_ACCESS_TOKEN, IG_IMAGE_BASE_URL  (카드 이미지를 공개 주소에 올려 둔 곳)
     Threads  : THREADS_USER_ID, THREADS_ACCESS_TOKEN
실패하면 2번 더 시도하고(5초·15초 뒤), 결과는 growth-out/logs/social_post.jsonl 에 남깁니다.
키는 GitHub Secrets 로만 넣으세요. 이 파일과 로그에는 키를 적지 않습니다.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

from common import BASE, DATA, OUT, load, log_line, mall_top, now, rising_top, short, utm, won, write

RETRIES = 2


def _req(method, url, data=None, headers=None):
    body = None
    headers = dict(headers or {})
    if data is not None:
        if headers.get("Content-Type") == "application/json":
            body = json.dumps(data).encode()
        else:
            body = urllib.parse.urlencode(data).encode()
            headers.setdefault("Content-Type", "application/x-www-form-urlencoded")
    r = urllib.request.Request(url, data=body, method=method, headers=headers)
    with urllib.request.urlopen(r, timeout=30) as resp:
        return json.loads(resp.read().decode() or "{}")


def _retry(channel, fn):
    for attempt in range(RETRIES + 1):
        try:
            res = fn()
            log_line("social_post", channel=channel, mode="live", ok=True, attempt=attempt + 1,
                     id=str(res.get("id") or (res.get("data") or {}).get("id") or ""))
            return res
        except (urllib.error.URLError, urllib.error.HTTPError, ValueError, KeyError) as e:
            detail = getattr(e, "code", "") or str(e)[:120]
            log_line("social_post", channel=channel, mode="live", ok=False, attempt=attempt + 1, error=str(detail))
            if attempt < RETRIES:
                time.sleep(5 if attempt == 0 else 15)
    return None


# ── X (OAuth 1.0a 사용자 컨텍스트, 표준 라이브러리로 서명) ──
def _oauth1_header(method, url, ck, cs, tk, ts):
    oauth = {"oauth_consumer_key": ck, "oauth_nonce": secrets.token_hex(16), "oauth_signature_method": "HMAC-SHA1",
             "oauth_timestamp": str(int(time.time())), "oauth_token": tk, "oauth_version": "1.0"}
    q = lambda s: urllib.parse.quote(str(s), safe="~")
    params = "&".join(f"{q(k)}={q(v)}" for k, v in sorted(oauth.items()))
    base = "&".join([method.upper(), q(url), q(params)])
    key = f"{q(cs)}&{q(ts)}".encode()
    oauth["oauth_signature"] = base64.b64encode(hmac.new(key, base.encode(), hashlib.sha1).digest()).decode()
    return "OAuth " + ", ".join(f'{q(k)}="{q(v)}"' for k, v in sorted(oauth.items()))


def post_x(text):
    env = [os.environ.get(k) for k in ("X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET")]
    if not all(env):
        log_line("social_post", channel="x", mode="skip", reason="키 없음(X_API_KEY·X_API_SECRET·X_ACCESS_TOKEN·X_ACCESS_SECRET)")
        return None
    url = "https://api.twitter.com/2/tweets"
    return _retry("x", lambda: _req("POST", url, {"text": text}, {
        "Authorization": _oauth1_header("POST", url, *env), "Content-Type": "application/json"}))


# ── Instagram 캐러셀(Graph API: 이미지가 공개 주소에 있어야 함) ──
def post_instagram(images, caption):
    uid, token, base = (os.environ.get(k) for k in ("IG_USER_ID", "IG_ACCESS_TOKEN", "IG_IMAGE_BASE_URL"))
    if not (uid and token and base):
        log_line("social_post", channel="instagram", mode="skip", reason="키 없음(IG_USER_ID·IG_ACCESS_TOKEN·IG_IMAGE_BASE_URL)")
        return None
    g = f"https://graph.facebook.com/v21.0/{uid}"

    def run():
        kids = [_req("POST", f"{g}/media", {"image_url": base.rstrip("/") + "/" + p.name, "is_carousel_item": "true",
                                             "access_token": token})["id"] for p in images[:10]]
        box = _req("POST", f"{g}/media", {"media_type": "CAROUSEL", "children": ",".join(kids), "caption": caption,
                                          "access_token": token})["id"]
        return _req("POST", f"{g}/media_publish", {"creation_id": box, "access_token": token})
    return _retry("instagram", run)


# ── Threads(글 + 링크) ──
def post_threads(text):
    uid, token = os.environ.get("THREADS_USER_ID"), os.environ.get("THREADS_ACCESS_TOKEN")
    if not (uid and token):
        log_line("social_post", channel="threads", mode="skip", reason="키 없음(THREADS_USER_ID·THREADS_ACCESS_TOKEN)")
        return None
    g = f"https://graph.threads.net/v1.0/{uid}"

    def run():
        cid = _req("POST", f"{g}/threads", {"media_type": "TEXT", "text": text, "access_token": token})["id"]
        return _req("POST", f"{g}/threads_publish", {"creation_id": cid, "access_token": token})
    return _retry("threads", run)


def texts(day):
    """오늘 게시할 문구. 통합 1위는 data/daily/ranking-오늘.json(빌드가 만든 스냅샷)을 먼저 본다."""
    top = None
    snap = DATA / "daily" / f"ranking-{day.isoformat()}.json"
    if snap.exists():
        items = json.loads(snap.read_text(encoding="utf-8")).get("items") or []
        if items:
            t = items[0]
            top = (t["mallLabel"], t["name"], t.get("price") or 0)
    kind = "19개 쇼핑몰 통합 랭킹 1위"
    if not top:   # 스냅샷이 없으면 '통합'이라 부르지 않고 다이소 1위로 적는다
        t = mall_top("daiso", 1, "daily")[0]
        top = (t["label"], t["name"], t["price"])
        kind = f"{t['label']} 인기 1위"
    link = utm(BASE + "total.html", "x")
    x = (f"오늘({day.month}/{day.day}) {kind}: [{top[0]}] {short(top[1], 60)}"
         + (f" {won(top[2])}" if top[2] else "") + f"\n전체 TOP 100 → {link}")
    rising, _ = rising_top(1)
    th = (f"오늘 아침 쇼핑몰 랭킹 한 줄 요약\n{kind}: [{top[0]}] {short(top[1], 50)}"
          + (f"\n어제보다 가장 많이 오른 상품: [{rising[0]['label']}] {short(rising[0]['name'], 40)} ({rising[0]['prev']}위→{rising[0]['rank']}위)" if rising else "")
          + f"\n→ {utm(BASE, 'threads')}")
    return x, th


def main():
    day = now().date()
    live = os.environ.get("SOCIAL_POST_ENABLED") == "1"
    cards = OUT / "social" / "cards" / day.strftime("%Y%m%d")
    images = sorted(cards.glob("0*.png"))
    cap_file = cards / "caption.txt"
    caption = cap_file.read_text(encoding="utf-8") if cap_file.exists() else ""
    x_text, th_text = texts(day)
    folder = OUT / "social" / "posts" / day.strftime("%Y%m%d")
    write(folder / "x.txt", x_text + "\n")
    write(folder / "threads.txt", th_text + "\n")
    write(folder / "instagram_caption.txt", caption)
    if not live:
        for ch, extra in (("x", {"chars": len(x_text)}), ("instagram", {"images": len(images)}), ("threads", {"chars": len(th_text)})):
            log_line("social_post", channel=ch, mode="dry-run", ok=True, folder=str(folder), **extra)
        print("dry-run: 아무 데도 게시하지 않았습니다. 실제 게시는 SOCIAL_POST_ENABLED=1 과 채널 키가 있을 때만 합니다.")
        return
    post_x(x_text)
    if images and caption:
        post_instagram(images, caption)
    else:
        log_line("social_post", channel="instagram", mode="skip", reason="카드뉴스 없음(social_cards.py 먼저 실행)")
    post_threads(th_text)


if __name__ == "__main__":
    main()
