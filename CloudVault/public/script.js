// -------------------------------------------------------------------
// TAB SWITCHING LOGIC
// -------------------------------------------------------------------
function switchTab(tab) {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const forgotPasswordForm = document.getElementById('forgot-password-form');
    const toggleSlider = document.getElementById('toggleSlider');
    const btnLogin = document.getElementById('btn-login');
    const btnSignup = document.getElementById('btn-signup');
    const authToggle = document.getElementById('auth-tabs-toggle');
    const errorMsg = document.getElementById('login-error-msg');
    const panel = document.getElementById('auth-panel');

    // Reset error states when switching
    if (errorMsg) errorMsg.innerText = '';
    if (panel) panel.classList.remove('error-state');

    // Forgot Password Tab
    if (tab === 'forgot') {
        loginForm.classList.remove('active-form');
        signupForm.classList.remove('active-form');
        // Hide remembered-user credential panel if visible
        const remPhaseCred = document.getElementById('rem-phase-cred');
        const remPhaseAccounts = document.getElementById('rem-phase-accounts');
        if (remPhaseCred) remPhaseCred.style.display = 'none';
        if (remPhaseAccounts) remPhaseAccounts.style.display = 'none';
        if (forgotPasswordForm) {
            forgotPasswordForm.classList.add('active-form');
            forgotPasswordForm.style.display = 'block';
        }
        if (authToggle) authToggle.style.display = 'none';

        resetForgotPasswordState();
        return;
    }

    // Normal Tabs (Login/Signup)
    if (forgotPasswordForm) {
        forgotPasswordForm.classList.remove('active-form');
        forgotPasswordForm.style.display = 'none';
    }
    if (authToggle) authToggle.style.display = 'flex';

    if (tab === 'login') {
        loginForm.classList.add('active-form');
        signupForm.classList.remove('active-form');

        btnLogin.classList.add('active');
        btnSignup.classList.remove('active');

        toggleSlider.style.transform = 'translateX(0)';

        // Default login auth type to password
        setAuthType('login', 'password');
    } else {
        signupForm.classList.add('active-form');
        loginForm.classList.remove('active-form');

        btnSignup.classList.add('active');
        btnLogin.classList.remove('active');

        toggleSlider.style.transform = 'translateX(100%)';

        // Default signup auth type to password
        setAuthType('signup', 'password');

        // Reset to step 1 and clear any lingering errors when opening signup
        showStep(1);
        clearSignupError();
    }
}

// -------------------------------------------------------------------
// MULTI-STEP SIGNUP LOGIC
// -------------------------------------------------------------------
let currentStep = 1;
const totalSteps = 3;

function nextStep(step) {
    let isValid = true;
    const currentStepDiv = document.getElementById(`step-${currentStep}`);
    // Only validate visible, non-hidden inputs so pattern hidden-inputs don't block navigation
    const inputs = currentStepDiv.querySelectorAll('input[required]:not(.hidden-input), select[required]');
    const patternInput = currentStepDiv.querySelector('input.hidden-input');

    for (let input of inputs) {
        if (!input.value.trim()) {
            isValid = false;
            input.focus();
            input.reportValidity();
            break;
        }
    }

    // Special check for pattern lock
    if (isValid && patternInput && !patternInput.value) {
        isValid = false;
        showSignupStepError(currentStep, 'Please draw your pattern first.');
    }

    if (isValid && step <= totalSteps) {
        clearSignupError();
        showStep(step);
    }
}

function prevStep(step) {
    if (step >= 1) {
        clearSignupError();
        showStep(step);
    }
}

function showStep(step) {
    // Hide all steps
    for (let i = 1; i <= totalSteps; i++) {
        const stepDiv = document.getElementById(`step-${i}`);
        if (stepDiv) stepDiv.classList.remove('active-step');
    }

    // Show target step
    const targetStep = document.getElementById(`step-${step}`);
    if (targetStep) targetStep.classList.add('active-step');

    // Update indicators
    const indicators = document.querySelectorAll('.step-dot');
    indicators.forEach((dot, index) => {
        if (index < step) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });

    currentStep = step;
}

// -------------------------------------------------------------------
// AUTH TYPE SELECTOR LOGIC (Password, PIN, Pattern)
// -------------------------------------------------------------------
let currentAuthTypes = {
    login: 'password',
    signup: 'password',
    rem: 'password'
};

function setAuthType(formType, authType) {
    currentAuthTypes[formType] = authType;

    // For the remembered panel, buttons live inside #remembered-panel (a div, not a form)
    const formEl = formType === 'rem'
        ? document.getElementById('remembered-panel')
        : document.getElementById(`${formType}-form`);

    if (!formEl) return;
    const buttons = formEl.querySelectorAll('.auth-type-btn');
    buttons.forEach(btn => {
        if (btn.innerText.toLowerCase() === authType) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Replace input container content
    const container = document.getElementById(`${formType}-input-container`);
    const template = document.getElementById(`tpl-${authType}`);
    if (!container || !template) return;

    // Clear the container and append new cloned content
    container.innerHTML = '';
    const clone = template.content.cloneNode(true);

    // Assign specific IDs to inputs so we can grab them during submission
    const secretInput = clone.querySelector('.auth-secret');
    if (secretInput) {
        secretInput.id = `${formType}-password`;
    }

    container.appendChild(clone);

    // Initialize logic if it's a pattern lock
    if (authType === 'pattern') {
        if (!patternState[formType]) patternState[formType] = { path: [], isDrawing: false };
        initPatternLock(formType);
    }
}

// -------------------------------------------------------------------
// PIN PAD LOGIC
// -------------------------------------------------------------------
function appendPin(btn, num) {
    const container = btn.closest('.pin-container');
    const display = container.querySelector('.pin-display');
    if (display.value.length < 8) { // max 8 digits
        display.value += num;
    }
}

function clearPin(btn) {
    const container = btn.closest('.pin-container');
    const display = container.querySelector('.pin-display');
    display.value = '';
}

function backspacePin(btn) {
    const container = btn.closest('.pin-container');
    const display = container.querySelector('.pin-display');
    display.value = display.value.slice(0, -1);
}

// -------------------------------------------------------------------
// PATTERN LOCK LOGIC
// -------------------------------------------------------------------
const patternState = {
    login: { path: [], isDrawing: false },
    signup: { path: [], isDrawing: false },
    rem: { path: [], isDrawing: false }
};

function initPatternLock(prefix) {
    const container = document.getElementById(`${prefix}-input-container`);
    if (!container) return;

    const grid = container.querySelector('.pattern-grid');
    const svgLines = container.querySelector('.pattern-lines');

    if (!grid) return;

    // Create 9 dots
    for (let i = 1; i <= 9; i++) {
        const dot = document.createElement('div');
        dot.className = 'pattern-dot';
        dot.dataset.val = i;
        grid.appendChild(dot);

        // Desktop - Only start drawing. Continuing is handled strictly by handleMove (mouse position)
        dot.addEventListener('mousedown', (e) => startDraw(prefix, i, dot));

        // Mobile Support - Only start drawing.
        dot.addEventListener('touchstart', (e) => {
            e.preventDefault();
            startDraw(prefix, i, dot);
        }, { passive: false });
    }

    // End drawing anywhere on document
    const stopDrawFn = () => stopDraw(prefix);
    document.addEventListener('mouseup', stopDrawFn);
    document.addEventListener('touchend', stopDrawFn);

    // Track movement for lines
    const lockBox = container.querySelector('.pattern-lock-container');

    // Sensitivity Threshold: Distance from center of dot string to activate it
    const ACTIVATION_RADIUS = 20; // pixels

    const handleMove = (clientX, clientY) => {
        if (!patternState[prefix].isDrawing) return;

        drawTempLine(prefix, { clientX, clientY });

        // Iterate through all dots backwards to see if we are close enough to any center
        const dots = grid.querySelectorAll('.pattern-dot');
        for (let i = 0; i < dots.length; i++) {
            const dot = dots[i];
            const rect = dot.getBoundingClientRect();

            // Calculate center of the dot
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            // Euclidean distance
            const distance = Math.hypot(centerX - clientX, centerY - clientY);

            if (distance < ACTIVATION_RADIUS) {
                continueDraw(prefix, dot.dataset.val, dot);
                break; // Only activate one dot at a time
            }
        }
    };

    lockBox.addEventListener('mousemove', (e) => {
        handleMove(e.clientX, e.clientY);
    });

    lockBox.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        handleMove(touch.clientX, touch.clientY);
    }, { passive: false });
}

function startDraw(prefix, val, dotElem) {
    resetPattern(prefix);
    patternState[prefix].isDrawing = true;
    addDotToPath(prefix, val, dotElem);
}

function continueDraw(prefix, val, dotElem) {
    if (!patternState[prefix].isDrawing) return;
    if (patternState[prefix].path.includes(val)) return; // Don't allow same dot twice
    addDotToPath(prefix, val, dotElem);
}

function addDotToPath(prefix, val, dotElem) {
    patternState[prefix].path.push(val);
    dotElem.classList.add('active');

    // Update Hidden Input with the string representation of the pattern
    const hiddenInput = document.getElementById(`${prefix}-password`);
    if (hiddenInput) hiddenInput.value = patternState[prefix].path.join('');

    renderLines(prefix);
}

function stopDraw(prefix) {
    if (!patternState[prefix].isDrawing) return;
    patternState[prefix].isDrawing = false;
    renderLines(prefix); // Renders without the temp line
}

function drawTempLine(prefix, event) {
    if (!patternState[prefix].isDrawing || patternState[prefix].path.length === 0) return;
    renderLines(prefix, { x: event.clientX, y: event.clientY });
}

function renderLines(prefix, tempCoords = null) {
    const container = document.getElementById(`${prefix}-input-container`);
    if (!container) return;

    const svgLines = container.querySelector('.pattern-lines');
    const lockBox = container.querySelector('.pattern-lock-container');
    const dotsArray = Array.from(container.querySelector('.pattern-grid').children);

    if (!svgLines || !lockBox) return;

    const rect = lockBox.getBoundingClientRect();
    let linesHTML = '';
    const path = patternState[prefix].path;

    for (let i = 0; i < path.length - 1; i++) {
        const dot1 = dotsArray[path[i] - 1];
        const dot2 = dotsArray[path[i + 1] - 1];

        const rect1 = dot1.getBoundingClientRect();
        const rect2 = dot2.getBoundingClientRect();

        const x1 = rect1.left + rect1.width / 2 - rect.left;
        const y1 = rect1.top + rect1.height / 2 - rect.top;
        const x2 = rect2.left + rect2.width / 2 - rect.left;
        const y2 = rect2.top + rect2.height / 2 - rect.top;

        linesHTML += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
    }

    // Draw temp line
    if (tempCoords && path.length > 0) {
        const lastDot = dotsArray[path[path.length - 1] - 1];
        const rect1 = lastDot.getBoundingClientRect();

        const x1 = rect1.left + rect1.width / 2 - rect.left;
        const y1 = rect1.top + rect1.height / 2 - rect.top;
        const x2 = tempCoords.x - rect.left;
        const y2 = tempCoords.y - rect.top;

        linesHTML += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" opacity="0.4" />`;
    }

    svgLines.innerHTML = linesHTML;
}

function resetPattern(prefix) {
    patternState[prefix].path = [];
    patternState[prefix].isDrawing = false;

    const hiddenInput = document.getElementById(`${prefix}-password`);
    if (hiddenInput) hiddenInput.value = '';

    const container = document.getElementById(`${prefix}-input-container`);
    if (!container) return;

    const lockContainer = container.querySelector('.pattern-lock-container');
    if (lockContainer) lockContainer.classList.remove('success');

    const svgLines = container.querySelector('.pattern-lines');
    if (svgLines) svgLines.innerHTML = '';

    const grid = container.querySelector('.pattern-grid');
    if (grid) {
        const dots = grid.querySelectorAll('.pattern-dot');
        dots.forEach(dot => dot.classList.remove('active'));
    }
}


// -------------------------------------------------------------------
// AUTHENTICATION LOGIC (API CONNECTIONS)
// -------------------------------------------------------------------
async function handleAuth(event) {
    event.preventDefault(); // Prevent form submission

    const formId = event.target.id;
    const isLogin = formId === 'login-form';
    const errorMsg = document.getElementById('login-error-msg');
    const panel = document.getElementById('auth-panel');

    // Reset previous errors
    if (errorMsg) errorMsg.innerText = '';
    panel.classList.remove('error-state');

    if (isLogin) {
        const username = document.getElementById('login-username').value;
        const passwordInput = document.getElementById('login-password');
        const password = passwordInput ? passwordInput.value : '';
        const btn = document.getElementById('login-submit-btn');

        if (!password) {
            triggerErrorState('Master Key required.');
            return;
        }

        let loginSucceeded = false;
        btn.innerText = 'Unlocking Vault...';
        btn.disabled = true;

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'ngrok-skip-browser-warning': 'true'
                },
                body: JSON.stringify({
                    username,
                    password,
                    auth_type: currentAuthTypes.login
                })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                loginSucceeded = true;
                btn.innerText = 'Unlocked';
                localStorage.setItem('vault_token', data.token);
                // Remember this device for the next login
                addRememberedUser(username);
                const lockContainer = panel.querySelector('.pattern-lock-container');
                if (lockContainer) lockContainer.classList.add('success');
                triggerSuccessAnimation();
            } else {
                triggerErrorState(data.message || 'Login failed. Incorrect credentials.');
            }
        } catch (error) {
            console.error('Error during login:', error);
            triggerErrorState('Network error connecting to the vault server.');
        } finally {
            if (!loginSucceeded) {
                btn.innerText = 'Unlock Vault';
                btn.disabled = false;
            }
        }

    } else {
        // Signup Logic
        const name = document.getElementById('signup-name').value;
        const dob = document.getElementById('signup-dob').value;
        const email = document.getElementById('signup-email').value;
        const username = document.getElementById('signup-username').value;
        const security_question = document.getElementById('signup-sec-question').value;
        const security_answer = document.getElementById('signup-sec-answer').value;

        const passwordInput = document.getElementById('signup-password');
        const password = passwordInput ? passwordInput.value : '';

        const btn = document.getElementById('signup-submit-btn');

        if (!password) {
            triggerErrorState('Master Key required.', true);
            return;
        }

        btn.innerText = 'Constructing Vault...';
        btn.disabled = true;

        try {
            const response = await fetch('/api/signup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'ngrok-skip-browser-warning': 'true'
                },
                body: JSON.stringify({
                    name,
                    dob,
                    email,
                    username,
                    security_question,
                    security_answer,
                    password,
                    auth_type: currentAuthTypes.signup
                })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                btn.innerText = 'Vault Created!';
                localStorage.setItem('vault_token', data.token);
                // Remember this device
                addRememberedUser(username);
                const lockContainer = panel.querySelector('.pattern-lock-container');
                if (lockContainer) lockContainer.classList.add('success');
                triggerSuccessAnimation();
            } else {
                triggerErrorState(data.message || 'Account creation failed.', true);
            }
        } catch (error) {
            console.error('Error during signup:', error);
            triggerErrorState('A network error occurred contacting the server.', true);
        }
        // Button is always re-enabled by triggerErrorState on failure,
        // and stays disabled only on success (while animation plays)
    }
}

function triggerErrorState(message, isSignup = false) {
    const panel = document.getElementById('auth-panel');

    if (isSignup) {
        // Ensure the step-3 error element exists
        if (!document.getElementById('signup-error-msg')) {
            const signupError = document.createElement('div');
            signupError.id = 'signup-error-msg';
            signupError.className = 'error-msg';
            const formStep = document.getElementById('step-3');
            formStep.insertBefore(signupError, formStep.querySelector('.step-navigation'));
        }
        const el = document.getElementById('signup-error-msg');
        if (el) el.innerText = message;

        // Re-enable the submit button so the user can try again
        const btn = document.getElementById('signup-submit-btn');
        if (btn) { btn.innerText = 'Initialize Vault'; btn.disabled = false; }
    } else {
        const errorMsg = document.getElementById('login-error-msg');
        if (errorMsg) errorMsg.innerText = message;
    }

    // Trigger CSS shake animation
    panel.classList.remove('error-state');
    void panel.offsetWidth;
    panel.classList.add('error-state');
    setTimeout(() => panel.classList.remove('error-state'), 1200);

    // Reset pattern locks if they failed
    resetPattern(isSignup ? 'signup' : 'login');
}

// Show an inline error for a specific signup step without shaking the whole panel
function showSignupStepError(step, message) {
    const stepDiv = document.getElementById(`step-${step}`);
    if (!stepDiv) return;
    let errEl = stepDiv.querySelector('.step-inline-error');
    if (!errEl) {
        errEl = document.createElement('div');
        errEl.className = 'step-inline-error error-msg';
        stepDiv.querySelector('.step-navigation').before(errEl);
    }
    errEl.innerText = message;
    setTimeout(() => { if (errEl) errEl.innerText = ''; }, 3000);
}

// Clear signup error messages across all steps
function clearSignupError() {
    const msgs = ['signup-error-msg', ...Array.from(document.querySelectorAll('.step-inline-error'))];
    msgs.forEach(id => {
        const el = typeof id === 'string' ? document.getElementById(id) : id;
        if (el) el.innerText = '';
    });
}

function triggerSuccessAnimation() {
    const overlay = document.getElementById('lockerOverlay');
    const door = document.querySelector('.locker-door');

    // Show overlay
    overlay.classList.add('active');

    // Begin spinning wheel & retracting bolts
    door.classList.add('animating');

    // After wheel spins (1.5s), zoom the door to simulate walking through it
    setTimeout(() => {
        door.classList.add('animating-zoom');

        // After zoom completes (1s), redirect to dashboard
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1100);
    }, 1500);
}

// -------------------------------------------------------------------
// REMEMBERED DEVICE LOGIC (Multi-Account)
// -------------------------------------------------------------------

const REM_KEY = 'vault_remembered_users'; // stores JSON array

function getRememberedUsers() {
    try { return JSON.parse(localStorage.getItem(REM_KEY)) || []; }
    catch { return []; }
}

function saveRememberedUsers(arr) {
    localStorage.setItem(REM_KEY, JSON.stringify(arr));
}

function addRememberedUser(username) {
    const users = getRememberedUsers().filter(u => u !== username);
    users.unshift(username); // most-recent first
    saveRememberedUsers(users);
}

function checkRememberedUser() {
    const users = getRememberedUsers();
    const remPanel = document.getElementById('remembered-panel');
    const authToggle = document.getElementById('auth-tabs-toggle');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    if (users.length > 0 && remPanel) {
        remPanel.style.display = 'block';
        if (authToggle) authToggle.style.display = 'none';
        if (loginForm) loginForm.classList.remove('active-form');
        if (signupForm) signupForm.classList.remove('active-form');
        showAccountPicker();
    }
}

function showAccountPicker() {
    const picker = document.getElementById('rem-phase-picker');
    const cred = document.getElementById('rem-phase-cred');
    if (picker) picker.style.display = '';
    if (cred) cred.style.display = 'none';

    // Build account cards
    const grid = document.getElementById('rem-accounts-grid');
    if (!grid) return;
    grid.innerHTML = '';

    getRememberedUsers().forEach(username => {
        const card = document.createElement('div');
        card.className = 'rem-account-card';
        card.innerHTML = `
            <button class="rem-remove-btn" title="Remove" onclick="event.stopPropagation(); removeRememberedUser('${username}')">&#10005;</button>
            <div class="rem-account-avatar">${username.charAt(0).toUpperCase()}</div>
            <span class="rem-account-name">${username}</span>
        `;
        card.addEventListener('click', () => selectAccount(username));
        grid.appendChild(card);
    });
}

function selectAccount(username) {
    window._remSelectedUser = username;
    const picker = document.getElementById('rem-phase-picker');
    const cred = document.getElementById('rem-phase-cred');
    if (picker) picker.style.display = 'none';
    if (cred) cred.style.display = '';

    const avatar = document.getElementById('rem-avatar');
    const displayName = document.getElementById('rem-displayname');
    if (avatar) avatar.textContent = username.charAt(0).toUpperCase();
    if (displayName) displayName.textContent = username;

    const errEl = document.getElementById('rem-error-msg');
    if (errEl) errEl.innerText = '';
    const pwEl = document.getElementById('rem-password');
    if (pwEl) pwEl.value = '';

    setAuthType('rem', 'password');
}

async function handleRememberedLogin() {
    const username = window._remSelectedUser;
    if (!username) { showAccountPicker(); return; }

    const passwordInput = document.getElementById('rem-password');
    const password = passwordInput ? passwordInput.value : '';
    const errEl = document.getElementById('rem-error-msg');
    const btn = document.getElementById('rem-submit-btn');
    const panel = document.getElementById('auth-panel');

    if (errEl) errEl.innerText = '';
    if (!password) {
        if (errEl) errEl.innerText = 'Please enter your credential.';
        return;
    }

    btn.innerText = 'Unlocking...';
    btn.disabled = true;

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ username, password, auth_type: currentAuthTypes.rem })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            localStorage.setItem('vault_token', data.token);
            addRememberedUser(username); // refresh recency order
            triggerSuccessAnimation();
        } else {
            if (errEl) errEl.innerText = data.message || 'Incorrect credential.';
            btn.innerText = 'Unlock Vault';
            btn.disabled = false;
            panel.classList.add('error-state');
            setTimeout(() => panel.classList.remove('error-state'), 1200);
            resetPattern('rem');
        }
    } catch (e) {
        if (errEl) errEl.innerText = 'Network error. Try again.';
        btn.innerText = 'Unlock Vault';
        btn.disabled = false;
    }
}

function removeRememberedUser(username) {
    const users = getRememberedUsers().filter(u => u !== username);
    saveRememberedUsers(users);
    if (users.length === 0) {
        clearAllRememberedUsers();
    } else {
        showAccountPicker();
    }
}

function clearAllRememberedUsers() {
    localStorage.removeItem(REM_KEY);
    window._remSelectedUser = null;
    const remPanel = document.getElementById('remembered-panel');
    const authToggle = document.getElementById('auth-tabs-toggle');
    const loginForm = document.getElementById('login-form');
    if (remPanel) remPanel.style.display = 'none';
    if (authToggle) authToggle.style.display = '';
    if (loginForm) loginForm.classList.add('active-form');
    setAuthType('login', 'password');
}

// keep legacy alias in case anything calls it
const clearRememberedUser = clearAllRememberedUsers;

// -------------------------------------------------------------------
// INITIALIZE
// -------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    // Check if a user is remembered on this device
    checkRememberedUser();

    // Set default auth types
    setAuthType('login', 'password');
    setAuthType('signup', 'password');

    // Load some particles for aesthetics
    if (typeof particlesJS !== 'undefined') {
        particlesJS('particles-js', {
            "particles": {
                "number": { "value": 40 },
                "color": { "value": "#8b949e" },
                "opacity": { "value": 0.2 },
                "size": { "value": 3 },
                "line_linked": { "enable": true, "distance": 150, "color": "#8b949e", "opacity": 0.1 },
                "move": { "enable": true, "speed": 1 }
            }
        });
    }
});

// -------------------------------------------------------------------
// FORGOT PASSWORD LOGIC
// -------------------------------------------------------------------

function showForgotPasswordFlow() {
    // Track whether we came from the remembered-user screen
    const remPhaseCred = document.getElementById('rem-phase-cred');
    window._fpCameFromRemembered = !!(remPhaseCred && remPhaseCred.style.display !== 'none');
    window._fpRemUsername = window._remSelectedUser || '';
    switchTab('forgot');
    // Auto-fill username and skip step 1 if coming from remembered screen
    if (window._fpCameFromRemembered && window._fpRemUsername) {
        const usernameEl = document.getElementById('fp-username');
        if (usernameEl) {
            usernameEl.value = window._fpRemUsername;
            fetchSecurityQuestion();
        }
    }
}

function cancelForgotPassword() {
    const forgotPasswordForm = document.getElementById('forgot-password-form');
    const authToggle = document.getElementById('auth-tabs-toggle');
    if (forgotPasswordForm) {
        forgotPasswordForm.classList.remove('active-form');
        forgotPasswordForm.style.display = 'none';
    }
    resetForgotPasswordState();
    // Restore remembered-user screen if that's where we came from
    if (window._fpCameFromRemembered) {
        const remPhaseCred = document.getElementById('rem-phase-cred');
        if (remPhaseCred) remPhaseCred.style.display = 'block';
        if (authToggle) authToggle.style.display = 'none';
    } else {
        if (authToggle) authToggle.style.display = 'flex';
        const loginForm = document.getElementById('login-form');
        if (loginForm) loginForm.classList.add('active-form');
    }
    window._fpCameFromRemembered = false;
}

function resetForgotPasswordState() {
    document.getElementById('fp-step-1').style.display = 'block';
    document.getElementById('fp-step-2').style.display = 'none';
    document.getElementById('fp-step-3').style.display = 'none';

    document.getElementById('fp-username').value = '';
    document.getElementById('fp-sq-answer').value = '';
    document.getElementById('fp-new-password').value = '';

    document.getElementById('fp-error-msg-1').innerText = '';
    document.getElementById('fp-error-msg-2').innerText = '';
    document.getElementById('fp-error-msg-3').innerText = '';
}

async function fetchSecurityQuestion() {
    const username = document.getElementById('fp-username').value.trim();
    const errorMsg = document.getElementById('fp-error-msg-1');
    errorMsg.innerText = '';

    if (!username) {
        errorMsg.innerText = "Please enter your username.";
        return;
    }

    try {
        const res = await fetch('/api/user/get-sq', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        const data = await res.json();
        if (data.success) {
            document.getElementById('fp-sq-label').innerText = data.question;
            document.getElementById('fp-step-1').style.display = 'none';
            document.getElementById('fp-step-2').style.display = 'block';
        } else {
            errorMsg.innerText = data.message || "User not found or error occurred.";
        }
    } catch (err) {
        errorMsg.innerText = "Network error connecting to server.";
    }
}

async function verifySQAnswer() {
    const username = document.getElementById('fp-username').value.trim();
    const answer = document.getElementById('fp-sq-answer').value.trim();
    const errorMsg = document.getElementById('fp-error-msg-2');
    errorMsg.innerText = '';

    if (!answer) {
        errorMsg.innerText = "Please enter your answer.";
        return;
    }

    try {
        const res = await fetch('/api/user/verify-sq', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, answer })
        });
        const data = await res.json();
        if (data.success) {
            document.getElementById('fp-step-2').style.display = 'none';
            document.getElementById('fp-step-3').style.display = 'block';
        } else {
            errorMsg.innerText = data.message || "Incorrect answer, please try again.";
        }
    } catch (err) {
        errorMsg.innerText = "Network error connecting to server.";
    }
}

async function submitPasswordReset() {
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
}
