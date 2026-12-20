package app.mealmap;

import java.time.OffsetDateTime;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class LoginActivity {
    private final JdbcClient jdbc;

    LoginActivity(JdbcClient jdbc) { this.jdbc = jdbc; }

    record Entry(String device, OffsetDateTime at) {}

    void record(String kakaoId, String userAgent) {
        jdbc.sql("""
            INSERT INTO members(kakao_id,last_login_device,last_login_at)
            VALUES (?,?,now()) ON CONFLICT (kakao_id) DO UPDATE
            SET last_login_device = excluded.last_login_device, last_login_at = excluded.last_login_at
            """).params(kakaoId, device(userAgent)).update();
    }

    Entry latest(String kakaoId) {
        return jdbc.sql("""
            SELECT last_login_device,last_login_at FROM members WHERE kakao_id=? AND last_login_at IS NOT NULL
            """).param(kakaoId).query((row,index) ->
                new Entry(row.getString(1),row.getObject(2,OffsetDateTime.class))).optional().orElse(null);
    }

    private String device(String userAgent) {
        String agent = userAgent == null ? "" : userAgent.toLowerCase(Locale.ROOT);
        if (agent.contains("iphone")) return "iPhone";
        if (agent.contains("ipad")) return "iPad";
        if (agent.contains("android")) return "Android";
        if (agent.contains("macintosh")) return "Mac";
        if (agent.contains("windows")) return "Windows";
        if (agent.contains("linux")) return "Linux";
        return "기타 기기";
    }
}
