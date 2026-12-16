@echo off
chcp 65001 >nul
title AI 회사 연결기
echo.
echo  ==============================================
echo    AI 회사 연결기 - 더블클릭 한 번으로 연결
echo  ==============================================
echo.
set "DIR=%LOCALAPPDATA%\aico"
if not exist "%DIR%" mkdir "%DIR%"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%APPDATA%\npm"

where node >nul 2>nul
if errorlevel 1 (
  echo  [1/3] Node.js 를 설치합니다. 설치 확인 창이 뜨면 [예]를 눌러 주세요.
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
)
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js 자동 설치에 실패했어요. 열리는 페이지에서 LTS 버전을 설치한 뒤
  echo  이 파일을 다시 더블클릭해 주세요.
  start "" https://nodejs.org/ko
  pause
  exit /b
)
echo  [1/3] Node.js 준비 완료

echo  [2/3] 연결기 최신 버전을 받는 중...
curl.exe -fsSL "https://sw391011-png.github.io/ai-company/bridge/aico-bridge.mjs" -o "%DIR%\aico-bridge.mjs" >nul 2>nul
if not exist "%DIR%\aico-bridge.mjs" powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -UseBasicParsing 'https://sw391011-png.github.io/ai-company/bridge/aico-bridge.mjs' -OutFile '%DIR%\aico-bridge.mjs'" >nul 2>nul
if not exist "%DIR%\aico-bridge.mjs" (
  echo  연결기를 받지 못했어요. 인터넷 연결을 확인하고 다시 실행해 주세요.
  pause
  exit /b
)

where claude >nul 2>nul || where codex >nul 2>nul || where gemini >nul 2>nul || goto nocli
goto run

:nocli
echo.
echo  이 PC에 AI 프로그램(Claude Code, Codex, Gemini CLI)이 하나도 없어요.
echo  무료인 Gemini CLI 를 설치하면 Google 계정 로그인만으로 쓸 수 있어요.
choice /c YN /m "  Gemini CLI 를 지금 설치할까요"
if errorlevel 2 goto run
call npm.cmd install -g @google/gemini-cli
echo.
echo  곧 Gemini 창이 열려요. [Login with Google]을 고르고 브라우저에서 로그인한 뒤,
echo  Gemini 창에 /quit 를 입력하면 다음으로 넘어가요.
pause
call gemini.cmd

:run
echo  [3/3] 연결기를 켭니다. 브라우저에서 AI 회사가 열리면 끝이에요!
echo.
node "%DIR%\aico-bridge.mjs" --open
pause
