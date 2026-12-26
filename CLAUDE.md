# 작업 규칙

이 저장소는 GitHub Pages(`main` 브랜치 루트)로 바로 배포되는 한국어 생활 웹도구 모음입니다. 폴더 하나가 서비스 하나입니다(예: `lunch/` → `https://sw391011-png.github.io/lunch/`).

## 기본
- 화면 글, 커밋 메시지, PR 설명, 답변은 모두 한국어로 씁니다.
- 빌드 도구·프레임워크 없이 순수 HTML·CSS·JS로 만듭니다. 새 라이브러리나 npm 설치는 먼저 물어봅니다.
- 고친 페이지는 모바일 화면(폭 390px)에서 깨지지 않는지 확인한 뒤 커밋합니다.
- 맡은 서비스 폴더만 고칩니다. 다른 서비스 폴더와 루트 공용 파일(`index.html`, `about.html`, `privacy.html`, `contact.html`, `visit.js`)은 요청이 있을 때만 건드립니다.

## 새 서비스를 만들 때
- `<head>`에 애드센스 메타·스크립트(`ca-pub-1228559005793652`)와 `canonical`·OG 태그를 넣고, 맨 아래에 `/visit.js`를 불러옵니다. 기존 서비스(예: `lunch/index.html`)를 참고합니다.
- 루트 `sitemap.xml`에 주소를 추가합니다.

## 건드리지 말 것
- `ads.txt`, `google*.html`, `naver*.html`, `robots.txt`의 인증 줄: 광고·검색 등록용입니다.
- `stock/data/`, `lotto/data/`, `rankingking/` 의 자동 생성 파일: GitHub Actions가 자동으로 덮어씁니다. 고칠 때는 생성 스크립트(`*/tools/`, `stock/collect_stock.py`)를 고칩니다.
- `hub/`는 관리자 페이지입니다. 검색 노출이나 공개 링크를 추가하지 않습니다.
- `visit.js`의 Supabase 주소와 키는 바꾸지 않습니다.

## 확인하지 않은 정보
- 요금·혜택·제도 같은 수치는 공식 출처로 확인한 것만 넣고, 확인 못 한 것은 "확인 필요"라고 표시합니다.
