package smartdesk.ai;

import smartdesk.model.AiResult;

/** Tries the main classifier; if it fails for any reason, the backup answers instead (keyword rules in production). */
public final class FallbackClassifier implements AiClassifier {
    private final AiClassifier primary;
    private final AiClassifier backup;

    public FallbackClassifier(AiClassifier primary, AiClassifier backup) {
        this.primary = primary;
        this.backup = backup;
    }

    @Override
    public AiResult classify(String title, String description) throws Exception {
        try {
            AiResult result = primary.classify(title, description);
            if (result != null) return result;
            System.err.println("[ai] Claude gave no answer, using the keyword rules");
        } catch (Exception e) {
            // No ticket text in the log, only why it failed.
            String why = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            System.err.println("[ai] Claude unavailable (" + why + "), using the keyword rules");
        }
        return backup.classify(title, description);
    }
}
