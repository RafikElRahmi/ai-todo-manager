# AI Todo Manager

[![CI](https://github.com/YOUR_USERNAME/ai-todo-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR_USERNAME/ai-todo-manager/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue?logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![MCP](https://img.shields.io/badge/MCP-Protocol-green)](https://modelcontextprotocol.io/)

A full-stack AI-powered todo manager built with the **Model Context Protocol (MCP)** security pattern. Talk to a chatbot in natural language to manage your todos. The AI can only access the database through four explicitly registered MCP tools — no raw SQL, no unrestricted access.

**Live demo:** The AI creates, updates, lists, and deletes todos through a controlled tool boundary, with both cloud (Gemini) and local (LM Studio) LLM support.

![Demo](docs/demo.png)

---

## Why MCP?

Most AI demos give the LLM direct database access or generate raw SQL. That's fine for prototypes, but it's not how you'd build production software.

This project uses **MCP (Model Context Protocol)** as a security boundary:

- The AI **cannot** execute arbitrary SQL
- The AI **cannot** access tables beyond the four exposed tools
- The AI **cannot** bypass business logic (Zod validation, type safety, constraints)

If the LLM hallucinates a destructive query, it hits a wall — the MCP server only recognizes `list_todos`, `create_todo`, `update_todo`, and `delete_todo`. Everything else is rejected.

---

## Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   Frontend      │      │     Backend      │      │   LLM Provider  │
│  React + Vite   │◄────►│   Express (:3001)│◄────►│  Gemini /       │
│   (:5173)       │      │                  │      │  LM Studio      │
└─────────────────┘      │  ┌────────────┐  │      └─────────────────┘
                         │  │ /api/todos │  │               ▲
                         │  │  direct    │  │               │
                         │  │   CRUD     │  │               │
                         │  └────────────┘  │               │
                         │  ┌────────────┐  │      ┌────────┴────────┐
                         │  │ /api/chat  │──┘─────►│   MCP Server    │
                         │  │ agentic    │         │   Express (:3002)│
                         │  │   loop     │         │                 │
                         │  └────────────┘         │ 4 registered    │
                         │                         │    tools         │
                         └──────────────────┐      └────────┬────────┘
                                            │               │
                                            └──────────────►│
                                                   PostgreSQL (:5433)
```

**Design decisions:**
- **Provider-agnostic backend** — Switch between Gemini and LM Studio by changing one env var. Both use the same agentic loop with tool calling.
- **Stateless MCP** — Each HTTP request to `/mcp` spins up a fresh server instance. No session state, easy to scale.
- **pnpm workspaces** — Shared tooling, independent package versions, clean dependency graph.

---

## Features

| Feature | Description |
|---------|-------------|
| **Natural language CRUD** | "Add a high-priority task to review the budget by Friday" |
| **MCP security boundary** | AI limited to 4 registered tools with Zod-validated schemas |
| **Dual LLM support** | Switch between Gemini API and local LM Studio instantly |
| **REST API** | Direct CRUD at `/api/todos` with filtering by status, priority, due date |
| **React frontend** | Real-time todo list with filters, auto-refreshes after AI actions |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, TypeScript |
| Backend | Express, TypeScript, `openai` SDK, `@google/generative-ai` |
| MCP Server | Express, `@modelcontextprotocol/sdk`, Zod schemas |
| Database | PostgreSQL 16 |
| Package Manager | pnpm workspaces |

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [pnpm](https://pnpm.io/)
- [Docker](https://www.docker.com/) (optional, for PostgreSQL)
- LLM provider of choice:
  - **Gemini**: [Google AI Studio API key](https://aistudio.google.com/app/apikey)
  - **LM Studio**: [Download](https://lmstudio.ai/) + a tool-capable model (verified: `qwen/qwen3.5-9b`, `Llama 3.1`, `Mistral 7B`)

### 1. Install

```bash
pnpm install
```

### 2. Configure

```bash
cp .env.example .env
# Edit .env with your provider credentials
cp backend/.env.example backend/.env
# Edit backend/.env with DATABASE_URL and provider settings
cp mcp/.env.example mcp/.env
# Edit mcp/.env with DATABASE_URL
```

**For Gemini:**
```bash
GEMINI_API_KEY=your_key_here
```

**For LM Studio:**
```bash
OPENAI_BASE_URL=http://localhost:1234/v1
OPENAI_MODEL=qwen/qwen3.5-9b
```

### 3. Start PostgreSQL

```bash
docker compose up postgres -d
```

### 4. Run

**All local:**
```bash
pnpm dev
```

**Docker for services, local frontend:**
```bash
docker compose up --build -d
pnpm dev:frontend
```

Open [http://localhost:5173](http://localhost:5173).

---

## LLM Providers

### Google Gemini

```bash
export GEMINI_API_KEY=your_key_here
# Keep OPENAI_BASE_URL unset
```

> Free-tier keys have rate limits. If you hit quota, switch to LM Studio or upgrade.

### LM Studio (Local)

1. Open LM Studio → Load a model with **tool calling** support
2. Developer → Local Server → Start (`http://localhost:1234`)
3. Set `OPENAI_BASE_URL=http://localhost:1234/v1` in `backend/.env`
4. Restart backend

Verified models:
- `qwen/qwen3.5-9b`
- `Mistral 7B Instruct`
- `Llama 3.1` / `Llama 3.2`

---

## API Reference

### Todos

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/todos` | List with filters: `?status=`, `?priority=`, `?due_from=`, `?due_to=` |
| `GET` | `/api/todos/:id` | Get single todo |
| `POST` | `/api/todos` | Create todo |
| `PATCH` | `/api/todos/:id` | Update todo |
| `DELETE` | `/api/todos/:id` | Delete todo |

### Chat

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/chat` | AI chat with full conversation history |

```bash
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","parts":[{"text":"Create a todo called Buy milk"}]}]}'
```

---

## Environment Variables

### `backend/.env`

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | — |
| `MCP_URL` | MCP server endpoint | `http://localhost:3002/mcp` |
| `PORT` | Express port | `3001` |
| `GEMINI_API_KEY` | Google AI Studio key | — |
| `GEMINI_MODEL` | Gemini model | `gemini-2.0-flash` |
| `OPENAI_BASE_URL` | OpenAI-compatible base URL | — |
| `OPENAI_MODEL` | Model name | `local-model` |

### `mcp/.env`

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | — |
| `MCP_PORT` | MCP HTTP port | `3002` |

---

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── providers/       # Gemini + OpenAI LLM providers
│   │   │   ├── gemini.ts
│   │   │   └── openai.ts
│   │   ├── routes/
│   │   │   ├── chat.ts      # /api/chat — provider dispatch
│   │   │   └── todos.ts     # /api/todos — direct CRUD
│   │   ├── mcpClient.ts     # MCP HTTP client
│   │   ├── db.ts            # PostgreSQL pool
│   │   └── types.ts         # Shared types
│   └── .env.example
├── mcp/
│   ├── src/
│   │   ├── index.ts         # MCP server + registerJsonTool helper
│   │   ├── db.ts            # DB pool + initDb()
│   │   └── tools/           # 4 registered MCP tools
│   │       ├── listTodos.ts
│   │       ├── createTodo.ts
│   │       ├── updateTodo.ts
│   │       └── deleteTodo.ts
│   └── .env.example
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── Chat.tsx
│       │   └── TodoList.tsx
│       ├── App.tsx
│       ├── api.ts
│       └── types.ts
├── .github/workflows/ci.yml
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

---

## License

MIT
