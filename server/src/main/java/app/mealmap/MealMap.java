package app.mealmap;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpMethod;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;

@SpringBootApplication
public class MealMap {
    public static void main(String[] args) { SpringApplication.run(MealMap.class, args); }

    @Bean
    SecurityFilterChain security(HttpSecurity http, LoginActivity loginActivity) throws Exception {
        var home = new SimpleUrlAuthenticationSuccessHandler("/");
        return http.authorizeHttpRequests(r -> r
                .requestMatchers(HttpMethod.PUT, "/api/places/*/rating").authenticated()
                .requestMatchers(HttpMethod.PUT, "/api/places/*/menu/*/like").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/public-maps", "/api/public-maps/*").permitAll()
                .requestMatchers("/api/public-maps", "/api/public-maps/**").authenticated()
                .requestMatchers("/api/lists").authenticated()
                .anyRequest().permitAll())
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .oauth2Login(o -> o.successHandler((request,response,authentication) -> {
                if (authentication instanceof OAuth2AuthenticationToken token
                    && token.getAuthorizedClientRegistrationId().equals("kakao")) {
                    loginActivity.record(token.getName(), request.getHeader("User-Agent"));
                }
                home.onAuthenticationSuccess(request,response,authentication);
            }).failureUrl("/?login=failed"))
            .logout(l -> l.logoutUrl("/api/logout").logoutSuccessHandler((req,res,auth) -> res.setStatus(204)))
            .build();
    }
}
