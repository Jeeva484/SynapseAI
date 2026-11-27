import React, { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ChatContainer } from "@/components/chat/ChatContainer";

export default function ChatPage() {
  return (
    <AppShell
      title="AI Assistant"
      subtitle="Ask questions grounded in your uploaded documents"
      fullHeight
    >
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Loading assistant...
          </div>
        }
      >
        <ChatContainer />
      </Suspense>
    </AppShell>
  );
}
