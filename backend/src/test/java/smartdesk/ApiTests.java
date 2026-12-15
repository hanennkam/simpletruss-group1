package smartdesk;

import static smartdesk.TestKit.*;

import java.util.List;
import java.util.Map;
import smartdesk.ai.FailingClassifier;

/** Ticket API and permissions. Test IDs (A.., P..) match docs/test-cases.md. */
final class ApiTests {
    static final Map<String, Object> VALID = obj(
            "title", "Cannot connect to Wi-Fi",
            "description", "Since this morning my laptop is not working on office Wi-Fi");

    static void run() {
        basics();
        creating();
        triage();
        working();
        visibility();
    }

    private static void basics() {
        test("GET /api/health is public", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "GET", "/api/health", null);
                eq(200, r.status());
                eq("ok", r.get("status"));
            }
        });
        test("GET /api/users gives the manager the IT support team, without password hashes", () -> {
            try (var s = new Server()) {
                Reply r = s.as(MANAGER).get("/api/users");
                eq(200, r.status());
                eq(4, r.list().size());
                for (Object u : r.list()) {
                    eq("AGENT", field(u, "role"));
                    check(field(u, "passwordHash") == null, "password hash leaked");
                }
            }
        });
        test("GET /api/users is forbidden for staff and IT support", () -> {
            try (var s = new Server()) {
                for (String email : List.of(STAFF, AGENT)) {
                    eq(403, s.as(email).get("/api/users").status());
                }
            }
        });
        test("unknown route returns 404 in the contract error shape", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "GET", "/api/nope", null);
                eq(404, r.status());
                eq("NOT_FOUND", r.get("error", "code"));
            }
        });
    }

    private static void creating() {
        test("A1: staff creates a ticket as OPEN with the AI category, unconfirmed and unassigned", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).post("/api/tickets", VALID);
                eq(201, r.status());
                check(((String) r.get("id")).matches("T-\\d+"), "bad id");
                eq("OPEN", r.get("status"));
                eq("s1", r.get("reporter", "id"));
                eq("BUG", r.get("category"));
                eq(null, r.get("categoryConfirmedBy"));
                eq(null, r.get("assignee"));
                eq(List.of(), r.get("replies"));
                eq("ai", r.get("aiResult", "source"));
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
        test("A3: tickets are listed newest first", () -> {
            try (var s = new Server()) {
                Session manager = s.as(MANAGER);
                eq(List.of(), manager.get("/api/tickets").list());
                String first = s.as(STAFF).newTicket();
                String second = s.as(STAFF2).newTicket();
                var ids = manager.get("/api/tickets").list().stream().map(t -> field(t, "id")).toList();
                eq(List.of(second, first), ids);
            }
        });
        test("A10: staff preview the AI category without creating a ticket", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).post("/api/tickets/classify", obj("title", "Laptop screen is broken"));
                eq(200, r.status());
                eq("BUG", r.get("type"));
                eq("ai", r.get("source"));
                eq(403, s.as(MANAGER).post("/api/tickets/classify", obj("title", "x")).status());
                eq(400, s.as(STAFF).post("/api/tickets/classify", obj("title", " ")).status());
                Reply list = s.as(STAFF).get("/api/tickets");
                eq("[]", String.valueOf(list.body()));
            }
        });

        test("A9: the ticket is still created when the AI fails, and the manager picks the category", () -> {
            try (var s = new Server(new FailingClassifier())) {
                Reply r = s.as(STAFF).post("/api/tickets", VALID);
                eq(201, r.status());
                eq("UNCATEGORIZED", r.get("category"));
                eq("fallback", r.get("aiResult", "source"));
                Reply fixed = s.as(MANAGER).patch("/api/tickets/" + r.get("id"), obj("category", "BUG"));
                eq("BUG", fixed.get("category"));
                eq("UNCATEGORIZED", fixed.get("aiResult", "type"));
            }
        });
        test("P5: only staff can create, and never with an assignee", () -> {
            try (var s = new Server()) {
                eq(403, s.as(MANAGER).post("/api/tickets", VALID).status());
                eq(403, s.as(AGENT).post("/api/tickets", VALID).status());
                eq(403, s.as(STAFF).post("/api/tickets", obj("title", "t", "description", "d", "assigneeId", "u1")).status());
            }
        });
    }

    private static void triage() {
        test("M1: manager confirms the AI category", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Reply r = s.as(MANAGER).patch(url, obj("category", "BUG"));
                eq(200, r.status());
                eq("BUG", r.get("category"));
                eq("Maya", r.get("categoryConfirmedBy", "name"));
            }
        });
        test("M2: manager changes the category and the AI result is kept", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Reply r = s.as(MANAGER).patch(url, obj("category", "QUESTION"));
                eq("QUESTION", r.get("category"));
                eq("BUG", r.get("aiResult", "type"));
            }
        });
        for (String category : List.of("UNCATEGORIZED", "OTHER")) {
            test("M3: category " + category + " is rejected", () -> {
                try (var s = new Server()) {
                    String url = "/api/tickets/" + s.as(STAFF).newTicket();
                    eq(400, s.as(MANAGER).patch(url, obj("category", category)).status());
                }
            });
        }
        test("A7: manager assigns and unassigns an IT support member", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                Session manager = s.as(MANAGER);
                eq("Daniel", manager.patch(url, obj("assigneeId", "u2")).get("assignee", "name"));
                Reply cleared = manager.patch(url, obj("assigneeId", null));
                eq(200, cleared.status());
                eq(null, cleared.get("assignee"));
            }
        });
        for (String assigneeId : List.of("nobody", "s2", "m1")) {
            test("A7b: cannot assign to " + assigneeId, () -> {
                try (var s = new Server()) {
                    String url = "/api/tickets/" + s.as(STAFF).newTicket();
                    Reply r = s.as(MANAGER).patch(url, obj("assigneeId", assigneeId));
                    eq(400, r.status());
                    eq("VALIDATION_ERROR", r.get("error", "code"));
                }
            });
        }
        test("A7c: rejects an empty PATCH body", () -> {
            try (var s = new Server()) {
                eq(400, s.as(MANAGER).patch("/api/tickets/" + s.as(STAFF).newTicket(), obj()).status());
            }
        });
        test("M4: manager cannot change status or reply", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session manager = s.as(MANAGER);
                eq(403, manager.patch(url, obj("status", "IN_PROGRESS")).status());
                eq(403, manager.post(url + "/replies", obj("message", "hi")).status());
            }
        });
        test("M5: a completed ticket cannot be re-triaged or replied to", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session agent = s.as(AGENT);
                agent.patch(url, obj("status", "IN_PROGRESS"));
                agent.patch(url, obj("status", "COMPLETED"));
                eq(400, s.as(MANAGER).patch(url, obj("assigneeId", "u2")).status());
                eq(400, s.as(MANAGER).patch(url, obj("category", "FEATURE")).status());
                eq(400, agent.post(url + "/replies", obj("message", "late")).status());
            }
        });
        test("M7: the category can only be changed while the ticket is Open", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session manager = s.as(MANAGER);
                eq(200, manager.patch(url, obj("category", "FEATURE")).status()); // still Open
                s.as(AGENT).patch(url, obj("status", "IN_PROGRESS"));
                eq(400, manager.patch(url, obj("category", "BUG")).status());
                eq("FEATURE", manager.get(url).get("category"));
                eq(200, manager.patch(url, obj("assigneeId", "u2")).status()); // assigning is not locked
            }
        });
        test("M6: a PATCH with one forbidden field changes nothing", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session manager = s.as(MANAGER);
                eq(403, manager.patch(url, obj("category", "QUESTION", "status", "IN_PROGRESS")).status());
                eq("BUG", manager.get(url).get("category"));
            }
        });
    }

    private static void working() {
        test("A4: the assigned IT support moves OPEN -> IN_PROGRESS -> COMPLETED", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session agent = s.as(AGENT);
                eq("IN_PROGRESS", agent.patch(url, obj("status", "IN_PROGRESS")).get("status"));
                eq("COMPLETED", agent.patch(url, obj("status", "COMPLETED")).get("status"));
            }
        });
        test("A5: rejects OPEN -> COMPLETED", () -> {
            try (var s = new Server()) {
                Reply r = s.as(AGENT).patch(s.assignedTicket(), obj("status", "COMPLETED"));
                eq(400, r.status());
                eq("INVALID_TRANSITION", r.get("error", "code"));
                eq("Cannot move ticket from OPEN to COMPLETED", r.get("error", "message"));
            }
        });
        test("A6: COMPLETED is final", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session agent = s.as(AGENT);
                agent.patch(url, obj("status", "IN_PROGRESS"));
                agent.patch(url, obj("status", "COMPLETED"));
                eq("INVALID_TRANSITION", agent.patch(url, obj("status", "OPEN")).get("error", "code"));
            }
        });
        test("A6b: rejects an unknown status value", () -> {
            try (var s = new Server()) {
                Reply r = s.as(AGENT).patch(s.assignedTicket(), obj("status", "DONE"));
                eq("VALIDATION_ERROR", r.get("error", "code"));
            }
        });
        test("S1: IT support cannot work on a ticket assigned to someone else, or to nobody", () -> {
            try (var s = new Server()) {
                Session other = s.as(AGENT2);
                for (String url : List.of(s.assignedTicket(), "/api/tickets/" + s.as(STAFF).newTicket())) {
                    eq(403, other.patch(url, obj("status", "IN_PROGRESS")).status());
                    eq(403, other.post(url + "/replies", obj("message", "hi")).status());
                }
            }
        });
        test("S2: IT support cannot assign or change the category", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Session agent = s.as(AGENT);
                eq(403, agent.patch(url, obj("assigneeId", "u2")).status());
                eq(403, agent.patch(url, obj("category", "FEATURE")).status());
            }
        });
        test("R1: the assigned IT support replies and the reporter reads it", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                Reply r = s.as(AGENT).post(url + "/replies", obj("message", "  Please restart your laptop.  "));
                eq(201, r.status());
                List<?> replies = (List<?>) s.as(STAFF).get(url).get("replies");
                eq(1, replies.size());
                eq("Please restart your laptop.", field(replies.get(0), "message"));
                eq("Aisyah", field(replies.get(0), "author", "name"));
            }
        });
        test("R3: the reporter replies on their own ticket, and the IT support sees it", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                eq(201, s.as(AGENT).post(url + "/replies", obj("message", "Restart it please.")).status());
                eq(201, s.as(STAFF).post(url + "/replies", obj("message", "Done, still blank.")).status());
                List<?> replies = (List<?>) s.as(AGENT).get(url).get("replies");
                eq(2, replies.size());
                eq("STAFF", field(replies.get(1), "author", "role"));
            }
        });
        test("R4: staff can write before anyone is assigned, but not on someone else's ticket", () -> {
            try (var s = new Server()) {
                String url = "/api/tickets/" + s.as(STAFF).newTicket();
                eq(201, s.as(STAFF).post(url + "/replies", obj("message", "Any news?")).status());
                eq(403, s.as(STAFF2).post(url + "/replies", obj("message", "hi")).status());
                eq(403, s.as(AGENT2).post(url + "/replies", obj("message", "hi")).status());
            }
        });
        test("R5: nobody can reply once the ticket is completed", () -> {
            try (var s = new Server()) {
                String url = s.assignedTicket();
                s.as(AGENT).patch(url, obj("status", "IN_PROGRESS"));
                s.as(AGENT).patch(url, obj("status", "COMPLETED"));
                eq(400, s.as(STAFF).post(url + "/replies", obj("message", "Thanks!")).status());
                eq(400, s.as(AGENT).post(url + "/replies", obj("message", "Closed.")).status());
            }
        });
        for (String message : List.of("   ", "a".repeat(2001))) {
            test("R2: rejects a reply of " + message.length() + " characters", () -> {
                try (var s = new Server()) {
                    eq(400, s.as(AGENT).post(s.assignedTicket() + "/replies", obj("message", message)).status());
                }
            });
        }
    }

    private static void visibility() {
        test("A8: returns 404 for an unknown ticket", () -> {
            try (var s = new Server()) {
                Session agent = s.as(AGENT);
                Reply r = agent.get("/api/tickets/T-9999");
                eq(404, r.status());
                eq("NOT_FOUND", r.get("error", "code"));
                eq(404, agent.patch("/api/tickets/T-9999", obj("status", "IN_PROGRESS")).status());
            }
        });
        test("P1: staff see only the tickets they reported; manager and IT support see all", () -> {
            try (var s = new Server()) {
                Session staff = s.as(STAFF);
                staff.newTicket();
                s.as(STAFF2).newTicket();
                var mine = staff.get("/api/tickets").list();
                eq(1, mine.size());
                eq("Liam", field(mine.get(0), "reporter", "name"));
                eq(2, s.as(MANAGER).get("/api/tickets").list().size());
                eq(2, s.as(AGENT).get("/api/tickets").list().size());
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
        for (var body : List.of(obj("status", "IN_PROGRESS"), obj("assigneeId", "u1"), obj("category", "BUG"))) {
            test("P4: staff cannot change their own ticket with " + body, () -> {
                try (var s = new Server()) {
                    Session staff = s.as(STAFF);
                    String url = "/api/tickets/" + staff.newTicket();
                    eq(403, staff.patch(url, body).status());
                }
            });
        }
    }
}
