package com.unseen.backend.ai;

/** What the model suggests for one turn. An invalid proposal cannot be constructed. */
public record AiTurnProposal(String reply, Integer trustDelta, Integer frustrationDelta) {

    public AiTurnProposal {
        if (reply == null || reply.isBlank()) {
            throw new AiGatewayException("The model returned an empty reply");
        }
        reply = reply.strip();
        requireDelta(trustDelta, "trustDelta");
        requireDelta(frustrationDelta, "frustrationDelta");
    }

    private static void requireDelta(Integer delta, String name) {
        if (delta == null || delta < -1 || delta > 1) {
            throw new AiGatewayException(name + " must be -1, 0 or 1, but was " + delta);
        }
    }
}
