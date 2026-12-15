package smartdesk.model;

/** What the AI decided, and whether it really came from the AI ("ai") or the fallback ("fallback"). */
public record AiResult(TicketType type, String source) {
    public static final String SOURCE_AI = "ai";
    public static final String SOURCE_FALLBACK = "fallback";

    /** Used when the classifier fails or times out, so creating a ticket never fails because of AI. */
    public static final AiResult FALLBACK = new AiResult(TicketType.UNCATEGORIZED, SOURCE_FALLBACK);

    public static AiResult fromAi(TicketType type) {
        return new AiResult(type, SOURCE_AI);
    }
}
