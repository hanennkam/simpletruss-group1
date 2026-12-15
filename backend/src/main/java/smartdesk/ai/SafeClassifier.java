package smartdesk.ai;

import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import smartdesk.model.AiResult;

/** Runs a classifier with a time limit. Never throws: any error or timeout gives AiResult.FALLBACK. */
public final class SafeClassifier {
    public static final Duration DEFAULT_TIMEOUT = Duration.ofSeconds(2);

    private static final ExecutorService POOL = Executors.newVirtualThreadPerTaskExecutor();

    private SafeClassifier() {}

    public static AiResult classify(AiClassifier classifier, String title, String description, Duration timeout) {
        Future<AiResult> result = POOL.submit(() -> classifier.classify(title, description));
        try {
            AiResult ai = result.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
            return ai != null ? ai : AiResult.FALLBACK;
        } catch (TimeoutException e) {
            result.cancel(true);
            warn("timed out after " + timeout.toMillis() + "ms");
        } catch (ExecutionException e) {
            warn(e.getCause().getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            warn("interrupted");
        }
        return AiResult.FALLBACK;
    }

    private static void warn(String reason) {
        System.err.println("[ai] classification failed, using fallback: " + reason);
    }

    /**
     * AI_MODE=fail simulates an AI outage for the demo.
     * AI_MODE=claude asks Claude (needs ANTHROPIC_API_KEY) and uses the keyword rules whenever Claude fails.
     * Default: the keyword rules only, nothing leaves this computer.
     */
    public static AiClassifier fromEnv(String aiMode) {
        if ("fail".equals(aiMode)) {
            System.err.println("[ai] AI_MODE=fail: every classification will fall back to UNCATEGORIZED");
            return new FailingClassifier();
        }
        if ("claude".equals(aiMode)) {
            String key = System.getenv("ANTHROPIC_API_KEY");
            if (key == null || key.isBlank()) {
                System.err.println("[ai] AI_MODE=claude but ANTHROPIC_API_KEY is not set: using the keyword rules");
                return new RuleBasedClassifier();
            }
            String model = System.getenv().getOrDefault("ANTHROPIC_MODEL", ClaudeClassifier.DEFAULT_MODEL);
            String base = System.getenv().getOrDefault("ANTHROPIC_BASE_URL", "https://api.anthropic.com");
            System.out.println("[ai] classifying with " + model + " (keyword rules if it fails). Ticket text is sent to " + base);
            // The request stops before the 2 s limit, so the keyword rules still have time to answer.
            var transport = new AnthropicHttp(base, key, Duration.ofMillis(1500));
            return new FallbackClassifier(new ClaudeClassifier(transport, model), new RuleBasedClassifier());
        }
        return new RuleBasedClassifier();
    }
}
