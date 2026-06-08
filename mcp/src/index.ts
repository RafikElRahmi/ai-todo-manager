import express, { Request, Response } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { ZodRawShape } from "zod";
import { initDb } from "./db.js";
import { listTodosSchema, listTodos } from "./tools/listTodos.js";
import { createTodoSchema, createTodo } from "./tools/createTodo.js";
import { updateTodoSchema, updateTodo } from "./tools/updateTodo.js";
import { deleteTodoSchema, deleteTodo } from "./tools/deleteTodo.js";

function registerJsonTool<T>(
  server: McpServer,
  name: string,
  description: string,
  schema: ZodRawShape,
  handler: (input: T) => Promise<unknown>
) {
  server.registerTool(name, { description, inputSchema: schema }, async (input) => {
    const result = await handler(input as T);
    return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
  });
}

function buildMcpServer() {
  const server = new McpServer({ name: "todo-mcp-server", version: "1.0.0" });

  registerJsonTool(server, "list_todos",
    "List todos with optional filters. All filters are optional — omit to list all todos.",
    listTodosSchema.shape, listTodos);

  registerJsonTool(server, "create_todo",
    "Create a new todo item.",
    createTodoSchema.shape, createTodo);

  registerJsonTool(server, "update_todo",
    "Update an existing todo. Only the fields you provide will be changed.",
    updateTodoSchema.shape, updateTodo);

  registerJsonTool(server, "delete_todo",
    "Permanently delete a todo by its numeric ID.",
    deleteTodoSchema.shape, deleteTodo);

  return server;
}

async function main() {
  await initDb();

  const app = express();
  app.use(express.json());

  app.post("/mcp", async (req: Request, res: Response) => {
    const server = buildMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  app.get("/health", (_req: Request, res: Response) => res.json({ ok: true }));

  const PORT = process.env.MCP_PORT || 3002;
  app.listen(PORT, () => console.log(`MCP server listening on :${PORT}`));
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
