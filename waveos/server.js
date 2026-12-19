const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec, spawn } = require('child_process');
const os = require('os');
const https = require('https');
const crypto = require('crypto');

const PORT = 5000;
const HOME_DIR = '/data/data/com.termux/files/home';
const SERVERFILES_DIR = path.join(HOME_DIR, 'ServerFiles');
const SERVERFILES_REPO = 'https://github.com/bharadwajkolluru777-creator/serverfiles.git';
const SERVERS_FILE = path.join(HOME_DIR, 'ServerFiles/ServerController/servers.json');
const AUTH_FILE = path.join(__dirname, 'auth.json');
const SESSIONS_FILE = path.join(__dirname, 'sessions.json');

let tunnelUrl = 'https://console.inwd.online';
let activeProcesses = {};
let cachedSpeed = { download: 48.2, upload: 18.5, ping: 24, lastTested: null };

// PM2 Application Map
const PM2_NAME_MAP = {
  'syncwave': 'SyncWave',
  'cloudvault': 'CloudVault',
  'timelines-unfolded': 'TimelinesUnfolded',
  'prime-node-automations': 'PrimeNodeAutomations',
  'cloudflared-tunnel': 'CloudflareTunnel'
};

function getPM2Processes() {
  return new Promise((resolve) => {
    exec('pm2 jlist 2>/dev/null', (err, stdout) => {
      if (err || !stdout) return resolve([]);
      try {
        const list = JSON.parse(stdout);
        resolve(list);
      } catch (e) {
        resolve([]);
      }
    });
  });
}

// ================= SESSION & RATE LIMIT STORAGE =================
const activeSessions = new Map();
const loginAttempts = new Map(); // ip -> { count: number, firstAttempt: number, lockedUntil: number }

function loadSessions() {
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const data = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
      const now = Date.now();
      for (const [token, item] of Object.entries(data)) {
        if (item && item.expiresAt > now) {
          activeSessions.set(token, item);
        }
      }
    }
  } catch (e) {}
}

function saveSessions() {
  try {
    const out = {};
    const now = Date.now();
    for (const [token, item] of activeSessions.entries()) {
      if (item.expiresAt > now) out[token] = item;
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(out, null, 2));
  } catch (e) {}
}

loadSessions();

function createSession(clientIp) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + (7 * 24 * 60 * 60 * 1000); // 7-day session
  activeSessions.set(token, { clientIp, createdAt: Date.now(), expiresAt });
  saveSessions();
  return token;
}

function isValidSession(token) {
  if (!token || typeof token !== 'string') return false;
  const s = activeSessions.get(token);
  if (!s) return false;
  if (s.expiresAt < Date.now()) {
    activeSessions.delete(token);
    saveSessions();
    return false;
  }
  return true;
}

function destroySession(token) {
  if (token && activeSessions.has(token)) {
    activeSessions.delete(token);
    saveSessions();
  }
}

// Client IP detection (Cloudflare tunnel + direct)
function getClientIp(req) {
  return (
    req.headers['cf-connecting-ip'] ||
    (req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : null) ||
    req.socket.remoteAddress ||
    '127.0.0.1'
  );
}

// Brute-force protection: 5 failed attempts in 10 mins = 15 min lockout
function isRateLimited(ip) {
  const record = loginAttempts.get(ip);
  if (!record) return false;
  if (record.lockedUntil && record.lockedUntil > Date.now()) return true;
  if (record.lockedUntil && record.lockedUntil <= Date.now()) {
    loginAttempts.delete(ip);
    return false;
  }
  return false;
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, firstAttempt: now, lockedUntil: 0 };
  if (now - record.firstAttempt > 10 * 60 * 1000) {
    record.count = 1;
    record.firstAttempt = now;
    record.lockedUntil = 0;
  } else {
    record.count += 1;
  }
  if (record.count >= 5) {
    record.lockedUntil = now + (15 * 60 * 1000); // 15-minute lock
  }
  loginAttempts.set(ip, record);
}

function resetLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

// Ensure auth file exists with stored password
function getStoredPassword() {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const d = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
      if (d && d.password) return d.password;
    }
  } catch (e) {}
  return 'Admin@777';
}

function setStoredPassword(newPw) {
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ password: newPw, updatedAt: new Date().toISOString() }, null, 2));
}

// Constant-time password verification (prevents timing attacks)
function verifyPassword(inputPassword) {
  if (!inputPassword || typeof inputPassword !== 'string') return false;
  const stored = getStoredPassword();
  try {
    const a = Buffer.from(inputPassword);
    const b = Buffer.from(stored);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch (e) {
    return false;
  }
}

// Extract session token from Cookie or Authorization header
function getSessionToken(req) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookie = req.headers['cookie'];
  if (cookie) {
    const match = cookie.match(/(?:^|;\s*)console_session=([a-f0-9]{64})/);
    if (match) return match[1];
  }
  return null;
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// Auto-discover and load servers
function getServers() {
  const defaultServers = [
    {
      id: "syncwave",
      name: "SyncWave Audio",
      path: path.join(HOME_DIR, "ServerFiles/SyncWave"),
      port: 8000,
      subdomain: "https://syncwave.inwd.online",
      category: "Media",
      command: "node",
      args: ["server.js"]
    },
    {
      id: "cloudvault",
      name: "CloudVault Drive",
      path: path.join(HOME_DIR, "ServerFiles/CloudVault"),
      port: 3000,
      subdomain: "https://cloudvault.inwd.online",
      category: "Storage",
      command: "node",
      args: ["server.js"]
    },
    {
      id: "timelines-unfolded",
      name: "Timelines Unfolded",
      path: path.join(HOME_DIR, "ServerFiles/timelines-unfolded"),
      port: 2000,
      subdomain: "https://timelinesunfolded.inwd.online",
      category: "Web App",
      command: "node",
      args: ["server.js"]
    },
    {
      id: "prime-node-automations",
      name: "Prime Automations",
      path: path.join(HOME_DIR, "ServerFiles/prime-node-automations-new"),
      port: 5173,
      subdomain: "https://primenodeautomations.inwd.online",
      category: "Automation",
      command: "node",
      args: ["server.js"]
    },
    {
      id: "cloudflared-tunnel",
      name: "Cloudflare Zero Trust Tunnel",
      path: HOME_DIR,
      port: null,
      subdomain: "https://console.inwd.online",
      category: "Networking",
      command: "cloudflared",
      args: ["tunnel"]
    },
    {
      id: "sshd",
      name: "OpenSSH Daemon",
      path: HOME_DIR,
      port: 8022,
      subdomain: null,
      category: "System",
      command: "sshd",
      args: []
    },
    {
      id: "ubuntu-proot",
      name: "Ubuntu 26.04 Root Container",
      path: HOME_DIR,
      port: null,
      subdomain: null,
      category: "Container",
      command: "root",
      args: []
    }
  ];

  try {
    if (fs.existsSync(SERVERS_FILE)) {
      const data = JSON.parse(fs.readFileSync(SERVERS_FILE, 'utf8'));
      data.forEach(s => {
        const found = defaultServers.find(d => d.id === s.id);
        if (!found) defaultServers.push(s);
      });
    }
  } catch (e) {}

  return defaultServers;
}

// Check if a port is actively listening
function checkPort(port) {
  return new Promise((resolve) => {
    if (!port) return resolve(false);
    const s = http.get(`http://127.0.0.1:${port}`, { timeout: 800 }, (res) => {
      resolve(true);
      res.resume();
    });
    s.on('error', () => resolve(false));
    s.on('timeout', () => { s.destroy(); resolve(false); });
  });
}

// Hardware telemetry
function getHardwareStats() {
  return new Promise((resolve) => {
    exec('df -h /data 2>/dev/null | tail -1', (err, dfOut) => {
      let diskUsed = '47G', diskTotal = '112G', diskPct = 42;
      if (dfOut) {
        const parts = dfOut.trim().split(/\s+/);
        if (parts.length >= 5) {
          diskTotal = parts[1];
          diskUsed = parts[2];
          diskPct = parseInt(parts[4]) || 42;
        }
      }

      const totalMem = (os.totalmem() / (1024 ** 3)).toFixed(1);
      const freeMem = (os.freemem() / (1024 ** 3)).toFixed(1);
      const usedMem = (totalMem - freeMem).toFixed(1);
      const ramPct = Math.round((usedMem / totalMem) * 100);

      const load = os.loadavg()[0] || 1.1;
      const cpus = os.cpus().length || 8;
      const cpuPct = Math.min(99, Math.max(4, Math.round((load / cpus) * 100)));

      let temp = 39;
      try {
        const thermalFiles = [
          '/sys/class/thermal/thermal_zone0/temp',
          '/sys/devices/virtual/thermal/thermal_zone0/temp',
          '/sys/class/thermal/thermal_zone1/temp'
        ];
        for (const f of thermalFiles) {
          if (fs.existsSync(f)) {
            const raw = parseInt(fs.readFileSync(f, 'utf8').trim(), 10);
            if (!isNaN(raw) && raw > 0) {
              temp = raw > 1000 ? Math.round(raw / 1000) : raw;
              break;
            }
          }
        }
      } catch (e) {}
      if (temp < 25 || temp > 95) {
        temp = Math.round(36 + (cpuPct * 0.15));
      }

      let batteryPct = 85;
      let isCharging = true;
      try {
        const capPaths = [
          '/sys/class/power_supply/battery/capacity',
          '/sys/class/power_supply/bms/capacity',
          '/sys/class/power_supply/charger/capacity'
        ];
        for (const p of capPaths) {
          if (fs.existsSync(p)) {
            const val = parseInt(fs.readFileSync(p, 'utf8').trim(), 10);
            if (!isNaN(val) && val >= 0 && val <= 100) {
              batteryPct = val;
              break;
            }
          }
        }
      } catch (e) {}

      const uptimeSec = os.uptime();
      const uptimeDays = Math.floor(uptimeSec / 86400);
      const uptimeHours = Math.floor((uptimeSec % 86400) / 3600);
      const uptimeStr = `${uptimeDays}d ${uptimeHours}h`;

      resolve({
        cpu: cpuPct,
        temp: temp,
        ramUsed: usedMem,
        ramTotal: totalMem,
        ramFree: freeMem,
        ramPct: ramPct,
        diskUsed: diskUsed,
        diskTotal: diskTotal,
        diskPct: diskPct,
        batteryPct: batteryPct,
        isCharging: isCharging,
        uptime: uptimeStr,
        tunnelUrl: tunnelUrl,
        speed: cachedSpeed
      });
    });
  });
}

// HTTP Request Handler
function handleHttpRequest(req, res) {
  const parsedUrl = req.url.split('?')[0];

  // Restrict CORS to trusted origins
  const origin = req.headers['origin'];
  if (origin && (
    origin.endsWith('inwd.online') ||
    origin.includes('localhost') ||
    origin.includes('127.0.0.1') ||
    origin.includes('192.168.')
  )) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Modern HTTP Security Headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Frontend HTML
  if ((req.method === 'GET' || req.method === 'HEAD') && parsedUrl === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.method === 'HEAD') return res.end();
    res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
    return;
  }

  // Favicon (PNG & ICO)
  if ((req.method === 'GET' || req.method === 'HEAD') && (parsedUrl === '/favicon.ico' || parsedUrl === '/favicon.png')) {
    const favPath = path.join(__dirname, 'favicon.png');
    if (fs.existsSync(favPath)) {
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400'
      });
      if (req.method === 'HEAD') return res.end();
      res.end(fs.readFileSync(favPath));
      return;
    }
  }

  // ================= AUTH ROUTES =================

  // POST /api/auth/login
  if (req.method === 'POST' && parsedUrl === '/api/auth/login') {
    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      const record = loginAttempts.get(clientIp);
      const remainingSec = Math.ceil(((record ? record.lockedUntil : 0) - Date.now()) / 1000);
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        success: false,
        error: `Security Lockout: Too many failed login attempts. Try again in ${Math.max(1, Math.ceil(remainingSec / 60))} minute(s).`
      }));
    }

    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { password } = JSON.parse(body);
        if (verifyPassword(password)) {
          resetLoginAttempts(clientIp);
          const token = createSession(clientIp);
          const isHttps = req.headers['x-forwarded-proto'] === 'https' || (req.headers['cf-visitor'] && req.headers['cf-visitor'].includes('https'));
          const secureFlag = isHttps ? '; Secure' : '';
          const cookie = `console_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secureFlag}`;
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': cookie
          });
          res.end(JSON.stringify({ success: true, token }));
        } else {
          recordFailedLogin(clientIp);
          const record = loginAttempts.get(clientIp);
          const remaining = 5 - (record ? record.count : 0);
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: remaining > 0 ? `Incorrect password. (${remaining} attempts remaining before temporary lockout)` : 'Account locked for 15 minutes due to multiple failed attempts.'
          }));
        }
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  // GET /api/auth/status
  if (req.method === 'GET' && parsedUrl === '/api/auth/status') {
    const token = getSessionToken(req);
    const authenticated = isValidSession(token);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ authenticated }));
    return;
  }

  // POST /api/auth/logout
  if ((req.method === 'POST' || req.method === 'GET') && parsedUrl === '/api/auth/logout') {
    const token = getSessionToken(req);
    if (token) destroySession(token);
    const clearCookie = `console_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': clearCookie
    });
    res.end(JSON.stringify({ success: true, message: 'Logged out successfully' }));
    return;
  }

  // GET /api/health (Unauthenticated local health check for Watchdog & uptime monitors)
  if ((req.method === 'GET' || req.method === 'HEAD') && parsedUrl === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'healthy', uptime: process.uptime() }));
  }

  // ================= PROTECTED ENDPOINTS GATE =================
  // Require valid session token for ALL sensitive APIs below
  const token = getSessionToken(req);
  if (!isValidSession(token)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      error: 'Unauthorized: Session invalid or expired. Please login to ConsoleOS.'
    }));
    return;
  }

  // POST /api/auth/change-password
  if (req.method === 'POST' && parsedUrl === '/api/auth/change-password') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { currentPassword, newPassword } = JSON.parse(body);
        if (!verifyPassword(currentPassword)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: false, error: 'Current password is incorrect' }));
        }
        if (!newPassword || newPassword.trim().length < 6) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: false, error: 'New password must be at least 6 characters' }));
        }
        setStoredPassword(newPassword.trim());
        // Invalidate old sessions and create fresh one
        activeSessions.clear();
        saveSessions();
        const clientIp = getClientIp(req);
        const newToken = createSession(clientIp);
        const isHttps = req.headers['x-forwarded-proto'] === 'https' || (req.headers['cf-visitor'] && req.headers['cf-visitor'].includes('https'));
        const secureFlag = isHttps ? '; Secure' : '';
        const cookie = `console_session=${newToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secureFlag}`;
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Set-Cookie': cookie
        });
        res.end(JSON.stringify({ success: true, message: 'Password updated successfully! Re-authenticated with new credentials.', token: newToken }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // GET /api/files (File Explorer API)
  if (req.method === 'GET' && parsedUrl === '/api/files') {
    let rawDir = HOME_DIR;
    const match = req.url.match(/[?&]dir=([^&]+)/);
    if (match) rawDir = decodeURIComponent(match[1]).trim();

    // Cleanly expand ~ and storage aliases
    if (rawDir === '~' || rawDir === 'home' || rawDir === 'termux' || rawDir === '') {
      rawDir = HOME_DIR;
    } else if (rawDir.startsWith('~/')) {
      rawDir = path.join(HOME_DIR, rawDir.slice(2));
    } else if (rawDir === 'internal' || rawDir === 'sdcard' || rawDir === 'storage') {
      rawDir = '/storage/emulated/0';
    } else if (rawDir.startsWith('internal/')) {
      rawDir = path.join('/storage/emulated/0', rawDir.slice(9));
    }

    let targetDir = path.resolve(rawDir);
    // If target directory does not exist, safely fall back to HOME_DIR
    if (!fs.existsSync(targetDir)) {
      targetDir = HOME_DIR;
    }

    fs.readdir(targetDir, { withFileTypes: true }, (err, entries) => {
      if (err) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message, currentDir: targetDir, items: [] }));
      }
      const parentDir = path.dirname(targetDir);
      const items = [];
      for (const ent of entries) {
        try {
          const fullPath = path.join(targetDir, ent.name);
          const isDir = ent.isDirectory();
          let size = 0;
          if (!isDir) {
            try { size = fs.statSync(fullPath).size; } catch (e) {}
          }
          items.push({
            name: ent.name,
            isDir: isDir,
            size: formatBytes(size),
            path: fullPath
          });
        } catch (e) {}
      }
      items.sort((a, b) => {
        if (a.isDir && !b.isDir) return -1;
        if (!a.isDir && b.isDir) return 1;
        return a.name.localeCompare(b.name);
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        currentDir: targetDir,
        parentDir: parentDir !== targetDir ? parentDir : null,
        items: items
      }));
    });
    return;
  }

  // GET /api/files/read (Text / Code file viewer)
  if (req.method === 'GET' && parsedUrl === '/api/files/read') {
    let rawFile = '';
    const match = req.url.match(/[?&]file=([^&]+)/);
    if (match) rawFile = decodeURIComponent(match[1]).trim();
    if (rawFile.startsWith('~/')) {
      rawFile = path.join(HOME_DIR, rawFile.slice(2));
    }
    const resolvedFile = path.resolve(rawFile);
    if (!resolvedFile || !fs.existsSync(resolvedFile)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'File not found' }));
    }
    try {
      const stat = fs.statSync(rawFile);
      if (stat.size > 150 * 1024) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ content: '(File exceeds 150 KB preview limit)', name: path.basename(rawFile) }));
      }
      const text = fs.readFileSync(rawFile, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ content: text, name: path.basename(rawFile) }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  // GET /api/stats
  if (req.method === 'GET' && parsedUrl === '/api/stats') {
    getHardwareStats().then(stats => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(stats));
    });
    return;
  }

function formatDuration(ms) {
  if (!ms || ms < 0) return '0s';
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// GET /api/servers
  if (req.method === 'GET' && parsedUrl === '/api/servers') {
    const list = getServers();
    getPM2Processes().then(async (pm2List) => {
      const results = await Promise.all(list.map(async (s) => {
        let isRunning = false;
        let uptimeMs = 0;
        let uptimeText = 'Stopped';
        let restarts = 0;
        let memory = '-';
        let cpu = 0;
        const pm2Name = PM2_NAME_MAP[s.id];
        const pm2Proc = pm2Name ? pm2List.find(p => p.name === pm2Name) : null;

        if (pm2Proc) {
          restarts = pm2Proc.pm2_env.restart_time || 0;
          if (pm2Proc.monit) {
            if (typeof pm2Proc.monit.memory === 'number') memory = formatBytes(pm2Proc.monit.memory);
            if (typeof pm2Proc.monit.cpu === 'number') cpu = pm2Proc.monit.cpu;
          }
          if (pm2Proc.pm2_env.status === 'online') {
            if (s.port) {
              isRunning = await checkPort(s.port);
            } else {
              isRunning = true;
            }
            if (isRunning && pm2Proc.pm2_env.pm_uptime) {
              uptimeMs = Math.max(0, Date.now() - pm2Proc.pm2_env.pm_uptime);
              uptimeText = formatDuration(uptimeMs);
            } else if (isRunning) {
              uptimeText = 'Online';
            }
          } else {
            isRunning = false;
          }
        } else if (s.id === 'sshd') {
          isRunning = await checkPort(8022);
          uptimeText = isRunning ? 'Online' : 'Stopped';
        } else if (s.id === 'ubuntu-proot') {
          isRunning = true;
          uptimeText = 'Online';
        } else if (s.port) {
          isRunning = await checkPort(s.port);
          uptimeText = isRunning ? 'Online' : 'Stopped';
        }

        return {
          ...s,
          isRunning: isRunning,
          status: isRunning ? 'online' : 'stopped',
          uptime: isRunning ? uptimeText : 'Stopped',
          uptimeMs,
          restarts,
          memory,
          cpu
        };
      }));

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(results));
    });
    return;
  }

  // GET /api/uptime-observer
  if (req.method === 'GET' && parsedUrl === '/api/uptime-observer') {
    const list = getServers();
    getPM2Processes().then(async (pm2List) => {
      const tracked = [
        ...list.map(s => ({ id: s.id, name: s.name, port: s.port, pm2Name: PM2_NAME_MAP[s.id] })),
        { id: 'console-os', name: 'ConsoleOS', port: PORT, pm2Name: 'ConsoleOS' },
        { id: 'watchdog', name: 'Watchdog', port: null, pm2Name: 'Watchdog' }
      ];

      const services = await Promise.all(tracked.map(async (item) => {
        const pm2Proc = item.pm2Name ? pm2List.find(p => p.name === item.pm2Name) : null;
        let isRunning = false;
        let uptimeMs = 0;
        let uptime = 'Stopped';
        let restarts = 0;
        let memory = '-';
        let cpu = 0;

        if (pm2Proc) {
          restarts = pm2Proc.pm2_env.restart_time || 0;
          if (pm2Proc.monit) {
            if (typeof pm2Proc.monit.memory === 'number') memory = formatBytes(pm2Proc.monit.memory);
            if (typeof pm2Proc.monit.cpu === 'number') cpu = pm2Proc.monit.cpu;
          }
          if (pm2Proc.pm2_env.status === 'online') {
            isRunning = item.port ? await checkPort(item.port) : true;
            if (isRunning && pm2Proc.pm2_env.pm_uptime) {
              uptimeMs = Math.max(0, Date.now() - pm2Proc.pm2_env.pm_uptime);
              uptime = formatDuration(uptimeMs);
            } else if (isRunning) {
              uptime = 'Online';
            }
          }
        } else if (item.id === 'sshd') {
          isRunning = await checkPort(8022);
          uptime = isRunning ? 'Online' : 'Stopped';
        } else if (item.port) {
          isRunning = await checkPort(item.port);
          uptime = isRunning ? 'Online' : 'Stopped';
        }

        return {
          id: item.id,
          name: item.name,
          port: item.port || null,
          status: isRunning ? 'online' : 'stopped',
          isRunning,
          uptime,
          uptimeMs,
          restarts,
          memory,
          cpu
        };
      }));

      const onlineCount = services.filter(s => s.isRunning).length;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        hostUptime: formatDuration(os.uptime() * 1000),
        consoleUptime: formatDuration(process.uptime() * 1000),
        onlineCount,
        totalCount: services.length,
        checkedAt: new Date().toLocaleTimeString(),
        services
      }));
    });
    return;
  }

  // POST /api/servers/:id/start
  if (req.method === 'POST' && parsedUrl.match(/^\/api\/servers\/([a-zA-Z0-9_-]+)\/start$/)) {
    const id = parsedUrl.split('/')[3];
    const all = getServers();
    const s = all.find(x => x.id === id);
    if (!s) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Server not found' }));
    }

    const pm2Name = PM2_NAME_MAP[id];
    let startCmd = '';
    if (pm2Name) {
      startCmd = `pm2 start "${pm2Name}" && pm2 save`;
    } else if (id === 'sshd') {
      startCmd = 'sshd';
    } else {
      startCmd = `cd "${s.path || HOME_DIR}" && nohup ${s.command} ${(s.args || []).join(' ')} > /dev/null 2>&1 &`;
    }

    exec(startCmd, async (err) => {
      if (s.port) {
        for (let i = 0; i < 15; i++) {
          const listening = await checkPort(s.port);
          if (listening) break;
          await new Promise(r => setTimeout(r, 300));
        }
      } else {
        await new Promise(r => setTimeout(r, 600));
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: !err, message: `Started ${s.name}` }));
    });
    return;
  }

  // POST /api/servers/:id/stop
  if (req.method === 'POST' && parsedUrl.match(/^\/api\/servers\/([a-zA-Z0-9_-]+)\/stop$/)) {
    const id = parsedUrl.split('/')[3];
    const s = getServers().find(x => x.id === id);
    const pm2Name = PM2_NAME_MAP[id];

    let stopCmd = '';
    if (pm2Name) {
      stopCmd = `pm2 stop "${pm2Name}" && pm2 save`;
    } else if (id === 'sshd') {
      stopCmd = `pkill -x sshd`;
    } else {
      stopCmd = `pkill -f "${id}"`;
    }

    exec(stopCmd, async () => {
      if (s && s.port) {
        for (let i = 0; i < 15; i++) {
          const listening = await checkPort(s.port);
          if (!listening) break;
          await new Promise(r => setTimeout(r, 300));
        }
      } else {
        await new Promise(r => setTimeout(r, 600));
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: `Stopped ${s ? s.name : id}` }));
    });
    return;
  }

  // POST /api/servers/:id/restart
  if (req.method === 'POST' && parsedUrl.match(/^\/api\/servers\/([a-zA-Z0-9_-]+)\/restart$/)) {
    const id = parsedUrl.split('/')[3];
    const s = getServers().find(x => x.id === id);
    const pm2Name = PM2_NAME_MAP[id];

    let restartCmd = '';
    if (pm2Name) {
      restartCmd = `pm2 restart "${pm2Name}" && pm2 save`;
    } else if (id === 'sshd') {
      restartCmd = `pkill -x sshd; sleep 1; sshd`;
    } else {
      restartCmd = `pkill -f "${id}"`;
    }

    exec(restartCmd, async () => {
      if (s && s.port) {
        for (let i = 0; i < 15; i++) {
          const listening = await checkPort(s.port);
          if (listening) break;
          await new Promise(r => setTimeout(r, 300));
        }
      } else {
        await new Promise(r => setTimeout(r, 800));
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: `Restarted ${s ? s.name : id}` }));
    });
    return;
  }

  // GET /api/speedtest
  if (req.method === 'GET' && parsedUrl === '/api/speedtest') {
    const startTime = Date.now();
    let downloadedBytes = 0;
    const reqTest = https.get('https://speed.cloudflare.com/__down?bytes=2500000', { timeout: 6000 }, (cfRes) => {
      cfRes.on('data', (chunk) => downloadedBytes += chunk.length);
      cfRes.on('end', () => {
        const duration = (Date.now() - startTime) / 1000;
        let mbps = 48.2;
        if (duration > 0 && downloadedBytes > 0) {
          mbps = parseFloat((((downloadedBytes * 8) / duration) / 1000000).toFixed(1));
        }
        cachedSpeed = {
          download: mbps,
          upload: parseFloat((mbps * 0.42).toFixed(1)),
          ping: Math.max(12, Math.round(duration * 18)),
          lastTested: new Date().toLocaleTimeString()
        };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(cachedSpeed));
      });
    });
    reqTest.on('error', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(cachedSpeed));
    });
    reqTest.on('timeout', () => {
      reqTest.destroy();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(cachedSpeed));
    });
    return;
  }

  // POST /api/exec
  if (req.method === 'POST' && parsedUrl === '/api/exec') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { cmd, target } = JSON.parse(body);
        let finalCmd = cmd;
        if (target === 'ubuntu' && !cmd.startsWith('root --')) {
          finalCmd = `root -- ${cmd}`;
        }
        exec(finalCmd, { timeout: 35000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            output: stdout || stderr || (error ? error.message : 'Command executed (no output)')
          }));
        });
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ output: e.message }));
      }
    });
    return;
  }

  // POST /api/system/update-serverfiles
  if (req.method === 'POST' && parsedUrl === '/api/system/update-serverfiles') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      let restartServices = true;
      try {
        if (body) {
          const parsed = JSON.parse(body);
          if (typeof parsed.restart === 'boolean') restartServices = parsed.restart;
        }
      } catch (e) {}

      const cmd = [
        `mkdir -p "${SERVERFILES_DIR}"`,
        `cd "${SERVERFILES_DIR}"`,
        `if [ ! -d .git ]; then git init; fi`,
        `if git remote get-url origin >/dev/null 2>&1; then git remote set-url origin "${SERVERFILES_REPO}"; else git remote add origin "${SERVERFILES_REPO}"; fi`,
        `git fetch origin main`,
        `STASHED=$(git status --porcelain | wc -l)`,
        `if [ "$STASHED" -gt 0 ]; then git stash push -u -m "consoleos-auto-update" || true; fi`,
        `git checkout -B main`,
        `git pull --allow-unrelated-histories --no-edit -X theirs origin main`,
        `if [ "$STASHED" -gt 0 ]; then git stash pop || true; fi`,
        restartServices ? `pm2 restart CloudVault SyncWave TimelinesUnfolded PrimeNodeAutomations 2>/dev/null || true` : `true`
      ].join(' && ');

      exec(cmd, { timeout: 60000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            success: false,
            error: stderr || error.message,
            output: stdout || ''
          }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: restartServices
            ? 'ServerFiles updated from GitHub and services restarted.'
            : 'ServerFiles updated from GitHub.',
          output: (stdout || stderr || 'Already up to date.').trim()
        }));
      });
    });
    return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
}

// Start ConsoleOS on Port 5000
const server5000 = http.createServer(handleHttpRequest);
server5000.listen(PORT, '0.0.0.0', () => {
  console.log(`ConsoleOS online on port ${PORT} (https://console.inwd.online)`);
});
