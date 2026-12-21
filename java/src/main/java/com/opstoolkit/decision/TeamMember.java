package com.opstoolkit.decision;

import java.util.List;

/** A team member and the role key used for domain routing. */
public record TeamMember(String id, String name, String role, String roleKey) {

    /** Fictional demo team (Lumen Mentorship Co.). */
    public static List<TeamMember> demoTeam() {
        return List.of(
            new TeamMember("m_ceo", "Founder (CEO)", "Founder & CEO", "ceo"),
            new TeamMember("m_cos", "Chief of Staff", "Chief of Staff", "cos"),
            new TeamMember("m_sarah", "Sarah Mitchell", "Operations Contractor", "ops"),
            new TeamMember("m_jordan", "Jordan Ellis", "Marketing Contractor", "marketing"),
            new TeamMember("m_maya", "Maya Okafor", "DM Qualifier", "dm_qualifier"),
            new TeamMember("m_leo", "Leo Navarro", "Sales Processor", "processor"));
    }
}
