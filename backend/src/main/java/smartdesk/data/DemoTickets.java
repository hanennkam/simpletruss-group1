package smartdesk.data;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import smartdesk.model.TicketStatus;
import smartdesk.model.User;
import smartdesk.repository.UserRepository;
import smartdesk.service.TicketService;

/**
 * Sample tickets for demos only (start with --seed, i.e. `npm run demo`). They are created through
 * the real service, so the AI classifies them and the status rule is respected.
 * Reporters: s1 = Liam, s2 = Priya (staff). Assignment and status changes are made by Maya (admin).
 */
public final class DemoTickets {
    private record Demo(String reporterId, String title, String description, String assigneeId, TicketStatus status) {}

    private static final List<Demo> DEMO = List.of(
            new Demo("s1", "Laptop setup for new hire", "Please set up a new MacBook for the new hire starting Monday.", "u1", TicketStatus.COMPLETED),
            new Demo("s2", "How to pair YubiKey with SSO?", "What are the steps to set up my YubiKey for single sign-on?", "u2", TicketStatus.COMPLETED),
            new Demo("s1", "IntelliJ licence renewal", "Please renew the IntelliJ Ultimate licence, it expires next week.", "u3", TicketStatus.IN_PROGRESS),
            new Demo("s2", "Meeting room camera not detected", "The camera in Room 4B is not detected by Zoom. Broken since Monday.", "u1", TicketStatus.IN_PROGRESS),
            new Demo("s1", "Guest Wi-Fi access code", "How do I get a guest Wi-Fi code for visitors in the boardroom?", "u4", TicketStatus.OPEN),
            new Demo("s2", "New Figma licences for Product team", "We need 3 new Figma licences for the product designers. Please provide access.", null, TicketStatus.OPEN),
            new Demo("s1", "4th floor printer jam", "The Canon printer on the 4th floor is stuck with a paper jam and fuser error.", "u2", TicketStatus.OPEN),
            new Demo("s2", "VPN drops every 15 mins on macOS", "Since this morning the VPN keeps disconnecting every 15 minutes. Not working for video calls.", null, TicketStatus.OPEN));

    /** The status steps needed to reach each final status. */
    private static final Map<TicketStatus, List<TicketStatus>> PATH = Map.of(
            TicketStatus.OPEN, List.of(),
            TicketStatus.IN_PROGRESS, List.of(TicketStatus.IN_PROGRESS),
            TicketStatus.COMPLETED, List.of(TicketStatus.IN_PROGRESS, TicketStatus.COMPLETED));

    private DemoTickets() {}

    public static void seed(TicketService service, UserRepository users) {
        User admin = users.findById("a1").orElseThrow().toPublic();
        for (Demo d : DEMO) {
            User reporter = users.findById(d.reporterId()).orElseThrow().toPublic();
            var ticket = service.createTicket(fields("title", d.title(), "description", d.description()), reporter);
            if (d.assigneeId() != null) service.updateTicket(ticket.id(), fields("assigneeId", d.assigneeId()), admin);
            for (TicketStatus step : PATH.get(d.status())) {
                service.updateTicket(ticket.id(), fields("status", step.name()), admin);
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
