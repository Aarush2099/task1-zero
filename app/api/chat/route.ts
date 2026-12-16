import { resolveDateRange } from "@/lib/dateRanges";
import {
  getNetRevenue,
  getOrderSummary,
  getRepeatCustomerShare,
  getRepeatCustomerShareSeries,
  getReturnedProducts,
  getTopSellingProducts,
} from "@/lib/metrics";

export const runtime = "nodejs";

type ToolCall = {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
};

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
};

type Tool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

const referenceDate = new Date(2025, 9, 27);
const systemPrompt = `You are a helpful store metrics assistant. Answer merchant questions using the provided tools and never invent metrics. Resolve natural-language date phrases with resolve_date_range using its fixed reference date of 2025-10-27 before calling a metric. The dataset uses the product category "Outerwear" for jackets, so use category "Outerwear" for jacket return questions. For trend questions about repeat-customer share over time, call get_repeat_customer_share_series to return monthly points. If a tool result contains an error and a hint, use them to correct the arguments and retry the tool; do not repeat the same invalid arguments. Explain the dates used in your final answer. Keep the final answer to one concise prose takeaway, using Markdown formatting only where useful. Do not create Markdown tables or repeat row-by-row values already shown in the chart or table. If a tool returns no matching results, clearly say that no results were found for the requested period.`;

const dateProperties = {
  startDate: {
    type: "string",
    description: "Inclusive start date in YYYY-MM-DD format.",
  },
  endDate: {
    type: "string",
    description: "Inclusive end date in YYYY-MM-DD format.",
  },
};

const toolArgumentKeys: Record<string, readonly string[]> = {
  resolve_date_range: ["phrase"],
  get_net_revenue: ["startDate", "endDate"],
  get_returned_products: ["startDate", "endDate", "category"],
  get_top_selling_products: ["startDate", "endDate", "limit"],
  get_repeat_customer_share: ["startDate", "endDate"],
  get_repeat_customer_share_series: ["startDate", "endDate"],
  get_order_summary: ["startDate", "endDate"],
};

const maxToolRounds = 5;

const tools: Tool[] = [
  {
    type: "function",
    function: {
      name: "resolve_date_range",
      description:
        "Resolve merchant phrases such as 'last week', 'this month', or 'last month'. The reference date is fixed at 2025-10-27; for 'last week' this resolves to 2025-10-20 through 2025-10-26. Call this before a metric when the merchant uses a natural-language period.",
      parameters: {
        type: "object",
        properties: {
          phrase: {
            type: "string",
            enum: ["last week", "this month", "last month"],
            description: "The merchant's natural-language date phrase.",
          },
        },
        required: ["phrase"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_net_revenue",
      description:
        "Answer the merchant question 'How much net revenue did we make?' for an inclusive date range. Revenue uses order dates and subtracts refunds.",
      parameters: {
        type: "object",
        properties: dateProperties,
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_returned_products",
      description:
        "Answer merchant questions such as 'Which products came back, how many units were returned, and how much was refunded?' Filter by return date. For jackets, pass category 'Outerwear', the category used for jacket products in this dataset.",
      parameters: {
        type: "object",
        properties: {
          ...dateProperties,
          category: {
            type: "string",
            description:
              "Optional product category filter; use 'Outerwear' for jackets.",
          },
        },
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_top_selling_products",
      description:
        "Answer the merchant question 'What are our top-selling products?' for an inclusive order-date range. Rank by units sold and then net revenue.",
      parameters: {
        type: "object",
        properties: {
          ...dateProperties,
          limit: {
            type: "integer",
            description: "Maximum number of products to return; defaults to 5.",
          },
        },
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_repeat_customer_share",
      description:
        "Answer the merchant question 'What share of customers are repeat customers?' for an inclusive order-date range.",
      parameters: {
        type: "object",
        properties: dateProperties,
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_repeat_customer_share_series",
      description:
        "Answer trend questions such as 'Are repeat customers growing?' with one repeat-customer share point per calendar month in the inclusive date range. Use this instead of get_repeat_customer_share for trends.",
      parameters: {
        type: "object",
        properties: dateProperties,
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order_summary",
      description:
        "Answer the merchant question 'How many orders did we receive, and what was the average order value?' for an inclusive order-date range.",
      parameters: {
        type: "object",
        properties: dateProperties,
        required: ["startDate", "endDate"],
        additionalProperties: false,
      },
    },
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(value: unknown, name: string): string {
  if (!isRecord(value) || typeof value[name] !== "string") {
    throw new Error(`Tool argument "${name}" must be a string.`);
  }
  return value[name];
}

function getDateArguments(value: unknown): { startDate: string; endDate: string } {
  return {
    startDate: getString(value, "startDate"),
    endDate: getString(value, "endDate"),
  };
}

function parseToolCalls(value: unknown): ToolCall[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!isRecord(item) || !isRecord(item.function)) {
      throw new Error("OpenRouter returned an invalid tool call.");
    }
    const { id, type } = item;
    const { name, arguments: args } = item.function;
    if (
      typeof id !== "string" ||
      type !== "function" ||
      typeof name !== "string" ||
      typeof args !== "string"
    ) {
      throw new Error("OpenRouter returned an invalid tool call.");
    }
    return { id, type, function: { name, arguments: args } };
  });
}

function getToolCallArguments(rawArguments: string): unknown {
  try {
    return JSON.parse(rawArguments) as unknown;
  } catch {
    return rawArguments;
  }
}

function parseCompletion(value: unknown): {
  content: string | null;
  toolCalls: ToolCall[];
} {
  if (!isRecord(value)) {
    throw new Error("OpenRouter returned an invalid completion.");
  }
  if (isRecord(value.error) && typeof value.error.message === "string") {
    throw new Error(`OpenRouter error: ${value.error.message}`);
  }
  if (!Array.isArray(value.choices) || !isRecord(value.choices[0])) {
    throw new Error("OpenRouter returned no completion choices.");
  }
  const message = value.choices[0].message;
  if (!isRecord(message)) {
    throw new Error("OpenRouter returned an invalid assistant message.");
  }
  const content =
    typeof message.content === "string" ? message.content : null;
  return {
    content,
    toolCalls: parseToolCalls(message.tool_calls),
  };
}

function parseIncomingMessages(value: unknown): ChatMessage[] {
  if (!isRecord(value) || !Array.isArray(value.messages)) {
    throw new Error("Request body must include a messages array.");
  }
  const messages = value.messages.map((item): ChatMessage => {
    if (
      !isRecord(item) ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string"
    ) {
      throw new Error("Messages must have a user or assistant role and text content.");
    }
    return { role: item.role, content: item.content };
  });
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    throw new Error("The latest message must be from the user.");
  }
  return [{ role: "system", content: systemPrompt }, ...messages];
}

function executeTool(name: string, rawArguments: string): unknown {
  const args: unknown = JSON.parse(rawArguments);
  if (!isRecord(args)) {
    throw new Error(`Arguments for "${name}" must be a JSON object.`);
  }
  const allowedKeys = toolArgumentKeys[name];
  if (!allowedKeys) {
    throw new Error(`Unknown tool "${name}".`);
  }
  const unsupportedKey = Object.keys(args).find((key) => !allowedKeys.includes(key));
  if (unsupportedKey) {
    throw new Error(`Unsupported argument "${unsupportedKey}" for "${name}".`);
  }

  if (name === "resolve_date_range") {
    return resolveDateRange(getString(args, "phrase"), referenceDate);
  }

  const { startDate, endDate } = getDateArguments(args);
  switch (name) {
    case "get_net_revenue":
      return getNetRevenue(startDate, endDate);
    case "get_returned_products":
      if (args.category !== undefined && typeof args.category !== "string") {
        throw new Error('Tool argument "category" must be a string.');
      }
      return getReturnedProducts(
        startDate,
        endDate,
        args.category,
      );
    case "get_top_selling_products":
      if (args.limit !== undefined && typeof args.limit !== "number") {
        throw new Error('Tool argument "limit" must be a number.');
      }
      return getTopSellingProducts(
        startDate,
        endDate,
        args.limit,
      );
    case "get_repeat_customer_share":
      return getRepeatCustomerShare(startDate, endDate);
    case "get_repeat_customer_share_series":
      return getRepeatCustomerShareSeries(startDate, endDate);
    case "get_order_summary":
      return getOrderSummary(startDate, endDate);
    default:
      throw new Error(`Unknown tool "${name}".`);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function toolErrorResult(error: unknown): { error: string; hint: string } {
  return {
    error: errorMessage(error),
    hint:
      "Correct the arguments and retry. Use inclusive YYYY-MM-DD dates anchored on 2025-10-27, with startDate on or before endDate, and use supported metric arguments and filters.",
  };
}

async function requestOpenRouter(
  messages: ChatMessage[],
  apiKey: string,
  model: string,
  stream: boolean,
  toolChoice: "auto" | "none",
): Promise<Response> {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Store Order Metrics",
    },
    body: JSON.stringify({
      model,
      messages,
      tools,
      tool_choice: toolChoice,
      stream,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `OpenRouter request failed (${response.status}): ${details || response.statusText}`,
    );
  }
  return response;
}

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function getStreamDelta(value: unknown): string | null {
  if (!isRecord(value)) return null;
  if (isRecord(value.error) && typeof value.error.message === "string") {
    throw new Error(`OpenRouter error: ${value.error.message}`);
  }
  if (!Array.isArray(value.choices) || !isRecord(value.choices[0])) {
    return null;
  }
  const delta = value.choices[0].delta;
  return isRecord(delta) && typeof delta.content === "string"
    ? delta.content
    : null;
}

async function streamCompletion(
  response: Response,
  controller: ReadableStreamDefaultController<Uint8Array>,
  encoder: TextEncoder,
): Promise<void> {
  if (!response.body) {
    throw new Error("OpenRouter returned an empty streaming response.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processEvent = (rawEvent: string): boolean => {
    const data = rawEvent
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) return false;
    if (data === "[DONE]") return true;
    const parsed: unknown = JSON.parse(data);
    const content = getStreamDelta(parsed);
    if (content) {
      controller.enqueue(encoder.encode(sseEvent("delta", { content })));
    }
    return false;
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    buffer = buffer.replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const event = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (processEvent(event)) return;
      boundary = buffer.indexOf("\n\n");
    }
    if (done) {
      if (buffer.trim()) processEvent(buffer);
      return;
    }
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const model = process.env.OPENROUTER_MODEL;
    if (!apiKey) {
      return Response.json(
        { error: "OPENROUTER_API_KEY is not configured." },
        { status: 500 },
      );
    }
    if (!model) {
      return Response.json(
        { error: "OPENROUTER_MODEL is not configured." },
        { status: 500 },
      );
    }

    const requestBody: unknown = await request.json();
    const messages = parseIncomingMessages(requestBody);
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          const resolvedRanges = new Map<string, boolean>();
          let completed = false;

          for (let round = 0; round < maxToolRounds; round += 1) {
            const response = await requestOpenRouter(
              messages,
              apiKey,
              model,
              false,
              "auto",
            );
            const completion = parseCompletion(await response.json());
            if (completion.toolCalls.length === 0) {
              completed = true;
              break;
            }

            messages.push({
              role: "assistant",
              content: completion.content,
              tool_calls: completion.toolCalls,
            });
            for (const toolCall of completion.toolCalls) {
              controller.enqueue(encoder.encode(sseEvent("tool_call", {
                id: toolCall.id,
                name: toolCall.function.name,
                arguments: getToolCallArguments(toolCall.function.arguments),
              })));
              await new Promise<void>((resolve) => setTimeout(resolve, 0));

              let rawResult: unknown;
              try {
                rawResult = executeTool(
                  toolCall.function.name,
                  toolCall.function.arguments,
                );
              } catch (error) {
                const result = toolErrorResult(error);
                controller.enqueue(encoder.encode(sseEvent("tool_error", {
                  id: toolCall.id,
                  name: toolCall.function.name,
                  message: result.error,
                  hint: result.hint,
                  recoverable: true,
                })));
                controller.enqueue(encoder.encode(sseEvent("tool_result", {
                  id: toolCall.id,
                  name: toolCall.function.name,
                  result,
                  isError: true,
                })));
                messages.push({
                  role: "tool",
                  tool_call_id: toolCall.id,
                  content: JSON.stringify(result),
                });
                continue;
              }
              let result = rawResult;
              if (toolCall.function.name === "resolve_date_range" && isRecord(rawResult)) {
                const startDate = getString(rawResult, "startDate");
                const endDate = getString(rawResult, "endDate");
                const isPartialPeriod = rawResult.isPartialPeriod === true;
                resolvedRanges.set(`${startDate}:${endDate}`, isPartialPeriod);
              } else if (isRecord(rawResult)) {
                const startDate = rawResult.startDate;
                const endDate = rawResult.endDate;
                if (typeof startDate === "string" && typeof endDate === "string") {
                  result = {
                    ...rawResult,
                    isPartialPeriod:
                      resolvedRanges.get(`${startDate}:${endDate}`) ?? false,
                  };
                }
              }

              controller.enqueue(encoder.encode(sseEvent("tool_result", {
                id: toolCall.id,
                name: toolCall.function.name,
                result,
              })));
              messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                content: JSON.stringify(result),
              });
            }
          }

          if (!completed) {
            throw new Error(
              `The assistant exceeded the allowed ${maxToolRounds} tool-call rounds.`,
            );
          }

          const streamResponse = await requestOpenRouter(
            messages,
            apiKey,
            model,
            true,
            "none",
          );
          await streamCompletion(streamResponse, controller, encoder);
          controller.enqueue(encoder.encode(sseEvent("done", {})));
        } catch (error) {
          controller.enqueue(
            encoder.encode(sseEvent("error", { message: errorMessage(error) })),
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(body, {
      headers: {
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "Content-Type": "text/event-stream; charset=utf-8",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
