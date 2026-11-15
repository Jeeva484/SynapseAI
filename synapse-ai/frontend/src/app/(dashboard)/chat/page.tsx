import { ChatContainer } from "@/components/chat/ChatContainer";
import { DocumentDropzone } from "@/components/upload/DocumentDropzone";
import { BrainCircuit } from "lucide-react";

export default function ChatPage() {
  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">
      {/* Sidebar with upload */}
      <aside className="w-80 border-r border-zinc-800 p-4 flex flex-col gap-4">
        <div className="flex items-center gap-2 mb-2">
          <BrainCircuit className="w-6 h-6 text-indigo-500" />
          <h2 className="font-bold text-base">SynapseAI Studio</h2>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase text-zinc-400 mb-2">Knowledge Base</h3>
          <DocumentDropzone />
        </div>
      </aside>

      {/* Main Chat Workspace */}
      <main className="flex-1 p-4 flex flex-col h-full overflow-hidden">
        <ChatContainer />
      </main>
    </div>
  );
}
