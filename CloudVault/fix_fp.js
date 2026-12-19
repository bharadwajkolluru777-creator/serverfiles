const fs = require('fs');

// ─── 1. index.html: Replace fp-step-3 to add Password/PIN/Pattern tabs ─────────
let html = fs.readFileSync('./public/index.html', 'utf8');

// Add favicon if missing
if (!html.includes('favicon')) {
    html = html.replace('<head>', '<head>\n    <link rel="icon" href="/favicon.svg" type="image/svg+xml">');
}

// Replace fp-step-3 with tabbed credential selection
const OLD_STEP3 = `            <!-- FP Step 3: Set New Password -->
            <div id="fp-step-3" class="form-step" style="display:none;">
                <p style="text-align: center; color: #3fb950; margin-bottom: 15px;">&#10003; Identity Verified</p>
                <div class="input-group">
                    <input type="password" id="fp-new-password" required placeholder=" ">
                    <label>New Password</label>
                </div>
                <div id="fp-error-msg-3" class="error-msg"></div>
                <div class="step-navigation double">
                    <button type="button" class="step-btn btn-secondary"
                        onclick="resetForgotPasswordState()">Cancel</button>
                    <button type="button" class="step-btn primary-btn" onclick="submitPasswordReset()">Reset
                        Password</button>
                </div>
            </div>`;

const NEW_STEP3 = `            <!-- FP Step 3: Set New Credential -->
            <div id="fp-step-3" class="form-step" style="display:none;">
                <p style="text-align: center; color: #3fb950; margin-bottom: 12px;">&#10003; Identity Verified</p>
                <p style="text-align:center; font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">Choose your new credential type:</p>
                <!-- Credential type tabs -->
                <div class="auth-tabs" style="margin-bottom:16px;">
                    <button type="button" class="auth-tab active" id="fp-tab-password" onclick="fpSetCredType('password')">Password</button>
                    <button type="button" class="auth-tab" id="fp-tab-pin" onclick="fpSetCredType('pin')">PIN</button>
                    <button type="button" class="auth-tab" id="fp-tab-pattern" onclick="fpSetCredType('pattern')">Pattern</button>
                </div>
                <!-- Password input -->
                <div id="fp-cred-password" class="input-group">
                    <input type="password" id="fp-new-password" placeholder=" ">
                    <label>New Password</label>
                </div>
                <!-- PIN input -->
                <div id="fp-cred-pin" style="display:none;" class="input-group">
                    <input type="password" inputmode="numeric" maxlength="6" id="fp-new-pin" placeholder=" ">
                    <label>New PIN (4–6 digits)</label>
                </div>
                <!-- Pattern input (3x3 dots) -->
                <div id="fp-cred-pattern" style="display:none; text-align:center;">
                    <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">Draw your pattern:</p>
                    <div class="pattern-grid" id="fp-pattern-grid" style="display:inline-grid;grid-template-columns:repeat(3,44px);gap:10px;margin-bottom:8px;"></div>
                    <input type="hidden" id="fp-new-pattern">
                    <p style="font-size:0.75rem;color:var(--text-muted);" id="fp-pattern-status">No pattern drawn</p>
                    <button type="button" class="btn-secondary" style="font-size:0.78rem;padding:4px 10px;margin-top:4px;" onclick="fpClearPattern()">Clear</button>
                </div>
                <div id="fp-error-msg-3" class="error-msg" style="margin-top:8px;"></div>
                <div class="step-navigation double" style="margin-top:14px;">
                    <button type="button" class="step-btn btn-secondary" onclick="resetForgotPasswordState()">Cancel</button>
                    <button type="button" class="step-btn primary-btn" onclick="submitPasswordReset()">Reset Credential</button>
                </div>
            </div>`;

html = html.replace(OLD_STEP3, NEW_STEP3);

// Also make fp-step-1 auto-skip if username is already known (add data-auto-username attr for JS to use)
html = html.replace(
    '<div id="fp-step-1" class="form-step active-step">',
    '<div id="fp-step-1" class="form-step active-step" data-auto="">');

fs.writeFileSync('./public/index.html', html, 'utf8');
console.log('✓ index.html updated');

// ─── 2. dashboard.html: Add favicon ─────────────────────────────────────────
let dash = fs.readFileSync('./public/dashboard.html', 'utf8');
if (!dash.includes('favicon')) {
    dash = dash.replace('<head>', '<head>\n    <link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    fs.writeFileSync('./public/dashboard.html', dash, 'utf8');
    console.log('✓ favicon added to dashboard.html');
}

// ─── 3. script.js: Auto-populate username + PIN/Pattern support ──────────────
let js = fs.readFileSync('./public/script.js', 'utf8');

// A) In showForgotPasswordFlow, auto-fill username from remembered user
const OLD_SHOW_FP = `function showForgotPasswordFlow() {
    switchTab('forgot');
}`;
const NEW_SHOW_FP = `function showForgotPasswordFlow() {
    switchTab('forgot');
    // Auto-fill username from remembered user if known
    const remembered = JSON.parse(localStorage.getItem('vault_remembered') || 'null');
    const usernameEl = document.getElementById('fp-username');
    if (remembered && remembered.username && usernameEl) {
        usernameEl.value = remembered.username;
        // Skip step 1 – go directly to fetching security question
        fetchSecurityQuestion();
    }
}`;
js = js.replace(OLD_SHOW_FP, NEW_SHOW_FP);

// B) Update submitPasswordReset to handle PIN/Pattern credential types
const OLD_SUBMIT = `async function submitPasswordReset() {
    const username = document.getElementById('fp-username').value.trim();
    const securityAnswer = document.getElementById('fp-sq-answer').value.trim();
    const newPassword = document.getElementById('fp-new-password').value;
    const errorMsg = document.getElementById('fp-error-msg-3');
    errorMsg.innerText = '';

    if (!newPassword || newPassword.length < 4) {
        errorMsg.innerText = "Password must be at least 4 characters long.";
        return;
    }

    try {
        const res = await fetch('/api/user/password-reset-sq', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, securityAnswer, newPassword })
        });
        const data = await res.json();
        if (data.success) {
            alert("Password has been reset successfully. Please log in with your new credential.");
            switchTab('login');
        } else {
            errorMsg.innerText = data.message || "Failed to reset password.";
        }
    } catch (err) {
        errorMsg.innerText = "Network error connecting to server.";
    }
}`;

const NEW_SUBMIT = `// Forgot-password credential type state
let _fpCredType = 'password';
function fpSetCredType(type) {
    _fpCredType = type;
    ['password','pin','pattern'].forEach(t => {
        const el = document.getElementById('fp-cred-' + t);
        const tab = document.getElementById('fp-tab-' + t);
        if (el) el.style.display = t === type ? '' : 'none';
        if (tab) tab.classList.toggle('active', t === type);
    });
    if (type === 'pattern') fpInitPatternGrid();
}

let _fpPatternSeq = [];
function fpInitPatternGrid() {
    const grid = document.getElementById('fp-pattern-grid');
    if (!grid || grid.children.length) return;
    for (let i = 0; i < 9; i++) {
        const dot = document.createElement('div');
        dot.className = 'pattern-dot';
        dot.style.cssText = 'width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,0.1);border:2px solid rgba(255,255,255,0.15);cursor:pointer;transition:all 0.2s;';
        dot.dataset.i = i;
        dot.addEventListener('click', () => fpTapDot(dot, i));
        grid.appendChild(dot);
    }
}
function fpTapDot(dot, i) {
    if (_fpPatternSeq.includes(i)) return;
    _fpPatternSeq.push(i);
    dot.style.background = 'var(--primary)';
    dot.style.borderColor = 'var(--primary)';
    document.getElementById('fp-new-pattern').value = _fpPatternSeq.join('');
    document.getElementById('fp-pattern-status').textContent = 'Pattern: ' + _fpPatternSeq.length + ' points';
}
function fpClearPattern() {
    _fpPatternSeq = [];
    document.getElementById('fp-new-pattern').value = '';
    document.getElementById('fp-pattern-status').textContent = 'No pattern drawn';
    document.querySelectorAll('#fp-pattern-grid .pattern-dot').forEach(d => {
        d.style.background = 'rgba(255,255,255,0.1)';
        d.style.borderColor = 'rgba(255,255,255,0.15)';
    });
}

async function submitPasswordReset() {
    const username = document.getElementById('fp-username').value.trim();
    const securityAnswer = document.getElementById('fp-sq-answer').value.trim();
    const errorMsg = document.getElementById('fp-error-msg-3');
    errorMsg.innerText = '';

    let newPassword = '';
    if (_fpCredType === 'password') {
        newPassword = document.getElementById('fp-new-password').value;
        if (!newPassword || newPassword.length < 4) {
            errorMsg.innerText = "Password must be at least 4 characters.";
            return;
        }
    } else if (_fpCredType === 'pin') {
        newPassword = document.getElementById('fp-new-pin').value;
        if (!newPassword || !/^\d{4,6}$/.test(newPassword)) {
            errorMsg.innerText = "PIN must be 4–6 digits.";
            return;
        }
    } else if (_fpCredType === 'pattern') {
        newPassword = document.getElementById('fp-new-pattern').value;
        if (!newPassword || newPassword.length < 3) {
            errorMsg.innerText = "Pattern must have at least 3 points.";
            return;
        }
    }

    try {
        const res = await fetch('/api/user/password-reset-sq', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
            body: JSON.stringify({ username, securityAnswer, newPassword, credType: _fpCredType })
        });
        const data = await res.json();
        if (data.success) {
            alert("Credential reset successfully! Please log in.");
            switchTab('login');
        } else {
            errorMsg.innerText = data.message || "Failed to reset credential.";
        }
    } catch (err) {
        errorMsg.innerText = "Network error connecting to server.";
    }
}`;

js = js.replace(OLD_SUBMIT, NEW_SUBMIT);

fs.writeFileSync('./public/script.js', js, 'utf8');
console.log('✓ script.js updated');

console.log('\n✅ All forgot-password fixes applied!');
