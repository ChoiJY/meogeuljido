CREATE TABLE place_ratings (
  place_id bigint NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  score smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (place_id, member_id)
);
CREATE INDEX place_ratings_member_idx ON place_ratings(member_id);
