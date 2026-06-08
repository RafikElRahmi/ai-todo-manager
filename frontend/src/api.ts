import type { Todo, ChatMessage } from "./types";

const BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3001") + "/api";

export async function fetchTodos(params?: Record<string, string>): Promise<Todo[]> {
  const filtered = params
    ? Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ""))
    : {};
  const qs = Object.keys(filtered).length ? "?" + new URLSearchParams(filtered).toString() : "";
  const res = await fetch(`${BASE}/todos${qs}`);
  if (!res.ok) throw new Error("Failed to fetch todos");
  return res.json();
}

export async function sendChatMessage(messages: ChatMessage[]): Promise<string> {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  if (!res.ok) throw new Error("Chat request failed");
  const data = await res.json();
  return data.reply;
}
