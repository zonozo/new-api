import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { normalizeGatewayTaskStatus } from "../task-status";

describe("normalizeGatewayTaskStatus", () => {
    test("maps terminal gateway task states", () => {
        assert.equal(normalizeGatewayTaskStatus("SUCCESS"), "success");
        assert.equal(normalizeGatewayTaskStatus("FAILURE"), "failed");
    });

    test("keeps queued and processing states pending", () => {
        assert.equal(normalizeGatewayTaskStatus("IN_PROGRESS"), "pending");
        assert.equal(normalizeGatewayTaskStatus("QUEUED"), "pending");
        assert.equal(normalizeGatewayTaskStatus(undefined), "pending");
    });
});
