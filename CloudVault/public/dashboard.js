// Tab Switching Logic
function switchTab(tabId, element) {
    // 1. Update active state on nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    element.classList.add('active');

    // 2. Hide all content tabs
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.classList.remove('active-tab');
    });

    // 3. Show selected tab
    document.getElementById(`tab-${tabId}`).classList.add('active-tab');

    // 4. Load data for specific tabs on demand
    if (tabId === 'settings') {
        loadUserProfile();
    } else if (tabId === 'trash') {
        loadTrash();
    } else if (tabId === 'admin') {
        if (window.loadAdminUsers) window.loadAdminUsers();
    }
}

// Upload Trigger
function triggerUpload() {
    document.getElementById('file-upload-input').click();
}

async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Reset input so the same file can be uploaded again if needed
    event.target.value = '';

    const isMobile = window.innerWidth <= 768;

    // ── Sidebar progress (desktop) ──────────────────────────────────
    const progressContainer = document.getElementById('sidebar-upload-progress');
    const filenameEl = document.getElementById('sup-filename');
    const progressBar = document.getElementById('sup-bar');
    const statusText = document.getElementById('sup-percent');

    if (!isMobile) {
        filenameEl.textContent = file.name;
        progressBar.style.width = '0%';
        progressBar.style.background = 'linear-gradient(90deg, var(--primary), var(--secondary))';
        statusText.textContent = '0%';
        statusText.style.color = 'var(--primary)';
        progressContainer.classList.remove('hidden');
    }

    // ── Mobile upload toast ─────────────────────────────────────────
    const mobileToast = document.getElementById('mobile-upload-toast');
    const mobBar = document.getElementById('mob-up-bar');
    const mobPercent = document.getElementById('mob-up-percent');
    const mobFilename = document.getElementById('mob-up-filename');

    if (isMobile && mobileToast) {
        mobFilename.textContent = file.name;
        mobBar.style.width = '0%';
        mobBar.style.background = 'linear-gradient(90deg, #58a6ff, #3fb950)';
        mobPercent.textContent = '0%';
        mobPercent.style.color = '#58a6ff';
        // Slide-up animation
        mobileToast.style.display = 'block';
        requestAnimationFrame(() => {
            mobileToast.style.opacity = '1';
            mobileToast.style.transform = 'translateY(0)';
        });
    }

    const formData = new FormData();
    formData.append('file', file);

    const token = localStorage.getItem('vault_token');

    // Safety check - redirect to login if no token
    if (!token) {
        alert("Session expired. Please log in again.");
        window.location.href = 'index.html';
        return;
    }

    function hideMobileToast(isError) {
        if (!mobileToast) return;
        if (isError) {
            mobPercent.textContent = 'Upload Failed';
            mobPercent.style.color = '#ff6b6b';
            mobBar.style.background = '#ff6b6b';
        }
        setTimeout(() => {
            mobileToast.style.opacity = '0';
            mobileToast.style.transform = 'translateY(20px)';
            setTimeout(() => { mobileToast.style.display = 'none'; }, 350);
        }, isError ? 3000 : 1000);
    }

    try {
        await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.upload.addEventListener("progress", (e) => {
                if (e.lengthComputable) {
                    const percentComplete = Math.round((e.loaded / e.total) * 100);
                    // Update sidebar (desktop)
                    if (!isMobile) {
                        progressBar.style.width = percentComplete + '%';
                        statusText.textContent = percentComplete + '%';
                    }
                    // Update mobile toast
                    if (isMobile && mobBar) {
                        mobBar.style.width = percentComplete + '%';
                        mobPercent.textContent = percentComplete + '%';
                    }
                }
            });

            xhr.addEventListener("load", () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve(JSON.parse(xhr.responseText));
                } else {
                    reject(new Error(`Upload failed with status ${xhr.status}`));
                }
            });

            xhr.addEventListener("error", () => reject(new Error("Network Error")));
            xhr.addEventListener("abort", () => reject(new Error("Upload Aborted")));

            xhr.open("POST", "/api/upload");
            // Important: attach the JWT token for backend authentication
            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            xhr.setRequestHeader('ngrok-skip-browser-warning', 'true');
            xhr.send(formData);
        });

        // Upload Success
        if (isMobile) {
            hideMobileToast(false);
        }
        setTimeout(() => {
            if (!isMobile) progressContainer.classList.add('hidden');
            loadFiles(); // Refresh the list
        }, 1000);

    } catch (error) {
        console.error("Upload error:", error);
        if (isMobile) {
            hideMobileToast(true);
        } else {
            statusText.textContent = "Failed";
            statusText.style.color = "var(--error)";
            progressBar.style.background = "var(--error)";
            // Keep error visible for a few seconds before hiding
            setTimeout(() => progressContainer.classList.add('hidden'), 3000);
        }
    }
}

function logout() {
    const overlay = document.getElementById('lockerOverlay');
    const door = document.querySelector('.locker-door');

    // If overlay doesn't exist (e.g., error in HTML), fallback to immediate logout
    if (!overlay || !door) {
        finalizeLogout();
        return;
    }

    // Show overlay
    overlay.classList.add('active');

    // Begin reverse animation (all initial states now handled by CSS 'both')
    door.classList.add('animating-reverse');

    // Sequence: 0.5s fade, 1.5s lock = 2.0s total. Redirect after 2.1s.
    setTimeout(() => {
        finalizeLogout();
    }, 2100);
}

function finalizeLogout() {
    localStorage.removeItem('vault_token');
    window.location.href = 'index.html';
}

// -------------------------------------------------------------------
// Account Status Polling (Blocked / Deleted detection)
// -------------------------------------------------------------------
let _accountStatusPollInterval = null;
let _accountStatusLogoutTimer = null;
let _accountStatusCountdownInterval = null;
let _accountStatusTriggered = false;

function startAccountStatusPolling() {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    // Poll every 30 seconds
    _accountStatusPollInterval = setInterval(async () => {
        if (_accountStatusTriggered) return; // Already triggered

        const tk = localStorage.getItem('vault_token');
        if (!tk) return;

        try {
            const res = await fetch('/api/user/profile', {
                headers: {
                    'Authorization': `Bearer ${tk}`,
                    'ngrok-skip-browser-warning': 'true'
                }
            });

            if (res.status === 404) {
                // Account was deleted
                triggerAccountStatusModal('deleted');
            } else if (res.ok) {
                const data = await res.json();
                if (data.success && data.user && data.user.blocked) {
                    // Account was blocked
                    triggerAccountStatusModal('blocked');
                }
            } else if (res.status === 401 || res.status === 403) {
                // Token invalid / expired — silent logout
                finalizeLogout();
            }
        } catch (err) {
            // Network error — ignore, will retry next interval
        }
    }, 30000);
}

function stopAccountStatusPolling() {
    if (_accountStatusPollInterval) {
        clearInterval(_accountStatusPollInterval);
        _accountStatusPollInterval = null;
    }
}

function triggerAccountStatusModal(type) {
    if (_accountStatusTriggered) return;
    _accountStatusTriggered = true;

    stopAccountStatusPolling();

    const overlay = document.getElementById('account-status-overlay');
    const icon = document.getElementById('accs-icon');
    const title = document.getElementById('accs-title');
    const msg = document.getElementById('accs-msg');
    const countdown = document.getElementById('accs-countdown');

    if (!overlay) { finalizeLogout(); return; }

    if (type === 'blocked') {
        icon.textContent = '🚫';
        title.textContent = 'Account Suspended';
        msg.textContent = 'Your account has been suspended by an administrator. You have been logged out for security reasons.';
    } else {
        icon.textContent = '🗑️';
        title.textContent = 'Account Deleted';
        msg.textContent = 'Your account has been permanently removed by an administrator. You will now be logged out.';
    }

    // Show the overlay with fade-in
    overlay.style.display = 'flex';
    requestAnimationFrame(() => { overlay.style.opacity = '1'; });

    // 5-second countdown before auto-logout
    let secs = 5;
    countdown.textContent = `Logging out in ${secs}s...`;
    _accountStatusCountdownInterval = setInterval(() => {
        secs--;
        if (secs <= 0) {
            clearInterval(_accountStatusCountdownInterval);
            finalizeLogout();
        } else {
            countdown.textContent = `Logging out in ${secs}s...`;
        }
    }, 1000);
}


function formatBytes(bytes, decimals = 2) {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

// -------------------------------------------------------------------
// Floating Audio Player Logic
// -------------------------------------------------------------------

let fapAudio = null;
let fapIsDragging = false;

document.addEventListener('DOMContentLoaded', () => {
    fapAudio = document.getElementById('fap-audio-element');
    const fapProgressContainer = document.getElementById('fap-progress-container');
    const fapProgress = document.getElementById('fap-progress');
    const fapTime = document.getElementById('fap-time');
    const fapVolume = document.getElementById('fap-volume-slider');

    if (!fapAudio) return;

    // Time Update Event
    fapAudio.addEventListener('timeupdate', () => {
        if (!fapAudio.duration) return;

        // Update Progress Bar if not scrubbing
        if (!fapIsDragging) {
            const percent = (fapAudio.currentTime / fapAudio.duration) * 100;
            fapProgress.style.width = `${percent}%`;
        }

        // Update Text
        fapTime.textContent = `${formatTime(fapAudio.currentTime)} / ${formatTime(fapAudio.duration)}`;
    });

    // Handle end of song
    fapAudio.addEventListener('ended', () => {
        const playIcon = document.getElementById('fap-play-icon');
        const pauseIcon = document.getElementById('fap-pause-icon');
        playIcon.style.display = 'inline-block';
        pauseIcon.style.display = 'none';
        fapProgress.style.width = '100%';
    });

    // Wait for metadata to load total duration
    fapAudio.addEventListener('loadedmetadata', () => {
        fapTime.textContent = `0:00 / ${formatTime(fapAudio.duration)}`;
    });

    // Play/Pause sync
    fapAudio.addEventListener('play', () => {
        document.getElementById('fap-play-icon').style.display = 'none';
        document.getElementById('fap-pause-icon').style.display = 'inline-block';
    });
    fapAudio.addEventListener('pause', () => {
        document.getElementById('fap-play-icon').style.display = 'inline-block';
        document.getElementById('fap-pause-icon').style.display = 'none';
    });

    // Volume Slider
    fapVolume.addEventListener('input', (e) => {
        fapAudio.volume = e.target.value;
    });

    // Click/Drag on Progress Bar
    function seekToPosition(e) {
        const rect = fapProgressContainer.getBoundingClientRect();
        let posX = e.clientX - rect.left;
        posX = Math.max(0, Math.min(posX, rect.width)); // Clamp
        const percent = posX / rect.width;

        if (fapAudio.duration) {
            fapAudio.currentTime = percent * fapAudio.duration;
            fapProgress.style.width = `${percent * 100}%`;
        }
    }

    fapProgressContainer.addEventListener('mousedown', (e) => {
        fapIsDragging = true;
        seekToPosition(e);
    });

    document.addEventListener('mousemove', (e) => {
        if (fapIsDragging) seekToPosition(e);
    });

    document.addEventListener('mouseup', () => {
        fapIsDragging = false;
    });

    // --- Drag and Drop Logic for the Player UI ---
    const playerUI = document.getElementById('floating-audio-player');
    const playerHeader = playerUI.querySelector('.fap-header');

    let isDraggingWindow = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let initialLeft = 0;
    let initialTop = 0;
    let inactivityTimer = null;
    let isMinimized = false;

    function resetInactivityTimer() {
        if (isMinimized) return; // Don't reset if already minimized
        clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
            minimizePlayer();
        }, 5000);
    }

    window.minimizePlayer = function () {
        if (isMinimized || !playerUI.classList.contains('active')) return;
        isMinimized = true;
        playerUI.classList.add('minimized');
        clearTimeout(inactivityTimer);
    };

    window.maximizePlayer = function () {
        if (!isMinimized) return;
        isMinimized = false;
        playerUI.classList.remove('minimized');
        resetInactivityTimer();
    };

    // Initial timer
    resetInactivityTimer();

    const startDrag = (clientX, clientY) => {
        if (isMinimized) return;
        isDraggingWindow = true;
        playerUI.style.transition = 'none';
        const rect = playerUI.getBoundingClientRect();
        playerUI.style.right = 'auto';
        playerUI.style.bottom = 'auto';
        playerUI.style.left = rect.left + 'px';
        playerUI.style.top = rect.top + 'px';
        dragStartX = clientX;
        dragStartY = clientY;
        initialLeft = rect.left;
        initialTop = rect.top;
        document.body.style.userSelect = 'none';
        resetInactivityTimer();
    };

    const moveDrag = (clientX, clientY) => {
        if (!isDraggingWindow) return;
        const dx = clientX - dragStartX;
        const dy = clientY - dragStartY;
        let newLeft = initialLeft + dx;
        let newTop = initialTop + dy;
        const maxX = window.innerWidth - playerUI.offsetWidth;
        const maxY = window.innerHeight - playerUI.offsetHeight;
        newLeft = Math.max(0, Math.min(newLeft, maxX));
        newTop = Math.max(0, Math.min(newTop, maxY));
        playerUI.style.left = newLeft + 'px';
        playerUI.style.top = newTop + 'px';
        resetInactivityTimer();
    };

    const endDrag = () => {
        if (isDraggingWindow) {
            isDraggingWindow = false;
            document.body.style.userSelect = '';
            resetInactivityTimer();
        }
    };

    // Mouse Events
    playerHeader.addEventListener('mousedown', (e) => {
        if (e.target.closest('.fap-close') || e.target.closest('.fap-minimize')) return;
        startDrag(e.clientX, e.clientY);
    });
    document.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
    document.addEventListener('mouseup', endDrag);

    // Touch Events
    playerHeader.addEventListener('touchstart', (e) => {
        if (e.target.closest('.fap-close') || e.target.closest('.fap-minimize')) return;
        const touch = e.touches[0];
        startDrag(touch.clientX, touch.clientY);
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
        if (!isDraggingWindow) return;
        const touch = e.touches[0];
        moveDrag(touch.clientX, touch.clientY);
    }, { passive: true });
    document.addEventListener('touchend', endDrag);

    // Reset timer on any UI interaction
    playerUI.addEventListener('click', resetInactivityTimer);
    document.getElementById('fap-volume-slider').addEventListener('input', resetInactivityTimer);
});

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
}

function openAudioPlayer(url, title) {
    const playerUI = document.getElementById('floating-audio-player');
    const titleEl = document.getElementById('fap-title');

    if (!fapAudio || !playerUI) return;

    // Load new source
    fapAudio.src = url;
    fapAudio.volume = document.getElementById('fap-volume-slider').value;
    titleEl.textContent = title;
    titleEl.title = title;

    // Reset UI
    document.getElementById('fap-progress').style.width = '0%';
    document.getElementById('fap-time').textContent = '0:00 / 0:00';

    // Show panel (restore transition for the slide-up effect)
    playerUI.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    playerUI.classList.add('active');
    
    // Reset minimized state if it was minimized
    if (typeof maximizePlayer === 'function') maximizePlayer();

    // Play
    fapAudio.play().catch(e => console.error("Audio playback failed", e));
}

function toggleAudioPlay() {
    if (!fapAudio) return;
    if (fapAudio.paused) {
        fapAudio.play();
    } else {
        fapAudio.pause();
    }
}

function skipAudio(seconds) {
    if (!fapAudio || !fapAudio.duration) return;
    fapAudio.currentTime = Math.max(0, Math.min(fapAudio.duration, fapAudio.currentTime + seconds));
}

function closeAudioPlayer() {
    const playerUI = document.getElementById('floating-audio-player');
    if (playerUI) playerUI.classList.remove('active');

    if (fapAudio) {
        fapAudio.pause();
        fapAudio.src = '';
    }

    // Reset inline positioning so it goes back to the corner next time
    setTimeout(() => {
        if (playerUI) {
            playerUI.style.left = '';
            playerUI.style.top = '';
            playerUI.style.right = '20px';
            playerUI.style.bottom = '20px';
        }
    }, 400); // After sliding out animation completes
}

// -------------------------------------------------------------------
// Settings / User Profile Logic
// -------------------------------------------------------------------

const SECURITY_QUESTION_MAP = {
    pet: 'What was the name of your first pet?',
    school: 'What school did you first attend?',
    mother: "What is your mother's maiden name?",
    city: 'What city were you born in?',
    car: 'What was the make of your first car?',
};

let currentUserSqFull = '';

function toggleMobileSettings(formId) {
    // Only toggle on mobile
    if (window.innerWidth > 768) return;

    const form = document.getElementById(formId);
    if (!form) return;

    if (form.classList.contains('mobile-show')) {
        form.classList.remove('mobile-show');
    } else {
        form.classList.add('mobile-show');
    }
}

async function loadUserProfile() {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    try {
        const res = await fetch('/api/user/profile', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });
        const data = await res.json();
        if (!data.success) return;

        const u = data.user;

        // Avatar (first letter of name)
        const avatar = document.getElementById('settings-avatar');
        if (avatar) avatar.textContent = (u.name || u.username || '?').charAt(0);

        const homeAvatar = document.getElementById('home-mobile-avatar');
        if (homeAvatar) {
            homeAvatar.textContent = (u.name || u.username || '?').charAt(0);
            homeAvatar.style.display = 'flex';
            homeAvatar.style.alignItems = 'center';
            homeAvatar.style.justifyContent = 'center';
            homeAvatar.style.fontWeight = 'bold';
            homeAvatar.style.color = '#fff';
            homeAvatar.style.fontSize = '1.2rem';
        }

        // Profile info
        const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };

        setTxt('settings-name', u.name);
        setTxt('settings-username', '@' + u.username);
        setTxt('settings-email', u.email);

        // Format date
        if (u.dob) {
            const dobDate = new Date(u.dob);
            setTxt('settings-dob', dobDate.toLocaleDateString('default', { day: 'numeric', month: 'long', year: 'numeric' }));
        }

        // Member since
        if (u.created_at) {
            const since = new Date(u.created_at).toLocaleDateString('default', { month: 'long', year: 'numeric' });
            setTxt('settings-member-since', 'Member since ' + since);
        }

        // Security question
        const sqLabel = SECURITY_QUESTION_MAP[u.security_question] || u.security_question || '-';
        setTxt('settings-security-q', sqLabel);

        // Save for forgot password usage
        currentUserSqFull = sqLabel;

        // Also refresh storage display
        loadStorageUsage();

        // Check for Admin user
        const adminBtn = document.getElementById('nav-admin');
        if (adminBtn && u.username === 'Admin@777') {
            adminBtn.style.display = 'flex';
            adminBtn.classList.remove('hidden');
        }

    } catch (err) {
        console.error('Failed to load user profile', err);
    }
}

async function loadStorageUsage() {
    const TOTAL_GB = 25;
    const TOTAL_BYTES = TOTAL_GB * 1024 * 1024 * 1024;
    const token = localStorage.getItem('vault_token');
    if (!token) return;
    try {
        const res = await fetch('/api/files', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });
        const data = await res.json();
        const files = Array.isArray(data.files) ? data.files : (Array.isArray(data) ? data : []);
        const usedBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
        const usedGB = usedBytes / (1024 * 1024 * 1024);
        const pct = Math.min(100, (usedBytes / TOTAL_BYTES) * 100);

        const usedDisplay = document.getElementById('storage-used-display');
        const pctDisplay = document.getElementById('storage-pct-display');
        const bar = document.getElementById('storage-bar');

        if (usedDisplay) usedDisplay.textContent = usedGB < 0.01 ? '< 0.01 GB' : usedGB.toFixed(2) + ' GB';
        if (pctDisplay) pctDisplay.textContent = pct < 0.01 ? '< 0.01%' : pct.toFixed(2) + '%';
        if (bar) {
            // Delay so CSS transition plays after display
            setTimeout(() => { bar.style.width = pct + '%'; }, 100);

            // Color shifts red when nearly full
            if (pct > 90) {
                bar.style.background = 'linear-gradient(90deg, #f85149, #ff6b6b)';
            } else if (pct > 70) {
                bar.style.background = 'linear-gradient(90deg, #e3b341, #f0a500)';
            } else {
                bar.style.background = 'linear-gradient(90deg, var(--primary), #3fb950)';
            }
        }
    } catch (err) {
        console.error('Failed to load storage usage', err);
    }
}

function showForgotPassword() {
    const step1 = document.getElementById('cp-step1');
    const step1sq = document.getElementById('cp-forgot-password');
    const sqLabel = document.getElementById('cp-sq-label');

    if (step1) step1.style.display = 'none';
    if (step1sq) step1sq.style.display = 'block';
    if (sqLabel) sqLabel.textContent = currentUserSqFull || 'What is your security answer?';

    // reset recovery state
    isRecoveredViaSq = false;
    recoveredSqAnswer = '';
}

function hideForgotPassword() {
    const step1 = document.getElementById('cp-step1');
    const step1sq = document.getElementById('cp-forgot-password');

    if (step1) step1.style.display = 'block';
    if (step1sq) step1sq.style.display = 'none';
}

let isRecoveredViaSq = false;
let recoveredSqAnswer = '';

async function verifySecurityAnswer() {
    const answerInput = document.getElementById('cp-sq-answer');
    const msgEl = document.getElementById('cp-sq-verify-msg');
    const answer = answerInput ? answerInput.value : '';

    msgEl.className = 'settings-msg';
    msgEl.textContent = '';

    if (!answer) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Please enter your answer.';
        return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch('/api/user/verify-sq', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ answer })
        });

        const data = await res.json();

        if (data.success) {
            isRecoveredViaSq = true;
            recoveredSqAnswer = answer;

            // hide security question, show step 2
            document.getElementById('cp-forgot-password').style.display = 'none';
            const step2 = document.getElementById('cp-new-fields');
            if (step2) {
                step2.style.display = 'block';
                const firstInput = step2.querySelector('input, select');
                if (firstInput) firstInput.focus();
            }
            feather.replace();
        } else {
            msgEl.classList.add('error');
            msgEl.textContent = data.message || 'Incorrect answer.';
        }
    } catch (err) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Server error. Please try again.';
    }
}

async function verifyIdentity(prefix) {
    const hiddenInput = document.getElementById(`${prefix}-current-value`);
    const directInput = document.getElementById(prefix === 'cp' ? 'cp-current' : 'sq-password');
    const credential = (hiddenInput && hiddenInput.value) ? hiddenInput.value
        : (directInput ? directInput.value : '');

    const msgEl = document.getElementById(`${prefix}-verify-msg`);
    msgEl.className = 'settings-msg';
    msgEl.textContent = '';

    if (!credential) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Please enter your current credential first.';
        return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch('/api/user/verify', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ credential })
        });
        const data = await res.json();
        if (data.success) {
            isRecoveredViaSq = false; // Reset just in case

            // Hide Step 1, show Step 2
            const step1 = document.getElementById(`${prefix}-step1`);
            const step2 = document.getElementById(`${prefix}-new-fields`);
            if (step1) step1.style.display = 'none';
            if (step2) {
                step2.style.display = 'block';
                // Auto-focus first input in Step 2
                const firstInput = step2.querySelector('input, select');
                if (firstInput) firstInput.focus();
            }
            feather.replace();
        } else {
            msgEl.classList.add('error');
            msgEl.textContent = data.message || 'Incorrect credential.';
        }
    } catch (e) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Server error. Please try again.';
    }
}

async function changePassword() {
    // Read verifying credential (Step 1)
    const curHidden = document.getElementById('cp-current-value');
    const curDirect = document.getElementById('cp-current');
    const currentPwd = (curHidden && curHidden.value) ? curHidden.value
        : (curDirect ? curDirect.value : '');

    // Read new credential (Step 2 - any auth type)
    const newHidden = document.getElementById('cp-new-value');
    const newDirect = document.getElementById('cp-new-main');
    const newPwd = (newHidden && newHidden.value) ? newHidden.value
        : (newDirect ? newDirect.value : '');

    // Confirm is only needed for plain password type
    const confirmGroup = document.getElementById('cp-confirm-group');
    const isConfirmVisible = confirmGroup && confirmGroup.style.display !== 'none';
    const confirmPwd = isConfirmVisible ? (document.getElementById('cp-confirm')?.value || '') : newPwd;

    const msgEl = document.getElementById('cp-message');
    msgEl.className = 'settings-msg';
    msgEl.textContent = '';

    if (!isRecoveredViaSq && !currentPwd) {
        msgEl.classList.add('error'); msgEl.textContent = 'Please complete both steps.'; return;
    }
    if (!newPwd) {
        msgEl.classList.add('error'); msgEl.textContent = 'Please provide a new credential.'; return;
    }
    if (isConfirmVisible && newPwd !== confirmPwd) {
        msgEl.classList.add('error'); msgEl.textContent = 'New passwords do not match.'; return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        let endpoint = '/api/user/password';
        let bodyPayload = { currentPassword: currentPwd, newPassword: newPwd };

        if (isRecoveredViaSq) {
            endpoint = '/api/user/password-reset-sq';
            bodyPayload = { securityAnswer: recoveredSqAnswer, newPassword: newPwd };
        }

        const res = await fetch(endpoint, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify(bodyPayload)
        });
        const data = await res.json();
        if (data.success) {
            msgEl.classList.add('success');
            msgEl.textContent = '✓ Credential updated successfully!';
            // Clear inputs
            if (curHidden) curHidden.value = '';
            if (curDirect) curDirect.value = '';
            if (newHidden) newHidden.value = '';
            if (newDirect) newDirect.value = '';
            const cpSqAnswer = document.getElementById('cp-sq-answer');
            if (cpSqAnswer) cpSqAnswer.value = '';
            const cp2Confirm = document.getElementById('cp-confirm');
            if (cp2Confirm) cp2Confirm.value = '';

            // cleanup state
            isRecoveredViaSq = false;
            recoveredSqAnswer = '';
        } else {
            msgEl.classList.add('error');
            msgEl.textContent = data.message;
        }
    } catch (e) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Server error. Please try again.';
    }
}

async function changeSecurityQuestion() {
    // Read from the unified hidden value input
    const hiddenInput = document.getElementById('sq-current-value');
    const directInput = document.getElementById('sq-password');
    const password = (hiddenInput && hiddenInput.value) ? hiddenInput.value
        : (directInput ? directInput.value : '');
    const question = document.getElementById('sq-question').value;
    const answer = document.getElementById('sq-answer').value;
    const msgEl = document.getElementById('sq-message');

    msgEl.className = 'settings-msg';
    msgEl.textContent = '';

    if (!password || !question || !answer) {
        msgEl.classList.add('error'); msgEl.textContent = 'Please verify your identity and fill all fields.'; return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch('/api/user/security', {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ currentPassword: password, security_question: question, security_answer: answer })
        });
        const data = await res.json();
        if (data.success) {
            msgEl.classList.add('success');
            msgEl.textContent = '✓ Security question updated!';
            if (hiddenInput) hiddenInput.value = '';
            if (directInput) directInput.value = '';
            document.getElementById('sq-answer').value = '';
            loadUserProfile();
        } else {
            msgEl.classList.add('error');
            msgEl.textContent = data.message;
        }
    } catch (e) {
        msgEl.classList.add('error');
        msgEl.textContent = 'Server error. Please try again.';
    }
}

// -------------------------------------------------------------------
// Settings Multi-Auth Verification Logic
// -------------------------------------------------------------------

const settingsPatternState = {}; // keyed by prefix (cp or sq)

function setSettingsAuth(prefix, authType, tabBtn) {
    // Update active tab
    const tabs = tabBtn.closest('.settings-auth-tabs').querySelectorAll('.settings-auth-tab');
    tabs.forEach(t => t.classList.remove('active'));
    tabBtn.classList.add('active');

    // Determine correct hidden input and container IDs
    // For 'cp-new', use cp-new-value / cp-new-auth-container.
    // For others, use ${prefix}-current-value / ${prefix}-auth-container.
    const isNewCred = prefix === 'cp-new';
    const hiddenId = isNewCred ? 'cp-new-value' : `${prefix}-current-value`;
    const containerId = isNewCred ? 'cp-new-auth-container' : `${prefix}-auth-container`;

    const hiddenInput = document.getElementById(hiddenId);
    if (hiddenInput) hiddenInput.value = '';

    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    // Show/hide confirm field (only needed for plain password)
    const confirmGroup = document.getElementById('cp-confirm-group');
    if (confirmGroup) confirmGroup.style.display = authType === 'password' ? '' : 'none';
    if (authType === 'password') {
        const inp = document.createElement('input');
        inp.type = 'password';
        // For new-credential prefix use cp-new-main; for verify prefix use legacy IDs
        inp.id = isNewCred ? 'cp-new-main' : (prefix === 'cp' ? 'cp-current' : 'sq-password');
        inp.placeholder = isNewCred ? 'Enter new password' : 'Enter current password';
        inp.className = 'settings-auth-input';
        inp.addEventListener('input', () => { if (hiddenInput) hiddenInput.value = inp.value; });
        container.appendChild(inp);
    } else if (authType === 'pin') {
        const pinHtml = `
            <div class="settings-pin-container">
                <input type="password" inputmode="numeric" class="settings-pin-display" id="${prefix}-pin-display"
                    placeholder="••••" maxlength="8">
                <div class="settings-pin-grid">
                    ${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'C'].map(k => {
            if (k === '⌫') return `<button class="settings-pin-btn" onclick="settingsPinAppendTo('${prefix}', '${hiddenId}', 'back', event)">⌫</button>`;
            if (k === 'C') return `<button class="settings-pin-btn" style="color:#f85149" onclick="settingsPinAppendTo('${prefix}', '${hiddenId}', 'clear', event)">C</button>`;
            return `<button class="settings-pin-btn" onclick="settingsPinAppendTo('${prefix}', '${hiddenId}', '${k}', event)">${k}</button>`;
        }).join('')}
                </div>
            </div>`;
        container.innerHTML = pinHtml;
        // Wire keyboard input for the PIN display (filter to numbers only)
        const pinDisplay = document.getElementById(`${prefix}-pin-display`);
        if (pinDisplay) {
            pinDisplay.addEventListener('input', () => {
                // Strip non-numeric characters
                pinDisplay.value = pinDisplay.value.replace(/\D/g, '').slice(0, 8);
                if (hiddenInput) hiddenInput.value = pinDisplay.value;
            });
            pinDisplay.addEventListener('keydown', (e) => {
                // Allow: Backspace, Tab, arrows, Delete
                const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'];
                if (allowed.includes(e.key)) return;
                // Block non-digit keys
                if (!/^\d$/.test(e.key)) e.preventDefault();
            });
        }
    } else if (authType === 'pattern') {
        const patHtml = `
            <div class="settings-pattern-wrapper">
                <div class="settings-pattern-lock" id="${prefix}-pattern-lock">
                    <div class="settings-pattern-grid" id="${prefix}-pattern-grid"></div>
                    <svg class="pattern-lines" id="${prefix}-pattern-svg"></svg>
                </div>
                <input type="hidden" id="${prefix}-pattern-val">
            </div>
            <button type="button" style="margin-top:6px; background:none; border:none; color:var(--text-muted); font-size:0.8rem; cursor:pointer; font-family:inherit;" onclick="initSettingsPattern('${prefix}')">↺ Reset Pattern</button>`;
        container.innerHTML = patHtml;
        initSettingsPattern(prefix);
    }
}

function settingsPinAppend(prefix, digit) {
    const display = document.getElementById(`${prefix}-pin-display`);
    const hidden = document.getElementById(`${prefix}-current-value`);
    if (display && display.value.length < 8) {
        display.value += digit;
        if (hidden) hidden.value = display.value;
    }
}

function settingsPinBack(prefix) {
    const display = document.getElementById(`${prefix}-pin-display`);
    const hidden = document.getElementById(`${prefix}-current-value`);
    if (display) {
        display.value = display.value.slice(0, -1);
        if (hidden) hidden.value = display.value;
    }
}

function settingsPinClear(prefix) {
    const display = document.getElementById(`${prefix}-pin-display`);
    const hidden = document.getElementById(`${prefix}-current-value`);
    if (display) display.value = '';
    if (hidden) hidden.value = '';
}

// Generic PIN handler supporting explicit hiddenId (used for cp-new credential type)
function settingsPinAppendTo(prefix, hiddenId, action, event) {
    if (event) event.preventDefault();
    const display = document.getElementById(`${prefix}-pin-display`);
    const hidden = document.getElementById(hiddenId);
    if (!display) return;
    if (action === 'back') {
        display.value = display.value.slice(0, -1);
    } else if (action === 'clear') {
        display.value = '';
    } else if (display.value.length < 8) {
        display.value += action;
    }
    if (hidden) hidden.value = display.value;
}

function initSettingsPattern(prefix) {
    settingsPatternState[prefix] = { path: [], isDrawing: false };

    const grid = document.getElementById(`${prefix}-pattern-grid`);
    const svg = document.getElementById(`${prefix}-pattern-svg`);
    const lockBox = document.getElementById(`${prefix}-pattern-lock`);
    if (!grid || !svg || !lockBox) return;

    grid.innerHTML = '';
    svg.innerHTML = '';

    for (let i = 1; i <= 9; i++) {
        const dot = document.createElement('div');
        dot.className = 'settings-pattern-dot';
        dot.dataset.val = i;
        dot.addEventListener('mousedown', (e) => { e.preventDefault(); settingsPatternStart(prefix, i, dot); });
        dot.addEventListener('touchstart', (e) => { e.preventDefault(); settingsPatternStart(prefix, i, dot); }, { passive: false });
        grid.appendChild(dot);
    }

    const stopper = () => settingsPatternStop(prefix);
    document.addEventListener('mouseup', stopper);
    document.addEventListener('touchend', stopper);

    const RADIUS = 22;
    const handleMove = (cx, cy) => {
        if (!settingsPatternState[prefix]?.isDrawing) return;
        settingsPatternDrawLine(prefix, cx, cy);
        const dots = grid.querySelectorAll('.settings-pattern-dot');
        for (const dot of dots) {
            const r = dot.getBoundingClientRect();
            const dx = r.left + r.width / 2 - cx;
            const dy = r.top + r.height / 2 - cy;
            if (Math.hypot(dx, dy) < RADIUS) {
                settingsPatternContinue(prefix, dot.dataset.val, dot);
                break;
            }
        }
    };

    lockBox.addEventListener('mousemove', e => handleMove(e.clientX, e.clientY));
    lockBox.addEventListener('touchmove', (e) => { e.preventDefault(); const t = e.touches[0]; handleMove(t.clientX, t.clientY); }, { passive: false });
}

function settingsPatternStart(prefix, val, dotElem) {
    if (!settingsPatternState[prefix]) settingsPatternState[prefix] = { path: [], isDrawing: false };
    settingsPatternState[prefix].path = [];
    settingsPatternState[prefix].isDrawing = true;
    const grid = document.getElementById(`${prefix}-pattern-grid`);
    if (grid) grid.querySelectorAll('.settings-pattern-dot').forEach(d => d.classList.remove('active'));
    const svg = document.getElementById(`${prefix}-pattern-svg`);
    if (svg) svg.innerHTML = '';
    settingsPatternAddDot(prefix, val, dotElem);
}

function settingsPatternContinue(prefix, val, dotElem) {
    const state = settingsPatternState[prefix];
    if (!state?.isDrawing || state.path.includes(val)) return;
    settingsPatternAddDot(prefix, val, dotElem);
}

function settingsPatternAddDot(prefix, val, dotElem) {
    const state = settingsPatternState[prefix];
    state.path.push(val);
    dotElem.classList.add('active');
    const hidden = document.getElementById(`${prefix}-current-value`);
    if (hidden) hidden.value = state.path.join('');
    settingsPatternRenderLines(prefix);
}

function settingsPatternStop(prefix) {
    if (settingsPatternState[prefix]) settingsPatternState[prefix].isDrawing = false;
    settingsPatternRenderLines(prefix);
}

function settingsPatternDrawLine(prefix, cx, cy) {
    settingsPatternRenderLines(prefix, { x: cx, y: cy });
}

function settingsPatternRenderLines(prefix, temp = null) {
    const grid = document.getElementById(`${prefix}-pattern-grid`);
    const svg = document.getElementById(`${prefix}-pattern-svg`);
    const lockBox = document.getElementById(`${prefix}-pattern-lock`);
    const state = settingsPatternState[prefix];
    if (!grid || !svg || !lockBox || !state) return;

    const rect = lockBox.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    const dotsArr = Array.from(grid.children);
    let html = '';
    for (let i = 0; i < state.path.length - 1; i++) {
        const d1 = dotsArr[state.path[i] - 1];
        const d2 = dotsArr[state.path[i + 1] - 1];
        if (!d1 || !d2) continue;
        const r1 = d1.getBoundingClientRect();
        const r2 = d2.getBoundingClientRect();
        html += `<line x1="${r1.left + r1.width / 2 - rect.left}" y1="${r1.top + r1.height / 2 - rect.top}" x2="${r2.left + r2.width / 2 - rect.left}" y2="${r2.top + r2.height / 2 - rect.top}" />`;
    }
    if (temp && state.path.length > 0) {
        const last = dotsArr[state.path[state.path.length - 1] - 1];
        if (last) {
            const r = last.getBoundingClientRect();
            html += `<line x1="${r.left + r.width / 2 - rect.left}" y1="${r.top + r.height / 2 - rect.top}" x2="${temp.x - rect.left}" y2="${temp.y - rect.top}" opacity="0.4" />`;
        }
    }
    svg.innerHTML = html;
}

let userFiles = []; // Global state to hold fetched files
let starredFilesIds = []; // Array of savedAs filenames that are starred
let currentViewMode = 'grid'; // 'grid' or 'list'

// Virtual Folders State
let userFolders = [];
let fileFolderMap = {};
let currentFolder = null; // null means root

async function loadFiles() {
    const token = localStorage.getItem('vault_token');
    if (!token) return logout();

    try {
        // Fetch files, starred status, and folders in parallel
        const [filesRes, starredRes, foldersRes] = await Promise.all([
            fetch('/api/files', { headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' } }),
            fetch('/api/starred', { headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' } }),
            fetch('/api/folders', { headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' } })
        ]);

        const data = await filesRes.json();
        const starredData = await starredRes.json();
        const foldersData = await foldersRes.json();

        if (!filesRes.ok || !data.success || !data.files) {
            document.getElementById('file-grid').innerHTML = '<p class="empty-state">Failed to load files.</p>';
            return;
        }

        userFiles = data.files;
        starredFilesIds = (starredData.files || []).map(f => f.savedAs);

        if (foldersData.success && foldersData.data) {
            userFolders = foldersData.data.folders || [];
            fileFolderMap = foldersData.data.files || {};
        }

        sortFiles(); // Sorts and then calls renderFiles()
        renderRecentFiles();
        loadStarredFiles(); // Update the starred tab

    } catch (err) {
        console.error('Error loading files:', err);
        document.getElementById('file-grid').innerHTML = '<p class="empty-state">Error loading files.</p>';
    }
}

function renderFiles(filesToRender, targetGridId = 'file-grid') {
    const grid = document.getElementById(targetGridId);
    if (!grid) return;
    grid.innerHTML = ''; // Clear current

    // Filter files and handle folders ONLY for the main file grid
    let displayFiles = filesToRender;

    if (targetGridId === 'file-grid') {
        const isRoot = currentFolder === null;

        // Render "Back" button if not in root
        const backBtn = document.getElementById('btn-back-folder');
        if (backBtn) {
            if (isRoot) backBtn.classList.add('hidden');
            else backBtn.classList.remove('hidden');
        }

        // Update Breadcrumb Path
        const pathDisplay = document.getElementById('folder-path-display');
        if (pathDisplay) {
            if (isRoot) {
                pathDisplay.innerHTML = '';
            } else {
                pathDisplay.innerHTML = `
                    <span style="cursor: pointer; color: var(--text-main);" onclick="goBackFolder()">Root</span> 
                    <i data-feather="chevron-right" style="width:16px; height:16px; margin-bottom:-2px;"></i> 
                    ${currentFolder}
                `;
            }
            feather.replace();
        }

        // Filter files based on current folder
        displayFiles = displayFiles.filter(file => {
            const fileFolder = fileFolderMap[file.savedAs] || null;
            return fileFolder === currentFolder;
        });

        // If in root, first render the Folder cards
        if (isRoot && userFolders.length > 0) {
            const folderTemplate = document.getElementById('tpl-folder-card');
            if (folderTemplate) {
                userFolders.forEach(folderName => {
                    const clone = folderTemplate.content.cloneNode(true);

                    clone.querySelector('.file-name').textContent = folderName;
                    clone.querySelector('.file-name').title = folderName;

                    // Make the whole card clickable to enter folder
                    const card = clone.querySelector('.file-card');
                    card.onclick = (e) => {
                        // Don't trigger if they clicked a button inside the card (like delete)
                        if (e.target.closest('button')) return;
                        enterFolder(folderName);
                    };

                    // Delete folder btn binding
                    const delBtn = clone.querySelector('.delete-btn');
                    if (delBtn) {
                        delBtn.onclick = (e) => {
                            e.stopPropagation();
                            deleteFolder(folderName);
                        };
                    }

                    grid.appendChild(clone);
                });
            }
        }
    }

    if (displayFiles.length === 0 && (!userFolders.length || currentFolder !== null)) {
        grid.innerHTML += '<p class="empty-state">No files here.</p>';
        feather.replace();
        return;
    }

    const template = document.getElementById('tpl-file-card');

    displayFiles.forEach(file => {
        const clone = template.content.cloneNode(true);

        // Set details
        const nameHeading = clone.querySelector('.file-name');
        nameHeading.textContent = file.name;
        nameHeading.title = file.name;

        // Add star icon to the name column if starred
        if (starredFilesIds.includes(file.savedAs)) {
            const starIcon = document.createElement('i');
            starIcon.setAttribute('data-feather', 'star');
            starIcon.className = 'name-star-icon';
            clone.querySelector('.file-name-col').appendChild(starIcon);
        }

        // Ensure date formatting is correctly displayed
        const dateObj = new Date(file.created);
        const dateStr = dateObj.toLocaleDateString('default', { day: 'numeric', month: 'short' });

        const dateSpan = clone.querySelector('.file-date');
        if (dateSpan) dateSpan.textContent = dateStr;

        const sizeSpan = clone.querySelector('.file-size');
        if (sizeSpan) sizeSpan.textContent = formatBytes(file.size);

        // File location column text update
        const locSpan = clone.querySelector('.file-location-col span:not(.folder-location-text)');
        if (locSpan) {
            const locFolder = fileFolderMap[file.savedAs];
            locSpan.textContent = locFolder ? locFolder : 'My Vault';
        }

        const locIcon = clone.querySelector('.file-location-col i');
        if (locIcon) {
            locIcon.setAttribute('data-feather', fileFolderMap[file.savedAs] ? 'folder' : 'hard-drive');
        }

        // Set an icon based on extension (NO IMAGE PREVIEWS as requested)
        const iconContainer = clone.querySelector('.file-icon');
        let iconName = 'file';

        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

        if (imageExtensions.includes(file.extension)) iconName = 'image';
        else if (['.mp4', '.mov', '.avi'].includes(file.extension)) iconName = 'video';
        else if (['.mp3', '.wav', '.ogg'].includes(file.extension)) iconName = 'music';
        else if (['.zip', '.rar', '.7z'].includes(file.extension)) iconName = 'archive';
        else if (['.pdf'].includes(file.extension)) iconName = 'file-text';
        else if (['.doc', '.docx'].includes(file.extension)) iconName = 'file-text';
        else if (['.xls', '.xlsx', '.csv'].includes(file.extension)) iconName = 'grid';
        else if (['.js', '.html', '.css', '.json', '.py'].includes(file.extension)) iconName = 'code';

        iconContainer.innerHTML = `<i data-feather="${iconName}"></i>`;

        // Trigger preview on card click (unless clicking a button inside it)
        const fileCardContainer = clone.querySelector('.file-card');
        if (fileCardContainer) {
            fileCardContainer.onclick = (e) => {
                if (e.target.closest('button')) return; // ignore button clicks inside the card
                previewFile(file.savedAs, file.extension);
            };
        }

        // Action Bindings for Dropdown Menu
        const previewBtn = clone.querySelector('.preview-btn');
        if (previewBtn) previewBtn.onclick = () => previewFile(file.savedAs, file.extension);

        clone.querySelector('.download-btn').onclick = () => downloadFile(file.savedAs, file.name);
        clone.querySelector('.delete-btn').onclick = () => deleteFile(file.savedAs);
        clone.querySelector('.rename-btn').onclick = (e) => {
            const row = e.target.closest('.file-card');
            renameFileInline(file.savedAs, file.name, row);
        };

        const starBtn = clone.querySelector('.star-btn');
        if (starBtn) {
            // Check if it's already starred
            if (starredFilesIds.includes(file.savedAs)) {
                starBtn.classList.add('starred');
                starBtn.innerHTML = '<i class="feather-icon" data-feather="star" style="fill: #ffd700; color: #ffd700;"></i> Unstar';
            }

            starBtn.onclick = () => toggleStar(file.savedAs, starBtn);
        }

        const moveBtn = clone.querySelector('.move-btn');
        if (moveBtn) {
            moveBtn.onclick = () => openMoveModal(file.savedAs);
        }

        grid.appendChild(clone);
    });

    // Re-render the new feather icons
    feather.replace();
}

// Preview File function
function previewFile(savedAs, knownExtension) {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    const fileUrl = `${window.location.origin}/api/file/${encodeURIComponent(savedAs)}?token=${encodeURIComponent(token)}`;

    // Use the known extension if passed (reliable), otherwise derive it from savedAs
    const ext = (knownExtension || savedAs.substring(savedAs.lastIndexOf('.'))).toLowerCase();
    const audioTypes = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];

    console.log('[CloudVault] previewFile - savedAs:', savedAs, '| ext:', ext, '| isAudio:', audioTypes.includes(ext));

    if (audioTypes.includes(ext)) {
        // Find the original name to display
        const fileObj = userFiles.find(f => f.savedAs === savedAs);
        const displayName = fileObj ? fileObj.name : savedAs;
        openAudioPlayer(fileUrl, displayName);
        return;
    }

    // Default: Open in new window
    window.open(fileUrl, '_blank');
}

// -------------------------------------------------------------------
// Virtual Folders Logic
// -------------------------------------------------------------------

function createNewFolder() {
    const input = document.getElementById('new-folder-input');
    if (input) input.value = ''; // clear previous
    document.getElementById('create-folder-modal').classList.add('active');
    if (input) input.focus();
}

function closeCreateFolderModal() {
    document.getElementById('create-folder-modal').classList.remove('active');
}

function handleFolderKeyPress(event) {
    if (event.key === 'Enter') {
        confirmCreateFolder();
    }
}

async function confirmCreateFolder() {
    const input = document.getElementById('new-folder-input');
    if (!input) return;

    const folderName = input.value;
    if (!folderName || !folderName.trim()) {
        alert("Please enter a folder name.");
        return;
    }

    const token = localStorage.getItem('vault_token');
    // Save original button text and disable to prevent double clicks
    const btn = document.querySelector('#create-folder-modal .btn-primary');
    const originalText = btn ? btn.textContent : 'Create';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Creating...';
    }

    try {
        const res = await fetch('/api/folders', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ folderName: folderName.trim() })
        });

        const data = await res.json();
        if (data.success) {
            // Update local state and re-render
            userFolders = data.data.folders;
            renderFiles(userFiles);
            closeCreateFolderModal();
        } else {
            alert(data.message);
        }
    } catch (err) {
        console.error('Error creating folder:', err);
        alert('Failed to create folder.');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = originalText;
        }
    }
}

function enterFolder(folderName) {
    currentFolder = folderName;
    renderFiles(userFiles);
}

function goBackFolder() {
    currentFolder = null;
    renderFiles(userFiles);
}

// Move To Modal Logic
let fileToMove = null;

function openMoveModal(savedAs) {
    fileToMove = savedAs;
    document.getElementById('move-modal-filename').textContent = "Moving: " + savedAs;

    // Populate folders list
    const folderList = document.getElementById('move-folder-list');
    folderList.innerHTML = '';

    // Add "Root / My Vault" option
    const rootItem = document.createElement('div');
    rootItem.className = 'folder-list-item';
    rootItem.innerHTML = `<i data-feather="hard-drive" style="width: 16px; height: 16px;"></i> Root / My Vault`;
    rootItem.onclick = () => selectFolderForMove(null, rootItem);
    folderList.appendChild(rootItem);

    // Add all user folders
    userFolders.forEach(folder => {
        const item = document.createElement('div');
        item.className = 'folder-list-item';
        item.innerHTML = `<i data-feather="folder" style="width: 16px; height: 16px;"></i> ${folder}`;
        item.onclick = () => selectFolderForMove(folder, item);
        folderList.appendChild(item);
    });

    // Replace icons
    feather.replace();

    // Reset selection state
    selectedMoveFolder = undefined; // reset
    document.getElementById('move-to-modal').classList.add('active');
}

let selectedMoveFolder = undefined;

function selectFolderForMove(folderName, element) {
    selectedMoveFolder = folderName;
    document.querySelectorAll('.folder-list-item').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
}

function closeMoveModal() {
    fileToMove = null;
    selectedMoveFolder = undefined;
    document.getElementById('move-to-modal').classList.remove('active');
}

async function confirmMoveFile() {
    if (!fileToMove || selectedMoveFolder === undefined) {
        alert('Please select a folder destination.');
        return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch(`/api/file/${encodeURIComponent(fileToMove)}/move`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ targetFolder: selectedMoveFolder })
        });

        const data = await res.json();
        if (data.success) {
            closeMoveModal();
            loadFiles(); // Re-fetch to update mappings
        } else {
            alert(data.message);
        }
    } catch (err) {
        console.error('Error moving file:', err);
        alert('Failed to move file.');
    }
}

// Dropdown Toggle Logic
function toggleDropdown(btnElement, event) {
    event.stopPropagation();

    // Close any currently open dropdowns
    document.querySelectorAll('.dropdown-menu.show').forEach(menu => {
        if (menu !== btnElement.nextElementSibling) {
            menu.classList.remove('show');
        }
    });

    const dropdown = btnElement.nextElementSibling;
    if (dropdown) {
        dropdown.classList.toggle('show');
    }
}

// Close dropdowns when clicking outside
document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu.show').forEach(menu => {
        menu.classList.remove('show');
    });
});



// Action Implementations
function downloadFile(savedAs, originalName) {
    const token = localStorage.getItem('vault_token');

    // Create an invisible anchor to trigger download via Blob
    fetch(`/api/file/${encodeURIComponent(savedAs)}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' }
    })
        .then(res => {
            if (!res.ok) throw new Error('Download failed');
            return res.blob();
        })
        .then(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = originalName;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        })
        .catch(err => {
            console.error('Error downloading file:', err);
            alert('Failed to download file.');
        });
}

let fileToDelete = null;

function deleteFile(savedAs) {
    fileToDelete = savedAs;
    document.getElementById('delete-confirm-modal').classList.add('active');
}

function closeDeleteModal() {
    fileToDelete = null;
    document.getElementById('delete-confirm-modal').classList.remove('active');
}

function confirmDeleteFile() {
    if (!fileToDelete) {
        closeDeleteModal();
        return;
    }

    const token = localStorage.getItem('vault_token');
    fetch(`/api/file/${encodeURIComponent(fileToDelete)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                // If the currently playing audio is the one being deleted, stop it
                if (fapAudio && fapAudio.src && fapAudio.src.includes(encodeURIComponent(fileToDelete))) {
                    closeAudioPlayer();
                }

                closeDeleteModal();
                loadFiles(); // Refresh the list
            } else {
                alert('Failed to move to bin: ' + data.message);
                closeDeleteModal();
            }
        })
        .catch(err => {
            console.error('Error deleting file:', err);
            alert('Error communicating with server.');
            closeDeleteModal();
        });
}

function renameFileInline(savedAs, oldName, rowElement) {
    const nameCol = rowElement.querySelector('.file-name-col');
    const nameHeading = nameCol.querySelector('.file-name');

    // Hide the heading
    nameHeading.style.display = 'none';

    // Create an input
    const input = document.createElement('input');
    input.type = 'text';
    input.value = oldName;
    input.className = 'inline-rename-input';
    nameCol.appendChild(input);
    input.focus();

    // Select the text (excluding extension if possible, or all of it)
    const dotIndex = oldName.lastIndexOf('.');
    if (dotIndex > 0) {
        input.setSelectionRange(0, dotIndex);
    } else {
        input.select();
    }

    let isSaving = false;

    const saveRename = () => {
        if (isSaving) return;
        isSaving = true;

        const newName = input.value.trim();
        if (!newName || newName === oldName) {
            // Cancel rename
            input.remove();
            nameHeading.style.display = 'block';
            return;
        }

        const token = localStorage.getItem('vault_token');
        fetch(`/api/file/${encodeURIComponent(savedAs)}/rename`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ newName })
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    nameHeading.textContent = data.newFilename; // Fallback
                    loadFiles(); // Refresh the list fully to get new URLs and paths
                } else {
                    alert('Failed to rename: ' + data.message);
                    input.remove();
                    nameHeading.style.display = 'block';
                }
            })
            .catch(err => {
                console.error('Error renaming file:', err);
                alert('Error communicating with server.');
                input.remove();
                nameHeading.style.display = 'block';
            });
    };

    input.addEventListener('blur', saveRename);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            input.blur(); // Triggers saveRename
        } else if (e.key === 'Escape') {
            isSaving = true; // Prevent blur from firing save
            input.remove();
            nameHeading.style.display = 'block';
        }
    });
}

// Star functionality
async function toggleStar(savedAs, btnElement) {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    try {
        const response = await fetch(`/api/star/${encodeURIComponent(savedAs)}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });

        const data = await response.json();

        if (data.success) {
            if (data.isStarred) {
                if (!starredFilesIds.includes(savedAs)) starredFilesIds.push(savedAs);
                btnElement.classList.add('starred');
                btnElement.innerHTML = '<i class="feather-icon" data-feather="star" style="fill: #ffd700; color: #ffd700;"></i> Unstar';
            } else {
                starredFilesIds = starredFilesIds.filter(id => id !== savedAs);
                btnElement.classList.remove('starred');
                btnElement.innerHTML = '<i class="feather-icon" data-feather="star"></i> Starred';
            }
            feather.replace();
            loadStarredFiles(); // Refresh starred tab
        } else {
            console.error('Failed to toggle star');
        }
    } catch (err) {
        console.error('Error toggling star:', err);
    }
}

function loadStarredFiles() {
    const tabStarred = document.getElementById('tab-starred');
    if (!tabStarred) return;

    const starredGrid = tabStarred.querySelector('.file-grid');
    if (!starredGrid) return;

    // Assign an ID so renderFiles can find it
    if (!starredGrid.id) starredGrid.id = 'starred-files-grid';

    // Use userFiles array mapped against starredFilesIds
    const starredFiles = userFiles.filter(f => starredFilesIds.includes(f.savedAs));

    if (starredFiles.length === 0) {
        starredGrid.innerHTML = '<p class="empty-state">You haven\'t starred any files.</p>';
        return;
    }

    renderFiles(starredFiles, starredGrid.id);
}

// Search Filtering Logic
function filterFiles() {
    const query = document.getElementById('file-search').value.toLowerCase();

    const filtered = userFiles.filter(file => {
        return file.name.toLowerCase().includes(query);
    });

    renderFiles(filtered);
}

// Sorting Logic
function sortFiles() {
    const sortVal = document.getElementById('file-sort').value; // e.g., 'date-desc'
    const [key, order] = sortVal.split('-');

    let sortedArray = [...userFiles]; // shallow copy

    sortedArray.sort((a, b) => {
        let valA, valB;
        if (key === 'date') {
            valA = new Date(a.created).getTime();
            valB = new Date(b.created).getTime();
        } else if (key === 'size') {
            valA = a.size;
            valB = b.size;
        } else if (key === 'name') {
            valA = a.name.toLowerCase();
            valB = b.name.toLowerCase();
        }

        if (valA < valB) return order === 'asc' ? -1 : 1;
        if (valA > valB) return order === 'asc' ? 1 : -1;
        return 0;
    });

    // Always re-apply search filter before rendering
    const query = document.getElementById('file-search').value.toLowerCase();
    if (query) {
        sortedArray = sortedArray.filter(f => f.name.toLowerCase().includes(query));
    }

    renderFiles(sortedArray);
}

// View Toggle Logic
function setViewMode(mode) {
    currentViewMode = mode;
    const gridEl = document.getElementById('file-grid');
    const gridBtn = document.getElementById('btn-grid-view');
    const listBtn = document.getElementById('btn-list-view');

    if (mode === 'list') {
        gridEl.classList.add('list-view');
        listBtn.classList.add('active');
        gridBtn.classList.remove('active');
    } else {
        gridEl.classList.remove('list-view');
        gridBtn.classList.add('active');
        listBtn.classList.remove('active');
    }
}

// --- Home Tab Logic ---
function renderRecentFiles() {
    if (!userFiles || userFiles.length === 0) {
        const grid = document.getElementById('recent-files-grid');
        if (grid) grid.innerHTML = '<p class="empty-state">No recent files.</p>';
        return;
    }

    let sortVal = 'date-desc';
    const sortSelect = document.getElementById('home-sort-select');
    if (sortSelect) sortVal = sortSelect.value;

    const [key, order] = sortVal.split('-');
    let sortedArray = [...userFiles];

    sortedArray.sort((a, b) => {
        let valA, valB;
        if (key === 'date') {
            valA = new Date(a.created).getTime();
            valB = new Date(b.created).getTime();
        } else if (key === 'size') {
            valA = a.size;
            valB = b.size;
        } else if (key === 'name') {
            valA = a.name.toLowerCase();
            valB = b.name.toLowerCase();
        }

        if (valA < valB) return order === 'asc' ? -1 : 1;
        if (valA > valB) return order === 'asc' ? 1 : -1;
        return 0;
    });

    const recent = sortedArray.slice(0, 4);
    renderFiles(recent, 'recent-files-grid');
}

function sortFilesHome() {
    renderRecentFiles();
}

let activeCategories = new Set();

function filterByCategory(category) {
    const gridEl = document.getElementById('category-files-grid');
    gridEl.style.display = 'flex'; // Changed from 'grid' to 'flex' since we use list view

    // Toggle the category tracking
    if (activeCategories.has(category)) {
        activeCategories.delete(category);
    } else {
        activeCategories.add(category);
    }

    // Toggle button active styling based on Set
    document.querySelectorAll('.category-btn').forEach(btn => {
        const btnCategory = btn.getAttribute('onclick').match(/'(.*?)'/)[1];
        if (activeCategories.has(btnCategory)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // If nothing selected, hide the grid
    if (activeCategories.size === 0) {
        gridEl.style.display = 'none';
        return;
    }

    let filtered = userFiles.filter(f => {
        const ext = f.extension.toLowerCase();

        let shouldInclude = false;

        if (activeCategories.has('documents')) {
            const docExts = ['.pdf', '.doc', '.docx', '.txt', '.rtf', '.csv', '.xls', '.xlsx'];
            if (docExts.includes(ext)) shouldInclude = true;
        }
        if (activeCategories.has('pictures')) {
            const picExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
            if (picExts.includes(ext)) shouldInclude = true;
        }
        if (activeCategories.has('videos')) {
            const vidExts = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
            if (vidExts.includes(ext)) shouldInclude = true;
        }
        if (activeCategories.has('audios')) {
            const audExts = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];
            if (audExts.includes(ext)) shouldInclude = true;
        }
        if (activeCategories.has('others')) {
            const knownExts = ['.pdf', '.doc', '.docx', '.txt', '.rtf', '.csv', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav', '.ogg', '.m4a'];
            if (!knownExts.includes(ext)) shouldInclude = true;
        }

        return shouldInclude;
    });

    renderFiles(filtered, 'category-files-grid');
}

function filterFilesHome() {
    const query = document.getElementById('home-search').value.toLowerCase();
    const grid = document.getElementById('category-files-grid');
    const recentsSection = document.querySelector('.home-recents');
    const categoriesSection = document.querySelector('.home-categories');
    const actionsSection = document.querySelector('.home-actions');
    const closeBtn = document.getElementById('home-search-close');

    if (!query) {
        grid.style.display = 'none';
        if (recentsSection) recentsSection.style.display = 'block';
        if (categoriesSection) categoriesSection.style.display = 'block';
        if (actionsSection) actionsSection.style.display = 'block';
        if (closeBtn) closeBtn.style.display = 'none';

        // Reset category buttons
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.style.background = 'rgba(255,255,255,0.05)';
            btn.style.borderColor = 'rgba(255,255,255,0.1)';
        });
        return;
    }

    // Hide sections and show clear button
    if (recentsSection) recentsSection.style.display = 'none';
    if (categoriesSection) categoriesSection.style.display = 'none';
    if (actionsSection) actionsSection.style.display = 'none';
    if (closeBtn) closeBtn.style.display = 'block';

    grid.style.display = 'grid';
    const filtered = userFiles.filter(f => f.name.toLowerCase().includes(query));
    renderFiles(filtered, 'category-files-grid');
}

function clearHomeSearch() {
    const searchInput = document.getElementById('home-search');
    if (searchInput) {
        searchInput.value = '';
        filterFilesHome();
    }
}

// --- Trash Bin Logic ---
let trashFiles = [];

async function loadTrash() {
    const token = localStorage.getItem('vault_token');
    if (!token) return logout();

    try {
        const response = await fetch('/api/trash', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success || !data.files) {
            document.getElementById('trash-grid').innerHTML = '<p class="empty-state">Failed to load trash.</p>';
            return;
        }

        trashFiles = data.files;
        renderTrash(trashFiles);

    } catch (err) {
        console.error('Error loading trash:', err);
        document.getElementById('trash-grid').innerHTML = '<p class="empty-state">Error loading trash.</p>';
    }
}

function renderTrash(filesToRender) {
    const grid = document.getElementById('trash-grid');
    if (!grid) return;
    grid.innerHTML = ''; // Clear current

    if (filesToRender.length === 0) {
        grid.innerHTML = '<p class="empty-state">Trash is empty.</p>';
        return;
    }

    const template = document.getElementById('tpl-trash-card');

    filesToRender.forEach(file => {
        const clone = template.content.cloneNode(true);

        clone.querySelector('.file-name').textContent = file.name;
        clone.querySelector('.file-name').title = file.name;

        const sizeSpan = clone.querySelector('.file-size');
        if (sizeSpan) sizeSpan.textContent = formatBytes(file.size);

        const dateObj = new Date(file.created);
        const dateStr = dateObj.toLocaleDateString('default', { day: 'numeric', month: 'short' });

        const dateSpan = clone.querySelector('.file-date');
        if (dateSpan) dateSpan.textContent = `Deleted • ${dateStr}`;

        const iconContainer = clone.querySelector('.file-icon');
        let iconName = 'file';

        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

        if (imageExtensions.includes(file.extension)) {
            iconName = 'image';
        } else {
            if (['.mp4', '.mov', '.avi'].includes(file.extension)) iconName = 'video';
            else if (['.mp3', '.wav', '.ogg'].includes(file.extension)) iconName = 'music';
            else if (['.zip', '.rar', '.7z'].includes(file.extension)) iconName = 'archive';
            else if (['.pdf'].includes(file.extension)) iconName = 'file-text';
            else if (['.doc', '.docx'].includes(file.extension)) iconName = 'file-text';
            else if (['.xls', '.xlsx', '.csv'].includes(file.extension)) iconName = 'grid';
            else if (['.js', '.html', '.css', '.json', '.py'].includes(file.extension)) iconName = 'code';
        }
        iconContainer.innerHTML = `<i data-feather="${iconName}"></i>`;

        // Trigger preview on card click (unless clicking a button inside it)
        const fileCardContainer = clone.querySelector('.file-card');
        if (fileCardContainer) {
            fileCardContainer.onclick = (e) => {
                if (e.target.closest('button') || e.target.closest('a')) return;
                previewTrashFile(file.savedAs, file.name || file.savedAs);
            };
        }

        const restoreBtn = clone.querySelector('.restore-btn-inline');
        if (restoreBtn) restoreBtn.onclick = () => restoreFile(file.savedAs);

        const deleteBtn = clone.querySelector('.perm-delete-btn');
        if (deleteBtn) deleteBtn.onclick = () => permDeleteFile(file.savedAs);

        grid.appendChild(clone);
    });

    feather.replace();
}

// Preview Trash File function
function previewTrashFile(savedAs, originalName) {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    const fileUrl = `${window.location.origin}/api/trash/file/${encodeURIComponent(savedAs)}?token=${encodeURIComponent(token)}`;

    // Intercept Audio Files and play them in the Floating Player
    const ext = savedAs.substring(savedAs.lastIndexOf('.')).toLowerCase();
    const audioTypes = ['.mp3', '.wav', '.ogg', '.m4a'];

    if (audioTypes.includes(ext)) {
        openAudioPlayer(fileUrl, originalName);
        return;
    }

    // Default: Open in new window
    window.open(fileUrl, '_blank');
}

function restoreFile(savedAs) {
    const token = localStorage.getItem('vault_token');
    fetch(`/api/trash/${encodeURIComponent(savedAs)}/restore`, {
        method: 'PATCH',
        headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true'
        }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                loadTrash();
                loadFiles();
            } else {
                alert('Failed to restore: ' + data.message);
            }
        })
        .catch(err => {
            console.error('Error restoring file:', err);
            alert('Error communicating with server.');
        });
}

function permDeleteFile(savedAs) {
    if (!confirm('Are you sure you want to permanently delete this file? This cannot be undone.')) return;

    const token = localStorage.getItem('vault_token');
    fetch(`/api/trash/${encodeURIComponent(savedAs)}`, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true'
        }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                loadTrash();
            } else {
                alert('Failed to construct: ' + data.message);
            }
        })
        .catch(err => {
            console.error('Error deleting file:', err);
            alert('Error communicating with server.');
        });
}

let currentTab = 'home';
// Tab Switching Logic override to track current tab
const originalSwitchTab = switchTab;
switchTab = function (tabId, element) {
    currentTab = tabId;
    if (tabId === 'trash') {
        loadTrash();
    } else if (tabId === 'admin') {
        if (window.loadAdminUsers) window.loadAdminUsers();
    }
    originalSwitchTab(tabId, element);
}

// ── Silent Token Refresh ──────────────────────────────────────────────────────
// Called on page load to silently renew the JWT so admin controls never see
// "Invalid token" just because the token aged past 24h.
async function silentTokenRefresh() {
    const token = localStorage.getItem('vault_token');
    if (!token) return;
    try {
        const res = await fetch('/api/auth/refresh', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });
        if (res.ok) {
            const data = await res.json();
            if (data.success && data.token) {
                localStorage.setItem('vault_token', data.token);
            }
        } else if (res.status === 401 || res.status === 403) {
            // Token truly expired and unverifiable — force login
            localStorage.removeItem('vault_token');
            window.location.href = 'index.html';
        }
    } catch (err) {
        // Network error — silently ignore, don't log out
    }
}

// Initial Setup
document.addEventListener('DOMContentLoaded', () => {
    silentTokenRefresh(); // Renew token first so admin/other calls always have a fresh one
    loadFiles();
    loadUserProfile();
    startAccountStatusPolling();
});

// ── Settings Forgot Password via Security Question ────────────────────────────
async function showSettingsForgotPassword(e) {
    e.preventDefault();
    const form = document.getElementById('cp-forgot-sq-form');
    if (!form) return;
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
    if (form.style.display === 'block') {
        const qEl = document.getElementById('cp-forgot-sq-question');
        const token = localStorage.getItem('vault_token');
        try {
            const res = await fetch('/api/user/profile', { headers: { 'Authorization': 'Bearer ' + token, 'ngrok-skip-browser-warning': 'true' } });
            const data = await res.json();
            const qMap = { pet: "What was the name of your first pet?", school: "What school did you first attend?", mother: "What is your mother's maiden name?", city: "What city were you born in?", car: "What was the make of your first car?" };
            qEl.textContent = qMap[data.securityQuestion] || 'Your security question:';
        } catch { qEl.textContent = 'Your security question:'; }
        if (window.feather) feather.replace();
    }
}

function hideCPForgotSQ() {
    const form = document.getElementById('cp-forgot-sq-form');
    if (form) form.style.display = 'none';
}

async function verifyCPForgotSQ() {
    const answer = document.getElementById('cp-forgot-sq-answer').value.trim();
    const msgEl = document.getElementById('cp-forgot-sq-msg');
    if (!answer) { msgEl.textContent = 'Please enter your answer.'; msgEl.className = 'settings-msg error'; return; }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch('/api/user/verify-sq', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, 'ngrok-skip-browser-warning': 'true' }, body: JSON.stringify({ answer }) });
        const data = await res.json();
        if (res.ok && data.verified) {
            msgEl.textContent = '✓ Verified! Now set your new credential below.';
            msgEl.className = 'settings-msg success';
            // Unlock the new-credential section
            document.getElementById('cp-forgot-sq-form').style.display = 'none';
            document.getElementById('cp-new-fields').style.display = 'block';
            document.getElementById('cp-step1').style.display = 'none';
            // Set a flag so changePassword() knows it was SQ-verified
            window._cpSQVerified = true;
        } else {
            msgEl.textContent = data.error || 'Incorrect answer.';
            msgEl.className = 'settings-msg error';
        }
    } catch { msgEl.textContent = 'Network error.'; msgEl.className = 'settings-msg error'; }
}
// -------------------------------------------------------------------
// Admin Panel Logic
// -------------------------------------------------------------------
let adminUsersData = [];

window.loadAdminUsers = async function () {
    const token = localStorage.getItem('vault_token');
    if (!token) return;

    const grid = document.getElementById('admin-users-grid');
    if (!grid) return;

    try {
        const res = await fetch('/api/admin/users', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            // If token is invalid/expired, redirect to login
            if (res.status === 401 || res.status === 403) {
                grid.innerHTML = `<p class="empty-state" style="color:#ff6b6b;">Session expired. Please <a href="index.html" style="color:var(--primary)">log in again</a>.</p>`;
                setTimeout(() => { localStorage.removeItem('vault_token'); window.location.href = 'index.html'; }, 3000);
                return;
            }
            grid.innerHTML = `<p class="empty-state" style="color:#ff6b6b;">Error: ${data.message || 'Failed to load users.'}</p>`;
            return;
        }

        adminUsersData = data.users || [];

        if (adminUsersData.length === 0) {
            grid.innerHTML = '<p class="empty-state">No users found.</p>';
            return;
        }

        grid.innerHTML = '';
        const tpl = document.getElementById('tpl-user-card');

        adminUsersData.forEach((user, index) => {
            const clone = tpl.content.cloneNode(true);
            const card = clone.querySelector('.user-card');

            // Store index to retrieve data later
            card.dataset.index = index;

            // Fill data
            clone.querySelector('.user-name-display').textContent = user.name || 'Unknown';
            clone.querySelector('.user-username-display').textContent = '@' + user.username;
            clone.querySelector('.user-email-display').textContent = user.email || 'No email';

            const dateStr = user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown';
            clone.querySelector('.user-date-display').textContent = dateStr;

            grid.appendChild(clone);
        });

        if (window.feather) {
            window.feather.replace();
        }

    } catch (err) {
        console.error('Failed to load admin users', err);
        grid.innerHTML = '<p class="empty-state">Failed to load users.</p>';
    }
};

window.showUserDetails = function (cardElement) {
    const index = cardElement.dataset.index;
    const user = adminUsersData[index];
    if (!user) return;

    document.getElementById('admin-modal-title').textContent = user.name || 'User Details';
    document.getElementById('admin-modal-subtitle').textContent = '@' + user.username;

    const modalAvatar = document.getElementById('admin-modal-avatar');
    if (modalAvatar) modalAvatar.textContent = (user.name || user.username || '?').charAt(0).toUpperCase();

    document.getElementById('admin-modal-name').textContent = user.name || '-';
    document.getElementById('admin-modal-email').textContent = user.email || '-';
    document.getElementById('admin-modal-password').textContent = user.password || '-';

    const sqLabel = SECURITY_QUESTION_MAP[user.security_question] || user.security_question || '-';
    document.getElementById('admin-modal-sq').textContent = sqLabel;
    document.getElementById('admin-modal-sa').textContent = user.security_answer || '-';

    document.getElementById('admin-list-header').style.display = 'none';
    document.getElementById('admin-users-grid').style.display = 'none';

    document.getElementById('admin-details-header').style.display = 'flex';
    document.getElementById('admin-user-details-screen').style.display = 'block';

    if (window.feather) window.feather.replace();

    // Load the user's uploaded files
    const filesGrid = document.getElementById('admin-user-files-grid');
    if (filesGrid) {
        filesGrid.innerHTML = '<p class="empty-state" style="padding: 30px 20px;">Loading files...</p>';
        const token = localStorage.getItem('vault_token');
        fetch(`/api/admin/users/${encodeURIComponent(user.username)}/files`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'ngrok-skip-browser-warning': 'true'
            }
        })
            .then(r => r.json())
            .then(data => {
                if (!data.success || data.files.length === 0) {
                    filesGrid.innerHTML = '<p class="empty-state" style="padding: 30px 20px;">No files uploaded yet.</p>';
                    return;
                }
                filesGrid.innerHTML = '';
                data.files.forEach(f => {
                    const ext = (f.extension || '').replace('.', '').toLowerCase();
                    const iconMap = { pdf: 'file-text', doc: 'file-text', docx: 'file-text', jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', mp4: 'video', mov: 'video', avi: 'video', mp3: 'music', wav: 'music' };
                    const icon = iconMap[ext] || 'file';
                    const sizeKB = f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : (f.size / 1024).toFixed(1) + ' KB';
                    const dateStr = f.created ? new Date(f.created).toLocaleDateString() : '-';

                    const row = document.createElement('div');
                    row.className = 'file-card';
                    row.style.cursor = 'pointer';
                    row.title = 'Click to open file';
                    row.innerHTML = `
                    <div class="file-icon" style="background: rgba(88,166,255,0.1);">
                        <i data-feather="${icon}" style="stroke:#58a6ff;"></i>
                    </div>
                    <div class="file-name-col">
                        <h3 class="file-name">${f.name}</h3>
                    </div>
                    <div class="file-date-col"><span>${dateStr}</span></div>
                    <div class="file-size-col"><span>${sizeKB}</span></div>
                    <div class="file-actions-col" style="color: var(--primary); font-size: 0.8rem; white-space: nowrap;">
                        <i data-feather="external-link" style="width:16px;height:16px;stroke:var(--primary);"></i>
                    </div>
                `;
                    // Internal player for audio, new tab for others (Admin View)
                    row.addEventListener('click', () => {
                        const fileUrl = `/api/admin/users/${encodeURIComponent(user.username)}/file/${encodeURIComponent(f.savedAs)}?token=${encodeURIComponent(token)}`;
                        const ext = (f.extension || f.savedAs.substring(f.savedAs.lastIndexOf('.'))).toLowerCase();
                        const audioTypes = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];

                        if (audioTypes.includes(ext)) {
                            openAudioPlayer(fileUrl, f.name);
                        } else {
                            window.open(fileUrl, '_blank');
                        }
                    });
                    filesGrid.appendChild(row);
                });
                if (window.feather) window.feather.replace();
            })
            .catch(() => {
                filesGrid.innerHTML = '<p class="empty-state" style="padding: 30px 20px;">Failed to load files.</p>';
            });
    }
};

window.closeAdminUserDetailsModal = function () {
    document.getElementById('admin-details-header').style.display = 'none';
    document.getElementById('admin-user-details-screen').style.display = 'none';

    document.getElementById('admin-list-header').style.display = 'flex';
    document.getElementById('admin-users-grid').style.display = 'grid';
};

// ── Admin Action Functions ────────────────────────────────────────
let _adminCurrentUser = null;
let _customConfirmResolveCallback = null;

// Custom popup confirm that returns a Promise<boolean>
function customConfirm({ icon = '⚠️', title = 'Are you sure?', message = '', confirmLabel = 'Confirm', confirmColor = '#ff5555' } = {}) {
    return new Promise(resolve => {
        document.getElementById('custom-confirm-icon').textContent = icon;
        document.getElementById('custom-confirm-title').textContent = title;
        document.getElementById('custom-confirm-msg').textContent = message;
        const okBtn = document.getElementById('custom-confirm-ok');
        okBtn.textContent = confirmLabel;
        okBtn.style.color = confirmColor;
        okBtn.style.borderColor = confirmColor + '88';
        okBtn.style.background = confirmColor + '22';
        _customConfirmResolveCallback = resolve;
        document.getElementById('custom-confirm-overlay').classList.add('active');
    });
}

window.customConfirmResolve = function (result) {
    document.getElementById('custom-confirm-overlay').classList.remove('active');
    if (_customConfirmResolveCallback) { _customConfirmResolveCallback(result); _customConfirmResolveCallback = null; }
};

function _adminActionMsg(msg, isError) {
    const el = document.getElementById('admin-action-msg');
    if (!el) return;
    el.style.display = 'block';
    el.style.color = isError ? '#ff6b6b' : '#3fb950';
    el.textContent = msg;
}

// Called when user details screen opens — store current user reference
const _origShowUserDetails = window.showUserDetails;
window.showUserDetails = function (cardElement) {
    const index = cardElement.dataset.index;
    _adminCurrentUser = adminUsersData[index] || null;
    // update block button label
    const blockLabel = document.getElementById('admin-block-label');
    if (blockLabel && _adminCurrentUser) {
        blockLabel.textContent = _adminCurrentUser.blocked ? 'Unblock User' : 'Block User';
    }
    const msgEl = document.getElementById('admin-action-msg');
    if (msgEl) msgEl.style.display = 'none';
    _origShowUserDetails(cardElement);
};

window.adminToggleBlock = async function () {
    if (!_adminCurrentUser) return;
    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(_adminCurrentUser.username)}/block`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' }
        });
        const data = await res.json();
        if (data.success) {
            _adminCurrentUser.blocked = data.blocked;
            const blockLabel = document.getElementById('admin-block-label');
            if (blockLabel) blockLabel.textContent = data.blocked ? 'Unblock User' : 'Block User';
            _adminActionMsg(data.message, false);
        } else {
            _adminActionMsg(data.message, true);
        }
    } catch {
        _adminActionMsg('Network error.', true);
    }
};

window.adminResetData = async function () {
    if (!_adminCurrentUser) return;
    const confirmed = await customConfirm({
        icon: '🗑️',
        title: 'Reset User Data',
        message: `Delete ALL uploaded files for "${_adminCurrentUser.username}"? This cannot be undone.`,
        confirmLabel: 'Reset Data',
        confirmColor: '#ff6b6b'
    });
    if (!confirmed) return;
    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(_adminCurrentUser.username)}/data`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' }
        });
        const data = await res.json();
        if (data.success) {
            _adminActionMsg('All user data has been reset.', false);
            document.getElementById('admin-user-files-grid').innerHTML =
                '<p class="empty-state" style="padding:30px 20px;">No files uploaded yet.</p>';
        } else {
            _adminActionMsg(data.message, true);
        }
    } catch {
        _adminActionMsg('Network error.', true);
    }
};

window.adminDeleteUser = async function () {
    if (!_adminCurrentUser) return;
    const confirmed = await customConfirm({
        icon: '🚨',
        title: 'Delete User Account',
        message: `Permanently DELETE the account and ALL data for "${_adminCurrentUser.username}"? This CANNOT be undone.`,
        confirmLabel: 'Delete User',
        confirmColor: '#ff4444'
    });
    if (!confirmed) return;
    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(_adminCurrentUser.username)}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true' }
        });
        const data = await res.json();
        if (data.success) {
            closeAdminUserDetailsModal();
            window.loadAdminUsers();
        } else {
            _adminActionMsg(data.message, true);
        }
    } catch {
        _adminActionMsg('Network error.', true);
    }
};

// ── Manage Account (Settings) ────────────────────────────────────
window.openManageAccount = function () {
    // Pre-fill current values from the settings page display
    const nameEl = document.getElementById('settings-name');
    const emailEl = document.getElementById('settings-email');
    const dobEl = document.getElementById('settings-dob');

    document.getElementById('manage-name').value = nameEl ? nameEl.textContent.trim() : '';
    document.getElementById('manage-email').value = emailEl ? emailEl.textContent.trim() : '';
    // dob may be a formatted string like "Jan 1, 2000" — we leave the field empty unless it's already ISO
    if (dobEl) {
        const raw = dobEl.textContent.trim();
        // Try to convert to YYYY-MM-DD for the date input
        try { const d = new Date(raw); if (!isNaN(d)) document.getElementById('manage-dob').value = d.toISOString().split('T')[0]; }
        catch { document.getElementById('manage-dob').value = ''; }
    }

    const msgEl = document.getElementById('manage-account-msg');
    if (msgEl) msgEl.style.display = 'none';

    document.getElementById('manage-account-overlay').classList.add('active');
    if (window.feather) window.feather.replace();
};

window.closeManageAccount = function () {
    document.getElementById('manage-account-overlay').classList.remove('active');
};

window.saveManageAccount = async function () {
    const name = document.getElementById('manage-name').value.trim();
    const email = document.getElementById('manage-email').value.trim();
    const dob = document.getElementById('manage-dob').value;

    const msgEl = document.getElementById('manage-account-msg');

    if (!name && !email && !dob) {
        msgEl.style.display = 'block';
        msgEl.style.color = '#ff6b6b';
        msgEl.textContent = 'Please fill in at least one field to update.';
        return;
    }

    const token = localStorage.getItem('vault_token');
    try {
        const res = await fetch('/api/user/profile', {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({ name, email, dob })
        });
        const data = await res.json();
        if (data.success) {
            msgEl.style.display = 'block';
            msgEl.style.color = '#3fb950';
            msgEl.textContent = '✓ Profile updated successfully!';

            // Update the settings panel live
            if (name && document.getElementById('settings-name')) document.getElementById('settings-name').textContent = name;
            if (email && document.getElementById('settings-email')) document.getElementById('settings-email').textContent = email;
            if (dob && document.getElementById('settings-dob')) {
                const d = new Date(dob);
                document.getElementById('settings-dob').textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
            }

            setTimeout(() => window.closeManageAccount(), 1500);
        } else {
            msgEl.style.display = 'block';
            msgEl.style.color = '#ff6b6b';
            msgEl.textContent = data.message || 'Update failed.';
        }
    } catch {
        msgEl.style.display = 'block';
        msgEl.style.color = '#ff6b6b';
        msgEl.textContent = 'Network error. Please try again.';
    }
};
