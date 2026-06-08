import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/", async (req, res) => {
  const { status, priority, due_from, due_to } = req.query as Record<string, string>;
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (status) { conditions.push(`status = $${i++}`); values.push(status); }
  if (priority) { conditions.push(`priority = $${i++}`); values.push(priority); }
  if (due_from) { conditions.push(`due_date >= $${i++}`); values.push(due_from); }
  if (due_to) { conditions.push(`due_date <= $${i++}`); values.push(due_to); }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT * FROM todos ${where} ORDER BY due_date ASC NULLS LAST, created_at DESC`,
    values
  );
  res.json(rows);
});

router.get("/:id", async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM todos WHERE id = $1", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

router.post("/", async (req, res) => {
  const { title, description, status, priority = "medium", due_date } = req.body;
  if (!title) return res.status(400).json({ error: "title is required" });
  const { rows } = await pool.query(
    `INSERT INTO todos (title, description, status, priority, due_date) VALUES ($1,$2,COALESCE($3,'pending'),$4,$5) RETURNING *`,
    [title, description ?? null, status ?? null, priority, due_date ?? null]
  );
  res.status(201).json(rows[0]);
});

router.patch("/:id", async (req, res) => {
  const allowed = ["title", "description", "status", "priority", "due_date"];
  const fields = Object.entries(req.body).filter(([k]) => allowed.includes(k));
  if (!fields.length) return res.status(400).json({ error: "No valid fields to update" });

  const sets = fields.map(([k], idx) => `${k} = $${idx + 1}`);
  sets.push(`updated_at = NOW()`);
  const values = [...fields.map(([, v]) => v), req.params.id];

  const { rows } = await pool.query(
    `UPDATE todos SET ${sets.join(", ")} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

router.delete("/:id", async (req, res) => {
  const { rows } = await pool.query("DELETE FROM todos WHERE id = $1 RETURNING id", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.status(204).send();
});

export default router;
