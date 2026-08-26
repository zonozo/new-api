export type InfiniteCanvasConfigMessage = {
  type: 'new-api:canvas-config'
  baseUrl: string
  apiKey: string
  locale: 'en-US' | 'zh-CN'
  theme: 'dark' | 'light'
}

export function createInfiniteCanvasConfigMessage(input: {
  activeKey?: string
  language?: string
  resolvedTheme: 'dark' | 'light'
  serverAddress: string
}): InfiniteCanvasConfigMessage {
  return {
    type: 'new-api:canvas-config',
    baseUrl: input.serverAddress,
    apiKey: input.activeKey ?? '',
    locale: input.language === 'zhCN' ? 'zh-CN' : 'en-US',
    theme: input.resolvedTheme,
  }
}
