package smartdesk;

/** Runs every test: `npm test`. Exit code 1 if any test fails. */
public final class RunTests {
    public static void main(String[] args) {
        System.setProperty("smartdesk.quiet", "true"); // no request log in test output
        UnitTests.run();
        ApiTests.run();
        AuthTests.run();
        System.exit(TestKit.report());
    }
}
