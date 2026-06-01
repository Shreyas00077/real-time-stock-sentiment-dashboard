// ── Backend API base URL ──────────────────────────────────────────────
const BASE_URL = '';
let USD_INR = 83.50;
let goldSpotUSD = 2345.67;
let goldPriceCache = { price: null, ts: 0 };
const METALPRICEAPI_KEY = '';

const stockData = {
    GLD:  { price: 218.45, change: 2.34,  sentiment: 78, volume: 8.2  },
    GOLD: { price: 19.87,  change: 1.45,  sentiment: 72, volume: 12.4 },
    NEM:  { price: 45.23,  change: -0.87, sentiment: 52, volume: 9.1  },
    AEM:  { price: 78.56,  change: 3.12,  sentiment: 81, volume: 3.8  }
};

const sparkHistory = {
    GLD:  Array.from({ length: 20 }, () => 218.45 + (Math.random() - 0.5) * 2),
    GOLD: Array.from({ length: 20 }, () => 19.87 + (Math.random() - 0.5) * 0.5),
    NEM:  Array.from({ length: 20 }, () => 45.23 + (Math.random() - 0.5) * 1),
    AEM:  Array.from({ length: 20 }, () => 78.56 + (Math.random() - 0.5) * 1.5),
};

const macroData = {
    silver: 29.14,
    dxy: 104.32,
    vix: 16.4,
    treasury10y: 4.28,
    btc: 67420,
    oil: 82.30,
    spotChange: 0.45
};

let fgScore = 72;
const sparkCharts = {};

function initSparklines() {
    Object.keys(sparkHistory).forEach(sym => {
        const canvas = document.getElementById(`spark-${sym}`);
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const data = sparkHistory[sym];
        const isUp = data[data.length - 1] >= data[0];
        const color = isUp ? '#00ff88' : '#ff4757';

        const grad = ctx.createLinearGradient(0, 0, 0, 40);
        grad.addColorStop(0, isUp ? 'rgba(0,255,136,0.3)' : 'rgba(255,71,87,0.3)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        sparkCharts[sym] = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.map((_, i) => i),
                datasets: [{
                    data,
                    borderColor: color,
                    backgroundColor: grad,
                    borderWidth: 1.5,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 0 },
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                scales: { x: { display: false }, y: { display: false } }
            }
        });
    });
}

function updateSparkline(sym) {
    const chart = sparkCharts[sym];
    if (!chart) return;

    const data = sparkHistory[sym];
    const isUp = data[data.length - 1] >= data[0];
    const color = isUp ? '#00ff88' : '#ff4757';

    const ctx = chart.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, 40);
    grad.addColorStop(0, isUp ? 'rgba(0,255,136,0.3)' : 'rgba(255,71,87,0.3)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    chart.data.datasets[0].data = [...data];
    chart.data.datasets[0].borderColor = color;
    chart.data.datasets[0].backgroundColor = grad;
    chart.update('none');
}

function updateFearGreed(score) {
    fgScore = Math.max(0, Math.min(100, score));
    document.getElementById('fg-score').textContent = Math.round(fgScore);

    const angle = (fgScore / 100) * 180 - 90;
    document.getElementById('fg-needle').setAttribute('transform', `rotate(${angle}, 100, 100)`);

    let label, badgeText, badgeColor;

    if (fgScore < 25) {
        label = 'Extreme Fear'; badgeText = 'FEAR'; badgeColor = '#ff4757';
    } else if (fgScore < 45) {
        label = 'Fear'; badgeText = 'FEAR'; badgeColor = '#ff9f43';
    } else if (fgScore < 55) {
        label = 'Neutral'; badgeText = 'NEUTRAL'; badgeColor = '#ffd700';
    } else if (fgScore < 75) {
        label = 'Greed'; badgeText = 'GREED'; badgeColor = '#00ff88';
    } else {
        label = 'Extreme Greed'; badgeText = 'GREED'; badgeColor = '#00ff88';
    }

    document.getElementById('fg-label').textContent = label;

    const badge = document.getElementById('fg-badge');
    badge.textContent = badgeText;
    badge.style.color = badgeColor;
    badge.style.borderColor = badgeColor + '55';
    badge.style.background = badgeColor + '18';
}

function tickFearGreed() {
    fgScore += (Math.random() - 0.5) * 3;
    fgScore = Math.max(10, Math.min(95, fgScore));
    updateFearGreed(fgScore);

    const set = (id, val) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = (val >= 0 ? '+' : '') + val;
        el.className = 'fg-comp-val ' + (val >= 0 ? 'positive' : 'negative');
    };

    set('fg-momentum', Math.round(fgScore * 0.9 + (Math.random() - 0.5) * 10));
    set('fg-volatility', Math.round(-fgScore * 0.15 + (Math.random() - 0.5) * 5));
    set('fg-volume', Math.round(fgScore * 0.6 + (Math.random() - 0.5) * 8));
    set('fg-trend', Math.round(fgScore * 1.1 + (Math.random() - 0.5) * 6));
}

function updateMarketHours() {
    const now = new Date();
    document.getElementById('mh-clock').textContent = now.toUTCString().slice(17, 25) + ' UTC';

    const utcMins = now.getUTCHours() * 60 + now.getUTCMinutes();
    const day = now.getUTCDay();
    const isWeekday = day >= 1 && day <= 5;

    const markets = [
        { id: 'nyse', open: 14 * 60 + 30, close: 21 * 60 },
        { id: 'lse', open: 8 * 60, close: 16 * 60 + 30 },
        { id: 'nse', open: 3 * 60 + 45, close: 10 * 60 },
        { id: 'comex', open: 0, close: 24 * 60 },
    ];

    markets.forEach(m => {
        const isOpen = isWeekday && utcMins >= m.open && utcMins < m.close;
        const dot = document.getElementById(`mh-${m.id}-dot`);
        const status = document.getElementById(`mh-${m.id}-status`);

        if (!dot || !status) return;

        if (m.id === 'comex') {
            dot.style.background = '#00ff88';
            status.textContent = '24H';
            status.style.color = '#00ff88';
        } else if (isOpen) {
            dot.style.background = '#00ff88';
            dot.style.boxShadow = '0 0 6px #00ff88';
            status.textContent = 'OPEN';
            status.style.color = '#00ff88';
        } else {
            dot.style.background = '#ff4757';
            dot.style.boxShadow = 'none';
            status.textContent = 'CLOSED';
            status.style.color = '#ff4757';
        }
    });
}

function updateTicker() {
    const pairs = [
        ['GLD', stockData.GLD.price, stockData.GLD.change],
        ['GOLD', stockData.GOLD.price, stockData.GOLD.change],
        ['NEM', stockData.NEM.price, stockData.NEM.change],
        ['AEM', stockData.AEM.price, stockData.AEM.change],
        ['SPOT', goldSpotUSD, macroData.spotChange],
        ['BTC', macroData.btc, null],
        ['OIL', macroData.oil, null],
    ];

    pairs.forEach(([sym, price, chg]) => {
        ['', '2'].forEach(suffix => {
            const valEl = document.getElementById(`tk-${sym}${suffix}`);
            const chgEl = document.getElementById(`tk-${sym}${suffix}-c`);

            if (valEl) {
                valEl.textContent = (sym === 'BTC' || sym === 'SPOT')
                    ? '$' + Math.round(price).toLocaleString()
                    : '$' + price.toFixed(2);
            }

            if (chgEl && chg !== null) {
                chgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%';
                chgEl.className = 'ticker-chg ' + (chg >= 0 ? 'positive' : 'negative');
            }
        });
    });

    ['', '2'].forEach(s => {
        const el = document.getElementById(`tk-FX${s}`);
        if (el) el.textContent = '₹' + USD_INR.toFixed(2);
    });
}

function updateQuickStats() {
    macroData.silver += (Math.random() - 0.5) * 0.05;
    macroData.dxy += (Math.random() - 0.5) * 0.08;
    macroData.vix += (Math.random() - 0.5) * 0.3;
    macroData.treasury10y += (Math.random() - 0.5) * 0.01;
    macroData.btc += (Math.random() - 0.5) * 200;
    macroData.oil += (Math.random() - 0.5) * 0.2;
    macroData.spotChange += (Math.random() - 0.5) * 0.05;

    const set = (id, val, prefix = '', suffix = '', decimals = 2) => {
        const el = document.getElementById(id);
        if (el) el.textContent = prefix + val.toFixed(decimals) + suffix;
    };

    set('qs-silver', macroData.silver, '$');
    set('qs-dxy', macroData.dxy);
    set('qs-vix', macroData.vix, '', '', 1);
    set('qs-10y', macroData.treasury10y, '', '%');
    set('qs-gsr', goldSpotUSD / macroData.silver, '', '', 1);
}

async function saveStockSnapshot(symbol, price_usd, change_pct, sentiment, volume_m) {
    try {
        await fetch(`${BASE_URL}/api/stocks/snapshot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol, price_usd, change_pct, sentiment, volume_m })
        });
    } catch (e) {}
}

async function saveGoldPrice(price_usd, price_inr) {
    try {
        await fetch(`${BASE_URL}/api/gold`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ price_usd, price_inr })
        });
    } catch (e) {}
}

async function saveFxRate(usd_inr) {
    try {
        await fetch(`${BASE_URL}/api/fx`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usd_inr })
        });
    } catch (e) {}
}

async function loadNewsFromDB() {
    try {
        const res = await fetch(`${BASE_URL}/api/news?limit=5`);
        const rows = await res.json();

        if (!rows.length) return;

        const feed = document.getElementById('db-news-feed');
        if (!feed) return;

        feed.innerHTML = rows.map(row => {
            const cls = row.sentiment_label === 'positive' ? 'sentiment-positive'
                : row.sentiment_label === 'negative' ? 'sentiment-negative'
                : 'sentiment-neutral';

            return `<div class="news-item">
                <div class="news-title">${row.title}</div>
                <div class="news-meta">
                    <span>${row.source} • ${new Date(row.created_at).toLocaleTimeString()}</span>
                    <span class="news-sentiment ${cls}">
                        ${row.sentiment_label.charAt(0).toUpperCase() + row.sentiment_label.slice(1)}
                        ${row.sentiment_score}%
                    </span>
                </div>
            </div>`;
        }).join('');
    } catch (e) {}
}

async function loadAvgSentiment() {
    try {
        const res = await fetch(`${BASE_URL}/api/sentiment/avg`);
        const data = await res.json();

        if (data.avg_score == null) return;

        const score = Math.round(data.avg_score);
        const rotation = (score / 100) * 360 - 180;

        document.querySelector('.gauge-pointer').style.setProperty('--gauge-rotation', `${rotation}deg`);
        document.querySelector('.gauge-center').textContent = score;

        updateFearGreed(score);
    } catch (e) {}
}

async function fetchLiveNews() {
    try {
        const res = await fetch('/api/live-news');
        const data = await res.json();

        if (!data.success) {
            console.warn('Live news error:', data.error);
            return;
        }

        await loadNewsFromDB();
        await loadAvgSentiment();

        console.log(`Live news updated: ${data.count} articles analysed`);
    } catch (e) {
        console.warn('Live news fetch failed:', e);
    }
}

async function fetchRedditSentiment() {
    try {
        const res = await fetch('/api/reddit-sentiment');
        const data = await res.json();

        if (!data.success) {
            console.warn('Reddit sentiment error:', data.error);
            return;
        }

        await loadNewsFromDB();
        await loadAvgSentiment();

        console.log(`Reddit sentiment updated: ${data.count} posts analysed`);
    } catch (e) {
        console.warn('Reddit sentiment fetch failed:', e);
    }
}

async function fetchLiveStocks() {
    try {
        const res = await fetch('/api/live-stocks');
        const data = await res.json();

        if (!data.success) {
            console.warn('Live stock error:', data.error);
            return;
        }

        Object.keys(data.stocks).forEach(symbol => {
            const live = data.stocks[symbol];

            if (!stockData[symbol]) return;

            stockData[symbol].price = live.price;
            stockData[symbol].change = live.change_pct;
            stockData[symbol].volume = live.volume_m;

            sparkHistory[symbol].push(live.price);
            if (sparkHistory[symbol].length > 20) sparkHistory[symbol].shift();

            updateSparkline(symbol);

            saveStockSnapshot(
                symbol,
                stockData[symbol].price,
                stockData[symbol].change,
                stockData[symbol].sentiment,
                stockData[symbol].volume
            );
        });

        renderStockCards();
        updateTicker();

        console.log('Live stock prices updated:', data.stocks);

    } catch (e) {
        console.warn('Live stock fetch failed:', e);
    }
}

function renderStockCards() {
    Object.keys(stockData).forEach(symbol => {
        const data = stockData[symbol];
        const card = document.querySelector(`[data-symbol="${symbol}"]`);

        if (!card) return;

        card.querySelector('.price-value').textContent = `$${data.price.toFixed(2)}`;

        const inrEl = card.querySelector('.inr-price');
        if (inrEl) inrEl.textContent = formatINR(data.price);

        const changeEl = card.querySelector('.price-change');
        changeEl.textContent = `${data.change >= 0 ? '+' : ''}${data.change.toFixed(2)}%`;
        changeEl.className = `price-change ${data.change >= 0 ? 'positive' : 'negative'}`;

        const sentimentEl = card.querySelector(
            '.metric-value.sentiment-positive,.metric-value.sentiment-negative,.metric-value.sentiment-neutral'
        );

        if (sentimentEl) {
            sentimentEl.textContent = `${Math.round(data.sentiment)}%`;
            sentimentEl.className =
                `metric-value ${
                    data.sentiment >= 65 ? 'sentiment-positive'
                    : data.sentiment <= 45 ? 'sentiment-negative'
                    : 'sentiment-neutral'
                }`;
        }

        const volumeEl = card.querySelector('.stock-metrics .metric:nth-child(2) .metric-value');
        if (volumeEl) volumeEl.textContent = `${data.volume.toFixed(1)}M`;
    });
}

function formatINR(usd) {
    const inr = usd * USD_INR;

    if (inr >= 1e7) return '₹' + (inr / 1e7).toFixed(2) + ' Cr';
    if (inr >= 1e5) return '₹' + (inr / 1e5).toFixed(2) + ' L';

    return '₹' + inr.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

async function fetchGoldPrice() {
    try {
        const res = await fetch('/api/live-gold');
        const data = await res.json();

        if (data.success && data.price_usd) {
            macroData.spotChange = data.change_pct || macroData.spotChange;
            return data.price_usd;
        }
    } catch (e) {
        console.warn('Live gold fetch failed:', e);
    }

    goldSpotUSD += (Math.random() - 0.5) * 8;
    return +goldSpotUSD.toFixed(2);
}

async function fetchRate() {
    try {
        const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD', {
            signal: AbortSignal.timeout(6000)
        });

        const data = await res.json();
        USD_INR = data.rates.INR;

        document.getElementById('liveRate').textContent = '₹' + USD_INR.toFixed(2);

        syncConverter();
        saveFxRate(USD_INR);
    } catch (_) {}
}

function syncConverter() {
    const usdVal = parseFloat(document.getElementById('usdInput').value) || 0;
    const inr = usdVal * USD_INR;

    document.getElementById('inrInput').value = inr.toFixed(2);
    document.getElementById('converterResult').textContent =
        '₹' + inr.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function syncFromINR() {
    const inrVal = parseFloat(document.getElementById('inrInput').value) || 0;
    const usd = inrVal / USD_INR;

    document.getElementById('usdInput').value = usd.toFixed(2);
    document.getElementById('converterResult').textContent =
        '₹' + inrVal.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

document.getElementById('usdInput').addEventListener('input', syncConverter);
document.getElementById('inrInput').addEventListener('input', syncFromINR);

function updateTime() {
    document.getElementById('lastUpdate').textContent =
        'Updated: ' + new Date().toLocaleTimeString('en-US');
}

function updateStockData() {
    Object.keys(stockData).forEach(symbol => {
        const data = stockData[symbol];

        data.sentiment += (Math.random() - 0.5) * 2;
        data.sentiment = Math.max(30, Math.min(95, data.sentiment));
    });

    renderStockCards();

    const avgSentiment = Object.values(stockData).reduce((s, d) => s + d.sentiment, 0) / 4;
    const rotation = (avgSentiment / 100) * 360 - 180;

    document.querySelector('.gauge-pointer').style.setProperty('--gauge-rotation', `${rotation}deg`);
    document.querySelector('.gauge-center').textContent = Math.round(avgSentiment);

    const sentEl = document.getElementById('overallSentiment');

    if (sentEl) {
        if (avgSentiment >= 65) {
            sentEl.textContent = 'BULLISH';
            sentEl.className = 'overview-value sentiment-positive';
        } else if (avgSentiment <= 45) {
            sentEl.textContent = 'BEARISH';
            sentEl.className = 'overview-value sentiment-negative';
        } else {
            sentEl.textContent = 'NEUTRAL';
            sentEl.className = 'overview-value sentiment-neutral';
        }
    }

    fetchGoldPrice().then(price => {
        goldSpotUSD = price;
        document.getElementById('goldSpot').textContent = `$${price.toFixed(2)}`;
        document.getElementById('goldSpotInr').textContent = formatINR(price);
        saveGoldPrice(price, price * USD_INR);
    });

    document.getElementById('newsVolume').textContent = Math.floor(247 + Math.random() * 10);
    document.getElementById('socialMentions').textContent =
        `${(15.2 + Math.random() * 0.5).toFixed(1)}K`;

    macroData.btc += (Math.random() - 0.5) * 150;
    macroData.oil += (Math.random() - 0.5) * 0.15;

    updateTicker();
    updateQuickStats();
    tickFearGreed();
}

// ── Bootstrap ─────────────────────────────────────────────────────────
initSparklines();
updateFearGreed(72);
updateMarketHours();
updateTime();

fetchRate();
fetchLiveStocks();

fetchGoldPrice().then(price => {
    goldSpotUSD = price;
    document.getElementById('goldSpot').textContent = `$${price.toFixed(2)}`;
    document.getElementById('goldSpotInr').textContent = formatINR(price);
    saveGoldPrice(price, price * USD_INR);
    updateTicker();
});

fetchLiveNews();
fetchRedditSentiment();
loadNewsFromDB();
loadAvgSentiment();

setInterval(fetchRate, 60000);
setInterval(fetchLiveStocks, 60000);
setInterval(updateTime, 1000);
setInterval(updateMarketHours, 1000);
setInterval(updateStockData, 3000);
setInterval(fetchLiveNews, 10 * 60 * 1000);
setInterval(fetchRedditSentiment, 15 * 60 * 1000);
setInterval(loadNewsFromDB, 15000);
setInterval(loadAvgSentiment, 15000);

document.querySelectorAll('.stock-card').forEach(card => {
    card.addEventListener('click', function () {
        window.location.href = 'chart.html';
    });
});