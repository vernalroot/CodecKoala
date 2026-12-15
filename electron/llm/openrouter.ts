import { getRuntimeConfig } from '../config/runtimeConfig';

export type OpenRouterModel = {
  id: string;
  name?: string;
  description?: string;
};

let cachedModels: OpenRouterModel[] | null = null;
let cachedModelsForKey = '';

const baseUrl = 'https://openrouter.ai/api/v1';

export const fetchModels = async (): Promise<OpenRouterModel[]> => {
  const { openrouterApiKey } = getRuntimeConfig();
  if (!openrouterApiKey) {
    const err = new Error('Missing OpenRouter API key');
    (err as any).code = 'missing_api_key';
    throw err;
  }
  if (cachedModels && cachedModelsForKey === openrouterApiKey) return cachedModels;

  const resp = await fetch(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${openrouterApiKey}`
    }
  });

  if (!resp.ok) {
    throw new Error(`OpenRouter models request failed: ${resp.status}`);
  }
  const json = await resp.json();
  const data: OpenRouterModel[] = Array.isArray(json.data) ? json.data : [];
  cachedModels = data.map((item: any) => ({
    id: item.id,
    name: item.name,
    description: item.description
  }));
  cachedModelsForKey = openrouterApiKey;
  return cachedModels;
};

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export const chatCompletion = async (
  model: string,
  messages: ChatMessage[],
  options?: { timeoutMs?: number }
) => {
  const { openrouterApiKey, timeoutMs } = getRuntimeConfig();
  if (!openrouterApiKey) {
    throw new Error('Missing OPENROUTER_API_KEY');
  }

  const requestTimeoutMs = options?.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : timeoutMs;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openrouterApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2
      }),
      signal: controller.signal
    });

    if (!resp.ok) {
      const text = await resp.text();
      const err = new Error(`OpenRouter error ${resp.status}: ${text}`);
      (err as any).status = resp.status;
      throw err;
    }

    const json = await resp.json();
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenRouter response missing content');
    return content as string;
  } finally {
    clearTimeout(timeout);
  }
};
