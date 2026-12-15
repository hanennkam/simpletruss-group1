package smartdesk.ai;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/** The real network call for {@link ClaudeClassifier}: one POST to /v1/messages with the JDK's own HTTP client. */
public final class AnthropicHttp implements ClaudeClassifier.Transport {
    private final HttpClient client = HttpClient.newHttpClient();
    private final URI endpoint;
    private final String apiKey;
    private final Duration timeout;

    public AnthropicHttp(String baseUrl, String apiKey, Duration timeout) {
        this.endpoint = URI.create(baseUrl.replaceAll("/+$", "") + "/v1/messages");
        this.apiKey = apiKey;
        this.timeout = timeout;
    }

    @Override
    public String send(String requestJson) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(endpoint)
                .timeout(timeout)
                .header("content-type", "application/json")
                .header("x-api-key", apiKey)
                .header("anthropic-version", "2023-06-01")
                .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                .build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        // Only the status is reported: the body and the key never end up in a log.
        if (response.statusCode() != 200) throw new IllegalStateException("Claude API answered HTTP " + response.statusCode());
        return response.body();
    }
}
