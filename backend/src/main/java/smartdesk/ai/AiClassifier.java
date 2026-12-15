package smartdesk.ai;

import smartdesk.model.AiResult;

/**
 * The AI feature is an independent module behind this interface, never logic in the UI.
 * Implementations: RuleBasedClassifier (default), FailingClassifier (demo/tests),
 * or an external LLM later. Swap one without touching the ticket service.
 */
@FunctionalInterface
public interface AiClassifier {
    AiResult classify(String title, String description) throws Exception;
}
