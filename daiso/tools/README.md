# 랭킹킹 정적 목록 갱신

몰별 JSON을 갱신하고 같은 커밋에 초기 HTML을 반영할 때 저장소 루트에서 실행합니다.

```sh
python3 daiso/tools/build_static.py
python3 daiso/tools/build_static.py --check
```

홈의 다이소 급상승 목록, 몰별 페이지, 출처 안내, 사이트맵을 갱신합니다. 기존 랭킹 앱은 기존 JSON을 읽습니다. 외부 수집기에서 이 명령을 JSON 갱신 뒤에 호출하면 HTML도 함께 갱신됩니다. 가격·순위 분석 글은 관측 날짜가 고정된 편집 글이므로 이 명령이 덮어쓰지 않습니다.
