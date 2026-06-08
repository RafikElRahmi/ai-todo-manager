import { Router, Request, Response } from "express";
import { chatWithGemini } from "../providers/gemini.js";
import { chatWithOpenAI } from "../providers/openai.js";
import type { ChatMessage } from "../types.js";

const router = Router();

function buildSystemPrompt(): string {
  return `You are a helpful todo list assistant. You help users manage their tasks by using the provided tools.
When the user asks about tasks, always use the list_todos tool to fetch current data before answering.
Be concise and friendly. When listing todos, format them nicely for the user.
Today's date is ${new Date().toISOString().split("T")[0]}.`;
}

router.post("/", async (req: Request, res: Response) => {
  const { messages } = req.body as { messages: ChatMessage[] };

  if (!messages?.length) {
    res.status(400).json({ error: "messages array is required" });
    return;
  }

  try {
    const systemPrompt = buildSystemPrompt();
    const reply = process.env.OPENAI_BASE_URL
      ? await chatWithOpenAI(messages, systemPrompt)
      : await chatWithGemini(messages, systemPrompt);
    res.json({ reply });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
