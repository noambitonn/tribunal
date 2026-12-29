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
}

/** Sends one input to a model. The run receives it as a parameter, so tests can pass a fake. */
export type ModelClient = (input: AgentInput) => Promise<ModelReply>;

export interface OpenRouterOptions {
  readonly apiKey: string | undefined;
  readonly model: string;
  readonly timeoutMs?: number;
  readonly temperature?: number;
  readonly retryDelayMs?: number;
  readonly fetch?: typeof fetch;
}

interface OpenRouterBody {
  model?: string;
  choices?: { message?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { code?: number | string; message?: string };
}

const URL = 'https://openrouter.ai/api/v1/chat/completions';

class ModelError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}

export function createOpenRouterClient(options: OpenRouterOptions): ModelClient {
  const { apiKey, model, timeoutMs = 180_000, temperature, retryDelayMs = 20_000, fetch: send = fetch } = options;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set.');

  async function attempt(input: AgentInput): Promise<ModelReply> {
    const start = performance.now();
    let status: number;
    let raw: string;
    try {
      const response = await send(URL, {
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
      throw new ModelError(`OpenRouter could not be reached: ${(error as Error).message}`, true);
    }

    const body = parseBody(raw);
    // OpenRouter can report a provider's failure inside a 200 response.
    if (status !== 200 || !body || body.error) {
      const code = status !== 200 ? status : Number(body?.error?.code ?? 502);
      throw new ModelError(
        `OpenRouter error ${code}: ${body?.error?.message ?? 'unreadable response'}`,
        code === 408 || code === 429 || code >= 500,
      );
    }

    const choice = body.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (!text) throw new ModelError('The model returned an empty answer.', true);
    if (choice?.finish_reason === 'length') throw new ModelError('The answer was cut off.', true);

    const { prompt_tokens, completion_tokens, cost } = body.usage ?? {};
    if (prompt_tokens === undefined || completion_tokens === undefined || cost === undefined) {
      throw new ModelError('OpenRouter did not report the usage of the call.', false);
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
    try {
      return await attempt(input);
    } catch (error) {
      if (!(error instanceof ModelError && error.retryable)) throw error;
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      return attempt(input);
    }
  };
}

function parseBody(raw: string): OpenRouterBody | undefined {
  try {
    return JSON.parse(raw) as OpenRouterBody;
  } catch {
    return undefined;
  }
}
