package app.mealmap;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;

@SpringBootTest
@AutoConfigureMockMvc
class ListsApiTest {
    @Autowired MockMvc mvc;
    @Test void kakaoRedirectAndAccountScopedPersistence() throws Exception {
        // Fixed identifier across requests represents the same Kakao account on two devices.
        String id = java.util.UUID.randomUUID().toString();
        var alice = oauth2Login().attributes(a->a.put("sub",id));
        var bob = oauth2Login().attributes(a->a.put("sub","other-"+id));
        String changeTemplate = """
            {"member":%d,"revision":0,"lists":[{"title":"서울","items":[{"n":"국수집","x":37.56,"y":126.98}]}]}
            """;
        mvc.perform(get("/oauth2/authorization/kakao")).andExpect(status().is3xxRedirection())
            .andExpect(header().string("Location",org.hamcrest.Matchers.startsWith("https://kauth.kakao.com/oauth/authorize?")));
        mvc.perform(get("/api/lists")).andExpect(status().isUnauthorized());
        var body = mvc.perform(get("/api/lists").with(alice)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long member = new com.fasterxml.jackson.databind.ObjectMapper().readTree(body).get("member").asLong();
        String change = changeTemplate.formatted(member);
        mvc.perform(put("/api/lists").with(alice).contentType("application/json").content(change)).andExpect(status().isForbidden());
        mvc.perform(put("/api/lists").with(alice).with(csrf()).contentType("application/json").content(change))
            .andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        mvc.perform(get("/api/lists").with(oauth2Login().attributes(a->a.put("sub",id))))
            .andExpect(jsonPath("$.lists[0].items[0].n").value("국수집"));
        mvc.perform(get("/api/lists").with(bob)).andExpect(jsonPath("$.lists[0].items").isEmpty());
        mvc.perform(put("/api/lists").with(alice).with(csrf()).contentType("application/json").content(change))
            .andExpect(status().isConflict());
    }
}
