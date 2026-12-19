(function() {
    function checkAuth() {
        const isAuthRequired = localStorage.getItem('auth_required') === 'true';
        const isUnlocked = sessionStorage.getItem('auth_unlocked') === 'true';

        if (isAuthRequired && !isUnlocked) {
            showAuthOverlay();
        }
    }

    function showAuthOverlay() {
        if (document.getElementById('auth-overlay-panel')) return;

        const overlay = document.createElement('div');
        overlay.id = 'auth-overlay-panel';
        overlay.className = 'auth-overlay';
        overlay.innerHTML = `
            <div class="auth-card">
                <i class="fa-solid fa-shield-halved" style="font-size: 3rem; color: #38bdf8; margin-bottom: 15px;"></i>
                <h2>Authentication Required</h2>
                <p>Enter the password to access Server Controller</p>
                <form id="auth-form">
                    <div class="input-group">
                        <input type="password" id="auth-pass-input" placeholder="Enter password..." required autofocus style="text-align: center; font-size: 1.1rem; letter-spacing: 2px;">
                    </div>
                    <div id="auth-error-msg" class="auth-error">Incorrect password. Access denied.</div>
                    <button type="submit" class="glass-btn primary-btn" style="width: 100%; margin-top: 20px; font-size: 1rem; padding: 12px;"><i class="fa-solid fa-key"></i> Unlock Dashboard</button>
                </form>
            </div>
        `;

        document.body.appendChild(overlay);

        const form = document.getElementById('auth-form');
        const passInput = document.getElementById('auth-pass-input');
        const errorMsg = document.getElementById('auth-error-msg');

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (passInput.value === 'incharge') {
                sessionStorage.setItem('auth_unlocked', 'true');
                overlay.remove();
            } else {
                errorMsg.style.display = 'block';
                passInput.value = '';
                passInput.focus();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', checkAuth);
    } else {
        checkAuth();
    }
})();
