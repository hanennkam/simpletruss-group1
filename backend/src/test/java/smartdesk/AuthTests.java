package smartdesk;

import static smartdesk.TestKit.*;

import java.util.Map;
import smartdesk.data.MockUsers;

final class AuthTests {
    static void run() {
        test("login returns a token and the user without password", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/login", obj("email", AGENT, "password", MockUsers.DEMO_PASSWORD));
                eq(200, r.status());
                check(((String) r.get("token")).matches("[a-f0-9]{64}"), "bad token");
                eq(obj("id", "u1", "name", "Aisyah", "email", AGENT, "role", "AGENT"), r.get("user"));
            }
        });
        test("email is accepted in any letter case", () -> {
            try (var s = new Server()) {
                var body = obj("email", "AISYAH@SmartDesk.test", "password", MockUsers.DEMO_PASSWORD);
                eq(200, s.send(null, "POST", "/api/auth/login", body).status());
            }
        });
        var wrong = Map.of(
                "wrong password", obj("email", AGENT, "password", "nope-nope"),
                "unknown email", obj("email", "ghost@smartdesk.test", "password", MockUsers.DEMO_PASSWORD));
        wrong.forEach((name, body) -> test(name + " gives the same 401 message", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/login", body);
                eq(401, r.status());
                eq("INVALID_CREDENTIALS", r.get("error", "code"));
                eq("Wrong email or password", r.get("error", "message"));
            }
        }));
        test("login without fields is 400", () -> {
            try (var s = new Server()) {
                eq(400, s.send(null, "POST", "/api/auth/login", obj()).status());
            }
        });
        test("GET /me returns the logged-in user", () -> {
            try (var s = new Server()) {
                Reply r = s.as(STAFF).get("/api/auth/me");
                eq("Liam", r.get("name"));
                eq("STAFF", r.get("role"));
            }
        });
        test("protected routes return 401 with no token or a made-up one", () -> {
            try (var s = new Server()) {
                for (String token : new String[] {null, "abc123"}) {
                    Reply r = s.send(token, "GET", "/api/tickets", null);
                    eq(401, r.status());
                    eq("UNAUTHORIZED", r.get("error", "code"));
                }
            }
        });
        test("logout invalidates the token", () -> {
            try (var s = new Server()) {
                Session staff = s.as(STAFF);
                eq(204, staff.post("/api/auth/logout", null).status());
                eq(401, staff.get("/api/tickets").status());
            }
        });
        test("register creates a STAFF account that can log in", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/register",
                        obj("name", "Nur", "email", "Nur@Company.test", "password", "longenough"));
                eq(201, r.status());
                eq("nur@company.test", r.get("user", "email"));
                eq("STAFF", r.get("user", "role"));
                eq("nur@company.test", new Session(s, (String) r.get("token")).get("/api/auth/me").get("email"));
                var again = obj("email", "nur@company.test", "password", "longenough");
                eq(200, s.send(null, "POST", "/api/auth/login", again).status());
            }
        });
        test("cannot self-register as admin", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/register",
                        obj("name", "Eve", "email", "eve@company.test", "password", "longenough", "role", "ADMIN"));
                eq("STAFF", r.get("user", "role"));
            }
        });
        var bad = Map.of(
                "missing name", obj("email", "a@b.test", "password", "longenough"),
                "bad email", obj("name", "A", "email", "not-an-email", "password", "longenough"),
                "short password", obj("name", "A", "email", "a@b.test", "password", "short"));
        bad.forEach((name, body) -> test("register rejects " + name, () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/register", body);
                eq(400, r.status());
                eq("VALIDATION_ERROR", r.get("error", "code"));
            }
        }));
        test("duplicate email is 409", () -> {
            try (var s = new Server()) {
                Reply r = s.send(null, "POST", "/api/auth/register",
                        obj("name", "X", "email", AGENT, "password", "longenough"));
                eq(409, r.status());
                eq("EMAIL_TAKEN", r.get("error", "code"));
            }
        });
    }
}
