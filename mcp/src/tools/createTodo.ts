import { z } from "zod";
import { pool } from "../db.js";

export const createTodoSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  status: z.enum(["pending", "in_progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  due_date: z.string().date().optional().describe("Due date (YYYY-MM-DD)"),
});

export type CreateTodoInput = z.infer<typeof createTodoSchema>;

export async function createTodo(input: CreateTodoInput) {
  const { rows } = await pool.query(
    `INSERT INTO todos (title, description, status, priority, due_date)
     VALUES ($1, $2, COALESCE($3,'pending'), $4, $5)
     RETURNING *`,
    [input.title, input.description ?? null, input.status ?? null, input.priority, input.due_date ?? null]
  );
  return rows[0];
}
