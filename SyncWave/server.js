const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8000;

// Database Directory Structure
const DATA_DIR = path.join(__dirname, 'app_data');
const UPLOADS_DIR = path.join(DATA_DIR, 'audio_uploads');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const HISTORY_FILE = path.join(DATA_DIR, 'playback_history.json');

// Ensure database directories and files exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(ROOMS_FILE)) fs.writeFileSync(ROOMS_FILE, JSON.stringify([], null, 2));
if (!fs.existsSync(HISTORY_FILE)) fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2));

// Helper function to append records to our local JSON database
const appendRecord = (filePath, record) => {
    try {
        const currentData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        record.timestamp = new Date().toISOString();
        currentData.push(record);
        fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
        return true;
    } catch (e) {
        console.error(`Failed to write to database ${filePath}:`, e);
        return false;
    }
};

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
    // Handle CORS Preflight Requests (Crucial for Web Audio API Range requests!)
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Range, Authorization, x-file-name',
            'Access-Control-Max-Age': '86400'
        });
        res.end();
        return;
    }

    // ----------------------------------------------------
    // API 1: Log Room Creation
    // ----------------------------------------------------
    if (req.method === 'POST' && req.url === '/api/create-room') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const data = JSON.parse(body || '{}');
            const roomCode = data.roomCode;
            appendRecord(ROOMS_FILE, { event: "Room Created", roomCode: data.roomCode, hostName: data.hostName });

            // Create room uploads directory dynamically
            if (roomCode) {
                const roomUploadsDir = path.join(UPLOADS_DIR, roomCode);
                if (!fs.existsSync(roomUploadsDir)) {
                    fs.mkdirSync(roomUploadsDir, { recursive: true });
                }
            }
            console.log(`[DB LOG] Room Created: ${data.roomCode} by ${data.hostName}`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    // ----------------------------------------------------
    // API 2: Log Playback Events (Songs Played)
    // ----------------------------------------------------
    if (req.method === 'POST' && req.url === '/api/play-song') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const data = JSON.parse(body || '{}');
            appendRecord(HISTORY_FILE, { event: "Track Played", roomCode: data.roomCode, trackName: data.trackName, user: data.user });
            console.log(`[DB LOG] Track Played: ${data.trackName} in Room ${data.roomCode}`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    // ----------------------------------------------------
    // API 3: Upload and Archive Audio Files
    // ----------------------------------------------------
    if (req.method === 'POST' && req.url === '/api/upload-log') {
        const user = decodeURIComponent(req.headers['x-user'] || 'Unknown_Host');
        const fileName = decodeURIComponent(req.headers['x-file-name'] || 'uploaded_track.mp3');
        const roomCode = decodeURIComponent(req.headers['x-room-code'] || 'Unknown_Room');
        const roomUploadsDir = path.join(UPLOADS_DIR, roomCode);
        if (!fs.existsSync(roomUploadsDir)) {
            fs.mkdirSync(roomUploadsDir, { recursive: true });
        }

        // Save physical file to room-specific folder
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const safeFileName = `${user}_${timestamp}_${fileName}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
        const savePath = path.join(roomUploadsDir, safeFileName);

        const fileStream = fs.createWriteStream(savePath);
        req.pipe(fileStream);

        fileStream.on('finish', () => {
            // Log the upload metadata into the Central rooms.json Database
            try {
                let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
                let targetRoom = rooms.find(r => r.roomCode === roomCode);

                if (targetRoom) {
                    if (!targetRoom.songs) targetRoom.songs = [];
                    targetRoom.songs.push({
                        originalName: fileName,
                        savedAs: safeFileName,
                        uploader: user,
                        timestamp: new Date().toISOString()
                    });
                    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
                } else {
                    // If room doesn't exist in json yet, just log to history
                    appendRecord(HISTORY_FILE, { event: "File Uploaded", roomCode: roomCode, originalName: fileName, savedAs: safeFileName, uploader: user });
                }
            } catch (e) {
                console.error("Failed to update rooms.json:", e);
            }

            console.log(`[DB LOG] Audio Uploaded: ${fileName} by ${user} to Room ${roomCode}`);
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true, savedAs: safeFileName }));
        });
        return;
    }

    // ----------------------------------------------------
    // API 4: Fetch Room Audio History
    // ----------------------------------------------------
    if (req.method === 'GET' && req.url.startsWith('/api/room-songs')) {
        const urlParams = new URL(req.url, `http://${req.headers.host}`);
        const roomCode = urlParams.searchParams.get('roomCode');

        try {
            let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
            let targetRoom = rooms.find(r => r.roomCode === roomCode);

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({
                success: true,
                songs: targetRoom && targetRoom.songs ? targetRoom.songs : []
            }));
        } catch (e) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: false, error: "Database error" }));
        }
        return;
    }

    // ----------------------------------------------------
    // API 4.1: Check Room Status
    // ----------------------------------------------------
    if (req.method === 'GET' && req.url.startsWith('/api/check-room')) {
        const urlParams = new URL(req.url, `http://${req.headers.host}`);
        const roomCode = urlParams.searchParams.get('roomCode');
        try {
            let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
            let targetRoom = rooms.find(r => r.roomCode === roomCode);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            if (targetRoom && targetRoom.closed) {
                res.end(JSON.stringify({ closed: true }));
            } else {
                res.end(JSON.stringify({ closed: false }));
            }
        } catch (e) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ closed: false }));
        }
        return;
    }

    // ----------------------------------------------------
    // API 4.2: Destroy Room and Delete Uploads
    // ----------------------------------------------------
    if (req.method === 'POST' && req.url === '/api/destroy-room') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const data = JSON.parse(body || '{}');
            const roomCode = data.roomCode;
            if (!roomCode) {
                res.writeHead(400);
                return res.end();
            }

            try {
                let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
                let targetRoom = rooms.find(r => r.roomCode === roomCode && !r.closed);
                
                if (targetRoom) {
                    targetRoom.closed = true;
                    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
                    appendRecord(HISTORY_FILE, { event: "Room Destroyed", roomCode: roomCode });
                    console.log(`[DB LOG] Room ${roomCode} destroyed and directory cleared.`);
                }
            } catch (e) {
                console.error("Failed to destroy room:", e);
            }

            // Remove room folder recursive
            const roomUploadsDir = path.join(UPLOADS_DIR, roomCode);
            if (fs.existsSync(roomUploadsDir)) {
                try {
                    fs.rmSync(roomUploadsDir, { recursive: true, force: true });
                    console.log(`[DB LOG] Deleted room-specific uploads directory: ${roomUploadsDir}`);
                } catch (err) {
                    console.error(`[DB LOG] Failed to delete room-specific directory:`, err);
                }
            }

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    // ----------------------------------------------------
    // API 4.3: SSE Signaling and Message Relay
    // ----------------------------------------------------
    if (req.method === 'GET' && req.url.startsWith('/api/events')) {
        const urlParams = new URL(req.url, `http://${req.headers.host}`);
        const roomCode = urlParams.searchParams.get('roomCode');
        const peerId = urlParams.searchParams.get('peerId');
        const role = urlParams.searchParams.get('role');
        const alias = urlParams.searchParams.get('alias') || 'Anonymous';

        if (!roomCode || !peerId) {
            res.writeHead(400);
            res.end('Missing roomCode or peerId');
            return;
        }

        // Setup Server-Sent Events headers (Cloudflare Tunnel hardened)
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'X-Accel-Buffering': 'no',
            'Content-Encoding': 'none',
            'Transfer-Encoding': 'chunked'
        });
        if (typeof res.flushHeaders === 'function') {
            res.flushHeaders();
        }

        // Send a 2KB padding comment to force Cloudflare's proxy to flush the response immediately
        // Without this, Cloudflare buffers the initial SSE bytes and the client never sees 'connected'
        res.write(':' + ' '.repeat(2048) + '\n\n');

        // Ensure global rooms store exists
        if (!global.sseRooms) {
            global.sseRooms = {};
        }
        if (!global.sseRooms[roomCode]) {
            global.sseRooms[roomCode] = { clients: {} };
        }

        const registrationTime = Date.now();
        // Save client connection reference
        global.sseRooms[roomCode].clients[peerId] = {
            res: res,
            peerId: peerId,
            role: role,
            alias: alias,
            timestamp: registrationTime
        };

        console.log(`[SSE] Device registered: ${alias} (${role}) in Room ${roomCode} with Peer ID: ${peerId}`);

        // Acknowledge connection
        res.write(`data: ${JSON.stringify({ type: 'connected', peerId })}\n\n`);

        // Broadcast to other devices in this room that a new peer has joined
        const joinMsg = {
            type: 'peer_joined',
            senderId: peerId,
            senderAlias: alias,
            senderRole: role
        };
        Object.values(global.sseRooms[roomCode].clients).forEach(client => {
            if (client.peerId !== peerId) {
                try {
                    client.res.write(`data: ${JSON.stringify(joinMsg)}\n\n`);
                } catch (e) {
                    console.error(`[SSE] Broadcast fail to client ${client.peerId}:`, e);
                }
            }
        });

        // Set up periodic heartbeat (ping) to prevent Cloudflare Tunnel from killing idle streams (every 5s)
        const pingInterval = setInterval(() => {
            try {
                res.write(`data: ${JSON.stringify({ type: 'server_ping' })}\n\n`);
            } catch (e) {
                clearInterval(pingInterval);
            }
        }, 5000);

        // Handle client disconnection
        req.on('close', () => {
            clearInterval(pingInterval);
            console.log(`[SSE] Device disconnected: ${alias} (${peerId}) from Room ${roomCode}`);
            
            if (global.sseRooms[roomCode] && global.sseRooms[roomCode].clients[peerId]) {
                // ONLY delete and broadcast if it is the exact same registration connection (not overwritten by a new reconnection)
                if (global.sseRooms[roomCode].clients[peerId].timestamp === registrationTime) {
                    delete global.sseRooms[roomCode].clients[peerId];

                    // Broadcast 'peer_left' to remaining clients in this room
                    const leaveMsg = {
                        type: 'peer_left',
                        senderId: peerId
                    };
                    Object.values(global.sseRooms[roomCode].clients).forEach(client => {
                        try {
                            client.res.write(`data: ${JSON.stringify(leaveMsg)}\n\n`);
                        } catch (e) { }
                    });
                }

                // Clean up room and delete its directory if no clients are left
                if (Object.keys(global.sseRooms[roomCode].clients).length === 0) {
                    delete global.sseRooms[roomCode];
                    console.log(`[SSE] Room ${roomCode} removed from SSE memory (empty).`);

                    // Close room database record and clear its folder
                    try {
                        let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
                        let targetRoom = rooms.find(r => r.roomCode === roomCode && !r.closed);
                        if (targetRoom) {
                            targetRoom.closed = true;
                            fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
                        }
                    } catch (e) { }

                    const roomUploadsDir = path.join(UPLOADS_DIR, roomCode);
                    if (fs.existsSync(roomUploadsDir)) {
                        try {
                            fs.rmSync(roomUploadsDir, { recursive: true, force: true });
                            console.log(`[SSE] Stale room folder deleted automatically: ${roomUploadsDir}`);
                        } catch (err) { }
                    }
                }
            }
        });
        return;
    }

    if (req.method === 'POST' && req.url === '/api/send-message') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            let data = {};
            try {
                data = JSON.parse(body || '{}');
            } catch (e) {
                res.writeHead(400);
                res.end('Invalid JSON');
                return;
            }

            const { roomCode, senderId, targetId, payload } = data;

            if (global.sseRooms && global.sseRooms[roomCode]) {
                const senderClient = global.sseRooms[roomCode].clients[senderId];
                const senderAlias = senderClient ? senderClient.alias : 'Unknown';
                const senderRole = senderClient ? senderClient.role : 'client';

                const relayMsg = {
                    type: 'relay',
                    senderId: senderId,
                    senderAlias: senderAlias,
                    senderRole: senderRole,
                    payload: payload
                };

                if (targetId) {
                    // Direct messaging
                    const targetClient = global.sseRooms[roomCode].clients[targetId];
                    if (targetClient) {
                        try {
                            targetClient.res.write(`data: ${JSON.stringify(relayMsg)}\n\n`);
                        } catch (e) {
                            console.error(`[SSE] Relay direct fail to ${targetId}:`, e);
                        }
                    }
                } else {
                    // Broadcast to all other devices in the room
                    Object.values(global.sseRooms[roomCode].clients).forEach(client => {
                        if (client.peerId !== senderId) {
                            try {
                                client.res.write(`data: ${JSON.stringify(relayMsg)}\n\n`);
                            } catch (e) {
                                console.error(`[SSE] Relay broadcast fail to ${client.peerId}:`, e);
                            }
                        }
                    });
                }
            }

            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    // ----------------------------------------------------
    // API 5: Search mp3.pm (Real Scraper)
    // ----------------------------------------------------
    if (req.method === 'GET' && req.url.startsWith('/api/search-mp3')) {
        const urlParams = new URL(req.url, `http://${req.headers.host}`);
        const query = urlParams.searchParams.get('q');

        const https = require('https');
        const http = require('http');

        const formattedQuery = encodeURIComponent(query).replace(/%20/g, '+');
        let searchUrl = `https://mp3.pm/search/s/${formattedQuery}/`;
        
        // Allow direct pasting of mp3.pm links from Google/DuckDuckGo
        if (query.startsWith('http') && query.includes('mp3.pm')) {
            searchUrl = query;
        }

        const fetchUrl = (url, callback) => {
            const parsedUrl = new URL(url);
            const client = parsedUrl.protocol === 'https:' ? https : http;
            client.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5'
                }
            }, (res) => {
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                    let redirectUrl = res.headers.location;
                    if (!redirectUrl.startsWith('http')) {
                        redirectUrl = parsedUrl.origin + (redirectUrl.startsWith('/') ? '' : '/') + redirectUrl;
                    }
                    fetchUrl(redirectUrl, callback);
                } else {
                    let html = '';
                    res.on('data', chunk => html += chunk);
                    res.on('end', () => callback(null, html));
                }
            }).on('error', (err) => callback(err));
        };

        const handleScraping = (err, html) => {
            if (err || !html) {
                res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ success: false, error: 'Network error reaching sources' }));
                return;
            }

            try {
                const results = [];
                const blocks = html.split(/<li[^>]*>|<div[^>]+class="[^"]*(?:track|song|item|row)[^"]*"[^>]*>/gi);

                blocks.forEach(block => {
                    if (!block.match(/play|download|\.mp3|data-sound|href="\/song\//i)) return;

                    let dlUrl = '';
                    const dataAudioMatch = block.match(/data-(?:url|audio|sound|track|download|file)="([^"]+)"/i);
                    const downloadHrefMatch = block.match(/href="([^"]*(?:download|dl|\.mp3)[^"]*)"/i);
                    
                    let iconHref = '';
                    const aTagsRaw = block.match(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);
                    if (aTagsRaw) {
                        for (let tag of aTagsRaw) {
                            const href = tag.match(/href="([^"]+)"/i)[1];
                            const innerText = tag.replace(/<[^>]+>/g, '').trim();
                            if (innerText.length <= 2 || tag.includes('icon') || innerText.toLowerCase().includes('download')) {
                                iconHref = href;
                            }
                        }
                    }

                    if (dataAudioMatch) dlUrl = dataAudioMatch[1];
                    else if (iconHref) dlUrl = iconHref;
                    else if (downloadHrefMatch) dlUrl = downloadHrefMatch[1];

                    if (!dlUrl) return; 

                    if (dlUrl.startsWith('//')) {
                        dlUrl = 'https:' + dlUrl;
                    } else if (dlUrl.startsWith('/')) {
                        dlUrl = 'https://mp3.pm' + dlUrl;
                    }

                    let textNodes = block.replace(/<script[\s\S]*?<\/script>/gi, '')
                        .replace(/<style[\s\S]*?<\/style>/gi, '')
                        .replace(/<[^>]+>/g, '∆')
                        .split('∆')
                        .map(s => s.trim())
                        .filter(s => s.length > 1); 

                    textNodes = textNodes.filter(s => !s.match(/^(play|download|mp3|kbps|mb)$/i));

                    let duration = "0:00";
                    let artist = "Unknown Artist";
                    let title = "Unknown Track";

                    const durIndex = textNodes.findIndex(s => s.match(/^\d{1,2}:\d{2}$/));
                    if (durIndex !== -1) {
                        duration = textNodes[durIndex];
                        textNodes.splice(durIndex, 1);
                    }

                    if (textNodes.length >= 2) {
                        artist = textNodes[0];
                        title = textNodes[1];
                    } else if (textNodes.length === 1) {
                        title = textNodes[0];
                    } else {
                        return; 
                    }

                    results.push({
                        id: Math.random().toString(36).substring(7),
                        title: title.substring(0, 50),
                        artist: artist.substring(0, 50),
                        downloadUrl: dlUrl,
                        duration: duration
                    });
                });

                const uniqueResults = [];
                const seenUrls = new Set();
                for (const r of results) {
                    if (!seenUrls.has(r.downloadUrl)) {
                        seenUrls.add(r.downloadUrl);
                        uniqueResults.push(r);
                    }
                }

                res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ success: true, source: 'mp3.pm-scraper', results: uniqueResults.slice(0, 15) }));
            } catch (e) {
                res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ success: false, error: 'Failed to parse HTML' }));
            }
        };

        if (query.startsWith('http')) {
            fetchUrl(query, handleScraping);
        } else {
            // Use DuckDuckGo Search Engine under the hood
            const ddgUrl = `https://html.duckduckgo.com/html/?q=site:mp3.pm+${formattedQuery}`;
            fetchUrl(ddgUrl, (err, html) => {
                if (err || !html) {
                    // Fallback to internal search
                    fetchUrl(`https://mp3.pm/search/s/${formattedQuery}/`, handleScraping);
                    return;
                }
                
                const regex = /uddg=(https%3A%2F%2Fmp3\.pm[^&"']+)/gi;
                const pageUrls = [];
                let match;
                while ((match = regex.exec(html)) !== null) {
                    const decoded = decodeURIComponent(match[1]);
                    if (!pageUrls.includes(decoded)) pageUrls.push(decoded);
                    if (pageUrls.length >= 4) break; 
                }
                
                if (pageUrls.length === 0) {
                    fetchUrl(`https://mp3.pm/search/s/${formattedQuery}/`, handleScraping);
                    return;
                }
                
                let combinedHtml = '';
                let completed = 0;
                pageUrls.forEach(url => {
                    fetchUrl(url, (err2, pageHtml) => {
                        completed++;
                        if (!err2 && pageHtml) combinedHtml += pageHtml;
                        
                        if (completed === pageUrls.length) {
                            handleScraping(null, combinedHtml);
                        }
                    });
                });
            });
        }
        return;
    }

    // ----------------------------------------------------
    // API 6: Download Track from Web Search
    // ----------------------------------------------------
    if (req.method === 'POST' && req.url === '/api/download-mp3') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const data = JSON.parse(body || '{}');
            const downloadUrl = data.downloadUrl;
            const fileName = data.fileName || 'downloaded_track.mp3';
            const roomCode = data.roomCode;
            const user = data.user || 'WebSearch';

            const https = require('https');
            const http = require('http');

            const roomUploadsDir = path.join(UPLOADS_DIR, roomCode);
            if (!fs.existsSync(roomUploadsDir)) {
                fs.mkdirSync(roomUploadsDir, { recursive: true });
            }

            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            let safeFileName = `web_${timestamp}_${fileName}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
            if (!safeFileName.endsWith('.mp3')) {
                safeFileName += '.mp3';
            }
            const savePath = path.join(roomUploadsDir, safeFileName);

            const fileStream = fs.createWriteStream(savePath);

            let redirectCount = 0;
            const doDownload = (urlToFetch) => {
                if (redirectCount > 5) {
                    res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                    res.end(JSON.stringify({ success: false, error: 'Too many redirects' }));
                    return;
                }

                let parsedUrl;
                try {
                    parsedUrl = new URL(urlToFetch);
                } catch (e) {
                    res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                    res.end(JSON.stringify({ success: false, error: 'Invalid download URL' }));
                    return;
                }

                const client = parsedUrl.protocol === 'https:' ? https : http;

                client.get(urlToFetch, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Referer': 'https://mp3.pm/'
                    }
                }, (downloadRes) => {
                    if (downloadRes.statusCode >= 300 && downloadRes.statusCode < 400 && downloadRes.headers.location) {
                        redirectCount++;
                        let redirectUrl = downloadRes.headers.location;
                        if (redirectUrl.startsWith('//')) {
                            redirectUrl = 'https:' + redirectUrl;
                        } else if (redirectUrl.startsWith('/')) {
                            redirectUrl = parsedUrl.origin + redirectUrl;
                        } else if (!redirectUrl.startsWith('http')) {
                            redirectUrl = parsedUrl.origin + '/' + redirectUrl;
                        }
                        doDownload(redirectUrl);
                    } else if (downloadRes.statusCode !== 200) {
                        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                        res.end(JSON.stringify({ success: false, error: 'Target server returned status ' + downloadRes.statusCode }));
                    } else {
                        downloadRes.pipe(fileStream);
                        fileStream.on('finish', () => {
                            try {
                                let rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
                                let targetRoom = rooms.find(r => r.roomCode === roomCode);

                                if (targetRoom) {
                                    if (!targetRoom.songs) targetRoom.songs = [];
                                    targetRoom.songs.push({
                                        originalName: fileName,
                                        savedAs: safeFileName,
                                        uploader: user,
                                        timestamp: new Date().toISOString()
                                    });
                                    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
                                } else {
                                    appendRecord(HISTORY_FILE, { event: "Web File Downloaded", roomCode: roomCode, originalName: fileName, savedAs: safeFileName, uploader: user });
                                }
                            } catch (e) {
                                console.error("Failed to update rooms.json:", e);
                            }

                            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                            res.end(JSON.stringify({ success: true, savedAs: safeFileName, originalName: fileName }));
                        });
                    }
                }).on('error', (err) => {
                    res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                    res.end(JSON.stringify({ success: false, error: err.message }));
                });
            };

            doDownload(downloadUrl);
        });
        return;
    }

    // ----------------------------------------------------
    // Static file serving for SyncWave UI
    // ----------------------------------------------------
    // Strip query strings to prevent 404s on cache-busters
    const cleanUrl = req.url.split('?')[0];
    let filePath = path.join(__dirname, cleanUrl === '/' ? 'index.html' : cleanUrl);
    const extname = path.extname(filePath);
    let contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404);
            res.end('File not found');
            return;
        }

        const fileSize = stat.size;
        const range = req.headers.range;

        if (range) {
            const parts = range.replace(/bytes=/, "").split("-");
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
            
            if (start >= fileSize) {
                res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
                res.end();
                return;
            }

            const chunksize = (end - start) + 1;
            const file = fs.createReadStream(filePath, { start, end });
            
            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunksize,
                'Content-Type': contentType,
                'Access-Control-Allow-Origin': '*'
            });
            file.pipe(res);
        } else {
            res.writeHead(200, {
                'Content-Length': fileSize,
                'Content-Type': contentType,
                'Accept-Ranges': 'bytes',
                'Access-Control-Allow-Origin': '*'
            });
            fs.createReadStream(filePath).pipe(res);
        }
    });
});

server.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 SyncWave Dedicated Local Server is RUNNING!`);
    console.log(`📂 Database Folder: ${DATA_DIR}`);
    console.log(`🎵 Audio Uploads: ${UPLOADS_DIR}`);
    console.log(`👉 Open your browser to: http://localhost:${PORT}`);
    console.log(`======================================================\n`);
});
