const CROSS_ORIGIN_ERROR_PATTERN = /cors|cross[- ]origin|failed to fetch|network error|networkerror|load failed|blocked by/i;
const CROSS_ORIGIN_ERROR_MESSAGE_PATTERN = /cors|cross[- ]origin|跨域|通过自己的服务转发|own service/i;

/**
 * Browsers hide the response for CORS failures, so Axios/fetch expose them as
 * generic network errors. Treat those errors consistently across media APIs.
 */
export function isCrossOriginRequestError(error: unknown) {
    if (!error || typeof error !== "object") return false;
    const candidate = error as { response?: unknown; code?: unknown; message?: unknown };
    if (candidate.response) return false;
    const message = typeof candidate.message === "string" ? candidate.message : "";
    return candidate.code === "ERR_NETWORK" || CROSS_ORIGIN_ERROR_PATTERN.test(message);
}

export function isCrossOriginRequestMessage(message: string) {
    return CROSS_ORIGIN_ERROR_MESSAGE_PATTERN.test(message);
}
