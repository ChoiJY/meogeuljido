# 가게 메뉴

**상태** 미구현. 작업 브랜치는 `feature/place-menu`를 사용한다.

`place_menu_items`는 `id` bigint identity PK와 `place_id` bigint FK를 갖는다. `name`은 text NOT NULL, `price_krw`는 integer nullable 및 0 이상 CHECK다. `source_url` text와 `verified_at` timestamptz로 근거와 확인 시점을 남기고, `display_order`와 `is_active`로 표시 순서와 노출 여부를 관리한다. `(place_id, is_active, display_order)` 인덱스를 둔다.

첫 버전은 확인 가능한 공식 메뉴판을 바탕으로 운영자가 등록한다. 가격을 모르면 공란 또는 ‘가격 문의’로 표시한다. 상품명만 같고 크기나 구성이 다를 수 있어 이름의 유일성은 강제하지 않는다. 활성 메뉴가 없으면 상세 화면의 메뉴 영역을 숨긴다.

검증할 사례는 가게별 목록 분리, 순서, 미확인 가격, 비활성 메뉴 숨김이다.
