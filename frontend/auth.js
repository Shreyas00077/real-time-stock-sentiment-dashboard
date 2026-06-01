/**
 * auth.js — Auth modal + persistent header profile button
 * Fixed: signout, session persistence, profile page link
 */

(function () {
    'use strict';

    const MODAL_DELAY_MS = 2 * 60 * 1000;
    let authTimer    = null;
    let currentUser  = null;
    let dropdownOpen = false;

    // ── Inject HTML ───────────────────────────────────────────────────
    function injectHTML() {
        document.body.insertAdjacentHTML('beforeend', `
        <div id="auth-overlay" class="auth-overlay" style="display:none;"
             role="dialog" aria-modal="true" aria-label="Authentication">
            <div class="auth-modal">
                <button class="auth-close-btn" id="auth-close-btn" aria-label="Close">&times;</button>
                <div class="auth-brand">
                    <div class="auth-brand-icon">⬡</div>
                    <div class="auth-brand-name">STOCK MARKET</div>
                </div>
                <div class="auth-tabs">
                    <button class="auth-tab active" id="tab-signup" data-tab="signup">Create Account</button>
                    <button class="auth-tab" id="tab-login" data-tab="login">Sign In</button>
                </div>
                <form id="form-signup" class="auth-form" autocomplete="off">
                    <div class="auth-welcome">
                        <div class="auth-welcome-title">Join Stock Market</div>
                        <div class="auth-welcome-sub">Real-time data · NLP insights · Full access</div>
                    </div>
                    <div class="auth-field">
                        <label class="auth-label" for="su-name">Full Name</label>
                        <input class="auth-input" id="su-name" type="text" placeholder="e.g. Arjun Sharma" autocomplete="name" required />
                    </div>
                    <div class="auth-field">
                        <label class="auth-label" for="su-email">Email Address</label>
                        <input class="auth-input" id="su-email" type="email" placeholder="you@example.com" autocomplete="email" required />
                    </div>
                    <div class="auth-field">
                        <label class="auth-label" for="su-password">Password</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" id="su-password" type="password" placeholder="Min. 6 characters" autocomplete="new-password" required />
                            <button type="button" class="auth-eye-btn" data-target="su-password">👁</button>
                        </div>
                    </div>
                    <div id="signup-error" class="auth-error" style="display:none;"></div>
                    <button type="submit" class="auth-submit-btn" id="signup-btn"><span>CREATE ACCOUNT</span></button>
                    <div class="auth-switch">Already have an account?
                        <button type="button" class="auth-switch-link" data-switch="login">Sign in →</button>
                    </div>
                </form>
                <form id="form-login" class="auth-form" style="display:none;" autocomplete="off">
                    <div class="auth-welcome">
                        <div class="auth-welcome-title">Welcome Back</div>
                        <div class="auth-welcome-sub">Sign in to your Stock Market account</div>
                    </div>
                    <div class="auth-field">
                        <label class="auth-label" for="li-email">Email Address</label>
                        <input class="auth-input" id="li-email" type="email" placeholder="you@example.com" autocomplete="email" required />
                    </div>
                    <div class="auth-field">
                        <label class="auth-label" for="li-password">Password</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" id="li-password" type="password" placeholder="Your password" autocomplete="current-password" required />
                            <button type="button" class="auth-eye-btn" data-target="li-password">👁</button>
                        </div>
                    </div>
                    <div id="login-error" class="auth-error" style="display:none;"></div>
                    <button type="submit" class="auth-submit-btn" id="login-btn"><span>SIGN IN</span></button>
                    <div class="auth-switch">Don't have an account?
                        <button type="button" class="auth-switch-link" data-switch="signup">Create one →</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Header auth slot -->
        <div id="auth-header-slot" style="display:none; align-items:center;">
            <button id="auth-signin-btn" class="auth-header-signin-btn" style="display:none;">👤 Sign In</button>
            <div id="auth-profile-wrap" class="auth-profile-wrap" style="display:none;">
                <button id="auth-profile-btn" class="auth-profile-btn" aria-haspopup="true" aria-expanded="false">
                    <div class="auth-avatar" id="auth-avatar">?</div>
                    <div class="auth-profile-info">
                        <div class="auth-profile-name" id="auth-profile-name">—</div>
                        <div class="auth-profile-email" id="auth-profile-email">—</div>
                    </div>
                    <div class="auth-chevron" id="auth-chevron">▾</div>
                </button>
                <div id="auth-dropdown" class="auth-dropdown" style="display:none;" role="menu">
                    <div class="auth-dropdown-header">
                        <div class="auth-dropdown-avatar" id="auth-dd-avatar">?</div>
                        <div>
                            <div class="auth-dropdown-name" id="auth-dd-name">—</div>
                            <div class="auth-dropdown-email" id="auth-dd-email">—</div>
                        </div>
                    </div>
                    <div class="auth-dropdown-divider"></div>
                    <div class="auth-dropdown-item auth-dropdown-item--info">
                        <span class="auth-dd-icon">📅</span>
                        <span>Member since <span id="auth-dd-since">—</span></span>
                    </div>
                    <div class="auth-dropdown-item auth-dropdown-item--info">
                        <span class="auth-dd-icon">🔐</span>
                        <span>Session active</span>
                    </div>
                    <div class="auth-dropdown-divider"></div>
                    <a href="profile.html" class="auth-dropdown-item auth-dropdown-item--link" role="menuitem">
                        <span class="auth-dd-icon">👤</span>
                        <span>My Profile</span>
                    </a>
                    <a href="alerts.html" class="auth-dropdown-item auth-dropdown-item--link" role="menuitem">
                        <span class="auth-dd-icon">🔔</span>
                        <span>Market Alerts</span>
                    </a>
                    <a href="nlp.html" class="auth-dropdown-item auth-dropdown-item--link" role="menuitem">
                        <span class="auth-dd-icon">🧠</span>
                        <span>Sentiment Analyser</span>
                    </a>
                    <div class="auth-dropdown-divider"></div>
                    <button class="auth-dropdown-item auth-dropdown-item--logout" id="auth-logout-btn" role="menuitem" type="button">
                        <span class="auth-dd-icon">⏻</span>
                        <span>Sign Out</span>
                    </button>
                </div>
            </div>
        </div>`);

        mountHeaderSlot();
        bindEvents();
    }

    function mountHeaderSlot() {
        const statusBar = document.querySelector('.status-bar');
        if (!statusBar) return;
        const slot = document.getElementById('auth-header-slot');
        const item = document.createElement('div');
        item.className = 'status-item';
        item.id = 'auth-status-item';
        item.appendChild(slot);
        slot.style.display = 'flex';
        statusBar.appendChild(item);
    }

    function bindEvents() {
        document.getElementById('auth-signin-btn').addEventListener('click', () => openModal('login'));
        document.getElementById('auth-profile-btn').addEventListener('click', function(e) {
            e.stopPropagation();
            toggleDropdown();
        });

        // ── SIGNOUT — direct handler, no delegation ───────────────────
        document.getElementById('auth-logout-btn').addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            handleLogout();
        });

        document.addEventListener('click', function(e) {
            const wrap = document.getElementById('auth-profile-wrap');
            if (wrap && dropdownOpen && !wrap.contains(e.target)) closeDropdown();
        });

        document.querySelectorAll('.auth-tab').forEach(tab =>
            tab.addEventListener('click', () => switchTab(tab.dataset.tab))
        );
        document.querySelectorAll('.auth-switch-link').forEach(btn =>
            btn.addEventListener('click', () => switchTab(btn.dataset.switch))
        );
        document.getElementById('auth-close-btn').addEventListener('click', closeModal);
        document.getElementById('auth-overlay').addEventListener('click', function(e) {
            if (e.target === this) closeModal();
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') { closeModal(); closeDropdown(); }
        });
        document.querySelectorAll('.auth-eye-btn').forEach(btn =>
            btn.addEventListener('click', () => {
                const inp = document.getElementById(btn.dataset.target);
                inp.type = inp.type === 'password' ? 'text' : 'password';
                btn.textContent = inp.type === 'password' ? '👁' : '🙈';
            })
        );
        document.getElementById('form-signup').addEventListener('submit', e => { e.preventDefault(); handleSignup(); });
        document.getElementById('form-login').addEventListener('submit',  e => { e.preventDefault(); handleLogin(); });
    }

    // ── Dropdown ──────────────────────────────────────────────────────
    function toggleDropdown() { dropdownOpen ? closeDropdown() : openDropdown(); }

    function openDropdown() {
        dropdownOpen = true;
        const dd = document.getElementById('auth-dropdown');
        dd.style.display = 'block';
        requestAnimationFrame(() => dd.classList.add('auth-dropdown--visible'));
        document.getElementById('auth-profile-btn').setAttribute('aria-expanded', 'true');
        document.getElementById('auth-chevron').textContent = '▴';
    }

    function closeDropdown() {
        if (!dropdownOpen) return;
        dropdownOpen = false;
        const dd = document.getElementById('auth-dropdown');
        dd.classList.remove('auth-dropdown--visible');
        setTimeout(() => { if (!dropdownOpen) dd.style.display = 'none'; }, 200);
        document.getElementById('auth-profile-btn').setAttribute('aria-expanded', 'false');
        document.getElementById('auth-chevron').textContent = '▾';
    }

    // ── UI state ──────────────────────────────────────────────────────
    function showSignInButton() {
        document.getElementById('auth-signin-btn').style.display   = 'flex';
        document.getElementById('auth-profile-wrap').style.display = 'none';
    }

    function showProfileChip(user) {
        const initial = (user.full_name || '?').charAt(0).toUpperCase();
        document.getElementById('auth-avatar').textContent        = initial;
        document.getElementById('auth-profile-name').textContent  = user.full_name;
        document.getElementById('auth-profile-email').textContent = user.email;
        document.getElementById('auth-dd-avatar').textContent     = initial;
        document.getElementById('auth-dd-name').textContent       = user.full_name;
        document.getElementById('auth-dd-email').textContent      = user.email;
        document.getElementById('auth-dd-since').textContent      = user.created_at
            ? new Date(user.created_at).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })
            : 'Today';

        document.getElementById('auth-signin-btn').style.display   = 'none';
        const wrap = document.getElementById('auth-profile-wrap');
        wrap.style.display = 'flex';
        wrap.classList.remove('auth-profile-glow');
        void wrap.offsetWidth;
        wrap.classList.add('auth-profile-glow');

        // Store in sessionStorage so profile/alerts pages can read it
        sessionStorage.setItem('gm_user', JSON.stringify(user));
    }

    // ── Modal ─────────────────────────────────────────────────────────
    function switchTab(tab) {
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        document.getElementById(`tab-${tab}`).classList.add('active');
        document.getElementById('form-signup').style.display = tab === 'signup' ? 'flex' : 'none';
        document.getElementById('form-login').style.display  = tab === 'login'  ? 'flex' : 'none';
        clearErrors();
    }

    function clearErrors() {
        ['signup-error', 'login-error'].forEach(id => {
            const el = document.getElementById(id);
            el.style.display = 'none'; el.textContent = '';
        });
    }

    function showError(formId, msg) {
        const el = document.getElementById(`${formId}-error`);
        el.textContent = msg; el.style.display = 'block';
    }

    function setLoading(btnId, loading) {
        const btn = document.getElementById(btnId);
        btn.disabled = loading;
        btn.querySelector('span').textContent = loading
            ? (btnId === 'signup-btn' ? 'CREATING…' : 'SIGNING IN…')
            : (btnId === 'signup-btn' ? 'CREATE ACCOUNT' : 'SIGN IN');
    }

    function openModal(defaultTab = 'signup') {
        switchTab(defaultTab);
        const overlay = document.getElementById('auth-overlay');
        overlay.style.display = 'flex';
        requestAnimationFrame(() => overlay.classList.add('auth-overlay--visible'));
        setTimeout(() => {
            const first = overlay.querySelector('.auth-form:not([style*="none"]) .auth-input');
            if (first) first.focus();
        }, 200);
    }

    function closeModal() {
        const overlay = document.getElementById('auth-overlay');
        overlay.classList.remove('auth-overlay--visible');
        setTimeout(() => { overlay.style.display = 'none'; }, 300);
    }

    // ── Auth handlers ─────────────────────────────────────────────────
    async function handleSignup() {
        clearErrors();
        const name     = document.getElementById('su-name').value.trim();
        const email    = document.getElementById('su-email').value.trim();
        const password = document.getElementById('su-password').value;
        if (!name || !email || !password) { showError('signup', 'Please fill in all fields.'); return; }
        setLoading('signup-btn', true);
        try {
            const res  = await fetch('/api/auth/signup', {
                method: 'POST', credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ full_name: name, email, password })
            });
            const data = await res.json();
            if (data.success) { currentUser = data.user; closeModal(); showProfileChip(data.user); clearTimer(); }
            else showError('signup', data.error || 'Signup failed.');
        } catch (e) { showError('signup', 'Network error. Please try again.'); }
        finally { setLoading('signup-btn', false); }
    }

    async function handleLogin() {
        clearErrors();
        const email    = document.getElementById('li-email').value.trim();
        const password = document.getElementById('li-password').value;
        if (!email || !password) { showError('login', 'Please enter your email and password.'); return; }
        setLoading('login-btn', true);
        try {
            const res  = await fetch('/api/auth/login', {
                method: 'POST', credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (data.success) { currentUser = data.user; closeModal(); showProfileChip(data.user); clearTimer(); }
            else showError('login', data.error || 'Login failed.');
        } catch (e) { showError('login', 'Network error. Please try again.'); }
        finally { setLoading('login-btn', false); }
    }

    // ── SIGNOUT — fixed ───────────────────────────────────────────────
    async function handleLogout() {
        // Close dropdown first
        closeDropdown();

        // Show loading state on button
        const btn = document.getElementById('auth-logout-btn');
        if (btn) { btn.querySelector('span').textContent = 'Signing out…'; btn.disabled = true; }

        try {
            const res = await fetch('/api/auth/logout', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' }
            });
            // Whether or not the request succeeded, clear local state
        } catch (_) {}

        // Clear all local state
        currentUser = null;
        sessionStorage.removeItem('gm_user');

        // Update UI
        showSignInButton();
        startTimer();

        // Restore button state (in case user logs back in)
        if (btn) { btn.querySelector('span').textContent = 'Sign Out'; btn.disabled = false; }
    }

    // ── Timer ─────────────────────────────────────────────────────────
    function startTimer() {
        clearTimer();
        authTimer = setTimeout(() => { if (!currentUser) openModal('signup'); }, MODAL_DELAY_MS);
    }

    function clearTimer() {
        if (authTimer) { clearTimeout(authTimer); authTimer = null; }
    }

    // ── Session check ─────────────────────────────────────────────────
    async function checkSession() {
        try {
            const res  = await fetch('/api/auth/me', { credentials: 'same-origin' });
            const data = await res.json();
            if (data.logged_in) {
                currentUser = data.user;
                showProfileChip(data.user);
                clearTimer();
            } else {
                showSignInButton();
                startTimer();
            }
        } catch (_) {
            showSignInButton();
            startTimer();
        }
    }

    // ── Bootstrap ─────────────────────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { injectHTML(); checkSession(); });
    } else {
        injectHTML();
        checkSession();
    }

    window.openAuthModal = openModal;
    window.getCurrentUser = () => currentUser;

})();
