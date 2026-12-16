#!/bin/bash
# AI 회사 연결기 (맥) — 터미널에 한 줄 붙여넣기:  curl -fsSL https://sw391011-png.github.io/ai-company/bridge/mac.sh | bash
set -e
DIR="$HOME/.aico"; mkdir -p "$DIR"
echo ""; echo "  🏢 AI 회사 연결기"; echo ""
if ! command -v node >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then echo "  [1/3] Node.js 설치 중…"; brew install node
  else echo "  Node.js 가 필요해요. 열리는 페이지에서 LTS를 설치한 뒤 이 명령을 다시 실행해 주세요."; open "https://nodejs.org/ko"; exit 1; fi
fi
echo "  [1/3] Node.js 준비 완료"
echo "  [2/3] 연결기 받는 중…"
curl -fsSL "https://sw391011-png.github.io/ai-company/bridge/aico-bridge.mjs" -o "$DIR/aico-bridge.mjs"
if ! command -v claude >/dev/null 2>&1 && ! command -v codex >/dev/null 2>&1 && ! command -v gemini >/dev/null 2>&1; then
  echo ""; echo "  AI 프로그램이 없어 무료 Gemini CLI를 설치해요. (Google 로그인 후 /quit 입력)"
  npm install -g @google/gemini-cli && gemini < /dev/tty || true
fi
echo "  [3/3] 연결기를 켭니다. 브라우저에서 AI 회사가 열리면 끝이에요!"
exec node "$DIR/aico-bridge.mjs" --open
