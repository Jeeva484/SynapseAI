import { ChatContainer } from "@/components/chat/ChatContainer";
import { DocumentDropzone } from "@/components/upload/DocumentDropzone";
import { ArrowUpRight, BrainCircuit, FileText, Home, MessageSquareText } from "lucide-react";
import Link from "next/link";

const apiDocsUrl = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/docs`;

export default function ChatPage() {
  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-600">
              <BrainCircuit className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">SynapseAI</p>
              <p className="text-[11px] text-slate-500">Knowledge Studio</p>
            </div>
          </Link>
          <Link href="/" aria-label="Go to homepage" className="icon-button">
            <Home className="h-4 w-4" />
          </Link>
        </div>

        <nav aria-label="Workspace navigation" className="studio-nav mb-7">
          <Link href="/chat" aria-current="page" className="studio-nav-link studio-nav-active">
            <MessageSquareText className="h-4 w-4" />
            <span>Assistant</span>
          </Link>
          <a href="#knowledge-base" className="studio-nav-link">
            <FileText className="h-4 w-4" />
            <span>Knowledge base</span>
          </a>
          <a href={apiDocsUrl} target="_blank" rel="noreferrer" className="studio-nav-link">
            <ArrowUpRight className="h-4 w-4" />
            <span>API documentation</span>
          </a>
        </nav>

        <div id="knowledge-base" className="mb-3 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Knowledge base
          </h3>
        </div>
        <div className="min-h-0 flex-1">
          <DocumentDropzone />
        </div>
      </aside>

      <main className="studio-main">
        <ChatContainer />
      </main>
    </div>
  );
}
