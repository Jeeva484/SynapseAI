import { ChatContainer } from "@/components/chat/ChatContainer";
import { DocumentDropzone } from "@/components/upload/DocumentDropzone";
import { BrainCircuit, ChevronLeft } from "lucide-react";
import Link from "next/link";

export default function ChatPage() {
  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div className="mb-7 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-600">
              <BrainCircuit className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">SynapseAI</p>
              <p className="text-[11px] text-slate-500">Knowledge Studio</p>
            </div>
          </Link>
          <Link href="/" aria-label="Back to homepage" className="icon-button md:hidden">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        <div className="mb-3 flex items-center justify-between">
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
