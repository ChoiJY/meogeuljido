# 간편 별점

Flyway V3로 구현했다. `GET /api/places/{placeId}/rating`은 평균, 평가 수, 로그인한 회원의 점수를 반환한다. `PUT`은 로그인과 CSRF 검증 후 기존 점수를 추가하거나 수정한다.

`place_ratings`의 PK는 `(place_id, member_id)`다. 가게와 회원에 각각 외래 키를 두고, `score`는 smallint NOT NULL 및 1~5 CHECK를 적용한다. `created_at`, `updated_at`은 timestamptz다.

- 로그인한 회원은 가게당 한 건을 작성하고 수정할 수 있다. 같은 키에 upsert한다.
- 상세 화면은 평균과 평가 수를 표시한다. 평가가 없으면 평가 수 0과 평균 null을 반환한다.
- 평균·개수는 첫 버전에서 원본 별점으로 집계한다. 다른 사람들의 평가를 보여줄 때는 개별 회원 식별자를 응답에 포함하지 않는다.
- 검증할 사례는 회원별 중복 방지, 점수 범위, 본인 별점만 수정, 다른 사용자의 평가가 집계에 반영되는지다.
