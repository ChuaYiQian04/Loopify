package backend.websocket;

public record InboxUpdate(long buyer, long seller, long conversationId, String body) {}
