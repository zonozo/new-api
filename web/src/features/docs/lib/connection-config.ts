/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import type { SystemStatus } from '@/features/auth/types'

export type ApiEndpoints = {
  openAI: string
  anthropic: string
  gemini: string
}

export function getServerAddress(
  status: SystemStatus | null,
  fallbackOrigin: string
): string {
  const candidates = [
    status?.server_address,
    status?.serverAddress,
    status?.data?.server_address,
    status?.data?.serverAddress,
  ]

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }

  return fallbackOrigin
}

export function getApiEndpoints(serverAddress: string): ApiEndpoints {
  const platformOrigin = serverAddress.replace(/\/+$/, '')

  return {
    openAI: `${platformOrigin}/v1`,
    anthropic: platformOrigin,
    gemini: platformOrigin,
  }
}

export function buildChatCompletionCurl(serverAddress: string): string {
  const endpoints = getApiEndpoints(serverAddress)

  return `export NEW_API_KEY="sk-your-api-key"

curl ${endpoints.openAI}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -d '{
    "model": "your-model-id",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'`
}

export function buildImageGenerationCurl(serverAddress: string): string {
  const endpoints = getApiEndpoints(serverAddress)

  return `curl ${endpoints.openAI}/images/generations \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "your-image-model",
    "prompt": "A neon-lit street reflected in the rain",
    "n": 1,
    "size": "1024x1024",
    "response_format": "url"
  }'`
}

export function buildImageEditCurl(serverAddress: string): string {
  const endpoints = getApiEndpoints(serverAddress)

  return `curl ${endpoints.openAI}/images/edits \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -F "model=your-image-model" \\
  -F "prompt=Replace the background with a sunrise over snowy mountains" \\
  -F "image=@./input.png" \\
  -F "n=1"`
}

export function buildVideoWorkflowCurl(serverAddress: string): string {
  const endpoints = getApiEndpoints(serverAddress)

  return `# 1. Create a video job
curl ${endpoints.openAI}/videos \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -F "model=your-video-model" \\
  -F "prompt=A paper airplane glides through a bright library" \\
  -F "seconds=8" \\
  -F "size=1280x720"

# 2. Poll the job with the id returned above
curl ${endpoints.openAI}/videos/task_01example \\
  -H "Authorization: Bearer $NEW_API_KEY"

# 3. Download after status becomes completed
curl ${endpoints.openAI}/videos/task_01example/content \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  --output result.mp4`
}

export function buildVideoRemixCurl(serverAddress: string): string {
  const endpoints = getApiEndpoints(serverAddress)

  return `curl ${endpoints.openAI}/videos/task_01example/remix \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "prompt": "Keep the scene and orbit slowly around the subject"
  }'`
}
