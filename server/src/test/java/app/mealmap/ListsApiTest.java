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
    @Test void identicalPlacesAcrossMembersReuseIdAndKeepPrivateFields() throws Exception {
        String firstUser = "place-first-" + java.util.UUID.randomUUID();
        String secondUser = "place-second-" + java.util.UUID.randomUUID();
        var first = oauth2Login().attributes(a -> a.put("sub",firstUser));
        var second = oauth2Login().attributes(a -> a.put("sub",secondUser));
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        long[] linkedIds = new long[2];
        var devices = java.util.List.of(first,second);
        for (int i=0;i<devices.size();i++) {
            var device = devices.get(i);
            String original = mvc.perform(get("/api/lists").with(device)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
            long member = mapper.readTree(original).path("member").asLong();
            String payload = """
                {"member":%d,"revision":0,"lists":[{"title":"내 맛집","items":[
                  {"n":"%s","x":37.5567213,"y":126.911222,"t":"메모-%d","placeId":999999999},
                  {"n":"테스트 가게","x":37.556820,"y":126.911222}
                ]}]}
                """.formatted(member,i==0?"테스트 가게":"  테스트   가게  ",i);
            String response = mvc.perform(put("/api/lists").with(device).with(csrf())
                .contentType("application/json").content(payload)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
            var items = mapper.readTree(response).path("lists").get(0).path("items");
            linkedIds[i] = items.get(0).path("placeId").asLong();
            org.junit.jupiter.api.Assertions.assertTrue(linkedIds[i]>0);
            org.junit.jupiter.api.Assertions.assertNotEquals(999999999L,linkedIds[i]);
            org.junit.jupiter.api.Assertions.assertNotEquals(linkedIds[i],items.get(1).path("placeId").asLong());
            mvc.perform(get("/api/lists").with(device)).andExpect(jsonPath("$.lists[0].items[0].t").value("메모-"+i))
                .andExpect(jsonPath("$.lists[0].items[0].placeId").value(linkedIds[i]));
        }
        org.junit.jupiter.api.Assertions.assertEquals(linkedIds[0], linkedIds[1]);
    }
}
