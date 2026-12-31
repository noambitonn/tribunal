import type { AgentInput } from './messages.ts';

export interface ModelReply {
  readonly text: string;
  readonly model: string;
  readonly tokensIn: number;
  readonly tokensOut: number;
  readonly costUsd: number;
  readonly seconds: number;
  /** The temperature sent with the call, or undefined when the model's own default was used. */
  readonly temperature?: number;
  /** How many times the call was sent again after a failure that may pass. */
  readonly retries?: number;
}

/** Sends one input to a model. The run receives it as a parameter, so tests can pass a fake. */
export type ModelClient = (input: AgentInput) => Promise<ModelReply>;

/** Where the calls go. Both accept the same chat completions request. */
export type Provider = 'openrouter' | 'gemini';

const PROVIDERS: Record<Provider, { name: string; url: string; keyName: string; reportsCost: boolean }> = {
  openrouter: {
    name: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    keyName: 'OPENROUTER_API_KEY',
    reportsCost: true,
  },
  // Google's OpenAI-compatible endpoint. It reports no cost; a free key is not billed, so the cost is recorded as 0.
  gemini: {
    name: 'Gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    keyName: 'GEMINI_API_KEY',
    reportsCost: false,
  },
};

export function isProvider(value: string): value is Provider {
  return Object.hasOwn(PROVIDERS, value);
}

/** The environment variable that holds the key of a provider. */
export function keyName(provider: Provider): string {
  return PROVIDERS[provider].keyName;
}

export interface ModelClientOptions {
  readonly provider?: Provider;
  readonly apiKey: string | undefined;
  readonly model: string;
  readonly timeoutMs?: number;
  readonly temperature?: number;
  /** How many times a call is sent in all, when it keeps failing for a reason that may pass. */
  readonly attempts?: number;
  /** The wait before the first retry. Each later retry waits twice as long. */
  readonly retryDelayMs?: number;
  readonly wait?: (ms: number) => Promise<void>;
  readonly fetch?: typeof fetch;
}

interface ChatBody {
  model?: string;
  choices?: { message?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { code?: number | string; message?: string };
}

class ModelError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}

export function createModelClient(options: ModelClientOptions): ModelClient {
  const { provider = 'openrouter', apiKey, model, timeoutMs = 180_000, temperature, attempts = 4, retryDelayMs = 20_000, fetch: send = fetch } = options;
  const { wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)) } = options;
  const { name, url, keyName, reportsCost } = PROVIDERS[provider];
  if (!apiKey) throw new Error(`${keyName} is not set.`);

  async function attempt(input: AgentInput): Promise<ModelReply> {
    const start = performance.now();
    let status: number;
    let raw: string;
    try {
      const response = await send(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: input.system },
            { role: 'user', content: input.user },
          ],
          ...(temperature === undefined ? {} : { temperature }),
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      status = response.status;
      raw = await response.text();
    } catch (error) {
      throw new ModelError(`${name} could not be reached: ${(error as Error).message}`, true);
    }

    const body = parseBody(raw);
    // OpenRouter can report a provider's failure inside a 200 response.
    if (status !== 200 || !body || body.error) {
      const code = status !== 200 ? status : Number(body?.error?.code ?? 502);
      const message = body?.error?.message ?? 'unreadable response';
      // A daily limit does not pass by waiting a minute, so it is not tried again.
      if (code === 429 && /per[\s_-]?day/i.test(message)) {
        throw new ModelError(`${name} daily limit reached, try again tomorrow: ${message}`, false);
      }
      throw new ModelError(`${name} error ${code}: ${message}`, code === 408 || code === 429 || code >= 500);
    }

    const choice = body.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (!text) throw new ModelError('The model returned an empty answer.', true);
    if (choice?.finish_reason === 'length') throw new ModelError('The answer was cut off.', true);

    const { prompt_tokens, completion_tokens } = body.usage ?? {};
    const cost = reportsCost ? body.usage?.cost : 0;
    if (prompt_tokens === undefined || completion_tokens === undefined || cost === undefined) {
      throw new ModelError(`${name} did not report the usage of the call.`, false);
    }
    return {
      text,
      model: body.model ?? model,
      tokensIn: prompt_tokens,
      tokensOut: completion_tokens,
      costUsd: cost,
      seconds: (performance.now() - start) / 1000,
      ...(temperature === undefined ? {} : { temperature }),
    };
  }

  return async (input) => {
    for (let tried = 1; ; tried++) {
      try {
        return { ...(await attempt(input)), retries: tried - 1 };
      } catch (error) {
        if (!(error instanceof ModelError && error.retryable) || tried >= attempts) throw error;
        await wait(retryDelayMs * 2 ** (tried - 1));
      }
    }
  };
}

function parseBody(raw: string): ChatBody | undefined {
  try {
    const parsed = JSON.parse(raw) as ChatBody | ChatBody[];
    // Gemini sends its errors as a list with one item.
    return Array.isArray(parsed) ? parsed[0] : parsed;
  } catch {
    return undefined;
  }
}
