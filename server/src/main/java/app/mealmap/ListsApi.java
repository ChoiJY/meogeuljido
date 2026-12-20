package app.mealmap;

import com.fasterxml.jackson.databind.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ListsApi {
    private final JdbcClient jdbc;
    private final ObjectMapper json;
    private final LoginActivity loginActivity;
    ListsApi(JdbcClient jdbc, ObjectMapper json, LoginActivity loginActivity) {
        this.jdbc = jdbc;
        this.json = json;
        this.loginActivity = loginActivity;
    }

    record Place(@NotBlank @Size(max=100) String n, @Size(max=500) String l,
                 @Size(max=500) String t, @Size(max=100) String city,
                 @NotNull @DecimalMin("-90") @DecimalMax("90") Double x,
                 @NotNull @DecimalMin("-180") @DecimalMax("180") Double y, @Positive Long placeId) {}
    record Folder(@NotBlank @Size(max=100) String title, @NotNull @Size(max=2000) List<@NotNull @Valid Place> items) {}
    record Change(@NotNull @Positive Long member, @NotNull @PositiveOrZero Long revision, @NotEmpty @Size(max=100) List<@NotNull @Valid Folder> lists) {}

    @GetMapping("/session")
    Map<String,Object> session(@AuthenticationPrincipal OAuth2User user, CsrfToken csrf) {
        var latest = user == null ? null : loginActivity.latest(user.getName());
        if (latest == null) return Map.of("authenticated", user != null, "csrf", csrf.getToken());
        return Map.of("authenticated", true, "csrf", csrf.getToken(), "lastLogin", latest);
    }

    @GetMapping("/lists")
    @Transactional
    Map<String,Object> read(@AuthenticationPrincipal OAuth2User user) {
        jdbc.sql("INSERT INTO members(kakao_id) VALUES (?) ON CONFLICT DO NOTHING").param(user.getName()).update();
        long id = jdbc.sql("SELECT id FROM members WHERE kakao_id=?").param(user.getName()).query(Long.class).single();
        jdbc.sql("INSERT INTO saved_collections(member_id) VALUES (?) ON CONFLICT DO NOTHING").param(id).update();
        return jdbc.sql("SELECT revision, lists::text FROM saved_collections WHERE member_id=?").param(id)
            .query((row,index) -> {
                try {return Map.<String,Object>of("member", id, "revision", row.getLong(1), "lists",json.readTree(row.getString(2)));}
                catch (java.io.IOException ex) {throw new IllegalStateException(ex);}
            }).single();
    }

    @PutMapping("/lists")
    @Transactional
    Map<String,Object> save(@AuthenticationPrincipal OAuth2User user, @Valid @RequestBody Change change) throws java.io.IOException {
        String payload = json.writeValueAsString(change.lists());
        if (payload.length()>2_000_000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        jdbc.sql("""
            INSERT INTO places (name, latitude, longitude)
            SELECT name, latitude, longitude FROM saved_place_candidates(CAST(? AS jsonb))
            ORDER BY lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))), latitude, longitude, name
            ON CONFLICT (identity_name, latitude, longitude) DO NOTHING
            """).param(payload).update();
        return jdbc.sql("""
            UPDATE saved_collections SET lists=link_saved_places(CAST(? AS jsonb)), revision=revision+1
            WHERE member_id=(SELECT id FROM members WHERE kakao_id=?) AND member_id=? AND revision=?
            RETURNING revision, lists::text
            """).params(payload,user.getName(),change.member(),change.revision())
            .query((row,index) -> {
                try {return Map.<String,Object>of("revision", row.getLong(1), "lists", json.readTree(row.getString(2)));}
                catch (java.io.IOException ex) {throw new IllegalStateException(ex);}
            }).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT));
    }
}
