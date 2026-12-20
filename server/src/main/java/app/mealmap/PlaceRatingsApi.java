package app.mealmap;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/places/{placeId}/rating")
class PlaceRatingsApi {
    private final JdbcClient jdbc;

    PlaceRatingsApi(JdbcClient jdbc) { this.jdbc = jdbc; }

    record RatingInput(@NotNull @Min(1) @Max(5) Integer score) {}
    record RatingSummary(BigDecimal average, long count, Integer myScore) {}

    @GetMapping
    RatingSummary read(@PathVariable long placeId, @AuthenticationPrincipal OAuth2User user) {
        return jdbc.sql("""
            SELECT round(avg(r.score), 1), count(r.score),
                max(r.score) FILTER (WHERE r.member_id = (SELECT id FROM members WHERE kakao_id = ?))
            FROM places p LEFT JOIN place_ratings r ON r.place_id = p.id
            WHERE p.id = ? GROUP BY p.id
            """).param(1, user == null ? null : user.getName(), java.sql.Types.VARCHAR).param(2,placeId)
            .query((row, index) -> new RatingSummary(row.getBigDecimal(1), row.getLong(2), row.getObject(3,Integer.class)))
            .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PutMapping
    @Transactional
    RatingSummary save(@PathVariable long placeId, @AuthenticationPrincipal OAuth2User user,
                       @Valid @RequestBody RatingInput input) {
        jdbc.sql("INSERT INTO members(kakao_id) VALUES (?) ON CONFLICT DO NOTHING").param(user.getName()).update();
        int updated = jdbc.sql("""
            INSERT INTO place_ratings(place_id, member_id, score)
            SELECT p.id, m.id, ? FROM places p CROSS JOIN members m WHERE p.id = ? AND m.kakao_id = ?
            ON CONFLICT (place_id, member_id) DO UPDATE SET score = EXCLUDED.score, updated_at = now()
            """).params(input.score(), placeId, user.getName()).update();
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return read(placeId,user);
    }
}
