"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Activity,
  ArrowRight,
  FileText,
  Layers,
  MessageSquarePlus,
  MessageSquareText,
  Settings,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  API_URL,
  buildAuthHeaders,
  formatBytes,
  formatDate,
  getFileExtension,
} from "@/lib/api";
import type { Conversation, DocumentItem } from "@/types";

export default function DashboardPage() {
  const { data: session, status: authStatus } = useSession();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  useEffect(() => {
    if (authStatus === "loading") return;
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      const headers = buildAuthHeaders(accessToken);

      const [docsRes, convsRes, sysRes] = await Promise.allSettled([
        fetch(`${API_URL}/documents/`, { headers }),
        fetch(`${API_URL}/chat/conversations`, { headers }),
        fetch(`${API_URL}/system/status`),
      ]);

      if (!active) return;

      if (docsRes.status === "fulfilled" && docsRes.value.ok) {
        const docs = await docsRes.value.json();
        setDocuments(Array.isArray(docs) ? docs : []);
      }

      if (convsRes.status === "fulfilled" && convsRes.value.ok) {
        const convs = await convsRes.value.json();
        setConversations(Array.isArray(convs) ? convs : []);
      }

      if (sysRes.status === "fulfilled" && sysRes.value.ok) {
        setBackendOnline(true);
      } else {
        setBackendOnline(false);
      }

      setLoading(false);
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [authStatus, accessToken]);

  const totalChunks = documents.reduce((acc, doc) => acc + (doc.chunk_count || 0), 0);

  return (
    <AppShell
      title="Dashboard"
      subtitle={
        session?.user?.email
          ? `Signed in as ${session.user.email}`
          : "Welcome to your SynapseAI knowledge workspace"
      }
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/documents"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08]"
          >
            <UploadCloud className="h-3.5 w-3.5 text-violet-300" />
            <span className="hidden sm:inline">Upload</span>
          </Link>
          <Link
            href="/chat"
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-violet-600 px-3.5 text-xs font-semibold text-white transition hover:bg-violet-500"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New Chat</span>
          </Link>
        </div>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Welcome Banner */}
        <section className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-600/15 via-[#12141e] to-[#11131b] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-[11px] font-semibold text-violet-300">
                <Sparkles className="h-3.5 w-3.5" />
                Document Intelligence Workspace
              </div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-white">
                Turn your documents into instant, cited answers
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Upload PDFs, text notes, or Markdown files, then ask questions in natural language with grounded source citations.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/documents"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-xs font-semibold text-white transition hover:bg-white/[0.1]"
              >
                <UploadCloud className="h-4 w-4 text-violet-300" />
                Upload Document
              </Link>
              <Link
                href="/chat"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white shadow-[0_10px_28px_rgba(109,92,231,0.28)] transition hover:bg-violet-500"
              >
                Start Asking
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Stats Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Documents</span>
              <FileText className="h-4 w-4 text-violet-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? "—" : documents.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Indexed in knowledge base</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Indexed Passages</span>
              <Layers className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? "—" : totalChunks}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Searchable text chunks</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Conversations</span>
              <MessageSquareText className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? "—" : conversations.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {session ? "Saved to your account" : "Sign in to save chats"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Backend Engine</span>
              <Activity
                className={`h-4 w-4 ${
                  backendOnline === true
                    ? "text-emerald-400"
                    : backendOnline === false
                    ? "text-red-400"
                    : "text-slate-400"
                }`}
              />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {backendOnline === null ? "Checking" : backendOnline ? "Online" : "Offline"}
            </p>
            <Link
              href="/settings"
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-violet-200"
            >
              <Settings className="h-3 w-3" />
              View settings
            </Link>
          </div>
        </section>

        {/* Recent Documents & Conversations */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Documents */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Recent Documents</h3>
                <p className="text-xs text-slate-400">Latest files ready for Q&amp;A</p>
              </div>
              <Link
                href="/documents"
                className="text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                Manage all
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
                ))}
              </div>
            ) : documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center">
                <FileText className="mx-auto h-7 w-7 text-slate-500" />
                <p className="mt-2 text-sm font-medium text-slate-200">No documents yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Upload a PDF, TXT, or Markdown file to build your knowledge base.
                </p>
                <Link
                  href="/documents"
                  className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload first document
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {documents.slice(0, 5).map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-[10px] font-bold text-violet-300">
                        {getFileExtension(doc.filename)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">
                          {doc.filename}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatBytes(doc.file_size)} · {doc.chunk_count} sections ·{" "}
                          {formatDate(doc.created_at)}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/chat"
                      className="shrink-0 rounded-lg border border-white/[0.1] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      Ask
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Conversations */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Recent Conversations</h3>
                <p className="text-xs text-slate-400">Resume where you left off</p>
              </div>
              <Link
                href="/chat"
                className="text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                Open chat
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
                ))}
              </div>
            ) : !session ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center">
                <MessageSquareText className="mx-auto h-7 w-7 text-slate-500" />
                <p className="mt-2 text-sm font-medium text-slate-200">
                  Sign in to save conversation history
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Guest chats work immediately, or create an account to keep your history.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Link
                    href="/login"
                    className="inline-flex h-8 items-center rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/chat"
                    className="inline-flex h-8 items-center rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
                  >
                    Chat as guest
                  </Link>
                </div>
              </div>
            ) : conversations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center">
                <MessageSquareText className="mx-auto h-7 w-7 text-slate-500" />
                <p className="mt-2 text-sm font-medium text-slate-200">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Ask your first question about an uploaded document.
                </p>
                <Link
                  href="/chat"
                  className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Start a conversation
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {conversations.slice(0, 5).map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/chat?conversation=${encodeURIComponent(conv.id)}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 transition hover:border-violet-400/30 hover:bg-white/[0.04]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <MessageSquareText className="h-4 w-4 shrink-0 text-violet-400" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">
                          {conv.title || "Untitled conversation"}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDate(conv.created_at)}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
