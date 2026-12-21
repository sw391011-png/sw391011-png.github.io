#!/usr/bin/env python3
"""지원금 레이더 마감 알림 웹 푸시 발송기

사이트에서 '🔔 마감 알림 켜기'를 누른 구독(push_subscriptions 의 targets->__grantradar)에게,
구독자가 고른 조건(지역·업종·사업 형태·매출 구간·개업 연차·시군구·개업일)에 맞는 공고와
관심 공고 중 마감이 D-7 / D-3 / D-1 / 오늘인 공고를 하루 한 번 묶어서 Web Push 로 보낸다.
신청 완료로 표시한 공고, 조기 종료·접수 전 공고, 공고 확인일이 7일을 넘은 공고는 보내지 않는다.
같은 공고·같은 단계는 한 번만 보낸다(notified 에 기록).
GitHub Actions(.github/workflows/grantradar-push.yml)가 매일 09:05 KST 에 실행한다.
404/410 만료 구독은 Supabase 에서 지운다.

공고 데이터는 grant-radar/data.js 를 node 로 JSON 으로 뽑아 --data 로 넘긴다.

환경변수(저장소 시크릿):
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT

사용:
  python send_grantradar_push.py --data /tmp/grant.json --dry-run
  python send_grantradar_push.py --data /tmp/grant.json --fixture subs.json --now 2026-12-24T09:05:00+09:00 --dry-run
"""
import argparse
import datetime as dt
import json
import os
import sys

SITE_URL = "https://sw391011-png.github.io/grant-radar/?noti=1"
MARK = "__grantradar"
KEY_PREFIX = "gr:"
DDAY_STEPS = (7, 3, 1, 0)
PRUNE_DAYS = 60
KST = dt.timezone(dt.timedelta(hours=9))


# ── Supabase / VAPID (약체크 발송기와 같은 구성) ─────────────────────
def sb_config():
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not url or not key:
        print("[grantradar-push] 시크릿이 없습니다(SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY). 건너뜁니다.")
        raise SystemExit(0)
    return url, key


def sb_headers(key, prefer=None):
    h = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    if prefer:
        h["Prefer"] = prefer
    return h


def fetch_subs(limit=5000):
    import requests
    url, key = sb_config()
    r = requests.get(
        f"{url}/rest/v1/push_subscriptions",
        headers=sb_headers(key),
        params={"select": "id,endpoint,p256dh,auth,targets,notified", "limit": str(limit)},
        timeout=25,
    )
    r.raise_for_status()
    return r.json()


def sb_patch_notified(endpoint, notified, session):
    url, key = sb_config()
    return session.patch(
        f"{url}/rest/v1/push_subscriptions",
        headers=sb_headers(key, "return=minimal"),
        params={"endpoint": f"eq.{endpoint}"},
        data=json.dumps({"notified": notified}, ensure_ascii=False).encode(),
        timeout=25,
    ).status_code


def sb_delete(endpoint, session):
    url, key = sb_config()
    return session.delete(
        f"{url}/rest/v1/push_subscriptions",
        headers=sb_headers(key, "return=minimal"),
        params={"endpoint": f"eq.{endpoint}"},
        timeout=25,
    ).status_code


def send_one(row, payload, timeout=12):
    from pywebpush import webpush, WebPushException
    priv = os.environ.get("VAPID_PRIVATE_KEY") or ""
    if not priv:
        print("[grantradar-push] VAPID_PRIVATE_KEY 가 없습니다. 건너뜁니다.")
        raise SystemExit(0)
    claims = {"sub": os.environ.get("VAPID_SUBJECT") or "mailto:sw391011@gmail.com"}
    info = {"endpoint": row["endpoint"], "keys": {"p256dh": row["p256dh"], "auth": row["auth"]}}
    try:
        r = webpush(
            subscription_info=info,
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=priv,
            vapid_claims=claims,
            ttl=12 * 3600,
            timeout=timeout,
        )
        return ("ok", getattr(r, "status_code", 201))
    except WebPushException as e:
        code = getattr(getattr(e, "response", None), "status_code", None)
        if code in (404, 410):
            return ("gone", code)
        return ("error", code or str(e)[:120])
    except Exception as e:  # noqa: BLE001
        return ("error", str(e)[:120])


# ── 날짜 ─────────────────────────────────────────────────────────
def parse_iso(s):
    d = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=KST)
    return d


def parse_now(s):
    return (parse_iso(s) if s else dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc)


def kst_date(d):
    return d.astimezone(KST).date()


# ── 접수 상태·매칭 (grant-radar/app.js 의 ddayInfo·matchesDim·matchesSpecific 과 같은 규칙) ──
VERIFY_MAX_DAYS = 7


def deadline_days(n, now, data):
    """마감까지 남은 일수(KST 날짜 기준). 알릴 수 없는 공고면 None.

    앱과 같이: 조기 종료(closed)·마감 지남·접수 전이면 제외, 공고 확인일이 7일을 넘었으면
    원문이 바뀌었을 수 있으므로 제외. 예산 소진 공고(budgetLimited)도 마감일이 있으면 알린다."""
    if n.get("closed"):
        return None
    day = n.get("deadlineDate")
    if n.get("deadline"):
        dl = parse_iso(n["deadline"])
        if now >= dl:
            return None
        day = day or kst_date(dl).isoformat()
    if not day:
        return None
    days = (dt.date.fromisoformat(day) - kst_date(now)).days
    if days < 0:
        return None
    if n.get("start") and now < parse_iso(n["start"]):
        return None
    verified = n.get("verifiedAt") or data.get("verifiedAt")
    if not verified or (kst_date(now) - dt.date.fromisoformat(verified)).days > VERIFY_MAX_DAYS:
        return None
    return days


def band(bands, bid):
    for b in bands:
        if b.get("id") == bid:
            return b
    return None


def matches(n, cond, data):
    region = cond.get("region") or "all"
    city = cond.get("city") or ""
    opened = cond.get("opened") or ""
    if n.get("locality") and city and city != n["locality"]:
        return False
    if n.get("openedBy") and opened and opened > n["openedBy"]:
        return False
    if region != "all" and "전국" not in n["regions"] and region not in n["regions"]:
        return False
    ind = cond.get("industry") or "all"
    if ind != "all":
        if ind == "pre":
            if "pre" not in n["bizforms"]:
                return False
        elif "all" not in n["industries"] and ind not in n["industries"]:
            return False
    biz = cond.get("biz") or "all"
    if biz != "all" and biz not in n["bizforms"]:
        return False
    rb = band(data.get("revenueBands", []), cond.get("revenue") or "all")
    if rb:
        if n.get("revMax") is not None and rb["min"] >= n["revMax"]:
            return False
        if n.get("revMin") is not None and rb.get("max") is not None and rb["max"] <= n["revMin"]:
            return False
    ab = band(data.get("ageBands", []), cond.get("age") or "all")
    if ab and not n.get("openedBy"):
        amin = n.get("ageMin") or 0
        if ab.get("max") is not None and ab["max"] <= amin:
            return False
        if n.get("ageMax") is not None and ab["min"] >= n["ageMax"]:
            return False
    return True


# ── 알림 만들기 ──────────────────────────────────────────────────
def due_items(sub, data, now, notified):
    """이번에 보낼 (key, 공고, 남은 일수, 관심 공고 여부) 목록."""
    cond = sub.get("cond") if isinstance(sub.get("cond"), dict) else {}
    saved = {str(x) for x in (sub.get("saved") or [])}
    done = {str(x) for x in (sub.get("done") or [])}
    out = []
    for n in data["notices"]:
        if n["id"] in done:
            continue
        is_saved = n["id"] in saved
        if not is_saved and not matches(n, cond, data):
            continue
        days = deadline_days(n, now, data)
        if days is None or days not in DDAY_STEPS:
            continue
        key = f"{KEY_PREFIX}dl:{n['id']}:{days}"
        if key not in notified:
            out.append((key, n, days, is_saved))
    out.sort(key=lambda x: (x[2], 0 if x[3] else 1))
    return out


def dday_label(days):
    return "D-DAY" if days == 0 else f"D-{days}"


def build_payload(items, now):
    title = f"지원금 레이더 · 마감 임박 {len(items)}건"
    lines = []
    for _, n, days, is_saved in items[:3]:
        lines.append(f"[{dday_label(days)}] " + ("⭐ " if is_saved else "") + n["title"])
    if len(items) > 3:
        lines.append(f"외 {len(items) - 3}건 · 눌러서 확인")
    return {
        "title": title,
        "body": "\n".join(lines),
        "url": SITE_URL,
        "tag": "gr-" + kst_date(now).strftime("%Y%m%d"),
        "lang": "ko",
    }


def prune(notified, now, valid_ids):
    keep = {}
    for k, v in (notified or {}).items():
        if not str(k).startswith(KEY_PREFIX):
            keep[k] = v
            continue
        nid = str(k).split(":")[2] if str(k).count(":") >= 2 else ""
        if nid and nid not in valid_ids:
            continue
        try:
            at = parse_iso(v).astimezone(dt.timezone.utc)
        except Exception:
            continue
        if (now - at).days <= PRUNE_DAYS:
            keep[k] = v
    return keep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="grant-radar/data.js 를 JSON 으로 뽑은 파일")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--now", default="", help="테스트용 현재 시각(ISO8601)")
    ap.add_argument("--fixture", default="", help="Supabase 대신 읽을 구독 목록 JSON 파일")
    ap.add_argument("--limit", type=int, default=5000)
    ap.add_argument("--timeout", type=float, default=12)
    args = ap.parse_args()

    now = parse_now(args.now)
    with open(args.data, "r", encoding="utf-8") as f:
        data = json.load(f)
    valid_ids = {n["id"] for n in data["notices"]}

    if args.fixture:
        with open(args.fixture, "r", encoding="utf-8") as f:
            rows = json.load(f)
    else:
        rows = fetch_subs(args.limit)

    session = None
    if not args.dry_run and not args.fixture:
        import requests
        session = requests.Session()

    total = len(rows)
    mine = sent = gone = err = 0
    details = []
    for row in rows:
        t = row.get("targets")
        sub = t.get(MARK) if isinstance(t, dict) else None
        if not isinstance(sub, dict):
            continue
        mine += 1
        notified = dict(row.get("notified") or {}) if isinstance(row.get("notified"), dict) else {}
        items = due_items(sub, data, now, notified)
        tag = str(row.get("endpoint"))[-18:]
        if not items:
            continue
        payload = build_payload(items, now)
        if args.dry_run:
            sent += 1
            details.append(f"  * [dry] {tag} {payload['title']} | " + payload["body"].replace("\n", " / "))
            continue
        status, code = send_one(row, payload, args.timeout)
        if status == "ok":
            sent += 1
            for key, *_ in items:
                notified[key] = now.isoformat()
            try:
                sb_patch_notified(row["endpoint"], prune(notified, now, valid_ids), session)
            except Exception:  # noqa: BLE001
                pass
            details.append(f"  + {tag} 발송 {code} · {payload['title']}")
        elif status == "gone":
            gone += 1
            try:
                sb_delete(row["endpoint"], session)
            except Exception:  # noqa: BLE001
                pass
            details.append(f"  x {tag} 만료({code}) → 구독 삭제")
        else:
            err += 1
            details.append(f"  ! {tag} 실패 {code}")

    if details:
        print("\n".join(details[:80]))
    print(
        f"[grantradar-push] {now.astimezone(KST):%Y-%m-%d %H:%M} KST · 전체 {total} · 지원금 레이더 {mine} · "
        f"{'발송예정' if args.dry_run else '발송'} {sent} · 만료삭제 {gone} · 오류 {err}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
