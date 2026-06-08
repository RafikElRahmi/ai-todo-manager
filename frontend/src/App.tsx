import React, { useState } from "react";
import Chat from "./components/Chat";
import TodoList from "./components/TodoList";

export default function App() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="app">
      <header>
        <h1>AI Todo Manager</h1>
      </header>
      <main className="layout">
        <section className="panel panel-todos">
          <h2>My Todos</h2>
          <TodoList refreshKey={refreshKey} />
        </section>
        <section className="panel panel-chat">
          <h2>AI Assistant</h2>
          <Chat onTodosChanged={() => setRefreshKey((k) => k + 1)} />
        </section>
      </main>
    </div>
  );
}
