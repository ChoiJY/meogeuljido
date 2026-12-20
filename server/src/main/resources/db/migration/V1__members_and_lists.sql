CREATE TABLE members (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kakao_id text NOT NULL UNIQUE,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE saved_collections (
  member_id bigint PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  revision bigint NOT NULL DEFAULT 0,
  lists jsonb NOT NULL DEFAULT '[{"title":"내 맛집","items":[]}]'::jsonb
);
