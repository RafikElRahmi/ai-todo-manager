import { z } from "zod";
import { pool } from "../db.js";

export const listTodosSchema = z.object({
  status: z.enum(["pending", "in_progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  due_from: z.string().date().optional().describe("Start of date range (YYYY-MM-DD)"),
  due_to: z.string().date().optional().describe("End of date range (YYYY-MM-DD)"),
});

export type ListTodosInput = z.infer<typeof listTodosSchema>;

export async function listTodos(input: ListTodosInput) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (input.status) {
    conditions.push(`status = $${i++}`);
    values.push(input.status);
  }
  if (input.priority) {
    conditions.push(`priority = $${i++}`);
    values.push(input.priority);
  }
  if (input.due_from) {
    conditions.push(`due_date >= $${i++}`);
    values.push(input.due_from);
  }
  if (input.due_to) {
    conditions.push(`due_date <= $${i++}`);
    values.push(input.due_to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT * FROM todos ${where} ORDER BY due_date ASC NULLS LAST, created_at DESC`,
    values
  );
  return rows;
}
