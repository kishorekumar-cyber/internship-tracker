import { useEffect, useState } from "react";

const STATUSES = ["applied", "interview", "offer", "rejected"];
const EMPTY = {
  company: "",
  role: "",
  status: "applied",
  applied_on: "",
  notes: "",
};

async function api(path, method = "GET", body) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function App() {
  const [jobs, setJobs] = useState(null); // null means logged out
  const [user, setUser] = useState({ email: "", password: "" });
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [openId, setOpenId] = useState(null);

  const load = async () => setJobs(await api("/applications"));
  useEffect(() => {
    load().catch(() => setJobs(null));
  }, []);

  const run = async (action) => {
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
  };

  const auth = (path) =>
    run(async () => {
      if (path === "/register") await api("/register", "POST", user);
      await api("/login", "POST", user);
      setUser({ email: "", password: "" });
      await load();
    });

  const reset = () => {
    setForm(EMPTY);
    setEditId(null);
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      if (editId) await api(`/applications/${editId}`, "PUT", form);
      else await api("/applications", "POST", form);
      reset();
      await load();
    });
  };

  const remove = (id) =>
    run(async () => {
      await api(`/applications/${id}`, "DELETE");
      if (id === editId) reset();
      await load();
    });
  const showHistory = (id) =>
    run(async () => {
      if (openId === id) {
        setOpenId(null);
        return;
      }
      setHistory(await api(`/applications/${id}/history`));
      setOpenId(id);
    });

  const logout = () =>
    run(async () => {
      await api("/logout", "POST");
      reset();
      setJobs(null);
    });

  const field = (key, type = "text", placeholder = key) => (
    <input
      type={type}
      placeholder={placeholder}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );

  if (jobs === null)
    return (
      <main>
        <h1>Internship Tracker</h1>
        <input
          type="email"
          placeholder="Email"
          value={user.email}
          onChange={(e) => setUser({ ...user, email: e.target.value })}
        />
        <input
          type="password"
          placeholder="Password (8+ characters)"
          value={user.password}
          onChange={(e) => setUser({ ...user, password: e.target.value })}
        />
        <button onClick={() => auth("/login")}>Log in</button>
        <button onClick={() => auth("/register")}>Sign up</button>
        <p>{error}</p>
      </main>
    );

  return (
    <main>
      <h1>My Applications</h1>
      <button onClick={logout}>Log out</button>
      <form onSubmit={save}>
        {field("company")}
        {field("role")}
        {field("applied_on", "date")}
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {field("notes")}
        <button>{editId ? "Save" : "Add"}</button>
        {editId && (
          <button type="button" onClick={reset}>
            Cancel
          </button>
        )}
      </form>
      <p>{error}</p>
      <ul>
        {jobs.map((j) => (
          <li key={j.id}>
            {j.company} | {j.role} | {j.status} | {j.applied_on} {j.notes}
            <button
              onClick={() => {
                setForm(j);
                setEditId(j.id);
              }}
            >
              Edit
            </button>
            <button onClick={() => showHistory(j.id)}>History</button>
            <button onClick={() => remove(j.id)}>Delete</button>
            {openId === j.id && (
              <ul>
                {history.map((h, i) => (
                  <li key={i}>
                    {h.status} ({h.changed_at.slice(0, 10)})
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
