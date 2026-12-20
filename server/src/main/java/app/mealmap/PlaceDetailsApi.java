package app.mealmap;

import java.math.BigDecimal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/places")
class PlaceDetailsApi {
    private final JdbcClient jdbc;
    PlaceDetailsApi(JdbcClient jdbc) { this.jdbc = jdbc; }

    record Details(long placeId,String summary,String sourceLabel,String sourceUrl) {}

    @GetMapping("/resolve")
    Details resolve(@RequestParam String name,@RequestParam BigDecimal lat,@RequestParam BigDecimal lon) {
        if (name.length()>100 || lat.precision()>30 || lon.precision()>30 || Math.abs((long)lat.scale())>30 || Math.abs((long)lon.scale())>30)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return jdbc.sql("""
            SELECT p.id,d.summary,d.source_label,d.source_url
            FROM places p LEFT JOIN place_descriptions d ON d.place_id=p.id
            WHERE p.identity_name=lower(btrim(regexp_replace(?, '[[:space:]]+', ' ', 'g')))
              AND p.latitude=round(?,6) AND p.longitude=round(?,6)
            """).params(name,lat,lon).query((r,i)->new Details(r.getLong(1),r.getString(2),r.getString(3),r.getString(4)))
            .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
