package com.opstoolkit.decision;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.BiPredicate;
import java.util.function.Function;
import java.util.regex.Pattern;

/**
 * CEO Decision & Escalation Engine.
 *
 * <p>Ordered, transparent rules driven by a configurable {@link Policy}. The first matching
 * rule wins, and every classification returns the rule that fired plus the evidence behind it.
 * Behaviour is identical to the web app's TypeScript engine (src/lib/engines/decisionEngine.ts).
 */
public final class DecisionEngine {

    /** One routing rule. Labels are generated from the policy so they always show live thresholds. */
    public record Rule(String id, Route route, Function<Policy, String> label, BiPredicate<Request, Policy> test) {}

    public static final List<Rule> RULES = List.of(
        new Rule("R1", Route.ESCALATE,
            p -> "Business risk ≥ " + p.riskEscalation() + "/5",
            (r, p) -> r.businessRisk() >= p.riskEscalation()),
        new Rule("R2", Route.ESCALATE,
            p -> "Financial impact above " + p.money(p.ceoThreshold()) + " (CEO threshold)",
            (r, p) -> r.financialImpact() > p.ceoThreshold()),
        new Rule("R3", Route.ESCALATE,
            p -> "Strategic importance ≥ " + p.strategicEscalation() + "/5 and outside delegated authority",
            (r, p) -> r.strategic() >= p.strategicEscalation() && !r.withinAuthority()),
        new Rule("R4", Route.DEFER,
            p -> "Strategic ≤ 2, urgency ≤ 2, risk ≤ 2 and under " + p.money(p.deferMaxSpend()),
            (r, p) -> r.strategic() <= 2 && r.urgency() <= 2 && r.businessRisk() <= 2 && r.financialImpact() < p.deferMaxSpend()),
        new Rule("R5", Route.HANDLE,
            p -> "Within delegated authority and up to " + p.money(p.cosSpendLimit()),
            (r, p) -> r.withinAuthority() && r.financialImpact() <= p.cosSpendLimit()),
        new Rule("R6", Route.DELEGATE,
            p -> "Clear domain owner in the team, below the CEO threshold",
            (r, p) -> true));

    private record Domain(String roleKey, Pattern pattern) {}

    private static final List<Domain> DOMAINS = List.of(
        new Domain("dm_qualifier", Pattern.compile("\\bdms?\\b|conversion|qualif|discovery call|\\blead", Pattern.CASE_INSENSITIVE)),
        new Domain("processor", Pattern.compile("payment|checkout|contract|invoice|refund|enrol|instal|chargeback", Pattern.CASE_INSENSITIVE)),
        new Domain("marketing", Pattern.compile("landing|sales page|\\bads?\\b|creative|funnel|\\bcopy\\b|promo|social|webinar|podcast|affiliate", Pattern.CASE_INSENSITIVE)),
        new Domain("ops", Pattern.compile("onboarding|email|automation|\\bsop\\b|platform|integration|\\btool|software|subscription|community|\\blink\\b", Pattern.CASE_INSENSITIVE)));

    private final Policy policy;
    private final List<TeamMember> team;

    public DecisionEngine(Policy policy, List<TeamMember> team) {
        List<String> errors = policy.validate();
        if (!errors.isEmpty()) throw new IllegalArgumentException("Invalid policy: " + String.join(" ", errors));
        this.policy = policy;
        this.team = List.copyOf(team);
    }

    /** Suggests the team member whose domain matches the request wording, if any. */
    public Optional<TeamMember> suggestOwner(String text) {
        for (Domain d : DOMAINS) {
            if (d.pattern().matcher(text).find()) {
                return team.stream().filter(m -> m.roleKey().equals(d.roleKey())).findFirst();
            }
        }
        return Optional.empty();
    }

    public Classification classify(Request r) {
        Optional<TeamMember> owner = suggestOwner(r.title() + " " + r.description());
        Rule rule = RULES.stream().filter(x -> x.test().test(r, policy)).findFirst().orElseThrow();

        Route route = rule.route();
        String ruleId = rule.id();
        String ruleLabel = rule.label().apply(policy);

        // Refinements, each stated explicitly in the output.
        if (ruleId.equals("R5") && owner.isPresent() && r.urgency() <= 3) {
            route = Route.DELEGATE;
            ruleId = "R5b";
            ruleLabel = ruleLabel + "; routine work in " + owner.get().name() + "'s domain, so it is delegated";
        }
        if (ruleId.equals("R6") && owner.isEmpty()) {
            route = r.withinAuthority() ? Route.HANDLE : Route.ESCALATE;
            ruleId = r.withinAuthority() ? "R6b" : "R6c";
            ruleLabel = r.withinAuthority()
                ? "No team owner for this domain, within delegated authority"
                : "Outside delegated authority and no team owner for this domain";
        }

        List<String> reasons = new ArrayList<>();
        reasons.add("Financial impact " + policy.money(r.financialImpact()) + " vs CoS limit " + policy.money(policy.cosSpendLimit())
            + " and CEO threshold " + policy.money(policy.ceoThreshold()));
        reasons.add("Urgency " + r.urgency() + "/5 · business risk " + r.businessRisk() + "/5 · strategic importance " + r.strategic() + "/5");
        reasons.add((r.withinAuthority() ? "Within" : "Outside") + " the Chief of Staff's delegated authority");
        if (route == Route.DELEGATE && owner.isPresent()) {
            reasons.add("Suggested owner: " + owner.get().name() + " (" + owner.get().role() + "), matched on request wording");
        }

        String suggested = switch (route) {
            case DELEGATE -> owner.map(TeamMember::id).orElse(roleId("cos"));
            case ESCALATE -> roleId("ceo");
            case HANDLE -> roleId("cos");
            case DEFER -> null;
        };
        return new Classification(route, ruleId, ruleLabel, List.copyOf(reasons), suggested);
    }

    private String roleId(String roleKey) {
        return team.stream().filter(m -> m.roleKey().equals(roleKey)).map(TeamMember::id).findFirst().orElse(null);
    }

    public Policy policy() { return policy; }
    public List<TeamMember> team() { return team; }
}
