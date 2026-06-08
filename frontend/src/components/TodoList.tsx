import React, { useEffect, useState } from "react";
import { fetchTodos } from "../api";
import type { Todo, TodoStatus, TodoPriority } from "../types";

const STATUS_COLORS: Record<TodoStatus, string> = {
  pending: "#f59e0b",
  in_progress: "#3b82f6",
  done: "#10b981",
};

const PRIORITY_COLORS: Record<TodoPriority, string> = {
  low: "#6b7280",
  medium: "#f59e0b",
  high: "#ef4444",
};

interface Props {
  refreshKey: number;
}

export default function TodoList({ refreshKey }: Props) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    setLoading(true);
    fetchTodos(filters)
      .then(setTodos)
      .finally(() => setLoading(false));
  }, [refreshKey, filters]);

  return (
    <div className="todo-list">
      <div className="filters">
        <select
          value={filters.status ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, status: e.target.value || undefined! }))
          }
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>

        <select
          value={filters.priority ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, priority: e.target.value || undefined! }))
          }
        >
          <option value="">All priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>

        <input
          type="date"
          placeholder="Due from"
          value={filters.due_from ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, due_from: e.target.value || undefined! }))
          }
        />
        <input
          type="date"
          placeholder="Due to"
          value={filters.due_to ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, due_to: e.target.value || undefined! }))
          }
        />
      </div>

      {loading ? (
        <p className="loading">Loading...</p>
      ) : todos.length === 0 ? (
        <p className="empty">No todos found. Ask the AI to create some!</p>
      ) : (
        <ul>
          {todos.map((todo) => (
            <li key={todo.id} className="todo-item">
              <div className="todo-header">
                <span className="todo-title">{todo.title}</span>
                <div className="todo-badges">
                  <span
                    className="badge"
                    style={{ background: STATUS_COLORS[todo.status] }}
                  >
                    {todo.status.replace("_", " ")}
                  </span>
                  <span
                    className="badge"
                    style={{ background: PRIORITY_COLORS[todo.priority] }}
                  >
                    {todo.priority}
                  </span>
                </div>
              </div>
              {todo.description && (
                <p className="todo-description">{todo.description}</p>
              )}
              {todo.due_date && (
                <p className="todo-due">
                  Due: {new Date(todo.due_date).toLocaleDateString()}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
