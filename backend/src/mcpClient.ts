import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const MCP_URL = new URL(process.env.MCP_URL || "http://localhost:3002/mcp");

let client: Client | null = null;

export async function getMcpClient(): Promise<Client> {
  if (client) return client;
  const transport = new StreamableHTTPClientTransport(MCP_URL);
  client = new Client({ name: "todo-backend", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

export async function callTool(name: string, args: Record<string, unknown>) {
  const c = await getMcpClient();
  const result = await c.callTool({ name, arguments: args });
  const text = (result.content as Array<{ type: string; text: string }>)
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  return JSON.parse(text);
}

export async function listMcpTools() {
  const c = await getMcpClient();
  const { tools } = await c.listTools();
  return tools;
}
