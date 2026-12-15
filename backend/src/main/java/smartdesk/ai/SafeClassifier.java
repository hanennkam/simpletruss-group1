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

    /** AI_MODE=fail simulates an AI outage for the demo. Default: rule-based. */
    public static AiClassifier fromEnv(String aiMode) {
        if ("fail".equals(aiMode)) {
            System.err.println("[ai] AI_MODE=fail: every classification will fall back to UNCATEGORIZED");
            return new FailingClassifier();
        }
        return new RuleBasedClassifier();
    }
}
