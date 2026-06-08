# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI-powered todo manager: a React frontend with a chatbot that talks to an LLM, which uses an MCP server as a controlled gateway to read/write todos stored in PostgreSQL. The MCP server is the security boundary — the AI can only do what the four registered tools allow.

**Supported LLM providers:**
- Google Gemini (cloud)
- LM Studio or any OpenAI-compatible local server

## Setup

```bash
# Install all workspace dependencies
pnpm install

# Configure env (see Environment variables section below)
cp .env.example .env
# Then fill in GEMINI_API_KEY, or set OPENAI_BASE_URL for LM Studio
```

## Common Commands

```bash
# Run backend + MCP + postgres via Docker, frontend locally
# (requires Docker Hub access for image builds)
docker compose up --build        # backend :3001, mcp :3002, postgres :5433
pnpm dev:frontend                # Vite dev server on :5173

# Rebuild a single service
docker compose up --build mcp
docker compose up --build backend

# Run all three packages locally (no Docker)
pnpm dev

# Run a single package locally
pnpm --filter todo-mcp-server dev
pnpm --filter todo-backend dev
pnpm --filter todo-frontend dev
```

## Architecture

```
frontend (React/Vite :5173)
    ├─► POST /api/chat  ──────────────────────────────┐
    └─► GET/POST/PATCH/DELETE /api/todos               │
                                                       ▼
backend (Express :3001)                         LLM Provider
    ├── routes/todos.ts   → direct CRUD to PostgreSQL  (Gemini / LM Studio)
    └── routes/chat.ts    → agentic loop
            │                                          ▲
            └─► mcpClient.ts ─► HTTP ─► MCP (:3002)    │
                                          │            │
                                          ▼            │
                                    PostgreSQL (:5433) │
```

### Key files

- `backend/src/routes/chat.ts` — LLM agentic loop: sends messages, intercepts tool/function calls, dispatches to MCP, loops until a text response comes back. Supports both Gemini and OpenAI-compatible providers.
- `backend/src/mcpClient.ts` — HTTP MCP client. Exposes `callTool()` / `listMcpTools()` helpers.
- `backend/src/routes/todos.ts` — Direct REST CRUD for todos.
- `mcp/src/index.ts` — Registers the four tools (`list_todos`, `create_todo`, `update_todo`, `delete_todo`) with Zod-validated schemas. This is the trust boundary.
- `mcp/src/db.ts` — Runs `initDb()` on startup to create the `todos` table if it doesn't exist.
- `frontend/src/components/Chat.tsx` — Maintains full conversation history and sends it on each request. Refreshes the todo list after successful AI actions.
- `frontend/src/components/TodoList.tsx` — Polls the REST API; accepts a `refreshKey` prop so the parent (`App.tsx`) can trigger a re-fetch after every AI action.
- `frontend/src/api.ts` — API client. Filters out null/undefined/empty query params before building `URLSearchParams`.

### Data model (`todos` table)

| Column | Type | Notes |
|--------|------|-------|
| id | SERIAL | PK |
| title | TEXT | required |
| description | TEXT | optional |
| status | TEXT | `pending` / `in_progress` / `done` |
| priority | TEXT | `low` / `medium` / `high` |
| due_date | DATE | nullable |
| created_at / updated_at | TIMESTAMPTZ | auto-managed |

### Environment variables

Root `.env` (read by `docker-compose.yml`):
| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Google AI Studio API key |

Backend env (injected by compose, or set in `backend/.env` for local dev):
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `MCP_URL` | MCP server endpoint (default: `http://localhost:3002/mcp`) |
| `PORT` | Express port (default: `3001`) |
| `GEMINI_API_KEY` | Google AI Studio key |
| `GEMINI_MODEL` | Gemini model name (default: `gemini-2.0-flash`) |
| `OPENAI_BASE_URL` | Optional. Set to use an OpenAI-compatible provider such as LM Studio. Example: `http://localhost:1234/v1` |
| `OPENAI_API_KEY` | API key for OpenAI-compatible provider (default: `no-key-needed`) |
| `OPENAI_MODEL` | Model name for OpenAI-compatible provider (default: `local-model`) |

When `OPENAI_BASE_URL` is set, the backend uses the OpenAI SDK and ignores `GEMINI_API_KEY`. When unset, it uses Gemini.

MCP env:
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `MCP_PORT` | HTTP port (default: `3002`) |

### Important implementation notes

1. **No automatic `.env` loading** — `backend/src/index.ts` and `mcp/src/index.ts` do not import `dotenv`. You must export env vars in the shell or use `dotenv-cli` for local development.

2. **Postgres default port mapping** — `docker-compose.yml` exposes postgres on host port `5433`, not `5432`.

3. **CREATE todo with explicit status** — The REST API and MCP tool both accept `status` on creation. They use `COALESCE($status, 'pending')` so the database default applies when `status` is omitted or null.

4. **Filter reset bug (fixed)** — `frontend/src/api.ts` strips null/undefined/empty-string values before passing them to `URLSearchParams`. Without this, selecting "All statuses" sent `?status=undefined` to the backend.

5. **LM Studio tool calling** — Tested successfully with `qwen/qwen3.5-9b`. The model returns `reasoning_content` plus `tool_calls`. The backend adds the assistant message with `tool_calls` to the conversation, executes each tool, appends `role: "tool"` responses, and loops until the final text reply.

## Testing

End-to-end test approach:
1. Start postgres, mcp, backend, frontend.
2. Use Playwright or curl to verify:
   - REST CRUD (`POST/GET/PATCH/DELETE /api/todos`)
   - Frontend filters (status, priority, due date) and reset to "All"
   - Chat endpoint creates/updates/lists/deletes todos via the AI path
3. For LM Studio specifically, verify `POST /v1/chat/completions` returns `tool_calls` with the model loaded.
