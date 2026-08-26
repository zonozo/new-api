import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { App } from "antd";
import { useTranslation } from "react-i18next";

import { createModelChannel, useConfigStore } from "@/stores/use-config-store";
import { usePromptSourceScheduler } from "@/hooks/use-prompt-source-scheduler";
import { changeAppLocale, type AppLocale } from "@/i18n";
import { useThemeStore, type ThemeName } from "@/stores/use-theme-store";

type HostConfigMessage = {
    type: "new-api:canvas-config";
    baseUrl?: string;
    apiKey?: string;
    locale?: AppLocale;
    theme?: ThemeName;
};

function isHostConfigMessage(value: unknown): value is HostConfigMessage {
    return Boolean(value && typeof value === "object" && (value as HostConfigMessage).type === "new-api:canvas-config");
}

export function ClientRootInit({ children }: { children: ReactNode }) {
    const { message } = App.useApp();
    const { t } = useTranslation();
    const handledConfigParams = useRef(false);
    const updateConfig = useConfigStore((state) => state.updateConfig);
    const config = useConfigStore((state) => state.config);
    const openConfigDialog = useConfigStore((state) => state.openConfigDialog);

    usePromptSourceScheduler();

    useEffect(() => {
        const receiveHostConfig = (event: MessageEvent<unknown>) => {
            if (event.origin !== window.location.origin || event.source !== window.parent || !isHostConfigMessage(event.data)) return;

            const nextBaseUrl = event.data.baseUrl?.trim();
            const nextApiKey = event.data.apiKey?.trim();
            const state = useConfigStore.getState();
            const firstChannel = state.config.channels[0];

            if (nextBaseUrl || nextApiKey) {
                state.updateConfig(
                    "channels",
                    firstChannel
                        ? state.config.channels.map((channel, index) =>
                              index === 0
                                  ? {
                                        ...channel,
                                        ...(nextBaseUrl ? { baseUrl: nextBaseUrl } : {}),
                                        ...(nextApiKey ? { apiKey: nextApiKey } : {}),
                                    }
                                  : channel,
                          )
                        : [createModelChannel({ id: "default", name: t("config.channels.defaultName"), baseUrl: nextBaseUrl, apiKey: nextApiKey || "" })],
                );
                if (nextBaseUrl) state.updateConfig("baseUrl", nextBaseUrl);
                if (nextApiKey) state.updateConfig("apiKey", nextApiKey);
            }

            if (event.data.locale === "zh-CN" || event.data.locale === "en-US") void changeAppLocale(event.data.locale);
            if (event.data.theme === "dark" || event.data.theme === "light") useThemeStore.getState().setTheme(event.data.theme);
        };

        window.addEventListener("message", receiveHostConfig);
        return () => window.removeEventListener("message", receiveHostConfig);
    }, [t]);

    useEffect(() => {
        if (handledConfigParams.current) return;
        const searchParams = new URLSearchParams(window.location.search);
        const baseUrl = searchParams.get("baseUrl") || searchParams.get("baseurl");
        const apiKey = searchParams.get("apiKey") || searchParams.get("apikey");
        if (!baseUrl && !apiKey) return;
        handledConfigParams.current = true;
        searchParams.delete("baseUrl");
        searchParams.delete("baseurl");
        searchParams.delete("apiKey");
        searchParams.delete("apikey");
        window.history.replaceState(null, "", `${window.location.pathname}${searchParams.size ? `?${searchParams}` : ""}${window.location.hash}`);
        const firstChannel = config.channels[0];
        updateConfig(
            "channels",
            firstChannel
                ? config.channels.map((channel, index) =>
                      index === 0
                          ? {
                                ...channel,
                                ...(baseUrl ? { baseUrl } : {}),
                                ...(apiKey ? { apiKey } : {}),
                            }
                          : channel,
                  )
                : [createModelChannel({ id: "default", name: t("config.channels.defaultName"), baseUrl: baseUrl || undefined, apiKey: apiKey || "" })],
        );
        if (baseUrl) updateConfig("baseUrl", baseUrl);
        if (apiKey) updateConfig("apiKey", apiKey);
        openConfigDialog(false);
        message.success(t("config.importedDirectConfig"));
    }, [config.channels, message, openConfigDialog, t, updateConfig]);

    return <>{children}</>;
}
