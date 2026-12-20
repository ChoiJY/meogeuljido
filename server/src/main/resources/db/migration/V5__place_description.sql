CREATE TABLE place_descriptions (
  place_id bigint PRIMARY KEY REFERENCES places(id) ON DELETE CASCADE,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 300),
  source_label text NOT NULL,
  source_url text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO place_descriptions(place_id,summary,source_label,source_url)
SELECT id, '걸쭉한 국물의 칼국수와 만두로 알려진 명동의 국수집이에요. 비빔국수도 먹을 수 있어요.',
       '서울관광재단 Visit Seoul', 'https://korean.visitseoul.net/restaurants/%EB%AA%85%EB%8F%99%EA%B5%90%EC%9E%90_/8570'
FROM places WHERE identity_name='명동교자' AND latitude=37.563470 AND longitude=126.984552;
