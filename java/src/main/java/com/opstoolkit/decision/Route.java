package com.opstoolkit.decision;

/** The four ways an incoming request can be routed. */
public enum Route {
    HANDLE("Handle independently", "Chief of Staff resolves it and reports it in the weekly update."),
    DELEGATE("Delegate", "Assigned to the team member who owns the domain."),
    ESCALATE("Escalate to CEO", "Goes on the CEO's decision list with options and a recommendation."),
    DEFER("Defer", "Parked for the monthly review, or dropped.");

    private final String label;
    private final String description;

    Route(String label, String description) {
        this.label = label;
        this.description = description;
    }

    public String label() { return label; }
    public String description() { return description; }
}
