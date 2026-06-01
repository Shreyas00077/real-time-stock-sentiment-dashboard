"""
database.py — SQLite schema and all query helpers
Tables:
  - news_articles   : raw news/social text + NLP results
  - stock_prices    : periodic stock price snapshots
  - gold_prices     : gold spot price history
  - fx_rates        : USD/INR rate history
"""

import sqlite3
import os
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'market_data.db')


def get_connection():
    """Return a SQLite connection with row_factory for dict-like rows."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# ── Schema ────────────────────────────────────────────────────────────

def init_db():
    """Create all tables if they don't exist."""
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript("""
        CREATE TABLE IF NOT EXISTS news_articles (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            source          TEXT    NOT NULL,
            title           TEXT    NOT NULL,
            polarity        REAL    NOT NULL,   -- TextBlob polarity  -1.0 to +1.0
            subjectivity    REAL    NOT NULL,   -- TextBlob subjectivity 0.0 to 1.0
            sentiment_label TEXT    NOT NULL,   -- 'positive' | 'neutral' | 'negative'
            sentiment_score INTEGER NOT NULL,   -- 0-100 mapped score
            created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS stock_prices (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT    NOT NULL,
            price_usd   REAL    NOT NULL,
            change_pct  REAL    NOT NULL,
            sentiment   REAL    NOT NULL,
            volume_m    REAL    NOT NULL,
            recorded_at TEXT    NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS gold_prices (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            price_usd   REAL    NOT NULL,
            price_inr   REAL    NOT NULL,
            recorded_at TEXT    NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS fx_rates (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            usd_inr     REAL    NOT NULL,
            recorded_at TEXT    NOT NULL DEFAULT (datetime('now'))
        );
    """)

    conn.commit()
    conn.close()
    print("[DB] Tables ready.")


# ── News / NLP ────────────────────────────────────────────────────────

def insert_news(source, title, polarity, subjectivity, sentiment_label, sentiment_score):
    conn = get_connection()
    conn.execute(
        """INSERT INTO news_articles
           (source, title, polarity, subjectivity, sentiment_label, sentiment_score)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (source, title, polarity, subjectivity, sentiment_label, sentiment_score)
    )
    conn.commit()
    conn.close()


def get_recent_news(limit=20):
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM news_articles ORDER BY created_at DESC LIMIT ?", (limit,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_avg_sentiment(hours=24):
    """Average sentiment score over the last N hours."""
    conn = get_connection()
    row = conn.execute(
        """SELECT AVG(sentiment_score) as avg_score,
                  COUNT(*) as total
           FROM news_articles
           WHERE created_at >= datetime('now', ?)""",
        (f'-{hours} hours',)
    ).fetchone()
    conn.close()
    return dict(row) if row else {'avg_score': 65, 'total': 0}


# ── Stock Prices ──────────────────────────────────────────────────────

def insert_stock(symbol, price_usd, change_pct, sentiment, volume_m):
    conn = get_connection()
    conn.execute(
        """INSERT INTO stock_prices
           (symbol, price_usd, change_pct, sentiment, volume_m)
           VALUES (?, ?, ?, ?, ?)""",
        (symbol, price_usd, change_pct, sentiment, volume_m)
    )
    conn.commit()
    conn.close()


def get_stock_history(symbol, limit=50):
    conn = get_connection()
    rows = conn.execute(
        """SELECT * FROM stock_prices
           WHERE symbol = ?
           ORDER BY recorded_at DESC LIMIT ?""",
        (symbol, limit)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_latest_stocks():
    """Latest snapshot for each symbol."""
    conn = get_connection()
    rows = conn.execute(
        """SELECT s.*
           FROM stock_prices s
           INNER JOIN (
               SELECT symbol, MAX(recorded_at) as max_ts
               FROM stock_prices GROUP BY symbol
           ) latest ON s.symbol = latest.symbol AND s.recorded_at = latest.max_ts"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ── Gold Prices ───────────────────────────────────────────────────────

def insert_gold_price(price_usd, price_inr):
    conn = get_connection()
    conn.execute(
        "INSERT INTO gold_prices (price_usd, price_inr) VALUES (?, ?)",
        (price_usd, price_inr)
    )
    conn.commit()
    conn.close()


def get_gold_history(limit=50):
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM gold_prices ORDER BY recorded_at DESC LIMIT ?", (limit,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ── FX Rates ──────────────────────────────────────────────────────────

def insert_fx_rate(usd_inr):
    conn = get_connection()
    conn.execute(
        "INSERT INTO fx_rates (usd_inr) VALUES (?)", (usd_inr,)
    )
    conn.commit()
    conn.close()


def get_latest_fx_rate():
    conn = get_connection()
    row = conn.execute(
        "SELECT usd_inr FROM fx_rates ORDER BY recorded_at DESC LIMIT 1"
    ).fetchone()
    conn.close()
    return row['usd_inr'] if row else 83.50
