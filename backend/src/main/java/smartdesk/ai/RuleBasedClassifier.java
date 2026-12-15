package smartdesk.ai;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import smartdesk.model.AiResult;
import smartdesk.model.TicketType;

/** Keyword rules: each matching rule adds one point to its category. The highest score wins. */
public final class RuleBasedClassifier implements AiClassifier {

    private static final Map<TicketType, List<Pattern>> RULES = Map.of(
            TicketType.BUG, patterns(
                    "\\berror\\b", "\\bcrash(es|ed|ing)?\\b", "\\bbroken\\b", "\\bnot working\\b",
                    "\\bdoes ?n[o']?t work\\b", "\\bcan'?t\\b", "\\bcannot\\b", "\\bunable\\b",
                    "\\bfail(s|ed|ing|ure)?\\b", "\\bbug\\b", "\\bdown\\b", "\\bslow\\b",
                    "\\bfreez(e|es|ing)\\b", "\\bstuck\\b", "\\bwon'?t\\b", "\\bkeeps?\\b", "\\bblank\\b"),
            TicketType.FEATURE, patterns(
                    "\\brequest(ing)?\\b", "\\binstall(ation)?\\b", "\\bnew\\b", "\\badd\\b", "\\bneed\\b",
                    "\\baccess to\\b", "\\bupgrade\\b", "\\bwould like\\b", "\\bset ?up\\b", "\\bprovide\\b",
                    "\\benable\\b", "\\blicen[cs]e\\b"),
            TicketType.QUESTION, patterns(
                    "\\bhow\\b", "\\bwhat\\b", "\\bwhere\\b", "\\bwhy\\b", "\\bwhen\\b", "\\bcan i\\b",
                    "\\bis it possible\\b", "\\?", "\\bwho\\b", "\\bguide\\b"));

    /** Tie-break order: a broken thing matters more than a request, a request more than a question. */
    private static final List<TicketType> PRIORITY = List.of(TicketType.BUG, TicketType.FEATURE, TicketType.QUESTION);

    @Override
    public AiResult classify(String title, String description) {
        String text = (title + " " + description).toLowerCase(Locale.ROOT);

        TicketType best = TicketType.QUESTION; // no keyword at all: treat it as a general enquiry
        long bestScore = 0;
        for (TicketType type : PRIORITY) {
            long score = RULES.get(type).stream().filter(p -> p.matcher(text).find()).count();
            if (score > bestScore) {
                best = type;
                bestScore = score;
            }
        }
        return AiResult.fromAi(best);
    }

    private static List<Pattern> patterns(String... regexes) {
        return java.util.Arrays.stream(regexes).map(Pattern::compile).toList();
    }
}
