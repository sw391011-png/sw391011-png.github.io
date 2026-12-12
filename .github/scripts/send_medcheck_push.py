#!/usr/bin/env python3
"""약체크(MEDCHECK) 복용 알람 웹 푸시 발송기

사이트에서 '🔔 매일 복용 알람 켜기'를 한 번 누른 구독(push_subscriptions 의
targets->__medcheck)에게, 구독자가 고른 시간대(예: 07:00 아침 공복)에 맞춰
복용 알람을 Web Push 로 보낸다. GitHub Actions(.github/workflows/medcheck-push.yml)가
5분마다 실행한다. 404/410 만료 구독은 Supabase 에서 지운다.

환경변수(저장소 시크릿):
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT

사용:
  python send_medcheck_push.py --dry-run
  python send_medcheck_push.py --now 2026-12-12T07:03:00+09:00 --dry-run
  python send_medcheck_push.py --fixture subs.json --dry-run
"""
import argparse
import datetime as dt
import json
import os
import sys

try:
    from zoneinfo import ZoneInfo
except Exception:  # pragma: no cover
    ZoneInfo = None

SITE_URL = "https://sw391011-png.github.io/medcheck/?noti=1"
MARK = "__medcheck"
DEFAULT_GRACE_MIN = 30
PRUNE_DAYS = 7

# 복용 알람 문구(8개 언어) — 슬롯 이름은 구독할 때 앱이 그 언어로 보내 준다.
TITLE = {
    "ko": "복용 시간이에요",
    "en": "Time for your dose",
    "ja": "服薬の時間です",
    "zh": "该服药了",
    "es": "Es la hora de tu dosis",
    "fr": "C'est l'heure de votre prise",
    "de": "Zeit für deine Einnahme",
    "vi": "Đến giờ uống thuốc",
}
ACT = {
    "ko": "복용하셨다면 앱에서 체크해 주세요",
    "en": "Tap to check it off in the app",
    "ja": "アプリでチェックできます",
    "zh": "点按前往应用确认",
    "es": "Toca para marcarlo en la app",
    "fr": "Touchez pour cocher dans l'app",
    "de": "Tippe, um es in der App abzuhaken",
    "vi": "Nhấn để đánh dấu trong ứng dụng",
}


def lang_of(x):
    s = str(x or "ko").lower()[:2]
    return s if s in TITLE else "ko"


def sb_config():
    """시크릿은 환경변수(GitHub Actions) 우선, 없으면 저장소 밖 .push_secrets.json(로컬·스케줄 실행)."""
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not (url and key):
        path = os.environ.get("MEDCHECK_SECRETS") or "/workspace/work/daiso-ranking/.push_secrets.json"
        try:
            with open(path, "r", encoding="utf-8") as f:
                d = json.load(f)
            url = url or (d.get("supabase_url") or "").rstrip("/")
            key = key or (d.get("supabase_service_key") or "")
        except Exception:
            pass
    if not url or not key:
        print("[medcheck-push] 시크릿이 없습니다(SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY). 건너뜁니다.")
        raise SystemExit(0)
    return url, key


def vapid_private():
    priv = os.environ.get("VAPID_PRIVATE_KEY") or ""
    if priv:
        return priv
    path = os.environ.get("MEDCHECK_SECRETS") or "/workspace/work/daiso-ranking/.push_secrets.json"
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f).get("vapid_private_key") or ""
    except Exception:
        return ""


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
        params={
            "select": "id,endpoint,p256dh,auth,targets,keywords,notified,ua",
            "limit": str(limit),
        },
        timeout=25,
    )
    r.raise_for_status()
    return r.json()


def sb_patch_notified(endpoint, notified, session=None):
    import requests
    url, key = sb_config()
    return (session or requests).patch(
        f"{url}/rest/v1/push_subscriptions",
        headers=sb_headers(key, "return=minimal"),
        params={"endpoint": f"eq.{endpoint}"},
        data=json.dumps({"notified": notified}, ensure_ascii=False).encode(),
        timeout=25,
    ).status_code


def sb_delete(endpoint, session=None):
    import requests
    url, key = sb_config()
    return (session or requests).delete(
        f"{url}/rest/v1/push_subscriptions",
        headers=sb_headers(key, "return=minimal"),
        params={"endpoint": f"eq.{endpoint}"},
        timeout=25,
    ).status_code


def parse_now(s):
    if not s:
        return dt.datetime.now(dt.timezone.utc)
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc)


def medcheck_payload(row):
    t = row.get("targets")
    if not isinstance(t, dict):
        return None
    mc = t.get(MARK)
    if not isinstance(mc, dict):
        return None
    slots = [s for s in (mc.get("slots") or []) if isinstance(s, dict) and s.get("t")]
    if not slots:
        return None
    mc["slots"] = slots
    return mc


def due_slots(mc, now_utc, grace_min):
    """지금(구독자 시간대) 기준으로 보낼 때가 된 슬롯 목록."""
    tzname = mc.get("tz") or "Asia/Seoul"
    tz = ZoneInfo(tzname) if ZoneInfo else dt.timezone(dt.timedelta(hours=9))
    now = now_utc.astimezone(tz)
    out = []
    for s in mc["slots"]:
        hhmm = str(s.get("t") or "")
        try:
            hh, mm = [int(x) for x in hhmm.split(":")[:2]]
        except Exception:
            continue
        target = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
        delta = (now - target).total_seconds()
        if 0 <= delta <= grace_min * 60:
            out.append(s)
    return out, now


def build_payload(mc, slot, now_local):
    lang = lang_of(mc.get("lang"))
    names = [str(n) for n in (slot.get("n") or []) if str(n).strip()]
    label = str(slot.get("l") or "").strip()
    head = " ".join(x for x in [str(slot.get("t") or ""), label] if x)
    body = (head + (" · " + ", ".join(names) if names else "")).strip()
    body = (body + "\n" + ACT[lang]).strip()
    day = now_local.strftime("%Y%m%d")
    return {
        "title": TITLE[lang],
        "body": body,
        "url": SITE_URL,
        "tag": f"mc-{day}-{slot.get('k') or 'dose'}",
        "lang": lang,
    }


def send_one(row, payload, timeout=12):
    from pywebpush import webpush, WebPushException
    priv = vapid_private()
    if not priv:
        print("[medcheck-push] VAPID_PRIVATE_KEY 가 없습니다. 건너뜁니다.")
        raise SystemExit(0)
    claims = {"sub": os.environ.get("VAPID_SUBJECT") or "mailto:sw391011@gmail.com"}
    info = {"endpoint": row["endpoint"], "keys": {"p256dh": row["p256dh"], "auth": row["auth"]}}
    try:
        r = webpush(
            subscription_info=info,
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=priv,
            vapid_claims=claims,
            ttl=6 * 3600,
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


def prune(notified, now_utc):
    keep = {}
    for k, v in (notified or {}).items():
        if not str(k).startswith("mc:"):
            keep[k] = v
            continue
        try:
            at = dt.datetime.fromisoformat(str(v).replace("Z", "+00:00"))
            if at.tzinfo is None:
                at = at.replace(tzinfo=dt.timezone.utc)
        except Exception:
            continue
        if (now_utc - at.astimezone(dt.timezone.utc)).days <= PRUNE_DAYS:
            keep[k] = v
    return keep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--grace", type=int, default=DEFAULT_GRACE_MIN, help="복용 시각 이후 몇 분까지 보낼지")
    ap.add_argument("--now", default="", help="테스트용 현재 시각(ISO8601, 예: 2026-12-12T07:03:00+09:00)")
    ap.add_argument("--fixture", default="", help="Supabase 대신 읽을 구독 목록 JSON 파일")
    ap.add_argument("--limit", type=int, default=5000)
    ap.add_argument("--timeout", type=float, default=12)
    ap.add_argument("--verbose", action="store_true")
    args = ap.parse_args()

    now_utc = parse_now(args.now)

    if args.fixture:
        with open(args.fixture, "r", encoding="utf-8") as f:
            rows = json.load(f)
    else:
        rows = fetch_subs(args.limit)

    total = len(rows)
    mine = 0
    sent = gone = err = skipped = 0
    skipped = 0
    details = []
    session = None
    if not args.dry_run and not args.fixture:
        import requests
        session = requests.Session()

    for row in rows:
        mc = medcheck_payload(row)
        if not mc:
            skipped += 1
            continue
        mine += 1
        slots, now_local = due_slots(mc, now_utc, args.grace)
        if not slots:
            continue
        notified = row.get("notified") if isinstance(row.get("notified"), dict) else {}
        day = now_local.strftime("%Y-%m-%d")
        tag = str(row.get("endpoint"))[-18:]
        gone_now = False
        for slot in slots:
            key = f"mc:{day}|{slot.get('k')}"
            if key in notified:
                continue
            payload = build_payload(mc, slot, now_local)
            if args.dry_run:
                sent += 1
                details.append(f"  * [dry] {tag} {now_local.strftime('%H:%M')} {payload['tag']} → {payload['body'].splitlines()[0]}")
                continue
            status, code = send_one(row, payload, args.timeout)
            if status == "ok":
                sent += 1
                notified[key] = now_utc.isoformat()
                details.append(f"  + {tag} 발송 {code} · {payload['body'].splitlines()[0]}")
            elif status == "gone":
                gone += 1
                gone_now = True
                break
            else:
                err += 1
                details.append(f"  ! {tag} 실패 {code}")
        if args.dry_run:
            continue
        if gone_now:
            try:
                sb_delete(row["endpoint"], session)
            except Exception:  # noqa: BLE001
                pass
            details.append(f"  x {tag} 만료({code}) → 구독 삭제")
            continue
        if notified != (row.get("notified") or {}):
            try:
                sb_patch_notified(row["endpoint"], prune(notified, now_utc), session)
            except Exception:  # noqa: BLE001
                pass
        elif args.verbose:
            details.append(f"  - {tag} 보낼 때 아님")

    if details and (args.dry_run or args.verbose or err or gone):
        print("\n".join(details[:60]))

    now_kst = now_utc.astimezone(dt.timezone(dt.timedelta(hours=9)))
    print(
        f"[medcheck-push] {now_kst:%Y-%m-%d %H:%M} KST · 전체 {total} · 약체크 {mine} · "
        f"{'발송예정' if args.dry_run else '발송'} {sent} · 만료삭제 {gone} · 오류 {err} · 다른 서비스 {total - mine}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
