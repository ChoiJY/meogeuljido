# 가게

## 현재 구현

Flyway V2가 `places`를 생성한다. 컬럼은 `id`(bigint identity PK), `name`(text), `identity_name`(정규화된 이름), `latitude`·`longitude`(소수점 6자리, 범위 CHECK), `created_at`(timestamptz)이다.

- 이름의 앞뒤 공백과 반복 공백을 정리하고 소문자로 변환한 뒤, 소수점 6자리로 반올림한 위·경도와 묶어 유일 키로 사용한다.
- 기존 목록은 순서·이름·주소·개인 메모를 보존하면서 `placeId`만 추가한다. 새 저장은 같은 키의 ID를 재사용한다. 클라이언트가 보낸 ID로 장소를 지정할 수 없다.
- 지점·좌표가 다른 가게는 별도 ID를 받는다. 표기나 핀이 다른 동일 장소의 병합은 별도 작업이다.

## 확장 제안

`place_external_ids`에 `(provider, external_id)` 복합 PK와 `place_id` FK를 두면 제공자의 장소 ID로 확인된 가게를 연결할 수 있다. 추가 검증 전에는 이름만으로 추정한 후보를 자동 병합하지 않는다.
