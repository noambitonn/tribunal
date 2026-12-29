import { expect, test } from 'vitest';
import { createOpenRouterClient } from '../src/model-client.ts';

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

function setupWith(options: { temperature?: number }, ...steps: Step[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    const step = steps.shift();
    if (!step) throw new Error('unexpected request');
    if (step instanceof Error) throw step;
    const text = typeof step.body === 'string' ? step.body : JSON.stringify(step.body);
    return new Response(text, { status: step.status ?? 200 });
  }) as typeof fetch;
  const client = createOpenRouterClient({ apiKey: 'test-key', model: 'test/model', retryDelayMs: 0, fetch: fakeFetch, ...options });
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
  expect(() => createOpenRouterClient({ apiKey: '', model: 'test/model' })).toThrow('OPENROUTER_API_KEY is not set.');
});

test.each<[string, Step]>([
  ['a rate limit', { status: 429, body: { error: { code: 429, message: 'slow down' } } }],
  ['a server error that is not JSON', { status: 502, body: '<html>' }],
  ['an error inside a 200 response', { body: { error: { code: 502, message: 'provider failed' } } }],
  ['a network failure', new Error('offline')],
  ['an empty answer', { body: { ...good, choices: [{ message: { content: '' } }] } }],
  ['an answer that was cut off', { body: { ...good, choices: [{ message: { content: 'Half' }, finish_reason: 'length' }] } }],
])('tries once more after %s', async (_name, failure) => {
  const { client, requests } = setup(failure, { body: good });
  expect((await client(input)).text).toBe('An argument.');
  expect(requests).toHaveLength(2);
});

test('stops after the second failure', async () => {
  const failure = { status: 429, body: { error: { message: 'slow down' } } };
  const { client, requests } = setup(failure, failure, { body: good });
  await expect(client(input)).rejects.toThrow('OpenRouter error 429: slow down');
  expect(requests).toHaveLength(2);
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
