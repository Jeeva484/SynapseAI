"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  RotateCcw,
  Save,
  Server,
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  API_URL,
  DEFAULT_AI_SETTINGS,
  getStoredSettings,
  saveStoredSettings,
  UserAISettings,
} from "@/lib/api";

interface SystemStatus {
  status: string;
  app_name: string;
  database: string;
  vector_engine: string;
  vector_count: number;
  openai_configured: boolean;
  default_provider: "ollama" | "openai";
  default_model: string;
  ollama: {
    status: "online" | "offline";
    models: string[];
    chat_model: string;
    embedding_model: string;
    chat_model_available?: boolean;
    embedding_model_available?: boolean;
    error?: string;
  };
  qdrant: { status: string; points?: number; error?: string };
}

interface ModelCatalog {
  ollama: { status: "online" | "offline"; models: string[]; error?: string };
  openai: { models: string[]; server_key_configured: boolean };
}

export default function SettingsPage() {
  const { data: session, status: authStatus } = useSession();
  const [aiSettings, setAiSettings] = useState<UserAISettings>(DEFAULT_AI_SETTINGS);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [modelCatalog, setModelCatalog] = useState<ModelCatalog | null>(null);
  const [statusError, setStatusError] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setAiSettings(getStoredSettings());
    });
    Promise.all([
      fetch(`${API_URL}/system/status`),
      fetch(`${API_URL}/system/models`),
    ])
      .then(async ([statusResponse, modelsResponse]) => {
        if (!statusResponse.ok) throw new Error("System status unavailable.");
        const status = await statusResponse.json();
        const models = modelsResponse.ok ? await modelsResponse.json() : null;
        if (active) {
          setSystemStatus(status);
          setModelCatalog(models);
        }
      })
      .catch(() => {
        if (active) setStatusError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const availableModels =
    aiSettings.provider === "ollama"
      ? modelCatalog?.ollama.models || [DEFAULT_AI_SETTINGS.model]
      : modelCatalog?.openai.models || ["gpt-4o-mini", "gpt-4o"];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveStoredSettings(aiSettings);
    setSavedNotice("Preferences saved locally in your browser.");
    setTimeout(() => setSavedNotice(""), 3500);
  };

  const handleReset = () => {
    setAiSettings(DEFAULT_AI_SETTINGS);
    saveStoredSettings(DEFAULT_AI_SETTINGS);
    setSavedNotice("Preferences reset to defaults.");
    setTimeout(() => setSavedNotice(""), 3500);
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Manage your account, AI model preferences, and backend status"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Account & Profile */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Account & Profile</h2>
                <p className="text-xs text-slate-400">
                  Manage your SynapseAI session and workspace identity
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            {authStatus === "authenticated" && session?.user ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-white">{session.user.email}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    User ID:{" "}
                    <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-slate-300">
                      {(session.user as { id?: string }).id || "authenticated"}
                    </code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="inline-flex h-9 items-center gap-2 self-start rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 text-xs font-medium text-red-200 transition hover:bg-red-500/20 sm:self-auto"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-200">Guest Session</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Sign in or create an account to persist your documents and conversation history across sessions.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-9 items-center rounded-xl border border-white/[0.12] px-3.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
                  >
                    Register
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* AI & Retrieval Preferences */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">AI & Retrieval Preferences</h2>
              <p className="text-xs text-slate-400">
                Configure model behavior and an optional personal OpenAI API key
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-5">
            <div>
              <label htmlFor="provider-select" className="mb-1.5 block text-xs font-medium text-slate-300">
                AI provider
              </label>
              <select
                id="provider-select"
                value={aiSettings.provider}
                onChange={(e) => {
                  const provider = e.target.value === "openai" ? "openai" : "ollama";
                  const models = provider === "ollama"
                    ? modelCatalog?.ollama.models
                    : modelCatalog?.openai.models;
                  setAiSettings((prev) => ({
                    ...prev,
                    provider,
                    model: models?.[0] || (provider === "ollama" ? "llama3.2" : "gpt-4o-mini"),
                  }));
                }}
                className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#181a24] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              >
                <option value="ollama">Ollama (local, no API key)</option>
                <option value="openai">OpenAI (optional)</option>
              </select>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {aiSettings.provider === "ollama"
                  ? `Local Ollama status: ${systemStatus?.ollama.status || "checking"}`
                  : "OpenAI requests are sent only when this provider is selected."}
              </p>
            </div>

            {aiSettings.provider === "openai" && (
            <div>
              <label htmlFor="openai-key" className="mb-1.5 block text-xs font-medium text-slate-300">
                OpenAI API Key (optional)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="openai-key"
                  type={showKey ? "text" : "password"}
                  value={aiSettings.openaiApiKey}
                  onChange={(e) =>
                    setAiSettings((prev) => ({ ...prev, openaiApiKey: e.target.value }))
                  }
                  placeholder="sk-..."
                  className="h-11 w-full rounded-xl border border-white/[0.12] bg-[#181a24] pl-10 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Stored only in your browser&apos;s local storage and sent per request via the{" "}
                <code className="rounded bg-white/[0.06] px-1">X-OpenAI-Key</code> header.
              </p>
            </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="model-select" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Model
                </label>
                <select
                  id="model-select"
                  value={aiSettings.model}
                  onChange={(e) => setAiSettings((prev) => ({ ...prev, model: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#181a24] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                >
                  {!availableModels.includes(aiSettings.model) && (
                    <option value={aiSettings.model}>{aiSettings.model}</option>
                  )}
                  {availableModels.map((model) => (
                    <option key={model} value={model}>{model}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="temperature-range" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Temperature: <span className="text-violet-300">{aiSettings.temperature.toFixed(1)}</span>
                </label>
                <input
                  id="temperature-range"
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={aiSettings.temperature}
                  onChange={(e) =>
                    setAiSettings((prev) => ({
                      ...prev,
                      temperature: parseFloat(e.target.value),
                    }))
                  }
                  className="mt-2.5 w-full accent-violet-500"
                />
              </div>

              <div>
                <label htmlFor="topk-select" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Retrieved passages (Top K)
                </label>
                <select
                  id="topk-select"
                  value={aiSettings.topK}
                  onChange={(e) =>
                    setAiSettings((prev) => ({ ...prev, topK: Number(e.target.value) }))
                  }
                  className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#181a24] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                >
                  <option value={2}>2 passages</option>
                  <option value={4}>4 passages (Default)</option>
                  <option value={6}>6 passages</option>
                  <option value={8}>8 passages</option>
                </select>
              </div>
            </div>

            {savedNotice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{savedNotice}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white transition hover:bg-violet-500"
              >
                <Save className="h-3.5 w-3.5" />
                Save preferences
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset defaults
              </button>
            </div>
          </form>
        </section>

        {/* System Status */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#11131b] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">System Status</h2>
              <p className="text-xs text-slate-400">
                Live health and retrieval engine telemetry from the FastAPI backend
              </p>
            </div>
          </div>

          {statusError ? (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>Unable to reach the backend API at {API_URL}.</span>
            </div>
          ) : !systemStatus ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">API Status</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-emerald-300">
                  <Activity className="h-4 w-4" />
                  {systemStatus.status}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Vector Engine</p>
                <p className="mt-1 text-sm font-medium text-slate-200">
                  {systemStatus.vector_engine} ({systemStatus.vector_count} vectors)
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Database</p>
                <p className="mt-1 text-sm font-medium text-slate-200">
                  {systemStatus.database === "online" ? "Connected" : "Offline"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Ollama</p>
                <p className="mt-1 text-sm font-medium text-slate-200">
                {systemStatus.ollama.status === "online"
                  ? `${systemStatus.ollama.chat_model}${systemStatus.ollama.chat_model_available ? "" : " (model not installed)"}`
                  : systemStatus.ollama.error || "Offline"}
                </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Embeddings: {systemStatus.ollama.embedding_model}
                {systemStatus.ollama.embedding_model_available === false ? " (not installed)" : ""}
              </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Qdrant</p>
              <p className="mt-1 text-sm font-medium text-slate-200">
                {systemStatus.qdrant.status} · {systemStatus.vector_count} vectors
              </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">OpenAI</p>
              <p className="mt-1 text-sm font-medium text-slate-200">
                {systemStatus.openai_configured
                  ? `Server key configured (${systemStatus.default_provider === "openai" ? systemStatus.default_model : "optional"})`
                  : "Optional; no server key configured"}
              </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
