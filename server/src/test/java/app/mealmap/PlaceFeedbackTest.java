package app.mealmap;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PlaceFeedbackTest {
    @Autowired JdbcClient jdbc;
    @Autowired MockMvc mvc;

    @Test void ratingsAreEditableAndOnlyThreeLikedMenusReceiveBadges() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var alice = oauth2Login().attributes(a -> a.put("sub","alice-"+suffix));
        var bob = oauth2Login().attributes(a -> a.put("sub","bob-"+suffix));
        long place = jdbc.sql("INSERT INTO places(name,latitude,longitude) VALUES (?,37,127) RETURNING id")
            .param("테스트-"+suffix).query(Long.class).single();
        String rating = "/api/places/"+place+"/rating";
        mvc.perform(get(rating)).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(0));
        mvc.perform(put(rating).with(csrf()).contentType("application/json").content("{\"score\":5}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(put(rating).with(alice).contentType("application/json").content("{\"score\":5}"))
            .andExpect(status().isForbidden());
        mvc.perform(put(rating).with(alice).with(csrf()).contentType("application/json").content("{\"score\":6}"))
            .andExpect(status().isBadRequest());
        mvc.perform(put(rating).with(alice).with(csrf()).contentType("application/json").content("{\"score\":5}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.myScore").value(5));
        mvc.perform(put(rating).with(bob).with(csrf()).contentType("application/json").content("{\"score\":3}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.average").value(4.0));
        mvc.perform(put(rating).with(alice).with(csrf()).contentType("application/json").content("{\"score\":4}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.average").value(3.5)).andExpect(jsonPath("$.count").value(2));
        mvc.perform(get(rating).with(bob)).andExpect(jsonPath("$.myScore").value(3));

        String menu = "/api/places/"+place+"/menu";
        long[] ids = new long[4];
        for (int i=0;i<ids.length;i++) {
            ids[i] = jdbc.sql("""
                INSERT INTO place_menu_items(place_id,name,source_url,display_order)
                VALUES (?,?,'https://example.com/menu',?) RETURNING id
                """).params(place,"메뉴 "+i,i).query(Long.class).single();
            mvc.perform(put(menu+"/"+ids[i]+"/like").with(alice).with(csrf()).contentType("application/json").content("{\"liked\":true}"))
                .andExpect(status().isOk());
        }
        mvc.perform(put(menu+"/"+ids[0]+"/like").with(alice).with(csrf()).contentType("application/json").content("{\"liked\":true}"))
            .andExpect(jsonPath("$[0].likeCount").value(1));
        mvc.perform(get(menu)).andExpect(jsonPath("$[0].topPick").value(true)).andExpect(jsonPath("$[1].topPick").value(true))
            .andExpect(jsonPath("$[2].topPick").value(true)).andExpect(jsonPath("$[3].topPick").value(false));
        mvc.perform(put(menu+"/"+ids[0]+"/like").with(alice).with(csrf()).contentType("application/json").content("{\"liked\":false}"))
            .andExpect(jsonPath("$[0].likeCount").value(0)).andExpect(jsonPath("$[0].topPick").value(false))
            .andExpect(jsonPath("$[3].topPick").value(true));
    }
}
