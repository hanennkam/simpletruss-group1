package smartdesk.data;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import smartdesk.model.TicketStatus;
import smartdesk.model.User;
import smartdesk.repository.UserRepository;
import smartdesk.service.TicketService;

/**
 * Sample tickets for demos only (start with --seed, i.e. `npm run demo`). Every step goes through the
 * real service as the right person, so the AI classifies them and the permissions are respected:
 * staff report, Maya (manager) confirms and assigns, the assigned IT support member replies and works.
 */
public final class DemoTickets {
    /** assigneeId null = waiting for the manager. reply null = no reply yet. */
    private record Demo(String reporterId, String title, String description, boolean confirmed,
            String assigneeId, TicketStatus status, String reply) {}

    private static final List<Demo> DEMO = List.of(
            new Demo("s2", "How to pair YubiKey with SSO?", "What are the steps to set up my YubiKey for single sign-on?",
                    true, "u2", TicketStatus.COMPLETED, "I sent you the setup guide and paired the key with you."),
            new Demo("s1", "Laptop setup for new hire", "Please set up a new MacBook for the new hire starting Monday.",
                    true, "u1", TicketStatus.COMPLETED, "The MacBook is ready at the IT counter."),
            new Demo("s2", "Meeting room camera not detected", "The camera in Room 4B is not detected by Zoom. Broken since Monday.",
                    true, "u1", TicketStatus.IN_PROGRESS, "I tested it and the USB cable is faulty. A new one arrives today."),
            new Demo("s1", "IntelliJ licence renewal", "Please renew the IntelliJ Ultimate licence, it expires next week.",
                    true, "u3", TicketStatus.IN_PROGRESS, "Renewal request sent to the vendor."),
            new Demo("s1", "Guest Wi-Fi access code", "How do I get a guest Wi-Fi code for visitors in the boardroom?",
                    true, "u4", TicketStatus.OPEN, null),
            new Demo("s1", "4th floor printer jam", "The Canon printer on the 4th floor is stuck with a paper jam and fuser error.",
                    true, "u1", TicketStatus.OPEN, null),
            new Demo("s2", "New Figma licences for Product team", "We need 3 new Figma licences for the product designers. Please provide access.",
                    false, null, TicketStatus.OPEN, null),
            new Demo("s2", "VPN drops every 15 mins on macOS", "Since this morning the VPN keeps disconnecting every 15 minutes. Not working for video calls.",
                    false, null, TicketStatus.OPEN, null));

    /** The status steps needed to reach each final status. */
    private static final Map<TicketStatus, List<TicketStatus>> PATH = Map.of(
            TicketStatus.OPEN, List.of(),
            TicketStatus.IN_PROGRESS, List.of(TicketStatus.IN_PROGRESS),
            TicketStatus.COMPLETED, List.of(TicketStatus.IN_PROGRESS, TicketStatus.COMPLETED));

    private DemoTickets() {}

    /** "s1", "u2"... are the keys in MockUsers; the repository decides the real id. */
    private static User person(UserRepository users, String key) {
        String email = MockUsers.ALL.stream().filter(u -> u.id().equals(key)).findFirst().orElseThrow().email();
        return users.findByEmail(email).orElseThrow().toPublic();
    }

    public static void seed(TicketService service, UserRepository users) {
        User manager = person(users, "m1");
        for (Demo d : DEMO) {
            User reporter = person(users, d.reporterId());
            var ticket = service.createTicket(fields("title", d.title(), "description", d.description()), reporter);
            if (d.confirmed()) {
                service.updateTicket(ticket.id(), fields("category", ticket.category().name()), manager);
            }
            if (d.assigneeId() == null) continue;

            service.updateTicket(ticket.id(), fields("assigneeId", person(users, d.assigneeId()).id()), manager);
            User agent = person(users, d.assigneeId());
            List<TicketStatus> steps = PATH.get(d.status());
            if (!steps.isEmpty()) {
                service.updateTicket(ticket.id(), fields("status", steps.get(0).name()), agent);
            }
            if (d.reply() != null) service.addReply(ticket.id(), fields("message", d.reply()), agent);
            for (TicketStatus step : steps.subList(Math.min(1, steps.size()), steps.size())) {
                service.updateTicket(ticket.id(), fields("status", step.name()), agent);
            }
        }
        System.out.println("[demo] seeded " + DEMO.size() + " sample tickets");
    }

    private static Map<String, Object> fields(Object... keyValues) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < keyValues.length; i += 2) map.put((String) keyValues[i], keyValues[i + 1]);
        return map;
    }
}
