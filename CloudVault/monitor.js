const { spawn } = require('child_process');
const http = require('http');

let serverProcess = null;
let ngrokProcess = null;
let hasInternet = true;
let isFirstCheck = true;

const PING_URL = 'http://clients3.google.com/generate_204';
const CHECK_INTERVAL_MS = 5000;

function startServer() {
    if (serverProcess) {
        console.log('[-] [Monitor] Terminating existing server instance...');
        serverProcess.kill('SIGTERM');
    }
    if (ngrokProcess) {
        console.log('[-] [Monitor] Terminating existing ngrok instance...');
        ngrokProcess.kill('SIGTERM');
    }
    
    console.log('[+] [Monitor] Starting CloudVault server (node server.js)...');
    serverProcess = spawn('node', ['server.js'], { 
        stdio: 'inherit',
        shell: true 
    });

    console.log('[+] [Monitor] Starting ngrok tunnel on flavoressly-unsconced-immanuel.ngrok-free.dev...');
    ngrokProcess = spawn('ngrok', ['http', '--domain=flavoressly-unsconced-immanuel.ngrok-free.dev', '3000', '--log=stdout'], { 
        shell: true 
    });

    ngrokProcess.stdout.on('data', (data) => {
        // Optionally uncomment to see live ngrok logs
        // process.stdout.write(`[Ngrok] ${data}`);
    });
    
    ngrokProcess.stderr.on('data', (data) => {
        console.error(`[Ngrok Error] ${data}`);
    });
    
    serverProcess.on('exit', (code, signal) => {
        console.log(`[*] [Monitor] Server process exited with code ${code} and signal ${signal}`);
    });
    
    ngrokProcess.on('exit', (code, signal) => {
        console.log(`[*] [Monitor] Ngrok process exited with code ${code} and signal ${signal}`);
    });
    
    serverProcess.on('error', (err) => {
        console.error(`[!] [Monitor] Failed to start server subprocess: ${err.message}`);
    });
    
    ngrokProcess.on('error', (err) => {
        console.error(`[!] [Monitor] Failed to start ngrok subprocess: ${err.message}`);
    });
}

function checkInternet(callback) {
    const req = http.get(PING_URL, (res) => {
        if (res.statusCode === 204 || res.statusCode === 200 || res.statusCode === 302) {
            callback(true);
        } else {
            callback(false);
        }
        res.resume(); // consume response data to free up memory
    }).on('error', (err) => {
        callback(false);
    });
    
    req.setTimeout(3000, () => {
        req.destroy();
        callback(false);
    });
}

function pollConnectivity() {
    checkInternet((connected) => {
        if (isFirstCheck) {
            hasInternet = connected;
            isFirstCheck = false;
            
            console.log(`[*] [Monitor] Initial internet check: ${connected ? 'CONNECTED' : 'DISCONNECTED'}`);
            startServer(); // Start the server initially regardless, or should we wait?
            // Usually, we want the server to start right away. 
        } else {
            if (hasInternet && !connected) {
                console.log('[!] [Monitor] WARNING: Internet connection lost!');
                hasInternet = false;
            } else if (!hasInternet && connected) {
                console.log('[+] [Monitor] SUCCESS: Internet connection restored (ACK). Restarting server...');
                hasInternet = true;
                startServer(); // Restart the server
            }
        }
    });
}

console.log('[*] [Monitor] CloudVault Monitor started. Checking connection every 5 seconds.');
setInterval(pollConnectivity, CHECK_INTERVAL_MS);
pollConnectivity();
