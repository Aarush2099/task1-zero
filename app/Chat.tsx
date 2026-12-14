"use client";

import { useState, type FormEvent } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [activity, setActivity] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = question.trim();
    if (!content || pending) return;

    const previousMessages = messages;
    const requestMessages = [...previousMessages, { role: "user" as const, content }];
    const assistantIndex = requestMessages.length;
    setMessages([
      ...requestMessages,
      { role: "assistant", content: "" },
    ]);
    setActivity([]);
    setQuestion("");
    setPending(true);

    const appendAssistantContent = (text: string) => {
      setMessages((current) =>
        current.map((message, index) =>
          index === assistantIndex
            ? { ...message, content: message.content + text }
            : message,
        ),
      );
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
        } else if (eventName === "tool_call") {
          setActivity((current) => [
            ...current,
            `Call ${String(data.name)} ${JSON.stringify(data.arguments)}`,
          ]);
        } else if (eventName === "tool_result") {
          setActivity((current) => [
            ...current,
            `Result ${String(data.name)} ${JSON.stringify(data.result)}`,
          ]);
        } else if (eventName === "error" && typeof data.message === "string") {
          streamError = data.message;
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
    } catch (error) {
      appendAssistantContent(
        `Error: ${error instanceof Error ? error.message : "Chat request failed."}`,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="chat" aria-labelledby="chat-heading">
      <h2 id="chat-heading">Ask about your store</h2>
      <div className="chat-messages" aria-live="polite">
        {messages.map((message, index) => (
          <article className={`chat-message ${message.role}`} key={index}>
            <strong>{message.role === "user" ? "You" : "Assistant"}</strong>
            <p>{message.content || (pending ? "Thinking…" : "")}</p>
          </article>
        ))}
      </div>
      {activity.length > 0 && (
        <details className="tool-activity">
          <summary>Tool activity</summary>
          <ol>
            {activity.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ol>
        </details>
      )}
      <form className="chat-form" onSubmit={submitQuestion}>
        <label className="sr-only" htmlFor="merchant-question">
          Merchant question
        </label>
        <input
          id="merchant-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Which jackets came back last week?"
          disabled={pending}
        />
        <button type="submit" disabled={pending || !question.trim()}>
          {pending ? "Thinking…" : "Ask"}
        </button>
      </form>
    </section>
  );
}
