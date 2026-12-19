const http = require('http');
const { exec } = require('child_process');

let consoleFailures = 0;

function run(cmd) {
    return new Promise((resolve) => {
        exec(cmd, (err, stdout) => {
            resolve({ err, stdout: stdout ? stdout.trim() : '' });
        });
    });
}

async function checkConsoleOS() {
    return new Promise((resolve) => {
        const req = http.get('http://127.0.0.1:5000/api/health', { timeout: 4000 }, (res) => {
            if (res.statusCode === 200) {
                resolve(true);
            } else {
                resolve(false);
            }
        });
        req.on('error', () => resolve(false));
        req.on('timeout', () => {
            req.destroy();
            resolve(false);
        });
    });
}

async function watchdogCycle() {
    try {
        // 1. Check termux-wake-lock
        const wl = await run('pgrep -f termux-wake-lock');
        if (!wl.stdout) {
            console.log('[WATCHDOG] Re-acquiring termux-wake-lock...');
            await run('termux-wake-lock 2>/dev/null');
        }

        // 2. Check sshd
        const ssh = await run('pgrep -x sshd');
        if (!ssh.stdout) {
            console.log('[WATCHDOG] sshd was down, starting sshd...');
            await run('sshd');
        }

        // 3. Check ConsoleOS HTTP endpoint
        const isConsoleOk = await checkConsoleOS();
        if (isConsoleOk) {
            consoleFailures = 0;
        } else {
            consoleFailures++;
            console.warn(`[WATCHDOG] ConsoleOS check failed (${consoleFailures}/3)`);
            if (consoleFailures >= 3) {
                console.error('[WATCHDOG] ConsoleOS unresponsive, restarting via PM2...');
                await run('pm2 restart ConsoleOS');
                consoleFailures = 0;
            }
        }

        // 4. Check cloudflared tunnel
        const cf = await run('pgrep -f "cloudflared tunnel run"');
        if (!cf.stdout) {
            console.warn('[WATCHDOG] Cloudflare tunnel process missing, restarting via PM2...');
            await run('pm2 restart CloudflareTunnel');
        }
    } catch (e) {
        console.error('[WATCHDOG] Error in cycle:', e.message);
    }
}

// Run immediately, then every 20 seconds
watchdogCycle();
setInterval(watchdogCycle, 20000);
console.log('[WATCHDOG] Watchdog service initialized and guarding ConsoleOS.');
