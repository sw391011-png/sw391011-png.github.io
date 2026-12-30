"""유튜브 쇼츠·틱톡용 15초 세로 영상(1080×1920)과 30초 대본.

    python3 rankingking/tools/growth/social_shorts.py                 # 기본: 올리브영
    python3 rankingking/tools/growth/social_shorts.py --mall daiso

출력: growth-out/social/shorts/{YYYYMMDD}/
  {몰}_15s.mp4        0–3초 훅 "오늘 {몰} 1위는 이거" → 3–12초 3위·2위·1위 → 12–15초 랭킹 페이지 안내
  {몰}_script_30s.txt 30초 대본(0–3초 훅 → 3–25초 상품 3개 → 25–30초 CTA)과 설명란 문구
  frames/             영상에 쓴 장면 PNG

상품 사진은 쓰지 않고 글자 카드로만 만든다(타사 이미지). 배경 음악 없음(저작권 걱정 없는 무음). ffmpeg 필요.
"""
import argparse
import shutil
import subprocess

from common import BASE, OUT, font, hanji, log_line, logo, mall_top, now, short, utm, won, wrap, write

W, H = 1080, 1920
INK, MUTED, ACCENT, RED = (28, 28, 32), (96, 92, 84), (37, 72, 187), (200, 54, 44)


def _base(seed):
    from PIL import ImageDraw
    img = hanji((W, H), seed=seed)
    d = ImageDraw.Draw(img)
    logo(img, (80, 110), 72)
    wm = "랭킹킹 · sw391011-png.github.io/rankingking"
    f = font(30, bold=False)
    d.text(((W - d.textlength(wm, font=f)) / 2, H - 150), wm, font=f, fill=MUTED)
    return img, d


def hook(label, day):
    img, d = _base(201)
    d.text((80, 620), f"오늘 {label}", font=font(110), fill=INK)
    d.text((80, 770), "1위는 이거", font=font(150), fill=RED)
    d.text((80, 990), f"{day.month}월 {day.day}일 아침 공식 랭킹 기준", font=font(46, bold=False), fill=MUTED)
    return img


def item(t, seed):
    img, d = _base(seed)
    d.text((80, 470), f"{t['rank']}위", font=font(200), fill=RED if t["rank"] == 1 else ACCENT)
    y = 760
    for line in wrap(d, t["name"], font(76), W - 160, 3):
        d.text((80, y), line, font=font(76), fill=INK)
        y += 100
    if t["price"]:
        d.text((80, y + 40), won(t["price"]), font=font(96), fill=INK)
    d.text((80, H - 300), "관측 당시 표시가 · 쿠폰·배송비 제외", font=font(34, bold=False), fill=MUTED)
    return img


def cta(label):
    img, d = _base(299)
    d.text((80, 640), f"{label} 전체 순위와", font=font(84), fill=INK)
    d.text((80, 750), "가격 기록은", font=font(84), fill=INK)
    d.text((80, 900), "설명란 링크 → 랭킹킹", font=font(92), fill=RED)
    d.text((80, 1080), "19개 쇼핑몰 순위를 매일 아침 한곳에서", font=font(44, bold=False), fill=MUTED)
    return img


def build_video(frames, seconds, out):
    """장면 PNG를 이어 붙이고 장면마다 0.25초 페이드를 넣는다."""
    ff = shutil.which("ffmpeg")
    if not ff:
        raise SystemExit("ffmpeg가 없습니다. Ubuntu: sudo apt-get install -y ffmpeg")
    cmd = [ff, "-y", "-loglevel", "error"]
    for f, s in zip(frames, seconds):
        cmd += ["-loop", "1", "-t", str(s), "-framerate", "30", "-i", str(f)]
    parts = []
    for i, s in enumerate(seconds):
        parts.append(f"[{i}:v]scale={W}:{H},format=yuv420p,fade=t=in:st=0:d=0.25,fade=t=out:st={s - 0.25}:d=0.25[v{i}]")
    parts.append("".join(f"[v{i}]" for i in range(len(seconds))) + f"concat=n={len(seconds)}:v=1:a=0[out]")
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]", "-r", "30", "-c:v", "libx264",
            "-preset", "medium", "-crf", "23", "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)


def script_30s(label, tops, link):
    lines = [f"[30초 쇼츠 대본] 이번 주 {label} 급상승·인기 TOP 3", "",
             f"0–3초 훅: \"오늘 {label}에서 제일 많이 팔린 건 뭘까?\" (화면: 오늘 {label} 1위는 이거)"]
    spans = ["3–10초", "10–17초", "17–25초"]
    for span, t in zip(spans, reversed(tops[:3])):
        lines.append(f"{span} {t['rank']}위: {short(t['name'], 40)}" + (f" — {won(t['price'])}" if t["price"] else "")
                     + " (한 줄 설명은 공식 상품 정보에서 사실만)")
    lines += ["25–30초 CTA: \"전체 순위랑 가격 기록은 설명란 링크에서.\"", "",
              "[설명란]", f"{label} 인기 순위 TOP 30과 가격 기록: {link}",
              "순위·가격은 공식 랭킹에서 매일 아침 관측한 값입니다(쿠폰·배송비 제외).", "",
              "#랭킹킹 #" + label.replace(" ", "") + " #인기템 #shorts"]
    return "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mall", default="oliveyoung")
    args = ap.parse_args()
    tops = mall_top(args.mall, 3, "daily")
    if not tops:
        raise SystemExit(f"{args.mall} 랭킹 자료가 없습니다")
    label = tops[0]["label"]
    day = now().date()
    folder = OUT / "social" / "shorts" / day.strftime("%Y%m%d")
    fr = folder / "frames"
    fr.mkdir(parents=True, exist_ok=True)
    scenes = [hook(label, day)] + [item(t, 210 + i) for i, t in enumerate(reversed(tops))] + [cta(label)]
    seconds = [3, 3, 3, 3, 3]
    paths = []
    for i, im in enumerate(scenes):
        p = fr / f"{args.mall}_{i:02d}.png"
        im.save(p, optimize=True)
        paths.append(p)
    out = folder / f"{args.mall}_15s.mp4"
    build_video(paths, seconds, out)
    link = utm(f"{BASE}malls/{args.mall}.html", "youtube", campaign="shorts")
    write(folder / f"{args.mall}_script_30s.txt", script_30s(label, tops, link))
    log_line("social_shorts", video=str(out), seconds=sum(seconds), mall=args.mall)


if __name__ == "__main__":
    main()
