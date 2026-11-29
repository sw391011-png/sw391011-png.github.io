#!/usr/bin/env bash
# terms-watch 배포 스크립트
# 사용법: bash projects/terms-watch/deploy.sh [owner/repo]
# 전제: 대상 저장소가 이미 존재해야 합니다(GitHub App 권한상 저장소 생성은 불가).
set -uo pipefail

OWNER_REPO="${1:-sw391011-png/terms-watch}"
OWNER="${OWNER_REPO%%/*}"
REPO="${OWNER_REPO##*/}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
URL="https://${OWNER}.github.io/${REPO}/"

echo "== 1) 저장소 확인: ${OWNER_REPO}"
if ! gh api "repos/${OWNER_REPO}" --jq '.full_name' 2>/dev/null; then
  echo "!! 저장소 ${OWNER_REPO} 에 접근할 수 없습니다. 먼저 https://github.com/new 에서 공개 저장소를 만들어 주세요."
  exit 1
fi

echo "== 2) 로컬 커밋 준비"
cd "$DIR" || exit 1
if [ ! -d .git ]; then
  git init -q -b main
  git config user.name "${OWNER}"
  git config user.email "${OWNER}@users.noreply.github.com"
fi
git add -A
git -c user.name="${OWNER}" -c user.email="${OWNER}@users.noreply.github.com" commit -q -m "약관·혜택 변경 비교 프로토타입 배포" || echo "(변경 없음)"

echo "== 3) push"
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "https://github.com/${OWNER_REPO}.git"
else
  git remote add origin "https://github.com/${OWNER_REPO}.git"
fi
git push -u origin main || { echo "!! push 실패"; exit 1; }

echo "== 4) GitHub Pages 활성화 시도 (API)"
if gh api -X POST "repos/${OWNER_REPO}/pages" \
    -f "source[branch]=main" -f "source[path]=/" 2>/tmp/pages_err; then
  echo "   Pages 활성화 요청 성공 (branch: main, path: /)"
else
  echo "   API 활성화 불가: $(tr -d '\n' < /tmp/pages_err | cut -c1-200)"
  echo "   → Actions 워크플로(.github/workflows/deploy-pages.yml)로 배포를 시도합니다."
fi

echo "== 5) 배포 확인 (최대 5분 대기)"
for i in $(seq 1 30); do
  code=$(curl -s -o /tmp/terms_watch_check.html -w '%{http_code}' -L "$URL")
  if [ "$code" = "200" ] && grep -q "뭐가 바뀌었지" /tmp/terms_watch_check.html; then
    echo "   OK HTTP $code · 한국어 본문 확인 · $URL"
    exit 0
  fi
  echo "   ... 대기 중 ($i/30) HTTP $code"
  sleep 10
done
echo "!! 배포 확인 실패. Pages 설정: https://github.com/${OWNER_REPO}/settings/pages"
exit 2
