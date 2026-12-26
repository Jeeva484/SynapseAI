"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DocumentDropzone } from "@/components/upload/DocumentDropzone";
import {
  API_URL,
  buildAuthHeaders,
  formatBytes,
  formatDate,
  getFileExtension,
} from "@/lib/api";
import type { DocumentItem } from "@/types";

export default function DocumentsPage() {
  const { data: session, status: authStatus } = useSession();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/documents/`, {
        headers: buildAuthHeaders(accessToken),
      });
      if (!res.ok) {
        throw new Error(`Failed to load documents (${res.status}).`);
      }
      const data = await res.json();
      setDocuments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load documents. Check that the backend API is running."
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (authStatus !== "loading") {
      queueMicrotask(() => void fetchDocuments());
    }
  }, [authStatus, fetchDocuments]);

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    setError("");
    try {
      const res = await fetch(`${API_URL}/documents/${docId}`, {
        method: "DELETE",
        headers: buildAuthHeaders(accessToken),
      });
      if (!res.ok) {
        throw new Error(`Failed to delete document (${res.status}).`);
      }
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete document.");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((d) => d.filename.toLowerCase().includes(q));
  }, [documents, search]);

  return (
    <AppShell
      title="Documents"
      subtitle="Upload, inspect, and manage your indexed knowledge base"
      actions={
        <Link
          href="/chat"
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-violet-600 px-3.5 text-xs font-semibold text-white transition hover:bg-violet-500"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Ask AI Assistant</span>
          <span className="sm:hidden">Chat</span>
        </Link>
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Upload section */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Upload new document</h2>
              <p className="text-xs text-slate-400">
                Files are parsed, split into semantic passages, and indexed for retrieval.
              </p>
            </div>
          </div>
          <DocumentDropzone onUploadSuccess={fetchDocuments} />
        </section>

        {/* Document list section */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Indexed library ({documents.length})
              </h2>
              <p className="text-xs text-slate-400">
                Documents available for semantic search and AI answers
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by filename..."
                  aria-label="Filter documents by filename"
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#181a24] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={fetchDocuments}
                aria-label="Refresh document list"
                title="Refresh"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.1] bg-[#181a24] text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
              ))}
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] py-12 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/10 text-violet-300">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-white">
                {search ? "No matching documents" : "No documents uploaded yet"}
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                {search
                  ? "Try clearing your search filter to see all indexed files."
                  : "Drop a PDF, TXT, or Markdown file above to start asking questions about its contents."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0d0f16]">
              {filteredDocs.map((doc) => {
                const ext = getFileExtension(doc.filename);
                const isConfirming = confirmDeleteId === doc.id;
                const isDeleting = deletingId === doc.id;

                return (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-[10px] font-bold text-violet-300">
                        {ext}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {doc.filename}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                          <span>{formatBytes(doc.file_size)}</span>
                          <span>·</span>
                          <span>{doc.chunk_count} sections</span>
                          <span>·</span>
                          <span>{formatDate(doc.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Indexed
                      </span>

                      <Link
                        href="/chat"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08]"
                      >
                        <MessageSquareText className="h-3.5 w-3.5 text-violet-300" />
                        Ask
                      </Link>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDelete(doc.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Confirm"
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex h-8 items-center rounded-lg border border-white/[0.1] px-2.5 text-xs text-slate-300 hover:bg-white/[0.06]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          aria-label={`Delete ${doc.filename}`}
                          title="Delete document"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
