package com.opstoolkit.decision;

import java.util.List;

/** Fictional demo requests, identical to the web app's. */
public final class DemoRequests {
    private DemoRequests() {}

    public static final List<Request> ALL = List.of(
        new Request("Client refund after a missed deadline", "A client wants a full $3,000 refund after a missed delivery date and has raised a contractual dispute.", 3000, 4, 4, 2, false),
        new Request("Renew project management software", "Annual software renewal on the same terms as last year.", 1200, 3, 2, 2, true),
        new Request("Fix broken link in onboarding email", "Day-2 onboarding email links to an old login page.", 0, 4, 2, 1, true),
        new Request("Podcast guest invitation (small audience)", "Invitation to appear on a new podcast with an unrelated audience.", 0, 1, 1, 1, true),
        new Request("Increase ad spend for next campaign", "Marketing proposes raising monthly ad budget to $8,000.", 8000, 3, 3, 4, false));
}
