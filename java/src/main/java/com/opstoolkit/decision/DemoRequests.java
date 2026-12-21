package com.opstoolkit.decision;

import java.util.List;

/** Fictional demo requests, identical to the web app's. */
public final class DemoRequests {
    private DemoRequests() {}

    public static final List<Request> ALL = List.of(
        new Request("Refund request from a current academy student", "Student asking for a full refund in week 3, citing personal circumstances. Payment was $3,000.", 3000, 4, 4, 2, false),
        new Request("Renew community platform subscription", "Annual renewal for the community platform software, same plan as last year.", 1200, 3, 2, 2, true),
        new Request("Fix broken link in onboarding email", "Day-2 onboarding email links to an old login page.", 0, 4, 2, 1, true),
        new Request("Podcast guest invitation (small audience)", "Invitation to appear on a new podcast with an unrelated audience.", 0, 1, 1, 1, true),
        new Request("Increase ad spend for next intake", "Marketing proposes raising monthly ad budget to $8,000.", 8000, 3, 3, 4, false));
}
