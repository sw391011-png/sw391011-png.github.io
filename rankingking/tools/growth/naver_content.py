"""네이버 블로그용 주간 랭킹 요약 원고(마크다운, 1,500~2,000자, 정보성).

    python3 rankingking/tools/growth/naver_content.py

출력: growth-out/naver/{YYYYWW}/
  weekly_ranking.md   제목·본문·태그(정보성 톤, 출처·관측 기준 명시, 링크는 맨 끝 한 번)
  images/             카드뉴스 3~5장 재사용(social_cards.py 결과가 있으면 복사)

원고는 사람이 읽고 고친 뒤 올리는 것을 기본으로 합니다(docs/rankingking/naver_distribution_guide.md).
같은 글을 사이트에도 올리면 네이버가 중복 문서로 볼 수 있어, 이 원고는 공개 사이트에 싣지 않습니다.
"""
import shutil

from common import BASE, OUT, log_line, short, utm, won, write
from weekly_data import span, week

MIN_CHARS, MAX_CHARS = 1500, 2000


def body(w):
    sp = span(w)
    lines = [f"# 이번 주 다이소 인기 TOP 5와 쇼핑몰 가격 변동 정리 ({sp})", ""]
    lines += [f"매주 19개 쇼핑몰 공식 랭킹을 정리하는 랭킹킹입니다. {w['latest'].month}월 {w['latest'].day}일 아침에 관측한 순위와 가격으로 "
              "이번 주에 많이 팔린 상품과 값이 크게 움직인 상품을 모았습니다. 광고나 협찬이 아니라 각 쇼핑몰이 공개한 랭킹을 그대로 옮긴 기록이에요.", ""]
    lines += ["## 1. 이번 주 다이소 인기 TOP 5 (주간 판매 랭킹)", ""]
    for t in w["daiso"]:
        lines.append(f"{t['rank']}위. {t['name']}" + (f" — {won(t['price'])}" if t["price"] else ""))
    lines += ["", "다이소몰 주간 판매 랭킹 기준입니다. 같은 상품이라도 매장마다 재고가 다르니, 매장에 가기 전에 품번으로 재고를 확인해 보세요.", ""]
    if w["rising"]:
        lines += ["## 2. 어제보다 순위가 가장 많이 오른 상품", ""]
        for x in w["rising"][:5]:
            why = f" ({x['why']})" if x.get("why") else ""
            lines.append(f"- [{x['label']}] {short(x['name'], 45)}: {x['prev']}위 → {x['rank']}위{why}")
        lines += ["", "전날 같은 랭킹과 비교한 순위 변화입니다. 하루 사이 비교라 다음 날 다시 바뀔 수 있고, 괄호 안 이유는 랭킹킹이 관측한 가격·순위 기록에서 확인된 것만 적었습니다.", ""]
    if w["drops"]:
        lines += ["## 3. 이번 주 가격이 많이 내린 상품", ""]
        for r in w["drops"][:5]:
            lines.append(f"- [{r['label']}] {short(r['name'], 45)}: {r['old']:,}원 → {r['now']:,}원 ({r['change'] * 100:+.0f}%)")
        lines += ["", f"이번 주 가격이 내린 상품은 모두 {w['drop_count']}개, 오른 상품은 {w['rise_count']}개였습니다. "
                  "3% 미만이나 100원 미만 변동, 50%가 넘는 변동(옵션이나 표시 방식이 바뀐 경우가 많음)은 뺐습니다.", ""]
    if w["firsts"]:
        lines += ["## 4. 쇼핑몰별 오늘 1위", ""]
        for t in w["firsts"][:w.get("first_n", 8)]:
            lines.append(f"- {t['label']}: {short(t['name'], 40)}" + (f" ({won(t['price'])})" if t["price"] else ""))
        lines.append("")
    lines += ["## 읽을 때 참고할 점", "",
              "가격은 각 쇼핑몰 랭킹 화면에 보인 표시가이고, 쿠폰·회원 등급·배송비는 반영하지 않았습니다. "
              "실제 결제 금액은 구매 화면에서 한 번 더 확인해 주세요. 순위는 쇼핑몰마다 기준이 달라서(판매량, 조회수, 리뷰 수 등) "
              "서로 다른 몰의 1위를 같은 눈금으로 비교하기는 어렵습니다.", "",
              f"전체 순위와 상품별 가격 기록은 랭킹킹에서 볼 수 있어요: {utm(BASE + 'weekly/', 'naver_blog', 'blog', 'weekly')}", ""]
    return "\n".join(lines)


def count_chars(md):
    import re
    text = re.sub(r"https?://\S+", "", md)
    return len(re.sub(r"[#\-\s]", "", text))


def main():
    w = week()
    md = body(w)
    n = count_chars(md)
    # 길이 맞추기: 짧으면 몰별 1위를 더 넣고, 길면 줄인다(내용을 지어내지 않음)
    for first_n in (8, 12, 16, 6, 4):
        if MIN_CHARS <= n <= MAX_CHARS:
            break
        w["first_n"] = first_n
        md = body(w)
        n = count_chars(md)
    tags = ["다이소인기템", "다이소추천", "쇼핑랭킹", "가격변동", "올리브영랭킹", "무신사랭킹", "랭킹킹"]
    folder = OUT / "naver" / w["wid"].replace("-W", "")
    out = write(folder / "weekly_ranking.md",
                md + "\n---\n태그: " + " ".join("#" + t for t in tags) + f"\n본문 글자 수(공백·기호 제외): {n}\n")
    imgs = OUT / "social" / "cards"
    copied = []
    if imgs.exists():
        latest = sorted(p for p in imgs.iterdir() if p.is_dir())
        if latest:
            (folder / "images").mkdir(parents=True, exist_ok=True)
            for p in sorted(latest[-1].glob("0*.png"))[:5]:
                shutil.copy(p, folder / "images" / p.name)
                copied.append(p.name)
    log_line("naver_content", file=str(out), chars=n, in_range=MIN_CHARS <= n <= MAX_CHARS, images=copied)


if __name__ == "__main__":
    main()
