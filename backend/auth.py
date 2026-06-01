"""
auth.py — User authentication with bcrypt password hashing
"""

import sqlite3
import os
import hashlib
import secrets
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'market_data.db')


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# ── Schema ────────────────────────────────────────────────────────────

def init_auth_table():
    """Create users table if it doesn't exist."""
    conn = get_connection()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            email         TEXT    NOT NULL UNIQUE,
            password_hash TEXT    NOT NULL,
            full_name     TEXT    NOT NULL,
            created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
            last_login    TEXT
        )
    """)
    conn.commit()
    conn.close()
    print("[AUTH] Users table ready.")


# ── Password hashing (simple SHA-256 + salt for demo; use bcrypt in production) ──

def hash_password(password: str) -> str:
    """Hash password with SHA-256 + random salt."""
    salt = secrets.token_hex(16)
    pwd_hash = hashlib.sha256((password + salt).encode()).hexdigest()
    return f"{salt}${pwd_hash}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify password against stored hash."""
    try:
        salt, pwd_hash = stored_hash.split('$')
        return hashlib.sha256((password + salt).encode()).hexdigest() == pwd_hash
    except:
        return False


# ── User operations ───────────────────────────────────────────────────

def create_user(email: str, password: str, full_name: str) -> dict:
    conn = get_connection()
    try:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            return {'success': False, 'error': 'Email already registered'}

        pwd_hash = hash_password(password)
        cursor = conn.execute(
            "INSERT INTO users (email, password_hash, full_name) VALUES (?, ?, ?)",
            (email, pwd_hash, full_name)
        )
        conn.commit()
        # Fetch created_at for the new user
        row = conn.execute("SELECT created_at FROM users WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return {
            'success': True,
            'user_id': cursor.lastrowid,
            'email': email,
            'full_name': full_name,
            'created_at': row['created_at'] if row else ''
        }
    except Exception as e:
        return {'success': False, 'error': str(e)}
    finally:
        conn.close()


def authenticate_user(email: str, password: str) -> dict:
    """
    Authenticate user. Returns {'success': True, 'user': {...}} or {'success': False, 'error': ...}
    """
    conn = get_connection()
    try:
        user = conn.execute(
            "SELECT id, email, password_hash, full_name, created_at FROM users WHERE email = ?",
            (email,)
        ).fetchone()

        if not user:
            return {'success': False, 'error': 'Invalid email or password'}

        if not verify_password(password, user['password_hash']):
            return {'success': False, 'error': 'Invalid email or password'}

        conn.execute("UPDATE users SET last_login = datetime('now') WHERE id = ?", (user['id'],))
        conn.commit()

        return {
            'success': True,
            'user': {
                'id':         user['id'],
                'email':      user['email'],
                'full_name':  user['full_name'],
                'created_at': user['created_at'],
            }
        }
    except Exception as e:
        return {'success': False, 'error': str(e)}
    finally:
        conn.close()


def get_user_by_id(user_id: int) -> dict:
    """Get user by ID."""
    conn = get_connection()
    try:
        user = conn.execute(
            "SELECT id, email, full_name, created_at, last_login FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()
        return dict(user) if user else None
    finally:
        conn.close()
