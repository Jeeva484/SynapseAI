export interface User {
  id: string;
  email: string;
}

export interface DocumentItem {
  id: string;
  filename: string;
  file_size: number;
  chunk_count: number;
  created_at: string;
}

export interface CitationSource {
  filename: string;
  score: number;
  text: string;
  document_id?: string;
}

export interface ChatMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  sources?: CitationSource[] | string;
  created_at?: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
}
