const fs = require('fs');

// ── dashboard.html fixes ──────────────────────────────────────────────────────
let html = fs.readFileSync('./public/dashboard.html', 'utf8');

// 1. Rename "PIN / Pattern lock" → "Update Security Question" on mobile
html = html.replace(
    '<span>PIN / Pattern lock</span>',
    '<span>Update Security Question</span>'
);

// 2. Make "Manage Account" button visible on desktop too (remove hidden-desktop)
html = html.replace(
    'class="btn btn-secondary hidden-desktop"',
    'class="btn btn-secondary"'
);

// 3. Add "Forgot Password?" link inside the Change Password verify step,
//    right after the Verify Identity button
const forgotLink = `
                            <div style="margin-top:8px; text-align:center;">
                                <a href="#" style="font-size:0.82rem; color:var(--primary); text-decoration:underline;" onclick="showSettingsForgotPassword(event)">Forgot Password? Use Security Question</a>
                            </div>
                            <!-- Forgot-password-via-SQ inline form (hidden by default) -->
                            <div id="cp-forgot-sq-form" style="display:none; margin-top:12px; padding:12px; background:rgba(255,255,255,0.04); border-radius:8px; border:1px solid rgba(255,255,255,0.08);">
                                <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:8px;" id="cp-forgot-sq-question">Loading security question…</p>
                                <input type="text" id="cp-forgot-sq-answer" placeholder="Your answer" class="settings-auth-input" style="margin-bottom:8px;">
                                <div id="cp-forgot-sq-msg" class="settings-msg" style="margin-bottom:6px;"></div>
                                <button class="btn btn-secondary" style="margin-right:8px;" onclick="verifyCPForgotSQ()"><i data-feather="check" style="width:14px;height:14px;"></i> Verify Answer</button>
                                <button class="btn" style="background:none;color:var(--text-muted);font-size:0.82rem;" onclick="hideCPForgotSQ()">Cancel</button>
                            </div>`;

html = html.replace(
    `                            <button class="btn btn-secondary" style="margin-top:8px;" onclick="verifyIdentity('cp')">
                                <i data-feather="shield" style="width:14px;height:14px;"></i> Verify Identity
                            </button>
                        </div>`,
    `                            <button class="btn btn-secondary" style="margin-top:8px;" onclick="verifyIdentity('cp')">
                                <i data-feather="shield" style="width:14px;height:14px;"></i> Verify Identity
                            </button>${forgotLink}
                        </div>`
);

// 4. Add logout button at the very bottom of settings section (before </div></section>)
const logoutBottomBtn = `
                <!-- Logout Button (bottom of settings) -->
                <div style="margin-top: 1.5rem; margin-bottom: 2rem;">
                    <button onclick="logout()" style="width:100%; display:flex; align-items:center; justify-content:center; gap:10px; padding:14px; background:rgba(255,85,85,0.08); border:1px solid rgba(255,85,85,0.2); color:#ff6b6b; border-radius:10px; font-size:1rem; font-weight:500; cursor:pointer; transition:background 0.2s;" onmouseover="this.style.background='rgba(255,85,85,0.18)'" onmouseout="this.style.background='rgba(255,85,85,0.08)'">
                        <i data-feather="log-out"></i> Logout
                    </button>
                </div>`;

html = html.replace(
    `                </div>\r\n        </section>\r\n\r\n        <!-- Trash Bin Tab -->`,
    `${logoutBottomBtn}
                </div>
        </section>

        <!-- Trash Bin Tab -->`
);

// 5. Add "star" option to the folder template dropdown menu
html = html.replace(
    `            <div class="dropdown-menu">
                <!-- Folders can be renamed or deleted later, keeping it simple for now -->
                <button class="dropdown-item delete-btn danger"><i data-feather="trash-2"></i> Move to bin</button>
            </div>`,
    `            <div class="dropdown-menu">
                <button class="dropdown-item star-btn"><i data-feather="star"></i> Starred</button>
                <div class="dropdown-divider" style="margin: 4px 0; border-top: 1px solid var(--border-color);"></div>
                <button class="dropdown-item delete-btn danger"><i data-feather="trash-2"></i> Move to bin</button>
            </div>`
);

fs.writeFileSync('./public/dashboard.html', html, 'utf8');
console.log('✓ dashboard.html updated');

// ── dashboard.js fixes ────────────────────────────────────────────────────────
let js = fs.readFileSync('./public/dashboard.js', 'utf8');

// 6. Fix home search: ensure grid is shown and upload button is hidden
// Also add a search results heading
js = js.replace(
    `    grid.style.display = 'grid';
    const filtered = userFiles.filter(f => f.name.toLowerCase().includes(query));
    renderFiles(filtered, 'category-files-grid');
}`,
    `    grid.style.display = 'grid';
    const filtered = userFiles.filter(f => f.name.toLowerCase().includes(query));
    renderFiles(filtered, 'category-files-grid');

    // Update heading
    let heading = document.getElementById('home-search-results-heading');
    if (!heading) {
        heading = document.createElement('h2');
        heading.id = 'home-search-results-heading';
        heading.style.cssText = 'font-size:1.1rem;font-weight:600;color:var(--text-main);margin-bottom:1rem;';
        grid.parentNode.insertBefore(heading, grid);
    }
    heading.textContent = filtered.length ? \`Search Results (\${filtered.length})\` : 'No files found';
}`
);

// Clear heading when search is cleared
js = js.replace(
    `        grid.style.display = 'none';
        if (recentsSection) recentsSection.style.display = 'block';
        if (categoriesSection) categoriesSection.style.display = 'block';
        if (actionsSection) actionsSection.style.display = 'block';
        if (closeBtn) closeBtn.style.display = 'none';`,
    `        grid.style.display = 'none';
        if (recentsSection) recentsSection.style.display = 'block';
        if (categoriesSection) categoriesSection.style.display = 'block';
        if (actionsSection) actionsSection.style.display = 'block';
        if (closeBtn) closeBtn.style.display = 'none';
        const heading = document.getElementById('home-search-results-heading');
        if (heading) heading.remove();`
);

fs.writeFileSync('./public/dashboard.js', js, 'utf8');
console.log('✓ dashboard.js updated');

// ── style.css fixes ───────────────────────────────────────────────────────────
let css = fs.readFileSync('./public/style.css', 'utf8');

// 7. Ensure home-search-controls is always visible (not desktop-only)
// Add a rule to ensure the home search box shows on mobile
if (!css.includes('.home-search-controls')) {
    css += `
/* Home search always visible */
.home-search-controls {
    display: flex !important;
}
`;
    fs.writeFileSync('./public/style.css', css, 'utf8');
    console.log('✓ style.css updated');
} else {
    console.log('✓ style.css already has home-search-controls');
}

// ── Add forgot-password SQ helper to script.js ────────────────────────────────
let scriptJs = fs.readFileSync('./public/dashboard.js', 'utf8');

const forgotSQCode = `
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
`;

if (!scriptJs.includes('showSettingsForgotPassword')) {
    scriptJs += forgotSQCode;
    fs.writeFileSync('./public/dashboard.js', scriptJs);
    console.log('✓ Forgot password via SQ added to dashboard.js');
}

console.log('\\n✅ All fixes applied successfully!');
