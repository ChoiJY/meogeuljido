# 먹을지도 데이터 설계

현재 운영해 본 로컬 베타의 PostgreSQL 스키마는 회원과 저장 목록 **두 테이블**이다. 가게·별점·메뉴는 아래의 확장 설계에 해당한다. SQL 마이그레이션을 작성하거나 적용하기 전까지는 테이블이 생기지 않는다.

| 도메인 | 현재 | 확장 |
| --- | --- | --- |
| [회원과 인증](members.md) | `members` | 기존 카카오 사용자 식별 유지 |
| [저장 목록과 동기화](collections.md) | `saved_collections`의 JSONB와 revision | 장소 ID를 목록 항목에 추가 |
| [가게](places.md) | 목록마다 이름·좌표 저장 | `places`, `place_external_ids` |
| [별점](ratings.md) | 미구현 | `place_ratings` |
| [메뉴](menus.md) | 미구현 | `place_menu_items` |

구현 기준은 [베타의 실제 SQL](https://github.com/ChoiJY/meogeuljido/blob/beta/server/src/main/resources/db/migration/V1__members_and_lists.sql)이다.

```mermaid
erDiagram
    MEMBERS ||--o| SAVED_COLLECTIONS : owns
    MEMBERS ||--o{ PLACE_RATINGS : writes
    PLACES ||--o{ PLACE_RATINGS : receives
    PLACES ||--o{ PLACE_MENU_ITEMS : offers
    PLACES ||--o{ PLACE_EXTERNAL_IDS : identified_by
```

위 그림에서 `MEMBERS`, `SAVED_COLLECTIONS`만 구현되어 있다. 향후 `saved_collections.lists[].items[].placeId`는 장소를 가리키는 선택적 참조이며 JSON 내부 값이라 PostgreSQL 외래 키가 적용되지 않는다.

## 구현 순서

1. `feature/place-identity`에서 장소 ID와 출처별 식별자를 도입한다. 기존 목록은 그대로 읽을 수 있게 하고, 근거가 충분한 항목에만 장소 ID를 붙인다.
2. 장소 ID를 포함한 공통 커밋을 기준으로 `feature/place-ratings`와 `feature/place-menu`를 분리한다. 독립적으로 베타 검증한다.
3. Flyway 버전은 병합 순서에 맞춰 충돌 없이 부여하고, 기존 베타 데이터 복사본에서 업그레이드와 재조회부터 검증한다.
