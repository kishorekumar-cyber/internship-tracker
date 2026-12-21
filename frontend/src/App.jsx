import { useEffect, useState } from 'react'

const STATUSES = ['applied', 'interview', 'offer', 'rejected']
const EMPTY = { company: '', role: '', status: 'applied', applied_on: '', notes: '' }

async function api(path, method = 'GET', body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export default function App() {
  const [jobs, setJobs] = useState(null) // null means logged out
  const [user, setUser] = useState({ email: '', password: '' })
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [history, setHistory] = useState([])
  const [openId, setOpenId] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')

  const load = async () => setJobs(await api('/applications'))
  useEffect(() => { load().catch(() => setJobs(null)) }, [])

  const run = async (action) => {
    setError('')
    try { await action() } catch (e) { setError(e.message) }
  }

  const auth = (path) => run(async () => {
    if (path === '/register') await api('/register', 'POST', user)
    await api('/login', 'POST', user)
    setUser({ email: '', password: '' })
    await load()
  })

  const reset = () => { setForm(EMPTY); setEditId(null) }

  const save = (e) => {
    e.preventDefault()
    run(async () => {
      if (editId) await api(`/applications/${editId}`, 'PUT', form)
      else await api('/applications', 'POST', form)
      reset()
      setOpenId(null)
      await load()
    })
  }

  const remove = (id) => run(async () => {
    await api(`/applications/${id}`, 'DELETE')
    if (id === editId) reset()
    await load()
  })

  const showHistory = (id) => run(async () => {
    if (openId === id) { setOpenId(null); return }
    setHistory(await api(`/applications/${id}/history`))
    setOpenId(id)
  })

  const logout = () => run(async () => {
    await api('/logout', 'POST')
    reset()
    setJobs(null)
  })

  // Login / sign-up screen
  if (jobs === null) return (
    <div className="card auth">
      <h1>Internship Tracker</h1>
      <p className="muted">Log in or create an account to track your applications.</p>
      <input type="email" placeholder="Email" value={user.email}
        onChange={(e) => setUser({ ...user, email: e.target.value })} />
      <input type="password" placeholder="Password (8+ characters)" value={user.password}
        onChange={(e) => setUser({ ...user, password: e.target.value })} />
      <div className="row">
        <button onClick={() => auth('/login')}>Log in</button>
        <button className="ghost" onClick={() => auth('/register')}>Sign up</button>
      </div>
      <p className="error">{error}</p>
    </div>
  )

  // Apply the search box and status filter (in the browser only)
  const shown = jobs.filter((j) =>
    (filter === 'all' || j.status === filter) &&
    `${j.company} ${j.role}`.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="wrap">
      <div className="top">
        <h1>My Applications</h1>
        <button className="ghost" onClick={logout}>Log out</button>
      </div>

      <form className="card" onSubmit={save}>
        <div className="row">
          <input placeholder="Company" value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })} />
          <input placeholder="Role" value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })} />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input type="date" value={form.applied_on}
            onChange={(e) => setForm({ ...form, applied_on: e.target.value })} />
          <select value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <input placeholder="Notes" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button>{editId ? 'Save changes' : 'Add application'}</button>
          {editId && <button type="button" className="ghost" onClick={reset}>Cancel</button>}
        </div>
        <p className="error">{error}</p>
      </form>

      <div className="row" style={{ marginTop: 16 }}>
        <input placeholder="Search company or role" value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">all statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {shown.length === 0 && (
        <p className="muted">
          {jobs.length === 0 ? 'No applications yet. Add your first one above.' : 'No matches.'}
        </p>
      )}

      {shown.map((j) => (
        <div className="card" key={j.id}>
          <div className="job">
            <div>
              <h3>{j.company} <span className={`badge ${j.status}`}>{j.status}</span></h3>
              <div>{j.role}</div>
              <div className="muted">Applied {j.applied_on}{j.notes && ` | ${j.notes}`}</div>
            </div>
            <div className="actions">
              <button className="ghost" onClick={() => { setForm(j); setEditId(j.id); window.scrollTo(0, 0) }}>Edit</button>
              <button className="ghost" onClick={() => showHistory(j.id)}>History</button>
              <button className="danger" onClick={() => remove(j.id)}>Delete</button>
            </div>
          </div>
          {openId === j.id && (
            <ul className="timeline">
              {history.map((h, i) => (
                <li key={i}>{h.status} <span className="muted">({h.changed_at.slice(0, 10)})</span></li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  )
}