import Link from "next/link";
import { BrainCircuit, FileSearch, ShieldCheck, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <header className="px-6 h-16 flex items-center justify-between border-b border-zinc-800 bg-zinc-900/60 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-6 h-6 text-indigo-500" />
          <span className="font-bold text-lg text-white">SynapseAI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/chat"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition"
          >
            Launch Assistant
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto px-6 py-20 text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium">
          <Zap className="w-3.5 h-3.5" /> High-Performance Vector RAG Architecture
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-white">
          Autonomous Intelligence for Your Knowledge Base
        </h1>

        <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
          Ingest complex technical documents, research papers, and PDFs. Query them in real-time with grounded citations, semantic cosine search, and OpenAI GPT-4o streaming.
        </p>

        <div className="pt-4 flex justify-center gap-4">
          <Link
            href="/chat"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-6 py-3 rounded-xl shadow-lg shadow-indigo-500/20 transition"
          >
            Open Interactive Workspace
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 text-left">
          <div className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800">
            <FileSearch className="w-8 h-8 text-indigo-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">Deep RAG Retrieval</h3>
            <p className="text-sm text-zinc-400">Recursive character chunking with Qdrant vector indexing and relevance scoring.</p>
          </div>
          <div className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800">
            <Zap className="w-8 h-8 text-cyan-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">Token Streaming</h3>
            <p className="text-sm text-zinc-400">Server-Sent Events delivering ultra-low latency response generation.</p>
          </div>
          <div className="p-6 rounded-2xl bg-zinc-900/50 border border-zinc-800">
            <ShieldCheck className="w-8 h-8 text-emerald-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">Multi-Tenant Isolation</h3>
            <p className="text-sm text-zinc-400">Strict user metadata filtering preventing cross-tenant document leakage.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
