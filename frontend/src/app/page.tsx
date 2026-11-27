import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  ExternalLink,
  FileCheck2,
  MessageSquareText,
  Search,
  UploadCloud,
} from "lucide-react";

const apiDocsUrl = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/docs`;

export default function HomePage() {
  return (
    <div className="site-shell min-h-screen">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-600 shadow-[0_12px_30px_rgba(124,58,237,.28)]">
            <BrainCircuit className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">SynapseAI</span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-4">
          <a href="#how-it-works" className="site-nav-link hidden md:inline-flex">
            How it works
          </a>
          <Link href="/login" className="site-nav-link hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/dashboard" className="button-secondary">
            <MessageSquareText className="h-4 w-4" />
            <span className="hidden sm:inline">Open Dashboard</span>
            <span className="sm:hidden">Dashboard</span>
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <section className="grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1fr_520px] lg:pb-24 lg:pt-20">
          <div>
            <div className="eyebrow mb-6">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Document intelligence workspace
            </div>
            <h1 className="max-w-3xl text-5xl font-bold leading-[1.04] tracking-[-0.045em] text-white sm:text-6xl lg:text-7xl">
              Answers grounded in <span className="text-gradient">your knowledge.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-400">
              Upload a PDF or text document, then ask questions about its contents.
              SynapseAI finds related passages and gives you a clear place to explore them.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/dashboard" className="button-primary">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/chat" className="button-secondary">
                <MessageSquareText className="h-4 w-4" />
                Try AI Assistant
              </Link>
              <Link href="/register" className="button-secondary">
                <BookOpen className="h-4 w-4" />
                Create account
              </Link>
            </div>
          </div>

          <div className="hero-demo" aria-label="SynapseAI workspace preview">
            <div className="demo-topbar">
              <div className="flex gap-1.5"><span /><span /><span /></div>
              <div className="demo-status"><span /> Example workspace</div>
            </div>
            <div className="demo-grid">
              <aside>
                <p className="demo-label">SAMPLE DOCUMENTS</p>
                <div className="demo-file">
                  <FileCheck2 className="h-4 w-4 text-violet-400" />
                  <div><strong>Research.pdf</strong><small>Example document</small></div>
                </div>
                <div className="demo-file">
                  <FileCheck2 className="h-4 w-4 text-violet-400" />
                  <div><strong>Project-notes.txt</strong><small>Example document</small></div>
                </div>
              </aside>
              <div className="demo-chat">
                <p className="demo-label">QUESTION</p>
                <div className="demo-question">What are the key recommendations?</div>
                <p className="demo-label mt-5">ANSWER</p>
                <div className="demo-answer">
                  <span className="typing-mark" />
                  The documents recommend improving retrieval quality,
                  validating answers against sources, and documenting the final workflow.
                </div>
                <div className="demo-source"><BookOpen className="h-3.5 w-3.5" /> Example answer preview</div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-t border-white/7 py-16 sm:py-20">
          <div className="mb-10 text-center">
            <p className="section-kicker">Easy to get started</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Your documents, one simple workflow</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: UploadCloud, number: "01", title: "Add a document", text: "Upload a PDF, TXT, or Markdown file in the workspace." },
              { icon: Search, number: "02", title: "Ask a question", text: "Choose a suggestion or write a question about your document." },
              { icon: MessageSquareText, number: "03", title: "Explore the answer", text: "Review the response and any matching document sources." },
            ].map((step) => (
              <article key={step.number} className="feature-card">
                <div className="flex items-center justify-between">
                  <div className="feature-icon"><step.icon className="h-5 w-5" /></div>
                  <span className="text-sm font-semibold text-slate-600">{step.number}</span>
                </div>
                <h3 className="mt-8 text-xl font-semibold text-white">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-400">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="pb-8">
          <div className="cta-panel">
            <div>
              <p className="section-kicker">Ready when you are</p>
              <h2 className="mt-3 text-3xl font-bold text-white">Turn documents into decisions.</h2>
            </div>
            <Link href="/chat" className="button-primary shrink-0">
              Open SynapseAI
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-slate-500">SynapseAI · Ask questions about your documents.</p>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/" className="footer-link">Home</Link>
            <Link href="/chat" className="footer-link">Workspace</Link>
            <a href={apiDocsUrl} target="_blank" rel="noreferrer" className="footer-link">
              API docs <ExternalLink className="h-3 w-3" />
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
