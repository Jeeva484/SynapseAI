import { ChatShell } from '../../components/ChatShell';
import { Sidebar } from '../../components/Sidebar';

export default function ChatPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-[1700px] grid-cols-1 lg:grid-cols-[280px_1fr]">
        <Sidebar />
        <section className="px-6 py-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.32em] text-cyan-400">Chat</p>
              <h1 className="text-3xl font-semibold text-white">Conversation center</h1>
            </div>
            <button className="rounded-full bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
              New conversation
            </button>
          </div>
          <ChatShell />
        </section>
      </div>
    </main>
  );
}
