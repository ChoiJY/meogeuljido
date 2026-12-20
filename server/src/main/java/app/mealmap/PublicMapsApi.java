package app.mealmap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/public-maps")
class PublicMapsApi {
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    PublicMapsApi(JdbcClient jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    record Publication(@NotNull @PositiveOrZero Long revision, @NotNull @PositiveOrZero @Max(99) Integer folderIndex) {}
    record Like(@NotNull Boolean liked) {}
    record Summary(UUID id, String title, int placeCount, long likeCount) {}
    record PublicMap(UUID id, String title, JsonNode items, long likeCount, boolean liked, boolean owner) {}

    @GetMapping
    List<Summary> discover() {
        return jdbc.sql("""
            SELECT p.id, p.title, jsonb_array_length(p.items), count(l.member_id)
            FROM public_maps p LEFT JOIN public_map_likes l ON l.public_map_id = p.id
            GROUP BY p.id ORDER BY p.published_at DESC, p.id LIMIT 30
            """).query((row, index) -> new Summary(row.getObject(1, UUID.class), row.getString(2),
                row.getInt(3), row.getLong(4))).list();
    }

    @GetMapping("/{id}")
    PublicMap read(@PathVariable UUID id, @AuthenticationPrincipal OAuth2User user) {
        return jdbc.sql("""
            SELECT p.id, p.title, p.items::text, count(l.member_id),
                coalesce(bool_or(l.member_id = viewer.id),false), coalesce(p.owner_id = viewer.id,false)
            FROM public_maps p LEFT JOIN members viewer ON viewer.kakao_id = ?
            LEFT JOIN public_map_likes l ON l.public_map_id = p.id
            WHERE p.id = ? GROUP BY p.id, viewer.id
            """).param(1, user == null ? null : user.getName(), java.sql.Types.VARCHAR).param(2,id)
            .query((row, index) -> {
                try {
                    return new PublicMap(row.getObject(1,UUID.class), row.getString(2), json.readTree(row.getString(3)),
                        row.getLong(4), row.getBoolean(5), row.getBoolean(6));
                } catch (java.io.IOException ex) {
                    throw new IllegalStateException(ex);
                }
            }).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Map<String,UUID> publish(@Valid @RequestBody Publication input, @AuthenticationPrincipal OAuth2User user) {
        UUID id = UUID.randomUUID();
        int inserted = jdbc.sql("""
            INSERT INTO public_maps(id,owner_id,title,items)
            SELECT ?, c.member_id, folder->>'title',
                (SELECT jsonb_agg(jsonb_build_object(
                    'n',item->'n','l',item->'l','x',item->'x','y',item->'y','city',item->'city','placeId',item->'placeId'
                ) ORDER BY position) FROM jsonb_array_elements(folder->'items') WITH ORDINALITY AS entries(item,position))
            FROM saved_collections c JOIN members m ON m.id = c.member_id
            CROSS JOIN LATERAL (SELECT c.lists -> CAST(? AS integer) AS folder) selected
            WHERE m.kakao_id = ? AND c.revision = ? AND jsonb_array_length(folder->'items') > 0
            """).params(id,input.folderIndex(),user.getName(),input.revision()).update();
        if (inserted == 0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return Map.of("id",id);
    }

    @PutMapping("/{id}/like")
    @Transactional
    PublicMap like(@PathVariable UUID id, @Valid @RequestBody Like input, @AuthenticationPrincipal OAuth2User user) {
        jdbc.sql("SELECT id FROM public_maps WHERE id = ? FOR KEY SHARE").param(id).query(UUID.class)
            .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (input.liked()) {
            jdbc.sql("INSERT INTO members(kakao_id) VALUES (?) ON CONFLICT DO NOTHING").param(user.getName()).update();
            jdbc.sql("""
                INSERT INTO public_map_likes(public_map_id,member_id)
                SELECT ?,id FROM members WHERE kakao_id = ? ON CONFLICT DO NOTHING
                """).params(id,user.getName()).update();
        } else {
            jdbc.sql("""
                DELETE FROM public_map_likes WHERE public_map_id = ?
                AND member_id = (SELECT id FROM members WHERE kakao_id = ?)
                """).params(id,user.getName()).update();
        }
        return read(id,user);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unpublish(@PathVariable UUID id, @AuthenticationPrincipal OAuth2User user) {
        int deleted = jdbc.sql("""
            DELETE FROM public_maps WHERE id = ? AND owner_id = (SELECT id FROM members WHERE kakao_id = ?)
            """).params(id,user.getName()).update();
        if (deleted == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
