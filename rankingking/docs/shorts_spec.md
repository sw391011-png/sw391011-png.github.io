# 쇼츠 15초 스펙

- 규격: 1080x1920 세로, 15초, 30fps, H.264 MP4, 무음 또는 BGM 별도 합성
- 타임라인: 표지 0-2초 / 상품 1~5위 각 2초 (2-12초) / 마무리 12-15초
- 화면: 카드뉴스(1080x1080)를 세로 캔버스 중앙 배치, 상하 먹빛청록 여백, 훅 문구 상단 20자 이내(초과 18자+…)
- 자막: 상품명·가격은 카드 안에 포함, 별도 자막은 훅 1줄만
- 출력: rankingking/social/shorts/{YYYYMMDD}/short_{YYYYMMDD}.mp4
- 생성: scripts/social_shorts.py (card_layout 재사용, ffmpeg 슬라이드쇼)
- QA: docs/qa_checklists.md 쇼츠 항목
