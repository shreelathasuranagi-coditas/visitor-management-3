import { useEffect, useState } from 'react'
import './App.css'

type Health = { status: string; database: string }

function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch((err: Error) => setError(err.message))
  }, [])

  return (
    <main>
      <h1>Visitor Management</h1>
      <p>Frontend: React + React Compiler + TypeScript</p>
      <p>Backend: FastAPI + SQLite</p>
      <h2>Backend status</h2>
      {error && <p>Backend unreachable: {error}</p>}
      {!error && !health && <p>Checking…</p>}
      {health && (
        <p>
          api: {health.status} / db: {health.database}
        </p>
      )}
    </main>
  )
}

export default App
