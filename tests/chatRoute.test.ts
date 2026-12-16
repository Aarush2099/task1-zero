import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/chat/route";

type OpenRouterPayload = {
  messages: unknown[];
  stream: boolean;
};

const originalApiKey = process.env.OPENROUTER_API_KEY;
const originalModel = process.env.OPENROUTER_MODEL;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePayload(body: BodyInit | null | undefined): OpenRouterPayload {
  const parsed: unknown = JSON.parse(String(body));
  if (
    !isRecord(parsed) ||
    !Array.isArray(parsed.messages) ||
    typeof parsed.stream !== "boolean"
  ) {
    throw new Error("OpenRouter request body was invalid.");
  }
  return { messages: parsed.messages, stream: parsed.stream };
}

function completion(toolCalls: unknown[] = []): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          message: {
            content: null,
            ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
          },
        },
      ],
    }),
    { headers: { "Content-Type": "application/json" } },
  );
}

function toolCall(id: string, args: Record<string, string>): unknown {
  return {
    id,
    type: "function",
    function: {
      name: "get_net_revenue",
      arguments: JSON.stringify(args),
    },
  };
}

function parseEvents(stream: string): Array<{ event: string; data: unknown }> {
  return stream
    .split("\n\n")
    .filter(Boolean)
    .map((block) => {
      const event = block
        .split("\n")
        .find((line) => line.startsWith("event:"))
        ?.slice(6)
        .trim();
      const data = block
        .split("\n")
        .find((line) => line.startsWith("data:"))
        ?.slice(5)
        .trim();
      if (!event || !data) {
        throw new Error("The chat stream contained an invalid SSE event.");
      }
      return { event, data: JSON.parse(data) as unknown };
    });
}

beforeEach(() => {
  process.env.OPENROUTER_API_KEY = "test-api-key";
  process.env.OPENROUTER_MODEL = "test-model";
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) {
    delete process.env.OPENROUTER_API_KEY;
  } else {
    process.env.OPENROUTER_API_KEY = originalApiKey;
  }
  if (originalModel === undefined) {
    delete process.env.OPENROUTER_MODEL;
  } else {
    process.env.OPENROUTER_MODEL = originalModel;
  }
});

describe("chat route tool recovery", () => {
  it("returns structured tool errors to the model and accepts corrected arguments", async () => {
    const requests: OpenRouterPayload[] = [];
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const payload = parsePayload(init?.body);
        requests.push(payload);

        if (requests.length === 1) {
          return completion([
            toolCall("invalid-range", {
              startDate: "2025-10-27",
              endDate: "2025-10-20",
            }),
          ]);
        }
        if (requests.length === 2) {
          return completion([
            toolCall("corrected-range", {
              startDate: "2025-10-20",
              endDate: "2025-10-26",
            }),
          ]);
        }
        if (requests.length === 3) return completion();
        return new Response(
          'data: {"choices":[{"delta":{"content":"Net revenue was $128.79."}}]}\n\ndata: [DONE]\n\n',
          { headers: { "Content-Type": "text/event-stream" } },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Show net revenue last week." }],
        }),
      }),
    );
    const events = parseEvents(await response.text());
    const toolResults = events.filter(
      (event) => event.event === "tool_result" && isRecord(event.data),
    );
    const failedResult = toolResults[0]?.data;

    expect(response.status).toBe(200);
    expect(failedResult).toMatchObject({
      isError: true,
      result: {
        error: "startDate must be on or before endDate",
        hint: expect.stringContaining("YYYY-MM-DD"),
      },
    });

    const retryToolMessage = requests[1].messages.find(
      (message) =>
        isRecord(message) &&
        message.role === "tool" &&
        message.tool_call_id === "invalid-range",
    );
    expect(isRecord(retryToolMessage)).toBe(true);
    if (!isRecord(retryToolMessage) || typeof retryToolMessage.content !== "string") {
      throw new Error("The failed tool result was not returned to the model.");
    }
    expect(JSON.parse(retryToolMessage.content)).toMatchObject({
      error: "startDate must be on or before endDate",
      hint: expect.stringContaining("YYYY-MM-DD"),
    });
    expect(
      toolResults[1]?.data,
    ).toMatchObject({
      id: "corrected-range",
      result: {
        startDate: "2025-10-20",
        endDate: "2025-10-26",
        netRevenue: expect.any(Number),
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(requests[3].stream).toBe(true);
    expect(events.some((event) => event.event === "done")).toBe(true);
  });

  it("stops retrying after the configured tool-call round limit", async () => {
    let requestCount = 0;
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        parsePayload(init?.body);
        requestCount += 1;
        return completion([
          toolCall(`invalid-range-${requestCount}`, {
            startDate: "2025-10-27",
            endDate: "2025-10-20",
          }),
        ]);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Show net revenue last week." }],
        }),
      }),
    );
    const events = parseEvents(await response.text());

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(events.filter((event) => event.event === "tool_result")).toHaveLength(5);
    expect(events.find((event) => event.event === "error")?.data).toMatchObject({
      message: "The assistant exceeded the allowed 5 tool-call rounds.",
    });
    expect(events.some((event) => event.event === "done")).toBe(false);
  });
});
