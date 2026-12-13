package ra.demo;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.util.UriComponentsBuilder;
import ra.demo.controller.common.AuthController;
import ra.demo.model.entity.RefreshToken;
import ra.demo.model.entity.User;
import ra.demo.security.CustomUserDetails;
import ra.demo.security.JwtTokenProvider;
import ra.demo.security.OAuth2AuthenticationSuccessHandler;
import ra.demo.service.RefreshTokenService;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthHandoffTests {
    @Test
    void callbackExchangesOnceInTheSameSessionAndSetsPrivateRefreshCookie() throws Exception {
        var handler = new OAuth2AuthenticationSuccessHandler();
        var controller = new AuthController();
        var jwt = mock(JwtTokenProvider.class);
        var refresh = mock(RefreshTokenService.class);
        var redirect = "https://frontend.example/oauth2/redirect";
        ReflectionTestUtils.setField(handler, "redirectUri", redirect);
        ReflectionTestUtils.setField(controller, "frontendRedirect", redirect);
        ReflectionTestUtils.setField(controller, "jwt", jwt);
        ReflectionTestUtils.setField(controller, "refreshTokens", refresh);
        var user = User.builder().id(7L).email("test@example.com").build();
        when(jwt.generateToken(user.getEmail())).thenReturn("test-access");
        when(refresh.createRefreshToken(7L)).thenReturn(RefreshToken.builder().token("test-refresh").build());
        var request = new MockHttpServletRequest();
        var response = new MockHttpServletResponse();
        handler.onAuthenticationSuccess(request, response, new UsernamePasswordAuthenticationToken(new CustomUserDetails(user), null));
        var params = UriComponentsBuilder.fromUriString(response.getRedirectedUrl()).build().getQueryParams();
        assertEquals(java.util.Set.of("code"), params.keySet());
        var body = Map.of("code", params.getFirst("code"));
        assertEquals(401, controller.exchange(body, new MockHttpServletRequest(), response).getStatusCode().value());
        var result = controller.exchange(body, request, response);
        assertEquals(Map.of("accessToken", "test-access"), result.getBody());
        String cookie = response.getHeader("Set-Cookie");
        assertTrue(cookie.contains("HttpOnly") && cookie.contains("Secure") && cookie.contains("SameSite=Lax"));
        assertEquals(401, controller.exchange(body, request, response).getStatusCode().value());
    }
}
