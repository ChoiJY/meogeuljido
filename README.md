# 먹을지도

저장한 식당을 지역과 메뉴로 검색하고 지도에서 확인하는 로컬 웹앱입니다.

Node.js 22 이상과 Python 3이 설치된 환경에서 실행합니다.

```sh
npm ci
npm test
npm start
```

[첫 화면](http://127.0.0.1:8176/hanip.html)과 [예시 지도](http://127.0.0.1:8176/preview.html)를 열어 확인합니다. 지도와 외부 장소 검색에는 인터넷 연결이 필요합니다. 기존 저장 목록을 유지하려면 같은 브라우저와 주소를 사용합니다.

화면과 검색은 src/app.html, 지도는 src/map.js, 스타일은 src/extra.css에서 수정합니다. npm run build로 public/hanip.html을 다시 생성합니다. 예시 식당 좌표는 [Michelin My Maps](https://github.com/ngshiheng/michelin-my-maps)를 참고했습니다. 지도 출처와 라이브러리 라이선스는 빌드한 파일에 포함됩니다.

브랜치와 배포 규칙은 [AGENTS.md](AGENTS.md)를 참고합니다.
