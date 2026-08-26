export type OpenAIVideoRequestPayload = Record<string, unknown>;
export type VideoRequestPayload = OpenAIVideoRequestPayload & {
    model: string;
    prompt: string;
    seconds: string;
    metadata?: Record<string, unknown>;
    images?: string[];
    aspect_ratio?: string;
};

export type VideoRequestPayloadInput = {
    model: string;
    prompt: string;
    seconds: string;
    size?: string | null;
    resolution: string;
    imageDataUrls?: string[];
    referenceVideoUrls?: string[];
};

export function buildOpenAIVideoRequest(payload: OpenAIVideoRequestPayload, referenceFiles: File[]) {
    if (!referenceFiles.length) {
        return { data: payload, contentType: "application/json" } as const;
    }

    const data = new FormData();
    for (const [key, value] of Object.entries(payload)) {
        if (value === undefined || value === null) continue;
        data.append(key, typeof value === "string" ? value : JSON.stringify(value));
    }
    // The gateway and its provider adapters read repeated `input_reference` fields.
    // Bracket notation (`input_reference[]`) is not recognized by those adapters.
    for (const file of referenceFiles) data.append("input_reference", file);
    return { data, contentType: undefined } as const;
}

export function buildVideoRequestPayload(input: VideoRequestPayloadInput): VideoRequestPayload {
    const protocol = videoReferenceProtocol(input.model);
    const imageDataUrls = input.imageDataUrls || [];
    const referenceVideoUrls = input.referenceVideoUrls || [];
    const metadata = buildReferenceMetadata(protocol, imageDataUrls, referenceVideoUrls);
    const protocolFields = buildProtocolFields(protocol, imageDataUrls, referenceVideoUrls);
    const payload = {
        model: input.model,
        prompt: appendReferenceMentions(input.prompt, imageDataUrls.length, referenceVideoUrls.length, protocol),
        seconds: input.seconds,
        ...(input.size ? { size: input.size } : {}),
        resolution_name: input.resolution,
        preset: "normal",
        ...(Object.keys(metadata).length ? { metadata } : {}),
        ...protocolFields,
        ...(protocol !== "generic" && imageDataUrls.length ? { images: imageDataUrls } : {}),
        ...(protocol === "h3" || protocol === "sd2-pro" ? { aspect_ratio: videoAspectRatio(input.size || "") } : {}),
    };
    return payload;
}

export function isMiniMaxH3Model(model: string) {
    return /^minimax-h3(?:-|$)/i.test(model);
}

export function shouldUploadVideoReferenceImages(model: string) {
    const protocol = videoReferenceProtocol(model);
    return protocol === "generic";
}

type VideoReferenceProtocol = "h3" | "sd2-pro" | "seedance-multi" | "veo" | "doubao" | "ali" | "generic";

function videoReferenceProtocol(model: string): VideoReferenceProtocol {
    const value = model.toLowerCase();
    if (isMiniMaxH3Model(model)) return "h3";
    if (/^sd2-pro(?:-|$)/i.test(model)) return "sd2-pro";
    if (value.includes("doubao") || value.includes("seedance-1") || value.includes("seedance-1.5")) return "doubao";
    if (value.includes("seedance-2") || value.includes("mj-sd2")) return "seedance-multi";
    if (value.startsWith("veo-")) return "veo";
    if (value.startsWith("wan2.7")) return "ali";
    return "generic";
}

function buildReferenceMetadata(protocol: VideoReferenceProtocol, images: string[], videos: string[]) {
    const metadata: Record<string, unknown> = {};
    if ((protocol === "h3" || protocol === "generic") && videos.length) metadata.video_urls = videos;

    if (protocol === "sd2-pro") {
        if (images.length) metadata.reference_image_urls = images;
        if (videos.length) metadata.reference_video_urls = videos;
    } else if (protocol === "seedance-multi") {
        if (images.length) metadata.reference_images = images;
        if (videos.length) metadata.video_references = videos;
    } else if (protocol === "doubao" && (images.length || videos.length)) {
        metadata.content = buildDoubaoContent(images, videos);
    } else if (protocol === "ali" && (images.length || videos.length)) {
        metadata.input = { media: buildAliMedia(images, videos) };
    } else if (protocol === "veo" && videos.length) {
        metadata.input_video = videos[0];
    }

    return metadata;
}

function buildProtocolFields(protocol: VideoReferenceProtocol, images: string[], videos: string[]) {
    if (protocol === "sd2-pro") {
        return {
            ...(images.length ? { reference_image_urls: images } : {}),
            ...(videos.length ? { reference_video_urls: videos } : {}),
        };
    }
    if (protocol === "seedance-multi") {
        return {
            ...(images.length ? { reference_images: images } : {}),
            ...(videos.length ? { video_references: videos } : {}),
        };
    }
    if (protocol === "doubao" && (images.length || videos.length)) {
        return { content: buildDoubaoContent(images, videos) };
    }
    if (protocol === "ali" && (images.length || videos.length)) {
        return { input: { media: buildAliMedia(images, videos) } };
    }
    if (protocol === "veo" && videos.length) return { input_video: videos[0] };
    if (protocol === "generic" && images.length) return { image: images[0] };
    return {};
}

function buildDoubaoContent(images: string[], videos: string[]) {
    return [...images.map((url) => ({ type: "image_url", image_url: { url } })), ...videos.map((url) => ({ type: "video_url", video_url: { url } }))];
}

function buildAliMedia(images: string[], videos: string[]) {
    return [...images.map((url, index) => ({ type: index === 0 ? "first_frame" : "last_frame", url })), ...videos.map((url) => ({ type: "first_clip", url }))];
}

function appendReferenceMentions(prompt: string, imageCount: number, videoCount: number, protocol: VideoReferenceProtocol) {
    if ((protocol !== "h3" && protocol !== "sd2-pro") || (!imageCount && !videoCount)) return prompt;
    const imageToken = protocol === "h3" ? "@图片" : "@image";
    const videoToken = protocol === "h3" ? "@视频" : "@video";
    const missingImages = Array.from({ length: imageCount }, (_, index) => index + 1).filter((index) => !prompt.includes(`${imageToken}${index}`) && !prompt.includes(`@image${index}`) && !prompt.includes(`@图片${index}`));
    const missingVideos = Array.from({ length: videoCount }, (_, index) => index + 1).filter((index) => !prompt.includes(`${videoToken}${index}`) && !prompt.includes(`@video${index}`) && !prompt.includes(`@视频${index}`));
    const references = [...missingImages.map((index) => `${imageToken}${index}`), ...missingVideos.map((index) => `${videoToken}${index}`)];
    return references.length ? `${prompt}\n\n参考素材：${references.join("、")}` : prompt;
}

function videoAspectRatio(size: string) {
    if (/^\d+:\d+$/.test(size)) return size;
    const match = size.match(/^(\d+)x(\d+)$/);
    if (!match) return "16:9";
    const width = Number(match[1]);
    const height = Number(match[2]);
    const divisor = greatestCommonDivisor(width, height);
    return `${width / divisor}:${height / divisor}`;
}

function greatestCommonDivisor(a: number, b: number): number {
    return b === 0 ? a : greatestCommonDivisor(b, a % b);
}
