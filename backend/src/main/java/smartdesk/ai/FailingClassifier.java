package smartdesk.ai;

import smartdesk.model.AiResult;

/** Always fails. Used to demo and test the fallback path (AI_MODE=fail). */
public final class FailingClassifier implements AiClassifier {
    @Override
    public AiResult classify(String title, String description) throws Exception {
        throw new Exception("AI service unavailable (simulated)");
    }
}
