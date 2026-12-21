package com.opstoolkit.decision;

/**
 * An operational request awaiting a routing decision.
 * Urgency, business risk and strategic importance are scored 1 (low) to 5 (high).
 */
public record Request(String title, String description, double financialImpact,
                      int urgency, int businessRisk, int strategic, boolean withinAuthority) {

    public Request {
        if (title == null || title.trim().length() < 3) throw new IllegalArgumentException("Give the request a short title (3+ characters).");
        if (financialImpact < 0) throw new IllegalArgumentException("Financial impact cannot be negative.");
        checkScore("urgency", urgency);
        checkScore("business risk", businessRisk);
        checkScore("strategic importance", strategic);
        description = description == null ? "" : description;
    }

    private static void checkScore(String name, int v) {
        if (v < 1 || v > 5) throw new IllegalArgumentException(name + " must be between 1 and 5.");
    }
}
