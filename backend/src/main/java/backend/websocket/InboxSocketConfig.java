package backend.websocket;

import backend.security.SessionAuthentication;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.*;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.config.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.socket.config.annotation.*;

import java.util.concurrent.ConcurrentHashMap;

@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class InboxSocketConfig implements WebSocketMessageBrokerConfigurer {
    private final JwtDecoder decoder;
    private final SessionAuthentication sessions;
    private final ConcurrentHashMap<String, Jwt> connected = new ConcurrentHashMap<>();

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/api/ws").setAllowedOrigins("http://localhost:5173", "http://localhost:4173",
                "http://127.0.0.1:5173", "http://127.0.0.1:4173");
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/queue");
        registry.setPreservePublishOrder(true);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                var frame = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (frame == null) throw denied();
                if (frame.getMessageType() == SimpMessageType.HEARTBEAT) return message;
                String id = frame.getSessionId();
                switch (frame.getCommand()) {
                    case CONNECT, STOMP -> {
                        String auth = frame.getFirstNativeHeader("Authorization");
                        if (auth == null || !auth.startsWith("Bearer ")) throw denied();
                        Jwt jwt = decoder.decode(auth.substring(7));
                        if (Boolean.TRUE.equals(jwt.getClaim("admin"))) throw denied();
                        frame.setUser(sessions.authenticate(jwt));
                        if (connected.putIfAbsent(id, jwt) != null) throw denied();
                    }
                    case SUBSCRIBE -> {
                        Jwt jwt = connected.get(id);
                        boolean allowed = "/user/queue/inbox".equals(frame.getDestination())
                                || "/user/queue/notifications".equals(frame.getDestination());
                        if (!allowed || jwt == null
                                || frame.getUser() == null || !jwt.getSubject().equals(frame.getUser().getName())
                                || !sessions.active(jwt)) throw denied();
                    }
                    case DISCONNECT -> connected.remove(id);
                    case UNSUBSCRIBE -> { }
                    default -> throw denied();
                }
                return message;
            }
        });
    }

    // A token can expire or be revoked while the socket remains connected.
    @Override
    public void configureClientOutboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                if (SimpMessageHeaderAccessor.getMessageType(message.getHeaders()) == SimpMessageType.MESSAGE) {
                    Jwt jwt = connected.get(SimpMessageHeaderAccessor.getSessionId(message.getHeaders()));
                    if (jwt == null || !sessions.active(jwt)) return null;
                }
                return message;
            }
        });
    }

    private AccessDeniedException denied() {
        return new AccessDeniedException("Inbox unavailable");
    }
}
