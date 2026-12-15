package smartdesk;

import static smartdesk.TestKit.*;

import java.util.List;
import java.util.Map;
import smartdesk.ai.FailingClassifier;

/** Ticket API and permissions. Test IDs (A1..A9, P1..P6) match docs/test-cases.md. */
final class ApiTests {
    static final Map<String, Object> VALID = obj(
            "title", "Cannot connect to Wi-Fi",
            "description", "Since this morning my laptop is not working on office Wi-Fi");

    static void run() {
        test("GET /api/health is public", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "GET", "/api/health", null);
                eq(200, r.status());
                eq("ok", r.get("status"));
            }
        });
        test("GET /api/users returns only IT support, without password hashes", () -> {
            try (var s = new Server()) {
                Reply r = s.as(AGENT).get("/api/users");
                eq(200, r.status());
                eq(4, r.list().size());
                for (Object u : r.list()) {
                    eq("AGENT", field(u, "role"));
                    check(field(u, "passwordHash") == null, "password hash leaked");
                }
            }
        });
        test("GET /api/users is forbidden for staff", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).get("/api/users");
                eq(403, r.status());
                eq("FORBIDDEN", r.get("error", "code"));
            }
        });
        test("unknown route returns 404 in the contract error shape", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "GET", "/api/nope", null);
                eq(404, r.status());
                eq("NOT_FOUND", r.get("error", "code"));
            }
        });
        test("A1: staff creates a ticket as OPEN, with AI result and themselves as reporter", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).post("/api/tickets", VALID);
                eq(201, r.status());
                check(((String) r.get("id")).matches("T-\\d+"), "bad id");
                eq("OPEN", r.get("status"));
                eq("s1", r.get("reporter", "id"));
                eq("STAFF", r.get("reporter", "role"));
                eq(null, r.get("assignee"));
                eq("BUG", r.get("aiResult", "type"));
                eq("ai", r.get("aiResult", "source"));
            }
        });
        test("A1b: IT support can create and assign in one step", () -> {
            try (var s = new Server()) {
                var body = obj("title", "Printer jam", "description", "Stuck", "assigneeId", "u2");
                Reply r = s.as(AGENT).post("/api/tickets", body);
                eq(201, r.status());
                eq("Daniel", r.get("assignee", "name"));
                eq("Aisyah", r.get("reporter", "name"));
            }
        });
        var invalid = Map.of(
                "missing title", obj("description", "x"),
                "blank title", obj("title", "   ", "description", "x"),
                "missing description", obj("title", "x"),
                "title too long", obj("title", "a".repeat(101), "description", "x"),
                "title not text", obj("title", 5, "description", "x"));
        invalid.forEach((name, body) -> test("A2: rejects " + name, () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).post("/api/tickets", body);
                eq(400, r.status());
                eq("VALIDATION_ERROR", r.get("error", "code"));
            }
        }));
        test("A2b: rejects malformed JSON with 400", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).post("/api/tickets", "{bad json");
                eq(400, r.status());
                eq("VALIDATION_ERROR", r.get("error", "code"));
            }
        });
        test("A3: IT support lists all tickets, newest first", () -> {
            try (var s = new Server()) {
                Session agent = s.as(AGENT);
                eq(List.of(), agent.get("/api/tickets").list());
                String first = s.as(STAFF).newTicket();
                String second = s.as(STAFF2).newTicket();
                var ids = agent.get("/api/tickets").list().stream().map(t -> field(t, "id")).toList();
                eq(List.of(second, first), ids);
            }
        });
        test("A4: allows OPEN -> IN_PROGRESS -> COMPLETED", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Session agent = s.as(AGENT);
                eq("IN_PROGRESS", agent.patch(url, obj("status", "IN_PROGRESS")).get("status"));
                eq("COMPLETED", agent.patch(url, obj("status", "COMPLETED")).get("status"));
            }
        });
        test("A5: rejects OPEN -> COMPLETED", () -> {
            try (var s = new Server()) {
                Reply r = s.as(AGENT).patch("/api/tickets/" + s.as(STAFF).newTicket(), obj("status", "COMPLETED"));
                eq(400, r.status());
                eq("INVALID_TRANSITION", r.get("error", "code"));
                eq("Cannot move ticket from OPEN to COMPLETED", r.get("error", "message"));
            }
        });
        test("A6: COMPLETED is final", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Session agent = s.as(AGENT);
                agent.patch(url, obj("status", "IN_PROGRESS"));
                agent.patch(url, obj("status", "COMPLETED"));
                eq("INVALID_TRANSITION", agent.patch(url, obj("status", "OPEN")).get("error", "code"));
            }
        });
        test("A6b: rejects an unknown status value", () -> {
            try (var s = new Server()) {
                Reply r = s.as(AGENT).patch("/api/tickets/" + s.as(STAFF).newTicket(), obj("status", "DONE"));
                eq("VALIDATION_ERROR", r.get("error", "code"));
            }
        });
        test("A7: assigns and unassigns an IT support member", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Session agent = s.as(AGENT);
                eq("Daniel", agent.patch(url, obj("assigneeId", "u2")).get("assignee", "name"));
                Reply cleared = agent.patch(url, obj("assigneeId", null));
                eq(200, cleared.status());
                eq(null, cleared.get("assignee"));
            }
        });
        for (String assigneeId : List.of("nobody", "s2")) {
            test("A7b: cannot assign to " + assigneeId, () -> {
                try (var s = new Server()) {
                    Reply r = s.as(AGENT).patch("/api/tickets/" + s.as(STAFF).newTicket(), obj("assigneeId", assigneeId));
                    eq(400, r.status());
                    eq("VALIDATION_ERROR", r.get("error", "code"));
                }
            });
        }
        test("A7c: rejects an empty PATCH body", () -> {
            try (var s = new Server()) {
                eq(400, s.as(AGENT).patch("/api/tickets/" + s.as(STAFF).newTicket(), obj()).status());
            }
        });
        test("A8: returns 404 for an unknown ticket", () -> {
            try (var s = new Server()) {
                Session agent = s.as(AGENT);
                Reply r = agent.get("/api/tickets/T-9999");
                eq(404, r.status());
                eq("NOT_FOUND", r.get("error", "code"));
                eq(404, agent.patch("/api/tickets/T-9999", obj("status", "IN_PROGRESS")).status());
            }
        });
        test("A9: still creates the ticket when the AI fails", () -> {
            try (var s = new Server(new FailingClassifier())) {
                Reply r = s.as(STAFF).post("/api/tickets", VALID);
                eq(201, r.status());
                eq("UNCATEGORIZED", r.get("aiResult", "type"));
                eq("fallback", r.get("aiResult", "source"));
            }
        });
        test("P1: staff see only the tickets they reported", () -> {
            try (var s = new Server()) {
                Session staff = s.as(STAFF);
                staff.newTicket();
                s.as(STAFF2).newTicket();
                var mine = staff.get("/api/tickets").list();
                eq(1, mine.size());
                eq("Liam", field(mine.get(0), "reporter", "name"));
            }
        });
        test("P2: staff cannot open someone else's ticket", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).get("/api/tickets/" + s.as(STAFF2).newTicket());
                eq(403, r.status());
                eq("FORBIDDEN", r.get("error", "code"));
            }
        });
        test("P3: staff can open their own ticket", () -> {
            try (var s = new Server()) {
                Session staff = s.as(STAFF);
                eq(200, staff.get("/api/tickets/" + staff.newTicket()).status());
            }
        });
        for (var body : List.of(obj("status", "IN_PROGRESS"), obj("assigneeId", "u1"))) {
            test("P4: staff cannot change their own ticket with " + body, () -> {
                try (var s = new Server()) {
                    Session staff = s.as(STAFF);
                    Reply r = staff.patch("/api/tickets/" + staff.newTicket(), body);
                    eq(403, r.status());
                    eq("FORBIDDEN", r.get("error", "code"));
                }
            });
        }
        test("P5: staff cannot assign while creating", () -> {
            try (var s = new Server()) {
                eq(403, s.as(STAFF).post("/api/tickets", obj("title", "t", "description", "d", "assigneeId", "u1")).status());
            }
        });
        test("P6: admin can see and manage every ticket", () -> {
            try (var s = new Server()) {
                String id = s.as(STAFF).newTicket();
                Session admin = s.as(ADMIN);
                eq(1, admin.get("/api/tickets").list().size());
                Reply r = admin.patch("/api/tickets/" + id, obj("status", "IN_PROGRESS", "assigneeId", "u3"));
                eq(200, r.status());
                eq("IN_PROGRESS", r.get("status"));
                eq("Mei Ling", r.get("assignee", "name"));
            }
        });
    }
}
