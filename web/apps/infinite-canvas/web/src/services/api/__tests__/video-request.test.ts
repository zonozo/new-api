import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { buildOpenAIVideoRequest, buildVideoRequestPayload } from "../video-request";

const payload = {
    model: "video-model",
    prompt: "A city at night",
    seconds: "6",
    size: "1280x720",
    resolution_name: "720p",
    preset: "normal",
};

describe("buildOpenAIVideoRequest", () => {
    test("uses application/json for text-to-video requests", () => {
        const request = buildOpenAIVideoRequest(payload, []);

        assert.equal(request.contentType, "application/json");
        assert.deepEqual(request.data, payload);
    });

    test("uses multipart form data when reference images are uploaded", () => {
        const file = new File(["image"], "reference.png", { type: "image/png" });
        const request = buildOpenAIVideoRequest(payload, [file]);

        assert.equal(request.contentType, undefined);
        assert.ok(request.data instanceof FormData);
        assert.equal(request.data.get("model"), "video-model");
        assert.equal(request.data.get("prompt"), "A city at night");
        const reference = request.data.get("input_reference");
        assert.ok(reference instanceof File);
        assert.equal(reference.name, "reference.png");
        assert.equal(reference.type, "image/png");
    });

    test("serializes structured video reference metadata in multipart requests", () => {
        const request = buildOpenAIVideoRequest({ ...payload, metadata: { video_urls: ["data:video/mp4;base64,AAAA"] } }, [new File(["image"], "reference.png", { type: "image/png" })]);

        assert.ok(request.data instanceof FormData);
        assert.equal(request.data.get("metadata"), JSON.stringify({ video_urls: ["data:video/mp4;base64,AAAA"] }));
    });

    test("preserves structured video reference metadata in JSON requests", () => {
        const metadata = { video_urls: ["https://example.com/reference.mp4"] };
        const request = buildOpenAIVideoRequest({ ...payload, metadata }, []);

        assert.equal(request.contentType, "application/json");
        assert.deepEqual(request.data, { ...payload, metadata });
    });
});

describe("buildVideoRequestPayload", () => {
    test("passes H3 mixed references, explicit tokens, and aspect ratio", () => {
        const payload = buildVideoRequestPayload({
            model: "Minimax-H3-768p-933-10s",
            prompt: "从上一段尾帧继续向左运动",
            seconds: "10",
            size: "1280x720",
            resolution: "768p",
            imageDataUrls: ["data:image/png;base64,AAAA"],
            referenceVideoUrls: ["data:video/mp4;base64,AAAA"],
        });

        assert.equal(payload.model, "Minimax-H3-768p-933-10s");
        assert.equal(payload.aspect_ratio, "16:9");
        assert.deepEqual(payload.metadata, { video_urls: ["data:video/mp4;base64,AAAA"] });
        assert.deepEqual(payload.images, ["data:image/png;base64,AAAA"]);
        assert.match(payload.prompt, /@图片1/);
        assert.match(payload.prompt, /@视频1/);
    });

    test("uses SD2-Pro reference fields and ASCII reference tokens", () => {
        const payload = buildVideoRequestPayload({
            model: "sd2-pro-933-480-5s",
            prompt: "保持主体和动作",
            seconds: "5",
            size: "1280x720",
            resolution: "480p",
            imageDataUrls: ["data:image/png;base64,AAAA"],
            referenceVideoUrls: ["data:video/mp4;base64,AAAA"],
        });

        assert.deepEqual(payload.metadata, {
            reference_image_urls: ["data:image/png;base64,AAAA"],
            reference_video_urls: ["data:video/mp4;base64,AAAA"],
        });
        assert.deepEqual(payload.reference_image_urls, ["data:image/png;base64,AAAA"]);
        assert.deepEqual(payload.reference_video_urls, ["data:video/mp4;base64,AAAA"]);
        assert.deepEqual(payload.images, ["data:image/png;base64,AAAA"]);
        assert.match(payload.prompt, /@image1/);
        assert.match(payload.prompt, /@video1/);
    });

    test("uses provider-specific mixed reference metadata for Seedance, Doubao, and Wan2.7", () => {
        const references = {
            model: "seedance-2.0",
            prompt: "保持角色和动作",
            seconds: "8",
            size: "1280x720",
            resolution: "720p",
            imageDataUrls: ["data:image/png;base64,AAAA"],
            referenceVideoUrls: ["data:video/mp4;base64,AAAA"],
        };

        assert.deepEqual(buildVideoRequestPayload(references).metadata, {
            reference_images: ["data:image/png;base64,AAAA"],
            video_references: ["data:video/mp4;base64,AAAA"],
        });
        assert.deepEqual(buildVideoRequestPayload(references).reference_images, ["data:image/png;base64,AAAA"]);
        assert.deepEqual(buildVideoRequestPayload(references).video_references, ["data:video/mp4;base64,AAAA"]);
        assert.deepEqual(buildVideoRequestPayload({ ...references, model: "doubao-seedance-2-0-260128" }).metadata, {
            content: [
                { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
                { type: "video_url", video_url: { url: "data:video/mp4;base64,AAAA" } },
            ],
        });
        assert.deepEqual(buildVideoRequestPayload({ ...references, model: "doubao-seedance-2-0-260128" }).content, [
            { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
            { type: "video_url", video_url: { url: "data:video/mp4;base64,AAAA" } },
        ]);
        assert.deepEqual(buildVideoRequestPayload({ ...references, model: "wan2.7-i2v" }).metadata, {
            input: {
                media: [
                    { type: "first_frame", url: "data:image/png;base64,AAAA" },
                    { type: "first_clip", url: "data:video/mp4;base64,AAAA" },
                ],
            },
        });
        assert.deepEqual(buildVideoRequestPayload({ ...references, model: "wan2.7-i2v" }).input, {
            media: [
                { type: "first_frame", url: "data:image/png;base64,AAAA" },
                { type: "first_clip", url: "data:video/mp4;base64,AAAA" },
            ],
        });
    });
});
