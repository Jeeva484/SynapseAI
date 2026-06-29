import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <header className="mb-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">SynapseAI</p>
            <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">Intelligent AI assistant platform</h1>
            <p className="mt-6 max-w-2xl text-slate-300">
              Chat with multiple AI models, manage documents, build custom agents, and use RAG-powered knowledge with a modern SaaS experience.
            </p>
          </div>
          <div className="flex gap-4">
            <Link href="/chat" className="rounded-full bg-cyan-400 px-6 py-3 text-slate-950 transition hover:bg-cyan-300">Open chat</Link>
            <Link href="/agents" className="rounded-full border border-slate-700 px-6 py-3 text-slate-100 transition hover:border-slate-500">Agent dashboard</Link>
          </div>
        </header>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/20">
            <h2 className="text-2xl font-semibold text-white">Conversational UI</h2>
            <p className="mt-4 text-slate-300">Chat interface with conversation history, search, typing indicators, and model switching.</p>
          </article>
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/20">
            <h2 className="text-2xl font-semibold text-white">Knowledge base</h2>
            <p className="mt-4 text-slate-300">Upload PDF, DOCX, TXT files and query them through retrieval augmented generation.</p>
          </article>
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/20">
            <h2 className="text-2xl font-semibold text-white">AI agents</h2>
            <p className="mt-4 text-slate-300">Create custom AI assistants with prompt templates, tool calling, and context-aware behavior.</p>
          </article>
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/20">
            <h2 className="text-2xl font-semibold text-white">Enterprise-ready</h2>
            <p className="mt-4 text-slate-300">Role-based access, workspaces, API keys, usage analytics, and secure authentication.</p>
          </article>
        </section>
      </div>
    </main>
  );
}
