import { Sidebar } from '../../components/Sidebar';

export default function AgentsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-[1700px] grid-cols-1 lg:grid-cols-[280px_1fr]">
        <Sidebar />
        <section className="px-6 py-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.32em] text-cyan-400">Agents</p>
              <h1 className="text-3xl font-semibold text-white">Custom AI assistants</h1>
            </div>
            <button className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
              Create agent
            </button>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {['Research assistant', 'Sales companion', 'Document analyst', 'Support bot'].map((agent) => (
              <div key={agent} className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl shadow-slate-950/20">
                <h2 className="text-xl font-semibold text-white">{agent}</h2>
                <p className="mt-3 text-slate-300">Fast, context-aware assistant for your workspace with prompt templates and RAG tools.</p>
                <button className="mt-5 rounded-2xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
                  Manage
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
