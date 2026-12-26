"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import ReactMarkdown from "react-markdown";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  CircleHelp,
  Copy,
  FileSearch,
  FileText,
  History,
  ListChecks,
  Loader2,
  MessageSquarePlus,
  PanelLeft,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import { DocumentDropzone } from "@/components/upload/DocumentDropzone";
import {
  API_URL,
  buildAuthHeaders,
  formatDate,
  getStoredSettings,
} from "@/lib/api";
import type { CitationSource, Conversation, DocumentItem } from "@/types";

interface UIMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  sources?: CitationSource[];
}

const promptSuggestions = [
  { icon: FileSearch, text: "Summarize the main findings in my documents" },
  { icon: ListChecks, text: "What are the key recommendations?" },
  { icon: CircleHelp, text: "Explain the most important terms and concepts" },
];

function parseSources(raw: unknown): CitationSource[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as CitationSource[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const ChatContainer: React.FC = () => {
  const { data: session, status: authStatus } = useSession();
  const searchParams = useSearchParams();
  const initialConvParam = searchParams.get("conversation");

  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<"history" | "knowledge">("knowledge");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [activeSource, setActiveSource] = useState<CitationSource | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  const loadSidebarData = useCallback(async () => {
    const headers = buildAuthHeaders(accessToken);
    const [docsRes, convsRes] = await Promise.allSettled([
      fetch(`${API_URL}/documents/`, { headers }),
      fetch(`${API_URL}/chat/conversations`, { headers }),
    ]);

    if (docsRes.status === "fulfilled" && docsRes.value.ok) {
      const docs = await docsRes.value.json();
      setDocuments(Array.isArray(docs) ? docs : []);
    }
    if (convsRes.status === "fulfilled" && convsRes.value.ok) {
      const convs = await convsRes.value.json();
      setConversations(Array.isArray(convs) ? convs : []);
    }
  }, [accessToken]);

  useEffect(() => {
    if (authStatus !== "loading") {
      queueMicrotask(() => void loadSidebarData());
    }
  }, [authStatus, loadSidebarData]);

  const loadConversation = useCallback(
    async (convId: string) => {
      if (!accessToken) return;
      try {
        const res = await fetch(`${API_URL}/chat/conversations/${convId}`, {
          headers: buildAuthHeaders(accessToken),
        });
        if (!res.ok) return;
        const data = await res.json();
        setConversationId(data.id);
        setMessages(
          Array.isArray(data.messages)
            ? data.messages.map((m: { id?: string; role: "user" | "assistant"; content: string; sources?: unknown }) => ({
                id: m.id,
                role: m.role,
                content: m.content,
                sources: parseSources(m.sources),
              }))
            : []
        );
        setPanelOpen(false);
      } catch {
        // Ignore transient load errors
      }
    },
    [accessToken]
  );

  useEffect(() => {
    if (initialConvParam && accessToken) {
      queueMicrotask(() => void loadConversation(initialConvParam));
    }
  }, [initialConvParam, accessToken, loadConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
  }, [input]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    setLoading(false);
    setMessages([]);
    setConversationId(null);
    setActiveSource(null);
    textareaRef.current?.focus();
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${API_URL}/chat/conversations/${convId}`, {
        method: "DELETE",
        headers: buildAuthHeaders(accessToken),
      });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (conversationId === convId) {
        handleNewChat();
      }
    } catch {
      // Ignore delete error
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const sendMessage = async (
    rawQuery: string,
    options: { skipUser?: boolean; regenerateMessageId?: string } = {}
  ) => {
    const query = rawQuery.trim();
    if (!query || loading) return;

    setInput("");
    const pendingUserId = crypto.randomUUID();
    if (!options.skipUser) {
      setMessages((prev) => [...prev, { id: pendingUserId, role: "user", content: query }]);
    }
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const settings = getStoredSettings();

    try {
      const response = await fetch(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: buildAuthHeaders(accessToken, { "Content-Type": "application/json" }),
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          conversation_id: conversationId,
          provider: settings.provider,
          model: settings.model,
          temperature: settings.temperature,
          top_k: settings.topK,
          regenerate_message_id: options.regenerateMessageId,
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(
          `Chat API returned ${response.status}${detail ? `: ${detail}` : "."}`
        );
      }

      const serverConvId = response.headers.get("X-Conversation-Id");
      if (serverConvId) setConversationId(serverConvId);
      const serverUserMessageId = response.headers.get("X-User-Message-Id");
      if (serverUserMessageId && !options.skipUser) {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === pendingUserId
              ? { ...message, id: serverUserMessageId }
              : message
          )
        );
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;

      setMessages((prev) => [...prev, { role: "assistant", content: "", sources: [] }]);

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
                next[next.length - 1] = { ...last, content: last.content + token };
              }
              return next;
            });
          } else if (event === "sources" && data) {
            const sourceList = parseSources(JSON.parse(data));
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                next[next.length - 1] = { ...last, sources: sourceList };
              }
              return next;
            });
          } else if (event === "error" && data) {
            throw new Error(JSON.parse(data));
          }
        }
      }

      if (accessToken) {
        loadSidebarData();
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            next[next.length - 1] = {
              ...last,
              content: "_Generation stopped by user._",
            };
          }
          return next;
        });
      } else {
        const errorMessage =
          err instanceof TypeError
            ? "Unable to reach the chat API. Verify the backend is running and CORS allows this origin."
            : err instanceof Error
            ? err.message
            : "An unexpected error occurred while contacting the chat API.";
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: `Sorry, I couldn't complete that request.\n\n**Details:** ${errorMessage}`,
          },
        ]);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleRegenerate = (assistantIndex: number) => {
    const userIndex = messages
      .slice(0, assistantIndex)
      .findLastIndex((message) => message.role === "user");
    if (userIndex < 0) return;
    const userMessage = messages[userIndex];
    setMessages((prev) => prev.slice(0, userIndex + 1));
    void sendMessage(userMessage.content, {
      skipUser: true,
      regenerateMessageId: accessToken ? userMessage.id : undefined,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="relative flex h-full min-h-0 bg-[#0b0d13]">
      {/* Collapsible Context Panel (Knowledge Base & Conversation History) */}
      <aside
        className={`${
          panelOpen ? "flex" : "hidden"
        } absolute inset-y-0 left-0 z-20 w-80 max-w-[85vw] flex-col border-r border-white/[0.08] bg-[#0f1119] shadow-2xl lg:static lg:flex lg:w-72 lg:shadow-none`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-3 py-2.5">
          <div className="flex flex-1 gap-1 rounded-xl bg-white/[0.04] p-1">
            <button
              type="button"
              onClick={() => setPanelTab("knowledge")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                panelTab === "knowledge"
                  ? "bg-violet-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Docs ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setPanelTab("history")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                panelTab === "history"
                  ? "bg-violet-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              History
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label="Close panel"
            className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {panelTab === "knowledge" ? (
            <div className="space-y-4">
              <DocumentDropzone compact onUploadSuccess={loadSidebarData} />

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Indexed files
                  </span>
                  <Link
                    href="/documents"
                    className="text-[11px] font-medium text-violet-300 hover:text-violet-200"
                  >
                    Manage
                  </Link>
                </div>

                {documents.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/[0.08] p-3 text-center text-xs text-slate-500">
                    No documents indexed yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-slate-200">
                            {doc.filename}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {doc.chunk_count} sections
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleNewChat}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New conversation
              </button>

              {!session ? (
                <div className="mt-4 rounded-xl border border-dashed border-white/[0.1] p-4 text-center">
                  <p className="text-xs font-medium text-slate-300">
                    Sign in to save chat history
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Your conversations will automatically appear here.
                  </p>
                  <Link
                    href="/login"
                    className="mt-3 inline-flex h-8 items-center rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    Sign in
                  </Link>
                </div>
              ) : conversations.length === 0 ? (
                <p className="mt-4 text-center text-xs text-slate-500">
                  No past conversations yet.
                </p>
              ) : (
                <div className="space-y-1 pt-1">
                  {conversations.map((conv) => {
                    const isActive = conversationId === conv.id;
                    return (
                      <div
                        key={conv.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => loadConversation(conv.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            loadConversation(conv.id);
                          }
                        }}
                        className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                          isActive
                            ? "bg-violet-500/15 text-white ring-1 ring-violet-400/25"
                            : "text-slate-300 hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">
                            {conv.title || "Untitled chat"}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {formatDate(conv.created_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          aria-label={`Delete conversation ${conv.title}`}
                          className="rounded p-1 text-slate-500 opacity-0 transition hover:bg-red-500/15 hover:text-red-300 group-hover:opacity-100 focus:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sub-header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0f1119]/80 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              aria-label="Toggle documents and history panel"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08] lg:hidden"
            >
              <PanelLeft className="h-3.5 w-3.5" />
              <span>Docs &amp; History</span>
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  loading ? "animate-pulse bg-violet-400" : "bg-emerald-400"
                }`}
              />
              <span>
                {loading
                  ? "Searching knowledge base & generating..."
                  : `${documents.length} document${documents.length === 1 ? "" : "s"} ready`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-violet-300" />
            <span>New chat</span>
          </button>
        </div>

        {/* Messages */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.length === 0 ? (
              <div className="flex min-h-[52vh] flex-col items-center justify-center text-center">
                <div className="grid h-12 w-12 place-items-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-violet-300">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold tracking-tight text-white">
                  What would you like to understand?
                </h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  {documents.length > 0
                    ? "Ask any question about your uploaded documents, or pick a prompt below."
                    : "Upload a PDF, TXT, or Markdown file from the Docs panel, then ask a question."}
                </p>

                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  {promptSuggestions.map(({ icon: Icon, text }) => (
                    <button
                      type="button"
                      key={text}
                      onClick={() => sendMessage(text)}
                      className="inline-flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#141722] px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 transition hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-white"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-violet-400" />
                      <span>{text}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => {
                const isUser = m.role === "user";
                const canRegenerate =
                  !isUser && !messages.slice(idx + 1).some((message) => message.role === "user");
                const isStreamingEmpty =
                  loading && !isUser && idx === messages.length - 1 && !m.content;

                return (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-300">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[78%] ${
                        isUser
                          ? "bg-violet-600 text-sm leading-relaxed text-white shadow-[0_8px_24px_rgba(109,92,231,0.22)]"
                          : "border border-white/[0.08] bg-[#141620] text-slate-200"
                      }`}
                    >
                      {isStreamingEmpty ? (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
                          <span>Retrieving context &amp; drafting response...</span>
                        </div>
                      ) : isUser ? (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      ) : (
                        <div className="prose-chat">
                          <ReactMarkdown>{m.content}</ReactMarkdown>
                        </div>
                      )}

                      {!isUser && m.content && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {m.sources && m.sources.length > 0 && (
                              <>
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                  <BookOpen className="h-3 w-3" />
                                  Sources:
                                </span>
                                {m.sources.map((src, sIdx) => (
                                  <button
                                    key={`${src.filename}-${sIdx}`}
                                    type="button"
                                    onClick={() => setActiveSource(src)}
                                    title="Click to view retrieved passage"
                                    className="rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 transition hover:bg-violet-500/20"
                                  >
                                    {src.filename}
                                  </button>
                                ))}
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopy(m.content, idx)}
                            aria-label="Copy response"
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                          >
                            {copiedIdx === idx ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" />
                                <span className="text-emerald-300">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          {canRegenerate && (
                            <button
                              type="button"
                              onClick={() => handleRegenerate(idx)}
                              disabled={loading}
                              aria-label="Regenerate response"
                              title="Regenerate response"
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Regenerate</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isUser && (
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-700 text-white">
                        <UserIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#0f1119] px-4 py-3 sm:px-6">
          <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl items-end gap-2.5">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              placeholder="Ask a question about your documents..."
              aria-label="Message input"
              rows={1}
              className="max-h-36 min-h-[44px] flex-1 resize-none rounded-xl border border-white/[0.12] bg-[#161925] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            {loading ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                aria-label="Stop generating"
                title="Stop generating"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-red-400/30 bg-red-500/20 text-red-200 transition hover:bg-red-500/30"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </form>
          <p className="mx-auto mt-1.5 max-w-3xl text-[11px] text-slate-500">
            Press Enter to send, Shift + Enter for a new line.
          </p>
        </div>
      </div>

      {/* Source Passage Modal */}
      {activeSource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Source passage preview"
          onClick={() => setActiveSource(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#13151f] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Retrieved Source Passage
                </p>
                <h3 className="mt-1 text-sm font-semibold text-white">
                  {activeSource.filename}
                </h3>
                {typeof activeSource.score === "number" && (
                  <p className="text-[11px] text-slate-400">
                    Similarity score: {(activeSource.score * 100).toFixed(1)}%
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveSource(null)}
                aria-label="Close source preview"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-white/[0.06] bg-[#0c0e14] p-3.5 text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
              {activeSource.text || "No passage preview available."}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
