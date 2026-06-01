"""
nlp.py — Multi-model NLP sentiment analysis engine

Models available:
  1. TextBlob       — general-purpose lexicon + rule-based
  2. VADER          — rule-based, tuned for social media & short financial text
  3. Pattern        — linguistic pattern matching (via TextBlob's PatternAnalyzer)
  4. Ensemble       — weighted average of all three (most reliable)

Each model returns:
  polarity        : float  -1.0 to +1.0
  subjectivity    : float   0.0 to 1.0  (where available)
  sentiment_label : str    'positive' | 'neutral' | 'negative'
  sentiment_score : int    0-100
  confidence      : float  0.0-1.0  (how confident the model is)
"""

from textblob import TextBlob
from textblob.sentiments import PatternAnalyzer
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
import database as db

# ── Initialise VADER once (expensive to reload) ───────────────────────
_vader = SentimentIntensityAnalyzer()

# ── Financial domain word boosts for VADER ────────────────────────────
# These words matter in gold/market context but VADER underweights them
_FINANCIAL_BOOSTS = {
    'surge': 2.0, 'surges': 2.0, 'soar': 2.0, 'soars': 2.0,
    'rally': 1.8, 'rallies': 1.8, 'bullish': 2.5, 'bearish': -2.5,
    'plunge': -2.0, 'plunges': -2.0, 'crash': -2.5, 'crashes': -2.5,
    'tumble': -1.8, 'tumbles': -1.8, 'slump': -1.5, 'slumps': -1.5,
    'record': 1.5, 'high': 0.8, 'low': -0.8, 'breakout': 2.0,
    'resistance': 0.5, 'support': 0.5, 'accumulation': 1.5,
    'inflation': -0.5, 'hedge': 1.2, 'safe-haven': 1.5,
    'rate cut': 1.5, 'rate hike': -1.5, 'dovish': 1.5, 'hawkish': -1.5,
}
_vader.lexicon.update(_FINANCIAL_BOOSTS)


# ── Helpers ───────────────────────────────────────────────────────────

def _polarity_to_score(polarity: float) -> int:
    """Map polarity -1..+1 → score 0..100."""
    return int((polarity + 1) / 2 * 100)

def _score_to_label(score: int) -> str:
    if score > 55:  return 'positive'
    if score < 45:  return 'negative'
    return 'neutral'

def _confidence(polarity: float) -> float:
    """Confidence = distance from 0, capped at 1.0."""
    return round(min(abs(polarity) * 1.5, 1.0), 3)


# ── Model 1: TextBlob ─────────────────────────────────────────────────

def analyse_textblob(text: str) -> dict:
    """
    TextBlob — general-purpose lexicon-based analysis.
    Good for: formal news headlines, longer sentences.
    Weakness: misses slang, emojis, financial jargon.
    """
    blob = TextBlob(text)
    polarity     = round(blob.sentiment.polarity, 4)
    subjectivity = round(blob.sentiment.subjectivity, 4)
    score        = _polarity_to_score(polarity)
    label        = _score_to_label(score)
    return {
        'model':        'TextBlob',
        'polarity':     polarity,
        'subjectivity': subjectivity,
        'score':        score,
        'label':        label,
        'confidence':   _confidence(polarity),
        'description':  'Lexicon-based, general purpose',
    }


# ── Model 2: VADER (with financial boosts) ────────────────────────────

def analyse_vader(text: str) -> dict:
    """
    VADER — Valence Aware Dictionary and sEntiment Reasoner.
    Good for: social media posts, short text, emojis, ALL CAPS, punctuation.
    Enhanced with financial domain vocabulary boosts.
    """
    scores   = _vader.polarity_scores(text)
    compound = round(scores['compound'], 4)   # -1 to +1
    score    = _polarity_to_score(compound)
    label    = _score_to_label(score)

    # VADER also gives pos/neg/neu ratios
    subjectivity = round(1.0 - scores['neu'], 4)  # proxy: non-neutral = subjective

    return {
        'model':        'VADER',
        'polarity':     compound,
        'subjectivity': subjectivity,
        'score':        score,
        'label':        label,
        'confidence':   _confidence(compound),
        'pos':          round(scores['pos'], 3),
        'neg':          round(scores['neg'], 3),
        'neu':          round(scores['neu'], 3),
        'description':  'Rule-based, social media & financial text',
    }


# ── Model 3: Pattern Analyzer ─────────────────────────────────────────

def analyse_pattern(text: str) -> dict:
    """
    Pattern Analyzer — linguistic pattern matching from the Pattern library.
    Good for: grammatical structure, adjective/adverb weighting.
    Weakness: slower, less accurate on very short text.
    """
    blob = TextBlob(text, analyzer=PatternAnalyzer())
    polarity     = round(blob.sentiment[0], 4)
    subjectivity = round(blob.sentiment[1], 4)
    score        = _polarity_to_score(polarity)
    label        = _score_to_label(score)
    return {
        'model':        'Pattern',
        'polarity':     polarity,
        'subjectivity': subjectivity,
        'score':        score,
        'label':        label,
        'confidence':   _confidence(polarity),
        'description':  'Linguistic pattern matching',
    }


# ── Model 4: Ensemble (weighted average) ─────────────────────────────

def analyse_ensemble(text: str) -> dict:
    """
    Ensemble — weighted combination of all three models.

    Weights (tuned for financial headlines):
      VADER    : 0.50  (best for short financial/social text)
      TextBlob : 0.30  (good for formal news)
      Pattern  : 0.20  (linguistic structure)

    Returns the most reliable overall sentiment.
    """
    tb  = analyse_textblob(text)
    vd  = analyse_vader(text)
    pt  = analyse_pattern(text)

    W_VADER, W_TB, W_PT = 0.50, 0.30, 0.20

    polarity = round(
        vd['polarity'] * W_VADER +
        tb['polarity'] * W_TB    +
        pt['polarity'] * W_PT,
        4
    )
    subjectivity = round(
        vd['subjectivity'] * W_VADER +
        tb['subjectivity'] * W_TB    +
        pt['subjectivity'] * W_PT,
        4
    )
    score = _polarity_to_score(polarity)
    label = _score_to_label(score)

    # Agreement bonus: if all 3 agree, boost confidence
    labels = [tb['label'], vd['label'], pt['label']]
    agreement = labels.count(label) / 3
    confidence = round(min(_confidence(polarity) * (0.7 + 0.3 * agreement), 1.0), 3)

    return {
        'model':        'Ensemble',
        'polarity':     polarity,
        'subjectivity': subjectivity,
        'score':        score,
        'label':        label,
        'confidence':   confidence,
        'agreement':    round(agreement, 2),
        'components':   {
            'textblob': {'polarity': tb['polarity'], 'label': tb['label'], 'score': tb['score']},
            'vader':    {'polarity': vd['polarity'], 'label': vd['label'], 'score': vd['score']},
            'pattern':  {'polarity': pt['polarity'], 'label': pt['label'], 'score': pt['score']},
        },
        'description':  'Weighted ensemble (VADER 50% + TextBlob 30% + Pattern 20%)',
    }


# ── Run all models ────────────────────────────────────────────────────

def analyse_all(text: str) -> dict:
    """
    Run all 4 models and return a full comparison dict.
    The 'primary' result is the Ensemble.
    """
    tb  = analyse_textblob(text)
    vd  = analyse_vader(text)
    pt  = analyse_pattern(text)
    ens = analyse_ensemble(text)

    # Build human-readable summary from ensemble
    if ens['label'] == 'positive':
        summary = f"Bullish {ens['score']}%"
    elif ens['label'] == 'negative':
        summary = f"Bearish {ens['score']}%"
    else:
        summary = f"Neutral {ens['score']}%"

    return {
        # Primary result (ensemble) — used for DB storage
        'polarity':        ens['polarity'],
        'subjectivity':    ens['subjectivity'],
        'sentiment_label': ens['label'],
        'sentiment_score': ens['score'],
        'confidence':      ens['confidence'],
        'summary':         summary,
        # Per-model breakdown
        'models': {
            'textblob': tb,
            'vader':    vd,
            'pattern':  pt,
            'ensemble': ens,
        }
    }


# ── Legacy single-model analyse (keeps existing API working) ──────────

def analyse(text: str) -> dict:
    """
    Backwards-compatible: returns ensemble result in original format.
    """
    result = analyse_all(text)
    return {
        'polarity':        result['polarity'],
        'subjectivity':    result['subjectivity'],
        'sentiment_label': result['sentiment_label'],
        'sentiment_score': result['sentiment_score'],
        'summary':         result['summary'],
    }


# ── Analyse + persist (uses ensemble) ────────────────────────────────

def analyse_and_store(source: str, title: str) -> dict:
    """
    Run all models, store ensemble result in DB, return full comparison.
    """
    result = analyse_all(title)
    db.insert_news(
        source          = source,
        title           = title,
        polarity        = result['polarity'],
        subjectivity    = result['subjectivity'],
        sentiment_label = result['sentiment_label'],
        sentiment_score = result['sentiment_score'],
    )
    return {**result, 'source': source, 'title': title}


# ── Bulk seed ─────────────────────────────────────────────────────────

SEED_NEWS = [
    ("Bloomberg",       "Gold prices surge as Fed signals rate cuts ahead"),
    ("Reuters",         "Central banks continue gold accumulation in Q1"),
    ("MarketWatch",     "Barrick Gold reports higher quarterly output"),
    ("CNBC",            "Dollar strength weighs on gold momentum"),
    ("Financial Times", "Mining sector sees increased investor interest"),
    ("Twitter",         "#Gold breaking key resistance! Technical setup looks amazing"),
    ("StockTwits",      "Watching $GLD closely. Volume picking up significantly."),
    ("Reddit",          "BARRICK GOLD looking strong! Added to position $GOLD"),
    ("Twitter",         "Gold miners rally continues. Perfect inflation hedge"),
    ("StockTwits",      "Short-term pullback expected but long-term still bullish"),
]


def seed_if_empty():
    print("[NLP] Fake seed news disabled. Live news will be used instead.")