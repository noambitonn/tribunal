import { expect, test } from 'vitest';
import { createModelClient, type Provider } from '../src/model-client.ts';

const input = { system: 'You are Jon Snow.', user: 'The charge sheet.' };
const good = {
  model: 'test/model',
  choices: [{ message: { content: ' An argument. ' }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.5 },
};

type Step = { status?: number; body: unknown } | Error;

function setup(...steps: Step[]) {
  return setupWith({}, ...steps);
}

function setupWith(options: { temperature?: number; provider?: Provider }, ...steps: Step[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    const step = steps.shift();
    if (!step) throw new Error('unexpected request');
    if (step instanceof Error) throw step;
    const text = typeof step.body === 'string' ? step.body : JSON.stringify(step.body);
    return new Response(text, { status: step.status ?? 200 });
  }) as typeof fetch;
  const client = createModelClient({ apiKey: 'test-key', model: 'test/model', retryDelayMs: 0, fetch: fakeFetch, ...options });
  return { client, requests };
}

test('sends the input to the chosen model and returns the answer with its usage', async () => {
  const { client, requests } = setup({ body: good });
  const reply = await client(input);
  expect(reply).toMatchObject({ text: 'An argument.', model: 'test/model', tokensIn: 100, tokensOut: 20, costUsd: 0.5 });
  expect(reply.seconds).toBeGreaterThanOrEqual(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]!.init.headers).toMatchObject({ Authorization: 'Bearer test-key' });
  expect(JSON.parse(requests[0]!.init.body as string)).toEqual({
    model: 'test/model',
    messages: [
      { role: 'system', content: input.system },
      { role: 'user', content: input.user },
    ],
  });
});

test('sends no temperature unless one is set', async () => {
  const { client, requests } = setup({ body: good });
  const reply = await client(input);
  expect(JSON.parse(requests[0]!.init.body as string)).not.toHaveProperty('temperature');
  expect(reply.temperature).toBeUndefined();
});

test('sends the temperature that is set, also 0, and reports it with the answer', async () => {
  const { client, requests } = setupWith({ temperature: 0 }, { body: good });
  const reply = await client(input);
  expect(JSON.parse(requests[0]!.init.body as string)).toMatchObject({ model: 'test/model', temperature: 0 });
  expect(reply.temperature).toBe(0);
});

test('stops before any request when there is no key', () => {
  expect(() => createModelClient({ apiKey: '', model: 'test/model' })).toThrow('OPENROUTER_API_KEY is not set.');
  expect(() => createModelClient({ provider: 'gemini', apiKey: undefined, model: 'gemini-x' })).toThrow('GEMINI_API_KEY is not set.');
});

test('Gemini gets the same request at its own address, and its free calls are recorded at 0 USD', async () => {
  const { client, requests } = setupWith(
    { provider: 'gemini', temperature: 0 },
    { body: { model: 'gemini-x', choices: [{ message: { content: 'An argument.' } }], usage: { prompt_tokens: 7, completion_tokens: 3 } } },
  );
  const reply = await client(input);
  expect(requests[0]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  expect(JSON.parse(requests[0]!.init.body as string)).toMatchObject({ model: 'test/model', temperature: 0 });
  expect(reply).toMatchObject({ text: 'An argument.', tokensIn: 7, tokensOut: 3, costUsd: 0 });
});

test('reads a Gemini error, which comes as a list, and retries it when it is busy', async () => {
  const busy = { status: 503, body: [{ error: { code: 503, message: 'high demand' } }] };
  const { client, requests } = setupWith({ provider: 'gemini' }, busy, busy, { body: good });
  expect((await client(input)).text).toBe('An argument.');
  expect(requests).toHaveLength(3);
});

test.each<[string, Step]>([
  ['a rate limit', { status: 429, body: { error: { code: 429, message: 'slow down' } } }],
  ['a server error that is not JSON', { status: 502, body: '<html>' }],
  ['an error inside a 200 response', { body: { error: { code: 502, message: 'provider failed' } } }],
  ['a network failure', new Error('offline')],
  ['an empty answer', { body: { ...good, choices: [{ message: { content: '' } }] } }],
  ['an answer that was cut off', { body: { ...good, choices: [{ message: { content: 'Half' }, finish_reason: 'length' }] } }],
])('tries again after %s', async (_name, failure) => {
  const { client, requests } = setup(failure, { body: good });
  expect((await client(input)).text).toBe('An argument.');
  expect(requests).toHaveLength(2);
});

test('does not try again when the daily limit is reached', async () => {
  const daily = { status: 429, body: [{ error: { code: 429, message: 'Quota exceeded: generate_content_free_tier_requests, limit: 20. Generate content requests per day limit exceeded on Free Tier.' } }] };
  const { client, requests } = setupWith({ provider: 'gemini' }, daily, { body: good });
  await expect(client(input)).rejects.toThrow('Gemini daily limit reached, try again tomorrow');
  expect(requests).toHaveLength(1);
});

test('OpenRouter\'s daily limit on free models is not tried again either', async () => {
  const daily = { status: 429, body: { error: { code: 429, message: 'Rate limit exceeded: free-models-per-day.' } } };
  const { client, requests } = setup(daily, { body: good });
  await expect(client(input)).rejects.toThrow('OpenRouter daily limit reached');
  expect(requests).toHaveLength(1);
});

test('reports how many times a call was sent again', async () => {
  const busy = { status: 503, body: [{ error: { code: 503, message: 'high demand' } }] };
  expect((await setup({ body: good }).client(input)).retries).toBe(0);
  expect((await setupWith({ provider: 'gemini' }, busy, busy, { body: good }).client(input)).retries).toBe(2);
});

test('tries 4 times in all, waiting twice as long before each retry, then stops', async () => {
  const failure = { status: 429, body: { error: { message: 'slow down' } } };
  const waits: number[] = [];
  const requests: string[] = [];
  const steps: { status?: number; body: unknown }[] = [failure, failure, failure, failure, { body: good }];
  const fakeFetch = (async (url: string) => {
    requests.push(url);
    const step = steps.shift()!;
    return new Response(JSON.stringify(step.body), { status: step.status ?? 200 });
  }) as typeof fetch;
  const wait = async (ms: number) => void waits.push(ms);
  const client = createModelClient({ apiKey: 'test-key', model: 'test/model', retryDelayMs: 20_000, wait, fetch: fakeFetch });
  await expect(client(input)).rejects.toThrow('OpenRouter error 429: slow down');
  expect(requests).toHaveLength(4);
  expect(waits).toEqual([20_000, 40_000, 80_000]);
});

test('does not retry a refused key', async () => {
  const { client, requests } = setup({ status: 401, body: { error: { message: 'bad key' } } });
  await expect(client(input)).rejects.toThrow('OpenRouter error 401: bad key');
  expect(requests).toHaveLength(1);
});

test('stops when the cost of the call is not reported', async () => {
  const { client } = setup({ body: { ...good, usage: { prompt_tokens: 1, completion_tokens: 1 } } });
  await expect(client(input)).rejects.toThrow('did not report the usage');
});
