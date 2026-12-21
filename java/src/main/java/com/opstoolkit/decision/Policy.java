package com.opstoolkit.decision;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Delegated-authority policy. All thresholds are configurable.
 *
 * @param currency            display symbol, e.g. "$"
 * @param cosSpendLimit       the Chief of Staff can approve up to this amount
 * @param ceoThreshold        anything above this always goes to the CEO
 * @param deferMaxSpend       low-value work below this may be deferred
 * @param riskEscalation      business risk at or above this (1-5) escalates
 * @param strategicEscalation strategic importance at or above this (1-5) escalates when outside authority
 */
public record Policy(String currency, double cosSpendLimit, double ceoThreshold, double deferMaxSpend,
                     int riskEscalation, int strategicEscalation) {

    public static Policy defaults() {
        return new Policy("$", 2_000, 5_000, 500, 4, 4);
    }

    /** Returns a list of problems; empty means the policy is valid. */
    public List<String> validate() {
        List<String> errors = new ArrayList<>();
        if (deferMaxSpend < 0) errors.add("Defer limit must be 0 or more.");
        if (cosSpendLimit <= 0) errors.add("Chief of Staff limit must be above 0.");
        if (ceoThreshold < cosSpendLimit) errors.add("CEO threshold must be at least the Chief of Staff limit.");
        if (deferMaxSpend > cosSpendLimit) errors.add("Defer limit cannot exceed the Chief of Staff limit.");
        if (riskEscalation < 1 || riskEscalation > 5) errors.add("Risk escalation level must be between 1 and 5.");
        if (strategicEscalation < 1 || strategicEscalation > 5) errors.add("Strategic escalation level must be between 1 and 5.");
        return errors;
    }

    public String money(double amount) {
        return currency + String.format(Locale.US, "%,.0f", amount);
    }
}
