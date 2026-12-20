CREATE TABLE public_maps (
  id uuid PRIMARY KEY,
  owner_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  title text NOT NULL,
  items jsonb NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX public_maps_published_idx ON public_maps (published_at DESC, id);

CREATE TABLE public_map_likes (
  public_map_id uuid NOT NULL REFERENCES public_maps(id) ON DELETE CASCADE,
  member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (public_map_id, member_id)
);

INSERT INTO places(name,latitude,longitude) VALUES ('유림면',37.56419,126.9761)
ON CONFLICT (identity_name,latitude,longitude) DO NOTHING;

INSERT INTO place_descriptions(place_id,summary,source_label,source_url)
SELECT id, '1960년 문을 열어 3대째 이어온 서소문 메밀국숫집이에요. 봉평산 메밀로 만든 면과 반건조 멸치로 우린 국물이 특징이며, 서울미래유산에 선정됐어요.',
       '서울미래유산', 'https://futureheritage.seoul.go.kr/futureHeritageMeet/futureHeritage/view.do?htNo=2263'
FROM places WHERE identity_name='유림면' AND latitude=37.56419 AND longitude=126.9761
ON CONFLICT (place_id) DO NOTHING;
