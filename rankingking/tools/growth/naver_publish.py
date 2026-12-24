"""네이버 블로그 업로드용 패키지 만들기(수동 게시 기본).

    python3 rankingking/tools/growth/naver_publish.py

네이버 블로그 글쓰기 오픈 API는 2020년에 서비스가 끝나 지금은 공식 API로 글을 올릴 수 없습니다.
그래서 이 스크립트는 사람이 검수 후 붙여 넣기 좋게 패키지를 만듭니다(완전 자동 게시 옵션 없음).
비공식 자동 로그인·매크로 게시는 네이버 운영정책 위반이 될 수 있어 넣지 않았습니다.

출력: growth-out/naver/{YYYYWW}/package/
  title.txt   제목
  body.html   스마트에디터에 붙여 넣을 본문(이미지 자리 표시 포함)
  tags.txt    태그(쉼표 구분, 최대 10개)
  images/     카드뉴스(naver_content.py 가 복사한 것)
  checklist.txt  게시 전 확인 항목
"""
import html
import re
import shutil

from common import OUT, log_line, write


def md_to_html(md):
    out, in_list = [], False
    for line in md.splitlines():
        if line.startswith("---"):
            break
        if line.startswith("- "):
            if not in_list:
                out.append("<ul>")
                in_list = True
            out.append(f"<li>{html.escape(line[2:])}</li>")
            continue
        if in_list:
            out.append("</ul>")
            in_list = False
        if line.startswith("## "):
            out.append(f"<h3>{html.escape(line[3:])}</h3>")
        elif line.startswith("# "):
            continue
        elif line.strip():
            esc = html.escape(line)
            esc = re.sub(r"(https?://\S+)", r'<a href="\1">\1</a>', esc)
            out.append(f"<p>{esc}</p>")
    if in_list:
        out.append("</ul>")
    return "\n".join(out)


def main():
    base = OUT / "naver"
    weeks = sorted(p for p in base.iterdir() if p.is_dir()) if base.exists() else []
    if not weeks:
        raise SystemExit("naver_content.py 를 먼저 실행하세요")
    folder = weeks[-1]
    md = (folder / "weekly_ranking.md").read_text(encoding="utf-8")
    title = md.splitlines()[0].lstrip("# ").strip()
    tags = re.findall(r"#(\S+)", md.split("태그:", 1)[1]) if "태그:" in md else []
    pkg = folder / "package"
    write(pkg / "title.txt", title + "\n")
    imgs = sorted((folder / "images").glob("*.png")) if (folder / "images").exists() else []
    body = md_to_html(md)
    if imgs:
        body = f"<p>[이미지: {imgs[0].name}]</p>\n" + body
    write(pkg / "body.html", body + "\n")
    write(pkg / "tags.txt", ", ".join(tags[:10]) + "\n")
    if imgs:
        (pkg / "images").mkdir(parents=True, exist_ok=True)
        for p in imgs:
            shutil.copy(p, pkg / "images" / p.name)
    write(pkg / "checklist.txt", "\n".join([
        "□ 숫자(순위·가격)가 사이트의 같은 날짜 기록과 같은지 한 번 확인",
        "□ '최저가 보장', '무조건' 같은 단정 표현이 없는지",
        "□ 링크는 본문 끝 한 번만(카페는 본문 대신 댓글에, 카페 규칙 우선)",
        "□ 협찬·광고가 아니라는 문장 유지",
        "□ 같은 글을 여러 블로그·카페에 그대로 복사하지 않기(유사문서 처리)",
    ]) + "\n")
    log_line("naver_publish", mode="manual-package", folder=str(pkg), images=len(imgs), tags=len(tags))


if __name__ == "__main__":
    main()
