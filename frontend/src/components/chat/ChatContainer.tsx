"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ArrowUpRight,
  Bot,
  CircleHelp,
  FileSearch,
  ListChecks,
  RotateCcw,
  Send,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const promptSuggestions = [
  { icon: FileSearch, text: "Summarize the main findings" },
  { icon: ListChecks, text: "What are the key recommendations?" },
  { icon: CircleHelp, text: "Explain the most important terms" },
];

export const ChatContainer: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const query = input;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: query }]);
    setLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          conversation_id: conversationId,
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`The chat API returned ${response.status}${detail ? `: ${detail}` : "."}`);
      }

      const serverConvId = response.headers.get("X-Conversation-Id");
      if (serverConvId) setConversationId(serverConvId);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let event = "message";
          let data = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) event = line.slice(7).trim();
            else if (line.startsWith("data: ")) data = line.slice(6).trim();
          }

          if (event === "token" && data) {
            const token = JSON.parse(data);
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                last.content += token;
              }
              return next;
            });
          } else if (event === "sources" && data) {
            const sourceList = JSON.parse(data);
            setSources(sourceList.map((source: { filename?: string }) => source.filename).filter(Boolean));
          } else if (event === "error") {
            throw new Error(JSON.parse(data));
          }
        }
      }
    } catch (err) {
      const errorMessage =
        err instanceof TypeError
          ? "Unable to reach the chat API. Check that the backend is running and allows this site in CORS settings."
          : err instanceof Error
            ? err.message
            : "An unexpected error occurred while contacting the chat API.";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Sorry, I couldn't complete that request. ${errorMessage}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-shell">
      <header className="chat-header">
        <div>
          <h1 className="text-sm font-semibold text-white">Knowledge assistant</h1>
          <p className="mt-1 text-[11px] text-slate-500">
            {loading ? "Searching and writing..." : "Ready for your question"}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            className="icon-button"
            aria-label="Start a new conversation"
            onClick={() => { setMessages([]); setSources([]); setConversationId(null); }}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </header>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-chat">
            <div className="empty-icon"><Sparkles className="h-5 w-5" /></div>
            <h2>What would you like to understand?</h2>
            <p>Upload a document from the left panel, or choose a question to get started.</p>
            <div className="suggestions">
              {promptSuggestions.map(({ icon: Icon, text }) => (
                <button type="button" key={text} onClick={() => setInput(text)}>
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{text}</span>
                  <ArrowUpRight aria-hidden="true" className="suggestion-arrow h-3.5 w-3.5 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.role === "assistant" && (
              <div className="p-2 bg-zinc-800 rounded-full">
                <Bot className="w-4 h-4 text-indigo-400" />
              </div>
            )}
            <div
              className={`message-bubble ${
                m.role === "user"
                  ? "message-user"
                  : "message-assistant"
              }`}
            >
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>
            {m.role === "user" && (
              <div className="p-2 bg-indigo-700 rounded-full">
                <UserIcon className="w-4 h-4 text-white" />
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {sources.length > 0 && (
        <div className="source-strip">
          <span>Sources</span>
          {Array.from(new Set(sources)).map((source) => (
            <strong key={source}>{source}</strong>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="chat-composer">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Ask a question about your documents..."
          rows={1}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="send-button"
        >
          <Send className="w-4 h-4" />
        </button>
        <span className="sr-only">Press Enter to send, or Shift and Enter for a new line.</span>
      </form>
    </div>
  );
};
