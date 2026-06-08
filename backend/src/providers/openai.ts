import OpenAI from "openai";
import { listMcpTools, callTool } from "../mcpClient.js";
import type { ChatMessage } from "../types.js";

export async function chatWithOpenAI(
  messages: ChatMessage[],
  systemPrompt: string
): Promise<string> {
  const baseURL = process.env.OPENAI_BASE_URL;
  if (!baseURL) throw new Error("OPENAI_BASE_URL not set");

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || "no-key-needed",
    baseURL,
  });

  const mcpTools = await listMcpTools();
  const tools: OpenAI.ChatCompletionTool[] = mcpTools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description ?? "",
      parameters: tool.inputSchema ?? { type: "object", properties: {} },
    },
  }));

  const history: OpenAI.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    ...messages.map<OpenAI.ChatCompletionMessageParam>((m) => ({
      role: m.role === "model" ? "assistant" : m.role,
      content: m.parts.map((p) => p.text).join(""),
    })),
  ];

  while (true) {
    const { choices } = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "local-model",
      messages: history,
      tools: tools.length ? tools : undefined,
    });

    const message = choices[0].message;

    if (!message.tool_calls?.length) return message.content ?? "";

    history.push({
      role: "assistant",
      content: message.content ?? "",
      tool_calls: message.tool_calls,
    } as OpenAI.ChatCompletionMessageParam);

    for (const tc of message.tool_calls) {
      if (tc.type !== "function") continue;
      try {
        const result = await callTool(tc.function.name, JSON.parse(tc.function.arguments || "{}"));
        history.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(result) });
      } catch (err) {
        history.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ error: String(err) }) });
      }
    }
  }
}
