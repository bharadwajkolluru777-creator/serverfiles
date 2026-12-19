const fs = require('fs');

// Restore from .bak which has the correct structure
let html = fs.readFileSync('./public/dashboard.bak', 'utf8');
console.log('Restored from .bak, lines:', html.split('\n').length);

// --- Apply all targeted fixes cleanly ---

// 1. Move category-files-grid outside home-categories div (search results fix)
// Find the closing of home-categories and move the grid after it
html = html.replace(
    `                <div class="file-grid" id="category-files-grid" style="margin-top: 1.5rem; display: none;"></div>\r\n            </div>\r\n\r\n            <div class="home-recents"`,
    `            </div>\r\n            <div class="file-grid" id="category-files-grid" style="margin-top: 1.5rem; display: none;"></div>\r\n\r\n            <div class="home-recents"`
);
console.log('1. category-files-grid:', html.includes('category-files-grid'));

// 2. PIN/Pattern lock -> Update Security Question (mobile label)
html = html.replace('<span>PIN / Pattern lock</span>', '<span>Update Security Question</span>');
console.log('2. PIN renamed:', html.includes('Update Security Question'));

// 3. Make Manage Account visible on desktop too
html = html.replace(
    `class="btn btn-secondary hidden-desktop"\r\n                                style="margin-top: 10px; border-radius: 20px; font-size: 0.85rem; padding: 6px 16px;">Manage\r\n                                Account</button>`,
    `class="btn btn-secondary" style="margin-top: 10px; border-radius: 20px; font-size: 0.85rem; padding: 6px 16px;" onclick="openManageAccount()">Manage Account</button>`
);
console.log('3. Manage Account:', !html.includes('hidden-desktop">Manage'));

// 4. Add Forgot Password link in Change Password step 1
html = html.replace(
    `<button class="btn btn-secondary" style="margin-top:8px;" onclick="verifyIdentity('cp')">\r\n                                <i data-feather="shield" style="width:14px;height:14px;"></i> Verify Identity\r\n                            </button>\r\n                        </div>\r\n\r\n                        <!-- Step 2`,
    `<button class="btn btn-secondary" style="margin-top:8px;" onclick="verifyIdentity('cp')">\r\n                                <i data-feather="shield" style="width:14px;height:14px;"></i> Verify Identity\r\n                            </button>\r\n                            <div style="margin-top:10px; text-align:center;">\r\n                                <a href="#" style="font-size:0.82rem; color:var(--primary);" onclick="showSettingsForgotPassword(event)">Forgot? Use Security Question instead</a>\r\n                            </div>\r\n                        </div>\r\n\r\n                        <!-- Step 2`
);
console.log('4. Forgot link:', html.includes('showSettingsForgotPassword'));

// 5. Add Logout button at end of settings, before closing </div></section>
html = html.replace(
    `            </div>\r\n        </section>\r\n\r\n        <!-- Trash Bin Tab -->`,
    `            </div>\r\n\r\n                <!-- Logout at bottom of Settings -->\r\n                <div style="padding: 0 0 2rem 0;">\r\n                    <button onclick="logout()" style="width:100%; display:flex; align-items:center; justify-content:center; gap:10px; padding:14px; background:rgba(255,85,85,0.08); border:1px solid rgba(255,85,85,0.2); color:#ff6b6b; border-radius:10px; font-size:1rem; font-weight:500; cursor:pointer; transition:background 0.2s;" onmouseover="this.style.background='rgba(255,85,85,0.18)'" onmouseout="this.style.background='rgba(255,85,85,0.08)'">\r\n                        <i data-feather="log-out"></i> Logout\r\n                    </button>\r\n                </div>\r\n        </section>\r\n\r\n        <!-- Trash Bin Tab -->`
);
console.log('5. Logout button:', html.includes('Logout at bottom'));

// 6. Add Star option to folder dropdown
html = html.replace(
    `            <div class="dropdown-menu">\r\n                <!-- Folders can be renamed or deleted later, keeping it simple for now -->\r\n                <button class="dropdown-item delete-btn danger"><i data-feather="trash-2"></i> Move to bin</button>\r\n            </div>`,
    `            <div class="dropdown-menu">\r\n                <button class="dropdown-item star-btn"><i data-feather="star"></i> Starred</button>\r\n                <div class="dropdown-divider" style="margin: 4px 0; border-top: 1px solid var(--border-color);"></div>\r\n                <button class="dropdown-item delete-btn danger"><i data-feather="trash-2"></i> Move to bin</button>\r\n            </div>`
);
console.log('6. Star in folder dropdown:', html.includes('class="dropdown-item star-btn"'));

// 7. Add favicon
if (!html.includes('favicon')) {
    html = html.replace('<head>', '<head>\r\n    <link rel="icon" href="/favicon.svg" type="image/svg+xml">');
}
console.log('7. Favicon:', html.includes('favicon'));

// Write the fixed file
fs.writeFileSync('./public/dashboard.html', html, 'utf8');
console.log('\nAll done! Lines:', html.split('\n').length, 'recent-files-grid:', html.includes('recent-files-grid'), 'home-recents:', html.includes('home-recents'));
