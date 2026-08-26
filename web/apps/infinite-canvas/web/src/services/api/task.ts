import axios from "axios";

import type { AiConfig } from "@/stores/use-config-store";
import { normalizeGatewayTaskStatus } from "./task-status";

type TaskLogResponse = {
    success?: boolean;
    data?: {
        items?: Array<{
            task_id?: string;
            status?: string;
            fail_reason?: string;
        }>;
    };
};

function taskApiUrl(config: Pick<AiConfig, "baseUrl">, taskId: string) {
    const baseUrl = config.baseUrl.trim().replace(/\/+$/, "").replace(/\/v1$/i, "");
    return `${baseUrl}/api/task/self?task_id=${encodeURIComponent(taskId)}&p=1&page_size=1`;
}

/** Reads the gateway task row so a slow upstream never becomes a local timeout failure. */
export async function fetchGatewayTaskStatus(config: Pick<AiConfig, "baseUrl" | "apiKey">, taskId: string) {
    try {
        const response = await axios.get<TaskLogResponse>(taskApiUrl(config, taskId), {
            headers: { Authorization: `Bearer ${config.apiKey}` },
        });
        const task = response.data.data?.items?.[0];
        return {
            status: normalizeGatewayTaskStatus(task?.status),
            error: task?.fail_reason || "",
        };
    } catch {
        return null;
    }
}
