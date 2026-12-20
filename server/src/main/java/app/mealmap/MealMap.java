package app.mealmap;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.http.HttpStatus;

@SpringBootApplication
public class MealMap {
    public static void main(String[] args) { SpringApplication.run(MealMap.class, args); }

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(r -> r
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/places/*/rating").authenticated()
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/places/*/menu/*/like").authenticated()
                .requestMatchers("/api/lists").authenticated()
                .anyRequest().permitAll())
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .oauth2Login(o -> o.defaultSuccessUrl("/", true).failureUrl("/?login=failed"))
            .logout(l -> l.logoutUrl("/api/logout").logoutSuccessHandler((req,res,auth) -> res.setStatus(204)))
            .build();
    }
}
