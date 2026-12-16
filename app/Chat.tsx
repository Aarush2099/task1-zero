"use client";

import { useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type {
  OrderSummaryMetric,
  RepeatCustomerShareMetric,
  RepeatCustomerShareSeriesMetric,
  ReturnedProductsMetric,
  RevenueMetric,
  TopSellingProductsMetric,
} from "@/lib/metrics";
import ChartLoadingSkeleton, {
  type ChartShape,
} from "@/components/charts/ChartLoadingSkeleton";
import MetricsCard from "@/components/charts/MetricsCard";
import RepeatCustomerLineChart from "@/components/charts/RepeatCustomerLineChart";
import ReturnsTable from "@/components/charts/ReturnsTable";
import TopProductsBarChart from "@/components/charts/TopProductsBarChart";

type ToolName =
  | "get_net_revenue"
  | "get_order_summary"
  | "get_top_selling_products"
  | "get_returned_products"
  | "get_repeat_customer_share"
  | "get_repeat_customer_share_series";

type ToolInvocation = {
  id: string;
  name: ToolName;
  status: "loading" | "retrying" | "success" | "error" | "superseded";
  result?: unknown;
  error?: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  checking?: boolean;
  tools?: ToolInvocation[];
  error?: string;
};

const starterQuestions = [
  "Which jackets came back last week?",
  "What were our top-selling products this month?",
  "Are repeat customers growing or not?",
  "What was our net revenue and AOV last week?",
];

const toolShapes: Record<ToolName, ChartShape> = {
  get_net_revenue: "metrics",
  get_order_summary: "metrics",
  get_top_selling_products: "bar",
  get_returned_products: "table",
  get_repeat_customer_share: "metrics",
  get_repeat_customer_share_series: "line",
};

const toolLabels: Record<ToolName, string> = {
  get_net_revenue: "Loading net revenue metrics…",
  get_order_summary: "Loading order summary metrics…",
  get_top_selling_products: "Loading top products chart…",
  get_returned_products: "Loading returned products table…",
  get_repeat_customer_share: "Loading repeat customer metrics…",
  get_repeat_customer_share_series: "Loading repeat customer trend chart…",
};

function isPendingTool(status: ToolInvocation["status"]): boolean {
  return status === "loading" || status === "retrying";
}

function loadingLabel(tool: ToolInvocation): string {
  if (tool.status !== "retrying") return toolLabels[tool.name];
  return `Retrying ${toolLabels[tool.name].slice("Loading ".length)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isToolName(value: unknown): value is ToolName {
  return typeof value === "string" && value in toolShapes;
}

function hasDateRange(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string"
  );
}

function isRevenueMetric(value: unknown): value is RevenueMetric & { isPartialPeriod?: boolean } {
  return isRecord(value) && hasDateRange(value) && typeof value.netRevenue === "number";
}

function isOrderSummaryMetric(
  value: unknown,
): value is OrderSummaryMetric & { isPartialPeriod?: boolean } {
  return (
    isRecord(value) &&
    hasDateRange(value) &&
    typeof value.orderCount === "number" &&
    typeof value.averageOrderValue === "number"
  );
}

function isTopProductsMetric(value: unknown): value is TopSellingProductsMetric {
  return (
    isRecord(value) &&
    hasDateRange(value) &&
    Array.isArray(value.products) &&
    value.products.every(
      (product: unknown) =>
        isRecord(product) &&
        typeof product.productId === "string" &&
        typeof product.productName === "string" &&
        typeof product.unitsSold === "number" &&
        typeof product.netRevenue === "number",
    )
  );
}

function isReturnsMetric(value: unknown): value is ReturnedProductsMetric {
  return (
    isRecord(value) &&
    hasDateRange(value) &&
    Array.isArray(value.products) &&
    value.products.every(
      (product: unknown) =>
        isRecord(product) &&
        typeof product.productId === "string" &&
        typeof product.productName === "string" &&
        typeof product.unitsReturned === "number" &&
        typeof product.refundedAmount === "number",
    )
  );
}

function isRepeatShareMetric(
  value: unknown,
): value is RepeatCustomerShareMetric & { isPartialPeriod?: boolean } {
  return (
    isRecord(value) &&
    hasDateRange(value) &&
    typeof value.numerator === "number" &&
    typeof value.denominator === "number" &&
    typeof value.percentage === "number"
  );
}

function isRepeatShareSeries(
  value: unknown,
): value is RepeatCustomerShareSeriesMetric & { isPartialPeriod?: boolean } {
  return (
    isRecord(value) &&
    hasDateRange(value) &&
    Array.isArray(value.points) &&
    value.points.every(isRepeatShareMetric)
  );
}

function ChartError({ message }: { message: string }) {
  return <p className="chart-error" role="alert">{message}</p>;
}

function renderToolResults(tools: ToolInvocation[]) {
  const visuals = [];
  const metricTools = tools.filter(
    (tool) =>
      tool.status !== "superseded" &&
      (tool.name === "get_net_revenue" || tool.name === "get_order_summary"),
  );
  const revenueTool = metricTools.find(
    (tool) => tool.name === "get_net_revenue" && tool.status === "success",
  );
  const summaryTool = metricTools.find(
    (tool) => tool.name === "get_order_summary" && tool.status === "success",
  );
  const revenue = revenueTool && isRevenueMetric(revenueTool.result)
    ? revenueTool.result
    : undefined;
  const summary = summaryTool && isOrderSummaryMetric(summaryTool.result)
    ? summaryTool.result
    : undefined;
  const metricPendingRevenue = metricTools.some(
    (tool) => tool.name === "get_net_revenue" && isPendingTool(tool.status),
  );
  const metricPendingSummary = metricTools.some(
    (tool) => tool.name === "get_order_summary" && isPendingTool(tool.status),
  );

  if (metricTools.length > 0) {
    if (revenue || summary) {
      const range = revenue ?? summary;
      if (range) {
        visuals.push(
          <MetricsCard
            key="revenue-summary"
            startDate={range.startDate}
            endDate={range.endDate}
            isPartialPeriod={Boolean(
              (revenue && "isPartialPeriod" in revenue && revenue.isPartialPeriod) ||
              (summary && "isPartialPeriod" in summary && summary.isPartialPeriod),
            )}
            netRevenue={revenue?.netRevenue}
            orderCount={summary?.orderCount}
            averageOrderValue={summary?.averageOrderValue}
            pendingRevenue={metricPendingRevenue}
            pendingSummary={metricPendingSummary}
          />,
        );
      }
    } else {
      const pendingTool = metricTools.find((tool) => isPendingTool(tool.status));
      if (pendingTool) {
        visuals.push(
          <ChartLoadingSkeleton
            key="revenue-summary-loading"
            shape="metrics"
            label={loadingLabel(pendingTool)}
          />,
        );
      }
    }

    metricTools
      .filter((tool) => tool.status === "error")
      .forEach((tool) =>
        visuals.push(<ChartError key={tool.id} message={tool.error ?? "Unable to load metrics."} />),
      );
  }

  tools
    .filter(
      (tool) =>
        tool.name === "get_top_selling_products" && tool.status !== "superseded",
    )
    .forEach((tool) => {
      if (isPendingTool(tool.status)) {
        visuals.push(
          <ChartLoadingSkeleton key={tool.id} shape="bar" label={loadingLabel(tool)} />,
        );
      } else if (tool.status === "error") {
        visuals.push(<ChartError key={tool.id} message={tool.error ?? "Unable to load top products."} />);
      } else if (isTopProductsMetric(tool.result)) {
        visuals.push(<TopProductsBarChart key={tool.id} {...tool.result} />);
      } else {
        visuals.push(<ChartError key={tool.id} message="The top products result was invalid." />);
      }
    });

  tools
    .filter(
      (tool) =>
        tool.name === "get_returned_products" && tool.status !== "superseded",
    )
    .forEach((tool) => {
      if (isPendingTool(tool.status)) {
        visuals.push(
          <ChartLoadingSkeleton key={tool.id} shape="table" label={loadingLabel(tool)} />,
        );
      } else if (tool.status === "error") {
        visuals.push(<ChartError key={tool.id} message={tool.error ?? "Unable to load returned products."} />);
      } else if (isReturnsMetric(tool.result)) {
        visuals.push(<ReturnsTable key={tool.id} {...tool.result} />);
      } else {
        visuals.push(<ChartError key={tool.id} message="The returned products result was invalid." />);
      }
    });

  const repeatTools = tools.filter(
    (tool) =>
      tool.status !== "superseded" &&
      (tool.name === "get_repeat_customer_share" ||
        tool.name === "get_repeat_customer_share_series"),
  );
  if (repeatTools.length > 0) {
    const points: RepeatCustomerShareMetric[] = [];
    for (const tool of repeatTools) {
      if (tool.status !== "success") continue;
      if (
        tool.name === "get_repeat_customer_share_series" &&
        isRepeatShareSeries(tool.result)
      ) {
        points.push(...tool.result.points);
      } else if (
        tool.name === "get_repeat_customer_share" &&
        isRepeatShareMetric(tool.result)
      ) {
        points.push(tool.result);
      }
    }
    points.sort((left, right) => left.startDate.localeCompare(right.startDate));
    const pending = repeatTools.some((tool) => isPendingTool(tool.status));
    const failed = repeatTools.filter((tool) => tool.status === "error");
    const onePeriod = points.length === 1 && !pending;

    if (points.length > 1 || (points.length === 1 && pending)) {
      visuals.push(<RepeatCustomerLineChart key="repeat-trend" points={points} />);
      if (pending) {
        const pendingTool = repeatTools.find((tool) => isPendingTool(tool.status));
        if (pendingTool) {
          visuals.push(
            <ChartLoadingSkeleton key="repeat-loading" shape="line" label={loadingLabel(pendingTool)} />,
          );
        }
      }
    } else if (onePeriod) {
      const point = points[0];
      visuals.push(
        <MetricsCard
          key="repeat-single-period"
          title="Repeat-customer share"
          startDate={point.startDate}
          endDate={point.endDate}
          repeatCustomerShare={point}
          showStoreMetrics={false}
        />,
      );
    } else if (pending) {
      const pendingTool = repeatTools.find((tool) => isPendingTool(tool.status));
      if (pendingTool) {
        visuals.push(
          <ChartLoadingSkeleton
            key="repeat-loading"
            shape={toolShapes[pendingTool.name]}
            label={loadingLabel(pendingTool)}
          />,
        );
      }
    }
    failed.forEach((tool) =>
      visuals.push(<ChartError key={tool.id} message={tool.error ?? "Unable to load repeat-customer metrics."} />),
    );
    repeatTools
      .filter((tool) => tool.status === "success" && points.length === 0)
      .forEach((tool) =>
        visuals.push(<ChartError key={tool.id} message="The repeat-customer result was invalid." />),
      );
  }

  return visuals;
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);

  async function submitQuestion(text: string) {
    const content = text.trim();
    if (!content || pending) return;

    const requestMessages = [...messages, { role: "user" as const, content }];
    const assistantIndex = requestMessages.length;
    setMessages([
      ...requestMessages,
      { role: "assistant", content: "", checking: true, tools: [] },
    ]);
    setQuestion("");
    setPending(true);

    const updateAssistant = (update: (message: Message) => Message) => {
      setMessages((current) =>
        current.map((message, index) =>
          index === assistantIndex ? update(message) : message,
        ),
      );
    };

    const appendAssistantContent = (textDelta: string) => {
      updateAssistant((message) => ({
        ...message,
        content: message.content + textDelta,
        checking: false,
      }));
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: requestMessages }),
      });
      if (!response.ok) {
        const body: unknown = await response.json();
        const message =
          isRecord(body) && typeof body.error === "string"
            ? body.error
            : `Chat request failed (${response.status}).`;
        throw new Error(message);
      }
      if (!response.body) {
        throw new Error("The chat route returned no response stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamError: string | null = null;
      const processEvent = (rawEvent: string) => {
        const lines = rawEvent.split("\n");
        const eventName = lines
          .find((line) => line.startsWith("event:"))
          ?.slice(6)
          .trim();
        const rawData = lines
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (!eventName || !rawData) return;

        const data: unknown = JSON.parse(rawData);
        if (!isRecord(data)) return;
        if (eventName === "delta" && typeof data.content === "string") {
          appendAssistantContent(data.content);
        } else if (eventName === "tool_call" && isToolName(data.name)) {
          const toolName = data.name;
          const toolId = typeof data.id === "string" ? data.id : `${Date.now()}`;
          const previousTools = (message: Message) =>
            (message.tools ?? []).map((tool) =>
              tool.name === toolName && tool.status === "retrying"
                ? { ...tool, status: "superseded" as const }
                : tool,
            );
          updateAssistant((message) => ({
            ...message,
            checking: false,
            tools: [
              ...previousTools(message),
              {
                id: toolId,
                name: toolName,
                status: "loading" as const,
              },
            ],
          }));
        } else if (eventName === "tool_result" && typeof data.id === "string") {
          const result = data.result;
          const toolError =
            data.isError === true &&
            isRecord(result) &&
            typeof result.error === "string"
              ? result.error
              : undefined;
          const resultStatus: ToolInvocation["status"] =
            toolError === undefined ? "success" : "retrying";
          updateAssistant((message) => ({
            ...message,
            tools: (message.tools ?? []).map((tool) =>
              tool.id === data.id
                ? {
                    ...tool,
                    status: resultStatus,
                    result,
                    error: toolError,
                  }
                : tool,
            ),
          }));
        } else if (eventName === "error" && typeof data.message === "string") {
          streamError = data.message;
        } else if (eventName === "done") {
          updateAssistant((message) => ({
            ...message,
            checking: false,
            tools: (message.tools ?? []).map((tool) =>
              tool.status === "retrying"
                ? { ...tool, status: "error" }
                : tool,
            ),
          }));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        buffer = buffer.replace(/\r\n/g, "\n");
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          processEvent(buffer.slice(0, boundary));
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf("\n\n");
        }
        if (done) {
          if (buffer.trim()) processEvent(buffer);
          break;
        }
      }
      if (streamError) throw new Error(streamError);
      updateAssistant((message) => ({ ...message, checking: false }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Chat request failed.";
      updateAssistant((assistant) => ({
        ...assistant,
        checking: false,
        error: message,
        tools: (assistant.tools ?? []).map((tool) =>
          isPendingTool(tool.status)
            ? { ...tool, status: "error", error: message }
            : tool,
        ),
      }));
    } finally {
      setPending(false);
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(question);
  }

  return (
    <section className="chat-panel" aria-labelledby="chat-heading">
      <header className="chat-panel-heading">
        <div>
          <p className="eyebrow">Store assistant</p>
          <h2 id="chat-heading">Ask about your store</h2>
        </div>
        <span className="online-indicator">Your order data is ready</span>
      </header>

      <div className="starter-questions" aria-label="Starter questions">
        {starterQuestions.map((starter) => (
          <button
            key={starter}
            type="button"
            disabled={pending}
            onClick={() => void submitQuestion(starter)}
          >
            {starter}
          </button>
        ))}
      </div>

      <div className="chat-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-welcome">
            <span className="welcome-icon" aria-hidden="true">↗</span>
            <h3>What would you like to know?</h3>
            <p>Ask a question or choose a starter above to explore sales, returns, and customer trends.</p>
          </div>
        ) : (
          messages.map((message, index) => (
            <article className={`chat-message ${message.role}`} key={index}>
              <div className="message-author">
                <span className={`avatar avatar-${message.role}`} aria-hidden="true">
                  {message.role === "user" ? "Y" : "S"}
                </span>
                <strong>{message.role === "user" ? "You" : "Store assistant"}</strong>
              </div>
              {message.content && (
                message.role === "assistant" ? (
                  <div className="message-content assistant-markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{ table: () => null }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="message-content">{message.content}</p>
                )
              )}
              {message.checking && (
                <p className="checking-indicator" role="status">
                  <span className="checking-dot" />
                  Checking store orders…
                </p>
              )}
              {message.tools && message.tools.length > 0 && (
                <div className="assistant-visuals">{renderToolResults(message.tools)}</div>
              )}
              {message.error && (
                <p className="chat-error" role="alert">{message.error}</p>
              )}
            </article>
          ))
        )}
      </div>

      <form className="chat-form" onSubmit={submitForm}>
        <label className="sr-only" htmlFor="merchant-question">
          Merchant question
        </label>
        <input
          id="merchant-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question about your store…"
          disabled={pending}
        />
        <button type="submit" disabled={pending || !question.trim()}>
          {pending ? "Working…" : "Ask"}
        </button>
      </form>
      <p className="chat-footnote">Answers are based on your store order history.</p>
    </section>
  );
}
