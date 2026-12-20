CREATE TABLE places (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> ''),
  identity_name text GENERATED ALWAYS AS (lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g')))) STORED,
  latitude numeric(8,6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (identity_name, latitude, longitude)
);

-- Extract only well-formed places. Legacy items without valid coordinates stay intact.
CREATE FUNCTION saved_place_candidates(folders jsonb)
RETURNS TABLE(name text, latitude numeric, longitude numeric)
LANGUAGE sql IMMUTABLE AS $$
  SELECT item->>'n', round((item->>'x')::numeric, 6), round((item->>'y')::numeric, 6)
  FROM jsonb_array_elements(folders) folder
  CROSS JOIN LATERAL jsonb_array_elements(folder->'items') item
  WHERE CASE WHEN jsonb_typeof(item->'n') = 'string'
    AND jsonb_typeof(item->'x') = 'number' AND jsonb_typeof(item->'y') = 'number'
    THEN btrim(regexp_replace(item->>'n', '[[:space:]]+', ' ', 'g')) <> ''
      AND (item->>'x')::numeric BETWEEN -90 AND 90
      AND (item->>'y')::numeric BETWEEN -180 AND 180
    ELSE false END
$$;

CREATE FUNCTION link_saved_places(folders jsonb) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(jsonb_agg(
    CASE WHEN jsonb_typeof(folder->'items') = 'array' THEN
      jsonb_set(folder, '{items}', (
        SELECT COALESCE(jsonb_agg(
          CASE WHEN place.id IS NULL THEN item ELSE jsonb_set(item, '{placeId}', to_jsonb(place.id)) END
          ORDER BY item_position), '[]'::jsonb)
        FROM jsonb_array_elements(folder->'items') WITH ORDINALITY AS entries(item, item_position)
        LEFT JOIN places place ON place.identity_name = lower(btrim(regexp_replace(item->>'n', '[[:space:]]+', ' ', 'g')))
          AND place.latitude = CASE WHEN jsonb_typeof(item->'x') = 'number' THEN round((item->>'x')::numeric, 6) END
          AND place.longitude = CASE WHEN jsonb_typeof(item->'y') = 'number' THEN round((item->>'y')::numeric, 6) END
      ))
    ELSE folder END
    ORDER BY folder_position), '[]'::jsonb)
  FROM jsonb_array_elements(folders) WITH ORDINALITY AS entries(folder, folder_position)
$$;

INSERT INTO places (name, latitude, longitude)
SELECT candidate.name, candidate.latitude, candidate.longitude
FROM saved_collections collection
CROSS JOIN LATERAL saved_place_candidates(collection.lists) candidate
ORDER BY lower(btrim(regexp_replace(candidate.name, '[[:space:]]+', ' ', 'g'))), candidate.latitude, candidate.longitude, candidate.name
ON CONFLICT (identity_name, latitude, longitude) DO NOTHING;

WITH linked AS MATERIALIZED (
  SELECT member_id, link_saved_places(lists) AS lists FROM saved_collections
)
UPDATE saved_collections collection SET lists = linked.lists, revision = revision + 1
FROM linked WHERE collection.member_id = linked.member_id AND collection.lists IS DISTINCT FROM linked.lists;
