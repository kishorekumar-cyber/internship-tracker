# Internship Application Tracker

REST API to track internship applications. Built with Flask and SQLite.

## Features

- Sign-up and login with hashed passwords
- Add, view, update and delete applications
- Each user can access only their own data

## Run (Windows PowerShell)

```
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
flask init-db
flask run
```

## Test

```
python -m pytest
```
**Live demo:** https://kishorekumar.pythonanywhere.com

Stack: Flask, SQLite, React (Vite)