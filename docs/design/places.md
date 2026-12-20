# 가게

## 현재 구현

가게 마스터 테이블은 없다. 가게 이름과 좌표가 개인 목록 또는 시드에 들어 있다. 이 상태에서 이름만으로 별점이나 메뉴를 매칭하면 동명이점과 지점을 섞을 수 있다.

## 확장 제안

| 테이블 | 주요 컬럼과 제약 |
| --- | --- |
| `places` | `id` bigint identity PK, `name` text NOT NULL, `address` text, `latitude`, `longitude` double precision NOT NULL, `created_at`, `updated_at` timestamptz. 위·경도 범위 CHECK |
| `place_external_ids` | `provider` text, `external_id` text를 복합 PK로 사용. `place_id` bigint NOT NULL FK → places.id |

같은 제공자의 같은 장소 ID는 하나의 가게에만 연결한다. 좌표와 이름은 연결 후보를 찾는 단서로 쓰고, 검증되지 않은 후보는 합치지 않는다. 지점별로 별도 장소 ID를 사용한다. 제공자 ID가 없는 가게도 내부 ID를 받을 수 있다. 추후 주변 검색이 필요하면 실제 조회 요구에 맞춰 공간 인덱스를 추가한다.

기존 JSON 목록은 한꺼번에 재작성하지 않는다. 검증된 시드부터 연결하고, 나머지는 기존 좌표·이름으로 동작하게 둔다.
