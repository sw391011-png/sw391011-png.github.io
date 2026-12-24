"""해외 커뮤니티용 영문 주간 글 초안(템플릿만, 자동 게시 없음).

    python3 rankingking/tools/growth/reddit_post.py

출력: growth-out/reddit/{YYYYWW}/korean_shopping_rankings.md

자동 게시를 넣지 않은 이유: r/korea·r/Korean 등은 자기 사이트 홍보 글을 규칙으로 제한하거나
관리자 승인이 필요하고, 같은 글을 여러 곳에 올리면 스팸으로 처리됩니다. 올리기 전에 그 커뮤니티의
규칙(사이드바·Wiki)을 읽고, 허용될 때만 사람이 직접 올리세요. 링크를 막는 곳은 링크 없이 요약만 쓰세요.
"""
from common import BASE, OUT, log_line, short, utm, write
from weekly_data import week

MALL_EN = {"다이소": "Daiso", "올리브영": "Olive Young", "무신사": "Musinsa", "화해": "Hwahae", "알리익스프레스": "AliExpress",
           "마켓컬리": "Market Kurly", "이마트": "Emart", "코스트코": "Costco Korea", "네이버": "Naver Shopping",
           "카카오": "Kakao Gift", "유니클로": "Uniqlo Korea", "탑텐": "Topten", "나이키": "Nike Korea", "삼성": "Samsung",
           "예스24": "Yes24", "알라딘": "Aladin", "한샘": "Hanssem", "노브랜드": "No Brand", "무인양품": "Muji Korea"}


def en(label):
    for k, v in MALL_EN.items():
        if label.startswith(k):
            return v
    return label


def main():
    w = week()
    s, e = w["start"], w["end"]
    lines = [f"Title: What sold best in Korean online shops this week ({s:%b} {s.day}–{e:%b} {e.day})", "",
             "Body:", "",
             "I track the public bestseller lists of Korean shopping sites every morning. Three things from this week:", ""]
    if w["daiso"]:
        t = w["daiso"][0]
        lines.append(f"1. Daiso's weekly #1 is \"{short(t['name'], 50)}\" at {t['price']:,} KRW.")
    if w["drops"]:
        r = w["drops"][0]
        lines.append(f"2. Biggest price drop we saw: {en(r['label'])}, {r['old']:,} → {r['now']:,} KRW ({r['change'] * 100:+.0f}%).")
    lines.append(f"3. {w['drop_count']} listed items got cheaper and {w['rise_count']} got pricier compared with the prices we observed about a week earlier.")
    lines += ["", "Product names are kept in Korean as listed by each shop. Prices are the listed price at the time we checked "
              "(no coupons or shipping).", "",
              f"Full lists (Korean): {utm(BASE + 'weekly/', 'reddit', 'community', 'weekly')}", "",
              "---", "Before posting: read the subreddit rules. Many ban self-promotion or links; if so, post without the link "
              "or don't post. Post by hand, once, in one community that allows it."]
    out = write(OUT / "reddit" / w["wid"].replace("-W", "") / "korean_shopping_rankings.md", "\n".join(lines) + "\n")
    log_line("reddit_post", mode="template-only", file=str(out))


if __name__ == "__main__":
    main()
