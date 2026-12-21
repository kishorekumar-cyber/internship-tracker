from datetime import date
from functools import wraps
import os
import sqlite3
from flask import Flask, g, jsonify, request, session
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, static_folder="../frontend/dist", static_url_path="")
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-only-change-me")
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("PRODUCTION") == "1"
app.config["DATABASE"] = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tracker.db")
def db():
    if "db" not in g:
        g.db = sqlite3.connect(app.config["DATABASE"])
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db

@app.teardown_appcontext
def close_db(error):
    conn = g.pop("db", None)
    if conn:
        conn.close()

@app.cli.command("init-db")
def init_db():
    with open("schema.sql") as f:
        db().executescript(f.read())
    print("Database created")

def credentials():
    data = request.get_json(silent=True) or {}
    return str(data.get("email", "")).strip().lower(), str(data.get("password", ""))

@app.post("/register")
def register():
    email, password = credentials()
    if "@" not in email or len(password) < 8:
        return jsonify(error="Valid email and 8+ character password required"), 400
    try:
        with db():
            db().execute("INSERT INTO users (email, password_hash) VALUES (?, ?)",
                         (email, generate_password_hash(password)))
    except sqlite3.IntegrityError:
        return jsonify(error="Email already registered"), 409
    return jsonify(message="Registered"), 201

@app.post("/login")
def login():
    email, password = credentials()
    user = db().execute("SELECT id, password_hash FROM users WHERE email = ?", (email,)).fetchone()
    if not user or not check_password_hash(user[1], password):
        return jsonify(error="Wrong email or password"), 401
    session.clear()
    session["user_id"] = user[0]
    return jsonify(message="Logged in")

def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return jsonify(error="Login required"), 401
        return view(*args, **kwargs)
    return wrapper

def read_application():
    data = request.get_json(silent=True) or {}
    company = str(data.get("company", "")).strip()
    role = str(data.get("role", "")).strip()
    status = data.get("status", "applied")
    applied_on = str(data.get("applied_on", ""))
    try:
        date.fromisoformat(applied_on)
    except ValueError:
        return None
    if not company or not role or status not in ("applied", "interview", "offer", "rejected"):
        return None
    return company, role, status, applied_on, str(data.get("notes", ""))

@app.get("/applications")
@login_required
def list_applications():
    cur = db().execute("SELECT * FROM applications WHERE user_id = ?", (session["user_id"],))
    names = [c[0] for c in cur.description]
    return jsonify([dict(zip(names, row)) for row in cur])

@app.post("/applications")
@login_required
def add_application():
    values = read_application()
    if not values:
        return jsonify(error="Invalid input"), 400
    with db():
        cur = db().execute(
            "INSERT INTO applications (company, role, status, applied_on, notes, user_id) "
            "VALUES (?, ?, ?, ?, ?, ?)", (*values, session["user_id"]))
        db().execute("INSERT INTO status_history (application_id, status) VALUES (?, ?)",
                     (cur.lastrowid, values[2]))
    return jsonify(id=cur.lastrowid), 201

@app.put("/applications/<int:app_id>")
@login_required
def update_application(app_id):
    values = read_application()
    if not values:
        return jsonify(error="Invalid input"), 400
    row = db().execute("SELECT status FROM applications WHERE id=? AND user_id=?",
                       (app_id, session["user_id"])).fetchone()
    if not row:
        return jsonify(error="Not found"), 404
    with db():
        db().execute(
            "UPDATE applications SET company=?, role=?, status=?, applied_on=?, notes=? "
            "WHERE id=? AND user_id=?", (*values, app_id, session["user_id"]))
        if values[2] != row[0]:
            db().execute("INSERT INTO status_history (application_id, status) VALUES (?, ?)",
                         (app_id, values[2]))
    return jsonify(message="Updated")

@app.delete("/applications/<int:app_id>")
@login_required
def delete_application(app_id):
    with db():
        cur = db().execute("DELETE FROM applications WHERE id=? AND user_id=?",
                           (app_id, session["user_id"]))
    if cur.rowcount == 0:
        return jsonify(error="Not found"), 404
    return jsonify(message="Deleted")
@app.post("/logout")
def logout():
    session.clear()
    return jsonify(message="Logged out")

@app.get("/applications/<int:app_id>/history")
@login_required
def application_history(app_id):
    rows = db().execute(
        "SELECT h.status, h.changed_at FROM status_history h "
        "JOIN applications a ON a.id = h.application_id "
        "WHERE h.application_id = ? AND a.user_id = ? ORDER BY h.id",
        (app_id, session["user_id"])).fetchall()
    return jsonify([{"status": r[0], "changed_at": r[1]} for r in rows])
@app.get("/")
def index():
    return app.send_static_file("index.html")