CREATE TABLE place_menu_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  place_id bigint NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> ''),
  price_krw integer CHECK (price_krw >= 0),
  source_url text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
CREATE INDEX place_menu_order_idx ON place_menu_items(place_id, is_active, display_order);

CREATE TABLE place_menu_likes (
  menu_id bigint NOT NULL REFERENCES place_menu_items(id) ON DELETE CASCADE,
  member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (menu_id, member_id)
);
CREATE INDEX place_menu_likes_member_idx ON place_menu_likes(member_id);

INSERT INTO places(name, latitude, longitude)
VALUES ('명동교자',37.563470,126.984552)
ON CONFLICT (identity_name, latitude, longitude) DO NOTHING;
INSERT INTO place_menu_items(place_id, name, source_url, display_order)
SELECT p.id, menu.name, 'https://korean.visitseoul.net/restaurants/%EB%AA%85%EB%8F%99%EA%B5%90%EC%9E%90_/8570', menu.sort
FROM places p CROSS JOIN (VALUES ('칼국수',1), ('비빔국수',2), ('만두',3)) AS menu(name,sort)
WHERE p.identity_name='명동교자' AND p.latitude=37.563470 AND p.longitude=126.984552;
