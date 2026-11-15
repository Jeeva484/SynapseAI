import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SynapseAI — Document Intelligence & RAG Platform",
  description: "Next.js & FastAPI powered AI assistant with Qdrant vector retrieval.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
