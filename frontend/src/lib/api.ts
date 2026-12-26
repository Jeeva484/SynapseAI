export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface UserAISettings {
  provider: "ollama" | "openai";
  openaiApiKey: string;
  model: string;
  temperature: number;
  topK: number;
}

const SETTINGS_KEY = "synapseai_user_settings";
const GUEST_SESSION_KEY = "synapseai_guest_session";
let guestSessionCache: string | undefined;

function createGuestSessionId(): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getGuestSessionId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  if (guestSessionCache) return guestSessionCache;
  try {
    const stored = window.localStorage.getItem(GUEST_SESSION_KEY);
    if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored)) {
      guestSessionCache = stored;
      return stored;
    }
    guestSessionCache = createGuestSessionId();
    window.localStorage.setItem(GUEST_SESSION_KEY, guestSessionCache);
  } catch {
    guestSessionCache = createGuestSessionId();
  }
  return guestSessionCache;
}

export const DEFAULT_AI_SETTINGS: UserAISettings = {
  provider: "ollama",
  openaiApiKey: "",
  model: "llama3.2",
  temperature: 0.3,
  topK: 4,
};

export function getStoredSettings(): UserAISettings {
  if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const stored = JSON.parse(raw) as Partial<UserAISettings>;
    const provider = stored.provider === "openai" ? "openai" : "ollama";
    const model = stored.model || "";
    const migratedModel =
      !stored.provider && model.startsWith("gpt-")
        ? DEFAULT_AI_SETTINGS.model
        : model || DEFAULT_AI_SETTINGS.model;
    return {
      ...DEFAULT_AI_SETTINGS,
      ...stored,
      provider,
      model: migratedModel,
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveStoredSettings(next: UserAISettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildAuthHeaders(
  accessToken?: string,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  } else {
    const guestSessionId = getGuestSessionId();
    if (guestSessionId) headers["X-Guest-Session"] = guestSessionId;
  }
  const settings = getStoredSettings();
  if (settings.provider === "openai" && settings.openaiApiKey?.trim()) {
    headers["X-OpenAI-Key"] = settings.openaiApiKey.trim();
  }
  return headers;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return "Recently";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop()!.toUpperCase() : "FILE";
}
