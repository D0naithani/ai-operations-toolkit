package com.opstoolkit.decision;

import java.util.List;

/**
 * Command-line interface.
 *
 * <pre>
 * java -cp build com.opstoolkit.decision.Main --title "Increase ad spend" --amount 8000 \
 *      --urgency 3 --risk 3 --strategic 4 --outside
 * java -cp build com.opstoolkit.decision.Main --demo
 * </pre>
 */
public final class Main {

    public static void main(String[] args) {
        try {
            run(args);
        } catch (IllegalArgumentException e) {
            System.err.println("Error: " + e.getMessage());
            System.exit(2);
        }
    }

    static void run(String[] args) {
        Policy p = Policy.defaults();
        String title = null, description = "";
        double amount = 0, cos = p.cosSpendLimit(), ceo = p.ceoThreshold(), defer = p.deferMaxSpend();
        int urgency = 3, risk = 2, strategic = 2;
        boolean within = true, demo = false;

        for (int i = 0; i < args.length; i++) {
            String a = args[i];
            switch (a) {
                case "--title" -> title = value(args, ++i, a);
                case "--description" -> description = value(args, ++i, a);
                case "--amount" -> amount = Double.parseDouble(value(args, ++i, a));
                case "--urgency" -> urgency = Integer.parseInt(value(args, ++i, a));
                case "--risk" -> risk = Integer.parseInt(value(args, ++i, a));
                case "--strategic" -> strategic = Integer.parseInt(value(args, ++i, a));
                case "--outside" -> within = false;
                case "--within" -> within = true;
                case "--cos-limit" -> cos = Double.parseDouble(value(args, ++i, a));
                case "--ceo-threshold" -> ceo = Double.parseDouble(value(args, ++i, a));
                case "--defer-limit" -> defer = Double.parseDouble(value(args, ++i, a));
                case "--demo" -> demo = true;
                case "-h", "--help" -> { help(); return; }
                default -> throw new IllegalArgumentException("Unknown option " + a + " (see --help)");
            }
        }

        DecisionEngine engine = new DecisionEngine(new Policy(p.currency(), cos, ceo, defer, p.riskEscalation(), p.strategicEscalation()), TeamMember.demoTeam());
        List<Request> requests = demo ? DemoRequests.ALL : List.of(new Request(title, description, amount, urgency, risk, strategic, within));
        for (Request r : requests) print(engine, r);
    }

    private static void print(DecisionEngine engine, Request r) {
        Classification c = engine.classify(r);
        String owner = engine.team().stream().filter(m -> m.id().equals(c.suggestedOwnerId())).map(TeamMember::name).findFirst().orElse("-");
        System.out.println(r.title());
        System.out.println("  → " + c.route().label() + "   [" + c.ruleId() + "] " + c.ruleLabel());
        c.reasons().forEach(x -> System.out.println("    · " + x));
        System.out.println("    owner: " + owner + "\n");
    }

    private static String value(String[] args, int i, String flag) {
        if (i >= args.length) throw new IllegalArgumentException(flag + " needs a value");
        return args[i];
    }

    private static void help() {
        System.out.println("""
            Routes a request to Handle, Delegate, Escalate to CEO or Defer.
              --title TEXT          request title (required unless --demo)
              --description TEXT    context, used to suggest an owner
              --amount N            financial impact (default 0)
              --urgency 1-5         default 3
              --risk 1-5            business risk, default 2
              --strategic 1-5       default 2
              --within | --outside  delegated authority (default within)
              --cos-limit N --ceo-threshold N --defer-limit N   override the policy
              --demo                route the five fictional demo requests""");
    }
}
