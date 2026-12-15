package smartdesk;

import static smartdesk.TestKit.*;
import static smartdesk.model.TicketStatus.*;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import smartdesk.ai.AiClassifier;
import smartdesk.ai.FailingClassifier;
import smartdesk.ai.RuleBasedClassifier;
import smartdesk.ai.SafeClassifier;
import smartdesk.auth.PasswordHasher;
import smartdesk.auth.SessionStore;
import smartdesk.http.Json;
import smartdesk.model.AiResult;
import smartdesk.model.TicketType;
import smartdesk.service.TicketRules;

/** Business rule, AI module, passwords, sessions and the JSON reader/writer. */
final class UnitTests {
    static void run() {
        test("status rule allows the two valid moves", () -> {
            check(TicketRules.canTransition(OPEN, IN_PROGRESS), "open -> in progress");
            check(TicketRules.canTransition(IN_PROGRESS, COMPLETED), "in progress -> completed");
        });
        test("status rule rejects everything else", () -> {
            check(!TicketRules.canTransition(OPEN, COMPLETED), "open -> completed");
            check(!TicketRules.canTransition(OPEN, OPEN), "open -> open");
            check(!TicketRules.canTransition(IN_PROGRESS, OPEN), "in progress -> open (no going back)");
            check(!TicketRules.canTransition(IN_PROGRESS, IN_PROGRESS), "in progress -> in progress");
            check(!TicketRules.canTransition(COMPLETED, OPEN), "completed -> open");
            check(!TicketRules.canTransition(COMPLETED, IN_PROGRESS), "completed -> in progress");
        });

        var rules = new RuleBasedClassifier();
        test("AI tags broken things as BUG", () -> {
            eq(TicketType.BUG, rules.classify("Outlook crashes", "It crashes when I open attachments").type());
            eq(TicketType.BUG, rules.classify("Cannot connect to Wi-Fi", "").type());
        });
        test("AI tags requests as FEATURE", () ->
                eq(TicketType.FEATURE, rules.classify("Please install Figma", "I need Figma for design work").type()));
        test("AI tags how-to as QUESTION", () ->
                eq(TicketType.QUESTION, rules.classify("VPN", "How do I connect to the office VPN?").type()));
        test("AI defaults to QUESTION when nothing matches", () ->
                eq(AiResult.fromAi(TicketType.QUESTION), rules.classify("Hello", "Just checking in")));
        test("fallback when the classifier throws", () ->
                eq(AiResult.FALLBACK, SafeClassifier.classify(new FailingClassifier(), "t", "d", Duration.ofSeconds(2))));
        test("fallback when the classifier is too slow", () -> {
            AiClassifier slow = (t, d) -> {
                Thread.sleep(500);
                return AiResult.fromAi(TicketType.BUG);
            };
            eq(AiResult.FALLBACK, SafeClassifier.classify(slow, "t", "d", Duration.ofMillis(20)));
        });

        test("password hash verifies only the right password, and is salted", () -> {
            String a = PasswordHasher.hash("correct horse");
            check(PasswordHasher.verify("correct horse", a), "right password rejected");
            check(!PasswordHasher.verify("wrong horse", a), "wrong password accepted");
            check(!a.equals(PasswordHasher.hash("correct horse")), "hashes are not salted");
        });
        test("expired session is rejected", () -> {
            var store = new SessionStore(Duration.ofMillis(-1));
            check(store.userIdFor(store.create("u1")).isEmpty(), "expired token accepted");
        });

        test("JSON reads nested values and escapes", () -> {
            Object parsed = Json.parse(" {\"a\":[1,-2.5,true,false,null],\"b\":{\"c\":\"x\\n\\\"\\u0041\"}} ");
            eq(Arrays.asList(1L, -2.5, true, false, null), field(parsed, "a"));
            eq("x\n\"A", field(parsed, "b", "c"));
        });
        test("JSON round-trips text with quotes, newlines, emoji and control characters", () -> {
            String text = "He said \"hi\"\n\ttab \\ slash \u0001 caf\u00e9 \ud83d\ude00";
            eq(List.of(text), Json.parse(Json.write(List.of(text))));
        });
        test("JSON rejects invalid input", () -> {
            for (String bad : List.of("{bad json", "{\"a\":1,}", "[1 2]", "{'a':1}", "{\"a\":01}", "{} x", "\"text\"",
                    "[\"open", "[".repeat(10_000))) {
                try {
                    Json.parse(bad);
                    throw new AssertionError("accepted: " + bad.substring(0, Math.min(20, bad.length())));
                } catch (Json.ParseException expected) {
                    // good
                }
            }
        });
    }
}
