"""
server.py — Flask backend
"""

import os
import sys
import webbrowser
import requests
from datetime import timedelta
from flask import Flask, request, jsonify, send_from_directory, session
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import database as db
import nlp
import auth as auth_module

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'gold-market-secret-key-change-in-production')
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=7)
CORS(app, supports_credentials=True)

db.init_db()
auth_module.init_auth_table()
nlp.seed_if_empty()


@app.route('/api/auth/signup', methods=['POST'])
def signup():
    data = request.get_json(force=True)
    email = data.get('email', '').strip().lower()
    password = data.get('password', '').strip()
    full_name = data.get('full_name', '').strip()

    if not email or not password or not full_name:
        return jsonify({'success': False, 'error': 'All fields are required'}), 400

    if len(password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

    result = auth_module.create_user(email, password, full_name)

    if result['success']:
        session.permanent = True
        session['user_id'] = result['user_id']
        session['user_email'] = result['email']
        session['user_name'] = result['full_name']

        return jsonify({
            'success': True,
            'user': {
                'email': result['email'],
                'full_name': result['full_name'],
                'created_at': result.get('created_at', '')
            }
        }), 201

    return jsonify(result), 409


@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(force=True)
    email = data.get('email', '').strip().lower()
    password = data.get('password', '').strip()

    if not email or not password:
        return jsonify({'success': False, 'error': 'Email and password are required'}), 400

    result = auth_module.authenticate_user(email, password)

    if result['success']:
        session.permanent = True
        session['user_id'] = result['user']['id']
        session['user_email'] = result['user']['email']
        session['user_name'] = result['user']['full_name']

        return jsonify({'success': True, 'user': result['user']})

    return jsonify(result), 401


@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True})


@app.route('/api/auth/me', methods=['GET'])
def me():
    if 'user_id' not in session:
        return jsonify({'logged_in': False}), 200

    user = auth_module.get_user_by_id(session['user_id'])

    if not user:
        session.clear()
        return jsonify({'logged_in': False}), 200

    return jsonify({'logged_in': True, 'user': user})


@app.route('/api/analyse', methods=['POST'])
def analyse_text():
    data = request.get_json(force=True)
    source = data.get('source', 'Unknown').strip()
    title = data.get('title', '').strip()

    if not title:
        return jsonify({'error': 'title is required'}), 400

    result = nlp.analyse_and_store(source, title)
    return jsonify(result), 201


@app.route('/api/analyse/compare', methods=['POST'])
def analyse_compare():
    data = request.get_json(force=True)
    text = data.get('text', '').strip()

    if not text:
        return jsonify({'error': 'text is required'}), 400

    result = nlp.analyse_all(text)
    return jsonify(result)


@app.route('/api/live-news', methods=['GET'])
def live_news():
    api_key = os.environ.get('NEWS_API_KEY')

    if not api_key:
        return jsonify({
            'success': False,
            'error': 'NEWS_API_KEY not found. Please add your NewsAPI key.'
        }), 500

    query = request.args.get(
        'q',
        'gold OR "gold price" OR "gold market" OR "gold futures" OR "gold miners"'
    )

    url = 'https://newsapi.org/v2/everything'

    params = {
        'q': query,
        'language': 'en',
        'sortBy': 'publishedAt',
        'pageSize': 10,
        'apiKey': api_key
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        data = response.json()

        if response.status_code != 200:
            return jsonify({
                'success': False,
                'error': data.get('message', 'News API request failed')
            }), response.status_code

        saved_articles = []

        for article in data.get('articles', []):
            title = article.get('title')
            source = article.get('source', {}).get('name', 'Live News')

            if not title:
                continue

            result = nlp.analyse_and_store(source, title)
            saved_articles.append(result)

        return jsonify({
            'success': True,
            'count': len(saved_articles),
            'articles': saved_articles
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/reddit-sentiment', methods=['GET'])
def reddit_sentiment():
    subreddits = ['Gold', 'investing', 'stocks', 'wallstreetbets']
    saved_posts = []

    headers = {
        'User-Agent': 'windows:gold-market-sentiment-dashboard:v1.0'
    }

    keywords = [
        'gold', 'xau', 'gld', 'inflation', 'fed',
        'dollar', 'market', 'stock', 'stocks',
        'rate', 'rates', 'recession', 'commodity'
    ]

    try:
        for subreddit in subreddits:
            url = f'https://www.reddit.com/r/{subreddit}/new.json?limit=10'
            response = requests.get(url, headers=headers, timeout=10)

            if response.status_code != 200:
                continue

            data = response.json()
            posts = data.get('data', {}).get('children', [])

            for post in posts:
                post_data = post.get('data', {})
                title = post_data.get('title', '').strip()

                if not title:
                    continue

                title_lower = title.lower()

                if not any(word in title_lower for word in keywords):
                    continue

                result = nlp.analyse_and_store(f'Reddit r/{subreddit}', title)
                saved_posts.append(result)

        return jsonify({
            'success': True,
            'count': len(saved_posts),
            'posts': saved_posts
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/live-stocks', methods=['GET'])
def live_stocks():
    symbols = ['GLD', 'GOLD', 'NEM', 'AEM']
    results = {}

    headers = {
        'User-Agent': 'Mozilla/5.0'
    }

    try:
        for symbol in symbols:
            url = f'https://query1.finance.yahoo.com/v8/finance/chart/{symbol}'

            params = {
                'interval': '1m',
                'range': '1d'
            }

            response = requests.get(url, params=params, headers=headers, timeout=10)
            data = response.json()

            result = data.get('chart', {}).get('result', [None])[0]

            if not result:
                continue

            meta = result.get('meta', {})

            price = meta.get('regularMarketPrice')
            prev_close = meta.get('previousClose') or meta.get('chartPreviousClose')
            volume = meta.get('regularMarketVolume') or 0

            if not price:
                continue

            change_pct = 0

            if prev_close:
                change_pct = ((price - prev_close) / prev_close) * 100

            results[symbol] = {
                'symbol': symbol,
                'price': round(float(price), 2),
                'change_pct': round(float(change_pct), 2),
                'volume_m': round(float(volume) / 1000000, 2),
                'currency': meta.get('currency', 'USD'),
                'market_state': meta.get('marketState', 'UNKNOWN')
            }

        return jsonify({
            'success': True,
            'stocks': results
        })

    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/live-gold', methods=['GET'])
def live_gold():
    headers = {
        'User-Agent': 'Mozilla/5.0'
    }

    try:
        url = 'https://query1.finance.yahoo.com/v8/finance/chart/GC=F'

        params = {
            'interval': '1m',
            'range': '1d'
        }

        response = requests.get(url, params=params, headers=headers, timeout=10)
        data = response.json()

        result = data.get('chart', {}).get('result', [None])[0]

        if not result:
            return jsonify({
                'success': False,
                'error': 'No gold data received'
            }), 500

        meta = result.get('meta', {})

        price = meta.get('regularMarketPrice')
        prev_close = (
            meta.get('previousClose')
            or meta.get('chartPreviousClose')
            or price
        )

        if not price:
            return jsonify({
                'success': False,
                'error': 'Gold price unavailable'
            }), 500

        change_pct = 0

        if prev_close:
            change_pct = ((price - prev_close) / prev_close) * 100

        return jsonify({
            'success': True,
            'symbol': 'GC=F',
            'price_usd': round(float(price), 2),
            'change_pct': round(float(change_pct), 2),
            'currency': meta.get('currency', 'USD'),
            'market_state': meta.get('marketState', 'UNKNOWN')
        })

    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/news', methods=['GET'])
def get_news():
    limit = int(request.args.get('limit', 20))
    rows = db.get_recent_news(limit=limit)
    return jsonify(rows)


@app.route('/api/sentiment/avg', methods=['GET'])
def avg_sentiment():
    hours = int(request.args.get('hours', 24))
    result = db.get_avg_sentiment(hours=hours)
    return jsonify(result)


@app.route('/api/stocks/snapshot', methods=['POST'])
def save_stock_snapshot():
    data = request.get_json(force=True)
    required = ['symbol', 'price_usd', 'change_pct', 'sentiment', 'volume_m']

    if not all(k in data for k in required):
        return jsonify({'error': f'Required fields: {required}'}), 400

    db.insert_stock(
        symbol=data['symbol'],
        price_usd=float(data['price_usd']),
        change_pct=float(data['change_pct']),
        sentiment=float(data['sentiment']),
        volume_m=float(data['volume_m']),
    )

    return jsonify({'status': 'saved', 'symbol': data['symbol']}), 201


@app.route('/api/stocks/history/<symbol>', methods=['GET'])
def stock_history(symbol):
    limit = int(request.args.get('limit', 50))
    rows = db.get_stock_history(symbol.upper(), limit=limit)
    return jsonify(rows)


@app.route('/api/stocks/latest', methods=['GET'])
def latest_stocks():
    rows = db.get_latest_stocks()
    return jsonify(rows)


@app.route('/api/gold', methods=['POST'])
def save_gold():
    data = request.get_json(force=True)

    if 'price_usd' not in data or 'price_inr' not in data:
        return jsonify({'error': 'price_usd and price_inr required'}), 400

    db.insert_gold_price(float(data['price_usd']), float(data['price_inr']))
    return jsonify({'status': 'saved'}), 201


@app.route('/api/gold/history', methods=['GET'])
def gold_history():
    limit = int(request.args.get('limit', 50))
    rows = db.get_gold_history(limit=limit)
    return jsonify(rows)


@app.route('/api/fx', methods=['POST'])
def save_fx():
    data = request.get_json(force=True)

    if 'usd_inr' not in data:
        return jsonify({'error': 'usd_inr required'}), 400

    db.insert_fx_rate(float(data['usd_inr']))
    return jsonify({'status': 'saved'}), 201


@app.route('/api/fx/latest', methods=['GET'])
def latest_fx():
    rate = db.get_latest_fx_rate()
    return jsonify({'usd_inr': rate})


@app.route('/')
@app.route('/index.html')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/chart.html')
def chart_page():
    return send_from_directory(FRONTEND_DIR, 'chart.html')


@app.route('/nlp.html')
def nlp_page():
    return send_from_directory(FRONTEND_DIR, 'nlp.html')


@app.route('/profile.html')
def profile_page():
    return send_from_directory(FRONTEND_DIR, 'profile.html')


@app.route('/alerts.html')
def alerts_page():
    return send_from_directory(FRONTEND_DIR, 'alerts.html')


@app.route('/styles.css')
def styles():
    return send_from_directory(FRONTEND_DIR, 'styles.css')


@app.route('/script.js')
def script():
    return send_from_directory(FRONTEND_DIR, 'script.js')


@app.route('/auth.js')
def auth_js():
    return send_from_directory(FRONTEND_DIR, 'auth.js')


if __name__ == '__main__':
    PORT = 3000

    print(f"✅ Server running at http://localhost:{PORT}")
    print(f"📊 Dashboard  →  http://localhost:{PORT}")
    print(f"🗄️  Database   →  market_data.db")
    print(f"🧠 NLP engine →  TextBlob + VADER + Pattern + Ensemble")
    print(f"📰 Live News  →  /api/live-news")
    print(f"👥 Reddit Sentiment → /api/reddit-sentiment")
    print(f"📈 Live Stocks → /api/live-stocks")
    print(f"🥇 Live Gold   → /api/live-gold")
    print(f"🔐 Auth       →  /api/auth/signup | /api/auth/login")
    print("   Press Ctrl+C to stop.\n")

    webbrowser.open(f"http://localhost:{PORT}")
    app.run(host='0.0.0.0', port=PORT, debug=False)