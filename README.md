# 먹을지도

저장한 식당을 지역과 메뉴로 검색하고 지도에서 확인하는 로컬 웹앱입니다.

[도메인별 데이터 설계](docs/design/README.md)

Node.js 22 이상과 Python 3이 설치된 환경에서 실행합니다.

```sh
npm ci
npm test
npm start
```

[첫 화면](http://127.0.0.1:8176/hanip.html)과 [예시 지도](http://127.0.0.1:8176/preview.html)를 열어 확인합니다. 지도와 외부 장소 검색에는 인터넷 연결이 필요합니다. 기존 저장 목록을 유지하려면 같은 브라우저와 주소를 사용합니다.

화면과 검색은 src/app.html, 지도는 src/map.js, 스타일은 src/extra.css에서 수정합니다. npm run build로 public/hanip.html을 다시 생성합니다. 예시 식당 좌표는 [Michelin My Maps](https://github.com/ngshiheng/michelin-my-maps)를 참고했습니다. 지도 출처와 라이브러리 라이선스는 빌드한 파일에 포함됩니다.

브랜치와 배포 규칙은 [AGENTS.md](AGENTS.md)를 참고합니다.
## 카카오 계정과 PostgreSQL

Spring Boot 서버가 웹 화면과 API를 같은 주소에서 제공합니다. 카카오의 고유 사용자 ID로 회원을 식별하고, 처음 목록을 열 때 회원과 빈 목록을 생성합니다. 이메일이나 닉네임 수집은 필요하지 않습니다.

1. 카카오 개발자 콘솔에서 앱의 카카오 로그인을 활성화하고 REST API 키 및 클라이언트 시크릿을 준비합니다. 개발용 Redirect URI는 `http://localhost:8080/login/oauth2/code/kakao`입니다.
2. 저장소 루트의 로컬 `.env`에 `DATABASE_PASSWORD`, `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`을 설정합니다. 이 파일은 Git에서 제외됩니다.
3. `docker compose up --build -d`로 실행하고 [로컬 앱](http://localhost:8080/)에서 **카카오로 시작하기**를 누릅니다. PostgreSQL 데이터는 Docker 볼륨에 저장됩니다.

운영 시 같은 HTTPS 도메인에서 서버와 화면을 제공하고, 해당 도메인의 콜백을 콘솔과 `KAKAO_REDIRECT_URI`에 등록합니다. `COOKIE_SECURE=true`를 설정하세요. 로그인 세션은 현재 단일 서버 메모리에 있으므로 재시작하면 다시 로그인해야 합니다.

`GET /api/session`은 로그인 상태와 CSRF 토큰을 반환합니다. 로그인 후 `GET /api/lists`로 목록과 revision을 읽고 `PUT /api/lists`에 조회한 member, revision, 전체 목록을 보내 저장합니다. 변경 요청은 세션 쿠키와 X-CSRF-TOKEN 헤더를 사용합니다. 동시 수정 시 서버는 409를 반환합니다.
