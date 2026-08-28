export type VideoFramePosition = "first" | "last" | "current";

export async function captureVideoFrame(videoUrl: string, position: VideoFramePosition, currentTime = 0): Promise<Blob> {
    if (!videoUrl) throw new Error("Video source is empty");

    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";

    try {
        await waitForVideoEvent(video, "loadedmetadata", videoUrl);
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        let targetTime = 0;
        if (position === "last") {
            targetTime = Math.max(0, duration - 0.05);
        } else if (position === "current") {
            targetTime = Math.max(0, Math.min(currentTime, duration || currentTime));
        }

        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await waitForVideoData(video);
        if (Math.abs(video.currentTime - targetTime) > 0.001) {
            await seekVideo(video, targetTime);
        }

        const width = video.videoWidth;
        const height = video.videoHeight;
        if (!width || !height) throw new Error("Video dimensions are unavailable");

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable");
        context.drawImage(video, 0, 0, width, height);

        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("Could not encode video frame"))), "image/png");
        });
        return blob;
    } finally {
        video.pause();
        video.removeAttribute("src");
        video.load();
    }
}

function waitForVideoEvent(video: HTMLVideoElement, eventName: "loadedmetadata", source: string) {
    return new Promise<void>((resolve, reject) => {
        const onLoaded = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error("Could not load video"));
        };
        const cleanup = () => {
            video.removeEventListener(eventName, onLoaded);
            video.removeEventListener("error", onError);
        };

        video.addEventListener(eventName, onLoaded, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.src = source;
        video.load();
    });
}

function seekVideo(video: HTMLVideoElement, time: number) {
    return new Promise<void>((resolve, reject) => {
        const onSeeked = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error("Could not seek video"));
        };
        const cleanup = () => {
            video.removeEventListener("seeked", onSeeked);
            video.removeEventListener("error", onError);
        };

        video.addEventListener("seeked", onSeeked, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.currentTime = time;
    });
}

function waitForVideoData(video: HTMLVideoElement) {
    return new Promise<void>((resolve, reject) => {
        const onLoaded = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error("Could not decode video"));
        };
        const cleanup = () => {
            video.removeEventListener("loadeddata", onLoaded);
            video.removeEventListener("error", onError);
        };

        video.addEventListener("loadeddata", onLoaded, { once: true });
        video.addEventListener("error", onError, { once: true });
    });
}
