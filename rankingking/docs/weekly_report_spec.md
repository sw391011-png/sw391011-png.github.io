# 주간 리포트 스펙

- 경로: rankingking/report/weekly/{YYYY-WW}/index.html (기존 rankingking/weekly/와 별개, 추가만)
- 템플릿: rankingking/templates/weekly_report.html, 스타일 rankingking/styles/report.css
- 생성: scripts/build_weekly_report.py --input top5.json, og:image scripts/report_og_image.py (1200x630)
- 자동화: .github/workflows/weekly_report.yml, 월요일 09:00 KST(cron 0 0 * * 1 UTC), 입력 rankingking/social/top5.json 있을 때만 생성·커밋
- 공유: X 공유 링크, 홈 링크, og 태그
- QA: docs/qa_checklists.md 주간 리포트 항목
