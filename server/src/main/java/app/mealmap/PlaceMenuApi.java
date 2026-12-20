package app.mealmap;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/places/{placeId}/menu")
class PlaceMenuApi {
    private final JdbcClient jdbc;
    PlaceMenuApi(JdbcClient jdbc) { this.jdbc = jdbc; }

    record LikeInput(@NotNull Boolean liked) {}
    record MenuItem(long id, String name, Integer priceKrw, String sourceUrl, long likeCount, boolean liked, boolean topPick) {}

    @GetMapping
    List<MenuItem> read(@PathVariable long placeId, @AuthenticationPrincipal OAuth2User user) {
        return jdbc.sql("""
            WITH totals AS (
                SELECT m.id, m.name, m.price_krw, m.source_url, m.display_order, count(l.member_id) AS likes,
                   coalesce(bool_or(l.member_id = (SELECT id FROM members WHERE kakao_id = ?)), false) AS liked
                FROM place_menu_items m LEFT JOIN place_menu_likes l ON l.menu_id=m.id
                WHERE m.place_id=? AND m.is_active GROUP BY m.id
            )
            SELECT *, likes > 0 AND row_number() OVER (ORDER BY likes DESC, display_order, id) <= 3 AS top_pick
            FROM totals ORDER BY display_order,id
            """).param(1, user == null ? null : user.getName(),java.sql.Types.VARCHAR).param(2,placeId)
            .query((r,i) -> new MenuItem(r.getLong("id"),r.getString("name"),r.getObject("price_krw",Integer.class),
                r.getString("source_url"),r.getLong("likes"),r.getBoolean("liked"),r.getBoolean("top_pick"))).list();
    }

    @PutMapping("/{menuId}/like")
    @Transactional
    List<MenuItem> like(@PathVariable long placeId,@PathVariable long menuId,
                        @AuthenticationPrincipal OAuth2User user,@Valid @RequestBody LikeInput input) {
        jdbc.sql("SELECT id FROM place_menu_items WHERE id=? AND place_id=? AND is_active")
            .params(menuId,placeId).query(Long.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (input.liked()) {
            jdbc.sql("INSERT INTO members(kakao_id) VALUES (?) ON CONFLICT DO NOTHING").param(user.getName()).update();
            jdbc.sql("""
                INSERT INTO place_menu_likes(menu_id,member_id)
                SELECT ?, id FROM members WHERE kakao_id=? ON CONFLICT DO NOTHING
                """).params(menuId,user.getName()).update();
        } else {
            jdbc.sql("DELETE FROM place_menu_likes WHERE menu_id=? AND member_id=(SELECT id FROM members WHERE kakao_id=?)")
                .params(menuId,user.getName()).update();
        }
        return read(placeId,user);
    }
}
