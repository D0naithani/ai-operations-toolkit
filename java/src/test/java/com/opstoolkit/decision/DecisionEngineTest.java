package com.opstoolkit.decision;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Dependency-free test suite (no JUnit needed): run with
 * {@code java -cp build com.opstoolkit.decision.DecisionEngineTest}. Exits non-zero on failure.
 */
public final class DecisionEngineTest {

    private static final List<TeamMember> TEAM = TeamMember.demoTeam();
    private static final DecisionEngine ENGINE = new DecisionEngine(Policy.defaults(), TEAM);
    private static int passed = 0;
    private static final List<String> failures = new ArrayList<>();

    private static Request req(String title, double amount, int u, int r, int s, boolean within) {
        return new Request(title, "", amount, u, r, s, within);
    }

    private static Request base(double amount, int u, int r, int s, boolean within) {
        return req("Something", amount, u, r, s, within);
    }

    private static void check(String name, Runnable test) {
        try {
            test.run();
            passed++;
            System.out.println("  ✓ " + name);
        } catch (AssertionError | RuntimeException e) {
            failures.add(name + ": " + e.getMessage());
            System.out.println("  ✗ " + name + " — " + e.getMessage());
        }
    }

    private static void eq(Object expected, Object actual) {
        if (!Objects.equals(expected, actual)) throw new AssertionError("expected <" + expected + "> but was <" + actual + ">");
    }

    private static void truthy(boolean cond, String msg) {
        if (!cond) throw new AssertionError(msg);
    }

    private static void throwsIAE(Runnable r) {
        try {
            r.run();
        } catch (IllegalArgumentException e) {
            return;
        }
        throw new AssertionError("expected IllegalArgumentException");
    }

    public static void main(String[] args) throws Exception {
        System.out.println("DecisionEngine");

        check("R1: high business risk escalates even when cheap and in remit", () -> {
            Classification c = ENGINE.classify(base(0, 3, 4, 2, true));
            eq(Route.ESCALATE, c.route()); eq("R1", c.ruleId()); eq("m_ceo", c.suggestedOwnerId());
        });
        check("R2: spend above CEO threshold escalates", () -> eq("R2", ENGINE.classify(base(5001, 3, 2, 2, true)).ruleId()));
        check("R3: strategic and outside authority escalates", () -> eq("R3", ENGINE.classify(base(100, 3, 2, 4, false)).ruleId()));
        check("R4: low-value, low-urgency, low-risk work is deferred", () -> {
            Classification c = ENGINE.classify(base(0, 1, 1, 1, true));
            eq(Route.DEFER, c.route()); eq(null, c.suggestedOwnerId());
        });
        check("R5: in remit, under CoS limit, no domain owner is handled", () ->
            eq(Route.HANDLE, ENGINE.classify(req("Book the quarterly offsite venue", 800, 3, 2, 2, true)).route()));
        check("R5b: routine in-remit work with a domain owner is delegated", () -> {
            Classification c = ENGINE.classify(req("Renew community platform subscription", 1200, 3, 2, 2, true));
            eq("R5b", c.ruleId()); eq("m_sarah", c.suggestedOwnerId());
        });
        check("R6: mid-size spend outside remit goes to the domain owner", () -> {
            Classification c = ENGINE.classify(req("Set up new payment plan option", 3000, 3, 2, 2, false));
            eq(Route.DELEGATE, c.route()); eq("m_leo", c.suggestedOwnerId());
        });
        check("R6c: outside remit with no owner escalates rather than guessing", () ->
            eq("R6c", ENGINE.classify(req("Sign new office lease", 3000, 3, 2, 2, false)).ruleId()));
        check("every result is explained", () -> {
            Classification c = ENGINE.classify(base(300, 3, 2, 2, true));
            truthy(c.reasons().size() >= 3, "expected 3+ reasons");
            truthy(c.ruleLabel().length() > 5, "expected a rule label");
        });
        check("policy drives the outcome", () -> {
            Policy strict = new Policy("$", 500, 1000, 100, 4, 4);
            truthy(ENGINE.classify(base(1500, 3, 2, 2, true)).route() != Route.ESCALATE, "default should not escalate");
            eq("R2", new DecisionEngine(strict, TEAM).classify(base(1500, 3, 2, 2, true)).ruleId());
            eq("R1", new DecisionEngine(new Policy("$", 2000, 5000, 500, 3, 4), TEAM).classify(base(0, 3, 3, 2, true)).ruleId());
        });
        check("demo requests route as in the web app", () -> {
            List<Route> routes = DemoRequests.ALL.stream().map(r -> ENGINE.classify(r).route()).toList();
            eq(List.of(Route.ESCALATE, Route.DELEGATE, Route.HANDLE, Route.DEFER, Route.ESCALATE), routes);
        });
        check("invalid policies are rejected", () -> {
            truthy(Policy.defaults().validate().isEmpty(), "defaults should be valid");
            truthy(new Policy("$", 2000, 100, 500, 4, 4).validate().contains("CEO threshold must be at least the Chief of Staff limit."), "CEO < CoS");
            throwsIAE(() -> new DecisionEngine(new Policy("$", 2000, 5000, 9000, 4, 4), TEAM));
        });
        check("invalid requests are rejected", () -> {
            throwsIAE(() -> req("x", 0, 3, 2, 2, true));
            throwsIAE(() -> base(-1, 3, 2, 2, true));
            throwsIAE(() -> base(0, 6, 2, 2, true));
        });
        check("matches the TypeScript engine on 1,620 cases", () -> {
            try {
                Path tsv = Path.of("src/test/resources/parity_ts_decisions.tsv");
                List<String> lines = Files.readAllLines(tsv, StandardCharsets.UTF_8);
                int n = 0;
                for (String line : lines.subList(1, lines.size())) {
                    if (line.isBlank()) continue;
                    String[] f = line.split("\t");
                    Classification c = ENGINE.classify(req(f[0], Double.parseDouble(f[1]), Integer.parseInt(f[2]), Integer.parseInt(f[3]),
                        Integer.parseInt(f[4]), Boolean.parseBoolean(f[5])));
                    String owner = c.suggestedOwnerId() == null ? "-" : c.suggestedOwnerId();
                    String got = c.route().name().toLowerCase() + "/" + c.ruleId() + "/" + owner;
                    String want = f[6] + "/" + f[7] + "/" + f[8];
                    if (!got.equals(want)) throw new AssertionError("case " + String.join(",", f).substring(0, 60) + "…: " + got + " != " + want);
                    n++;
                }
                eq(1620, n);
            } catch (java.io.IOException e) {
                throw new AssertionError("run from the java/ folder so the fixture can be found: " + e.getMessage());
            }
        });

        System.out.println("\n" + passed + " passed, " + failures.size() + " failed");
        if (!failures.isEmpty()) System.exit(1);
    }
}
