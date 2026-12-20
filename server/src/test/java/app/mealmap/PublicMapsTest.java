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
class PublicMapsTest {
    @Autowired JdbcClient jdbc;
    @Autowired MockMvc mvc;
    @Autowired LoginActivity activity;

    @Test void guestsCanBrowseButOnlyMembersCanLikeAndOnlyOwnersCanUnpublish() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String ownerId = "owner-" + suffix;
        String visitorId = "visitor-" + suffix;
        var owner = oauth2Login().attributes(a -> a.put("sub",ownerId));
        var visitor = oauth2Login().attributes(a -> a.put("sub",visitorId));
        activity.record(ownerId,"Mozilla iPhone");
        mvc.perform(get("/api/session").with(owner)).andExpect(jsonPath("$.lastLogin.device").value("iPhone"));
        mvc.perform(get("/api/session")).andExpect(jsonPath("$.lastLogin").doesNotExist());
        long member = jdbc.sql("SELECT id FROM members WHERE kakao_id = ?").param(ownerId).query(Long.class).single();
        jdbc.sql("INSERT INTO saved_collections(member_id,revision,lists) VALUES (?, 2, CAST(? AS jsonb))")
            .params(member,"""
                [{"title":"퇴근길","items":[{"n":"식당","l":"서울","x":37,"y":127,"t":"개인 메모"}]}]
                """).update();

        String endpoint = "/api/public-maps";
        mvc.perform(post(endpoint).with(owner).with(csrf()).contentType("application/json")
            .content("{\"revision\":1,\"folderIndex\":0}")).andExpect(status().isConflict());
        mvc.perform(post(endpoint).with(owner).with(csrf()).contentType("application/json")
            .content("{\"revision\":2,\"folderIndex\":0}")).andExpect(status().isCreated());
        UUID id = jdbc.sql("SELECT id FROM public_maps WHERE owner_id = ?").param(member).query(UUID.class).single();
        String map = endpoint+"/"+id;
        mvc.perform(get(endpoint)).andExpect(status().isOk()).andExpect(jsonPath("$[0].placeCount").value(1));
        mvc.perform(get(map)).andExpect(status().isOk()).andExpect(jsonPath("$.items[0].n").value("식당"))
            .andExpect(jsonPath("$.items[0].t").doesNotExist()).andExpect(jsonPath("$.owner").value(false));
        String like = map+"/like";
        mvc.perform(put(like).with(csrf()).contentType("application/json").content("{\"liked\":true}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(put(like).with(visitor).contentType("application/json").content("{\"liked\":true}"))
            .andExpect(status().isForbidden());
        for (int attempt=0;attempt<2;attempt++) {
            mvc.perform(put(like).with(visitor).with(csrf()).contentType("application/json").content("{\"liked\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.likeCount").value(1)).andExpect(jsonPath("$.liked").value(true));
        }
        mvc.perform(get(map)).andExpect(jsonPath("$.likeCount").value(1)).andExpect(jsonPath("$.liked").value(false));
        mvc.perform(put(like).with(visitor).with(csrf()).contentType("application/json").content("{\"liked\":false}"))
            .andExpect(jsonPath("$.likeCount").value(0));
        mvc.perform(delete(map).with(visitor).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(delete(map).with(owner).with(csrf())).andExpect(status().isNoContent());
        mvc.perform(get(map)).andExpect(status().isNotFound());
    }
}
