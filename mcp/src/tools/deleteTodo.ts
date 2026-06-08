import { z } from "zod";
import { pool } from "../db.js";

export const deleteTodoSchema = z.object({
  id: z.number().int().positive(),
});

export type DeleteTodoInput = z.infer<typeof deleteTodoSchema>;

export async function deleteTodo(input: DeleteTodoInput) {
  const { rows } = await pool.query(
    `DELETE FROM todos WHERE id = $1 RETURNING id, title`,
    [input.id]
  );
  if (rows.length === 0) throw new Error(`Todo with id ${input.id} not found`);
  return { deleted: true, ...rows[0] };
}
