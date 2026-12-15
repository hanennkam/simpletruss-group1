package smartdesk.http;

/** What a controller returns: an HTTP status and a body that is written as JSON (null = no body). */
public record Response(int status, Object body) {

    public static Response ok(Object body) {
        return new Response(200, body);
    }

    public static Response created(Object body) {
        return new Response(201, body);
    }

    public static Response noContent() {
        return new Response(204, null);
    }
}
