import { type ReactNode, useEffect } from "react";
import { CircleDot, Plus, SkipBack, SkipForward, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { canvasThemes } from "@/lib/canvas-theme";
import type { VideoFramePosition } from "@/lib/canvas/canvas-video-data";
import { useThemeStore } from "@/stores/use-theme-store";
import { CanvasNodeType, type CanvasNodeData, type ContextMenuState } from "@/types/canvas";

export function CanvasNodeContextMenu({
    menu,
    node,
    onClose,
    onDuplicate,
    onDelete,
    onCaptureFrame,
}: {
    menu: ContextMenuState;
    node?: CanvasNodeData;
    onClose: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onCaptureFrame?: (position: VideoFramePosition) => void;
}) {
    const { t } = useTranslation();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const canCaptureVideo = menu.type === "node" && node?.type === CanvasNodeType.Video && Boolean(node.metadata?.content);

    useEffect(() => {
        const close = (event: PointerEvent) => {
            const target = event.target;
            if (target instanceof Element && target.closest(".ant-popover")) return;
            onClose();
        };
        window.addEventListener("pointerdown", close);
        return () => window.removeEventListener("pointerdown", close);
    }, [onClose]);

    return (
        <div
            className="fixed z-[80] min-w-44 overflow-hidden rounded-xl border py-1 shadow-2xl"
            style={{ left: menu.x, top: menu.y, background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}
            onPointerDown={(event) => event.stopPropagation()}
        >
            {canCaptureVideo ? (
                <>
                    <MenuButton icon={<SkipBack className="size-4" />} label={t("canvas.controls.captureFirstFrame")} onClick={() => onCaptureFrame?.("first")} />
                    <MenuButton icon={<SkipForward className="size-4" />} label={t("canvas.controls.captureLastFrame")} onClick={() => onCaptureFrame?.("last")} />
                    <MenuButton icon={<CircleDot className="size-4" />} label={t("canvas.controls.captureCurrentFrame")} onClick={() => onCaptureFrame?.("current")} />
                </>
            ) : null}
            {menu.type === "node" ? <MenuButton icon={<Plus className="size-4" />} label={t("canvas.controls.duplicate")} onClick={onDuplicate} /> : null}
            <MenuButton icon={<Trash2 className="size-4" />} label={t("canvas.controls.delete")} onClick={onDelete} danger />
        </div>
    );
}

function MenuButton({ icon, label, onClick, danger = false }: { icon: ReactNode; label: string; onClick?: () => void; danger?: boolean }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];

    return (
        <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:opacity-80" style={{ color: danger ? "#f87171" : theme.node.text }} onClick={onClick}>
            {icon}
            <span>{label}</span>
        </button>
    );
}
