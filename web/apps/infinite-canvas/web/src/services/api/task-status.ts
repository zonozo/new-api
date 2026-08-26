export type GatewayTaskStatus = "pending" | "success" | "failed";

export function normalizeGatewayTaskStatus(status: string | undefined): GatewayTaskStatus {
    switch (status?.toUpperCase()) {
        case "SUCCESS":
            return "success";
        case "FAILURE":
            return "failed";
        default:
            return "pending";
    }
}
