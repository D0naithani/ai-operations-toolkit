package com.opstoolkit.decision;

import java.util.List;

/** The result of routing a request: where it goes, which rule decided, and why. */
public record Classification(Route route, String ruleId, String ruleLabel, List<String> reasons, String suggestedOwnerId) {}
