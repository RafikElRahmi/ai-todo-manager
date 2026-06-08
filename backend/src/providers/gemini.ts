import { GoogleGenerativeAI, Tool, FunctionDeclaration } from "@google/generative-ai";
import { listMcpTools, callTool } from "../mcpClient.js";
import type { ChatMessage } from "../types.js";

// Gemini rejects JSON Schema fields it doesn't recognise
function sanitizeSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(sanitizeSchema);
  if (schema && typeof schema === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
      if (k === "$schema" || k === "additionalProperties" || k === "exclusiveMinimum") continue;
      out[k] = sanitizeSchema(v);
    }
    return out;
  }
  return schema;
}

function toFunctionDeclaration(tool: {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}): FunctionDeclaration {
  return {
    name: tool.name,
    description: tool.description ?? "",
    parameters: sanitizeSchema(
      tool.inputSchema ?? { type: "object", properties: {} }
    ) as FunctionDeclaration["parameters"],
  };
}

export async function chatWithGemini(
  messages: ChatMessage[],
  systemPrompt: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const genAI = new GoogleGenerativeAI(apiKey);
  const mcpTools = await listMcpTools();
  const tools: Tool[] = [{ functionDeclarations: mcpTools.map(toFunctionDeclaration) }];

  const model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    tools,
    systemInstruction: systemPrompt,
  });

  const chat = model.startChat({ history: messages.slice(0, -1) });
  let response = await chat.sendMessage(messages[messages.length - 1].parts);
  let candidate = response.response.candidates?.[0];

  while (candidate?.content.parts.some((p) => p.functionCall)) {
    const toolResponses = await Promise.all(
      candidate.content.parts
        .filter((p) => p.functionCall)
        .map(async (part) => {
          const fc = part.functionCall!;
          try {
            const result = await callTool(fc.name, (fc.args as Record<string, unknown>) ?? {});
            return { functionResponse: { name: fc.name, response: { result } } };
          } catch (err) {
            return { functionResponse: { name: fc.name, response: { error: String(err) } } };
          }
        })
    );

    response = await chat.sendMessage(toolResponses);
    candidate = response.response.candidates?.[0];
  }

  return response.response.text();
}
