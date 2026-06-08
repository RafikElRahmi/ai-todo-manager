import { z } from "zod";
import { pool } from "../db.js";

export const updateTodoSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(["pending", "in_progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  due_date: z.string().date().nullable().optional().describe("Due date (YYYY-MM-DD), or null to clear"),
});

export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;

export async function updateTodo(input: UpdateTodoInput) {
  const { id, ...fields } = input;

  if (Object.keys(fields).length === 0) {
    throw new Error("At least one field to update is required");
  }

  const sets: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  for (const [key, val] of Object.entries(fields)) {
    if (val !== undefined) {
      sets.push(`${key} = $${i++}`);
      values.push(val);
    }
  }

  sets.push(`updated_at = NOW()`);
  values.push(id);

  const { rows } = await pool.query(
    `UPDATE todos SET ${sets.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );

  if (rows.length === 0) throw new Error(`Todo with id ${id} not found`);
  return rows[0];
}
