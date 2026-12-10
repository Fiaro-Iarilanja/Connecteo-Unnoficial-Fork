import assert from "node:assert/strict";
import test from "node:test";

const originalEnv = {
  gemini: process.env.EXPO_PUBLIC_GEMINI_API_KEY,
  openai: process.env.EXPO_PUBLIC_OPENAI_API_KEY,
  grok: process.env.EXPO_PUBLIC_GROK_API_KEY,
};
const originalFetch = globalThis.fetch;

process.env.EXPO_PUBLIC_GEMINI_API_KEY = "test-gemini-key";
process.env.EXPO_PUBLIC_OPENAI_API_KEY = "test-openai-key";
process.env.EXPO_PUBLIC_GROK_API_KEY = "test-grok-key";

let sendAIMessage: typeof import("./aiAssistantService").sendAIMessage;

test.before(async () => {
  ({ sendAIMessage } = await import("./aiAssistantService"));
});

test.after(() => {
  globalThis.fetch = originalFetch;
  if (originalEnv.gemini === undefined) delete process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  else process.env.EXPO_PUBLIC_GEMINI_API_KEY = originalEnv.gemini;
  if (originalEnv.openai === undefined) delete process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  else process.env.EXPO_PUBLIC_OPENAI_API_KEY = originalEnv.openai;
  if (originalEnv.grok === undefined) delete process.env.EXPO_PUBLIC_GROK_API_KEY;
  else process.env.EXPO_PUBLIC_GROK_API_KEY = originalEnv.grok;
});

test("uses Grok after Gemini and OpenAI fail", async () => {
  const requests: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requests.push(url);
    if (url.includes("generativelanguage.googleapis.com")) {
      return new Response("Gemini unavailable", { status: 503 });
    }
    if (url.includes("api.openai.com")) {
      return new Response("OpenAI unavailable", { status: 503 });
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "Grok test response" } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  const response = await sendAIMessage("test query");

  assert.equal(response.provider, "grok");
  assert.equal(response.text, "Grok test response");
  const openAICallIndex = requests.findIndex((url) => url.includes("api.openai.com"));
  const grokCallIndex = requests.indexOf("https://api.x.ai/v1/chat/completions");

  assert.ok(requests[0].includes("generativelanguage.googleapis.com"));
  assert.ok(openAICallIndex > 0);
  assert.ok(grokCallIndex > openAICallIndex);
});

test("uses the local fallback when Gemini, OpenAI, and Grok fail", async () => {
  const requests: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requests.push(String(input));
    return new Response("Provider unavailable", { status: 503 });
  }) as typeof fetch;

  const response = await sendAIMessage("recherche générale de test");

  assert.equal(response.provider, "local");
  assert.equal(requests.length, 6);
  assert.equal(requests[5], "https://api.x.ai/v1/chat/completions");
});
