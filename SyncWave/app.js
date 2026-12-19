/**
 * SyncWave - Premium Multi-Device Music Synchronization System
 * High-performance Audio Engine, WebRTC/BroadcastChannel Sync, and 3D Spatial Room Simulator.
 */

// ============================================================================
// ULTRA-FAST & RELIABLE SERVER-BASED SIGNALLING & DATA RELAY (100% NAT & FIREWALL RESILIENT)
// ============================================================================
// Helper to automatically resolve correct server base URL when loaded via file:// or Live Server (Port 5500)
function getServerUrl(path) {
    if (window.location.origin.startsWith('file://')) {
        return `http://localhost:8000${path}`;
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return `http://localhost:8000${path}`;
    }
    return path;
}
class ServerRelayManager {
    constructor(roomCode, peerId, role, alias, appInstance) {
        this.roomCode = roomCode;
        this.peerId = peerId || (role === 'host' ? `syncwave-${roomCode}` : 'client_' + Math.random().toString(36).substring(7));
        this.role = role;
        this.alias = alias || (role === 'host' ? 'Host' : 'Client');
        this.app = appInstance;
        this.connections = {};
        this.eventSource = null;
        this.isClosed = false;
        this.hasOpened = false;

        this.eventListeners = {
            'open': [],
            'connection': [],
            'error': [],
            'close': []
        };

        this.init();
    }

    on(event, callback) {
        if (this.eventListeners[event]) {
            if (!this.eventListeners[event].includes(callback)) {
                this.eventListeners[event].push(callback);
            }
        }
    }

    trigger(event, ...args) {
        if (this.eventListeners[event]) {
            this.eventListeners[event].forEach(cb => {
                try { cb(...args); } catch(e) { console.error(e); }
            });
        }
    }

    init() {
        this.reconnectDelay = 1000; // Start at 1s, exponential backoff up to 10s
        this.setupEventSource();
    }

    setupEventSource() {
        if (this.isClosed) return;

        const url = getServerUrl(`/api/events?roomCode=${this.roomCode}&peerId=${this.peerId}&role=${this.role}&alias=${encodeURIComponent(this.alias)}&t=${Date.now()}`);
        
        if (this.eventSource) {
            try { this.eventSource.close(); } catch(e) {}
        }
        
        this.eventSource = new EventSource(url);

        this.eventSource.onopen = () => {
            console.log(`[SSE] Connected to room ${this.roomCode} as ${this.peerId}`);
            this.reconnectDelay = 1000; // Reset backoff on successful connection
            const wasOpened = this.hasOpened;
            this.hasOpened = true;
            setTimeout(() => {
                this.trigger('open', this.peerId);
                if (wasOpened) {
                    this.app.showToast("Connection restored. Synchronizing state...");
                }
            }, 0);
        };

        this.eventSource.onerror = (err) => {
            console.error('[SSE] Connection error (Cloudflare may have reset stream):', err);
            if (this.eventSource.readyState === EventSource.CLOSED) {
                // Cloudflare killed the stream — manually reconnect with backoff
                console.log(`[SSE] Stream closed by proxy. Reconnecting in ${this.reconnectDelay}ms...`);
                setTimeout(() => {
                    if (!this.isClosed) {
                        this.setupEventSource();
                    }
                }, this.reconnectDelay);
                this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 10000); // Cap at 10s
            }
            // If readyState is CONNECTING, the browser's built-in retry handles it
        };

        this.eventSource.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleMessage(data);
            } catch (e) {
                console.error('[SSE] Failed to parse message:', e);
            }
        };
    }

    handleMessage(msg) {
        if (msg.type === 'server_ping') {
            return; // keepalive ping
        }

        const { type, senderId, senderAlias, senderRole, payload } = msg;

        if (type === 'relay') {
            let conn = this.connections[senderId];
            if (!conn) {
                // Incoming connection should be instantly open = true
                conn = new ServerRelayConnection(this.roomCode, this.peerId, senderId, senderAlias, senderRole, this, true);
                this.connections[senderId] = conn;
                this.trigger('connection', conn);
            }
            conn.trigger('data', payload);
        } else if (type === 'peer_joined') {
            console.log(`[SSE] Peer joined: ${senderId} (${senderAlias})`);
            if (this.role === 'host' && senderId !== this.peerId) {
                let conn = this.connections[senderId];
                if (!conn) {
                    // Incoming connection from joining client should be instantly open = true
                    conn = new ServerRelayConnection(this.roomCode, this.peerId, senderId, senderAlias, senderRole, this, true);
                    this.connections[senderId] = conn;
                    this.trigger('connection', conn);
                }
            }
        } else if (type === 'peer_left') {
            console.log(`[SSE] Peer left: ${senderId}`);
            let conn = this.connections[senderId];
            if (conn) {
                conn.trigger('close');
                delete this.connections[senderId];
            }
        }
    }

    connect(targetPeerId) {
        let conn = this.connections[targetPeerId];
        if (!conn) {
            conn = new ServerRelayConnection(this.roomCode, this.peerId, targetPeerId, 'Host', 'host', this, false);
            this.connections[targetPeerId] = conn;
        }
        setTimeout(() => {
            conn.open = true;
            conn.trigger('open');
        }, 100);
        return conn;
    }

    destroy() {
        if (this.isClosed) return;
        this.isClosed = true;
        if (this.eventSource) {
            this.eventSource.close();
        }
        Object.values(this.connections).forEach(conn => {
            conn.trigger('close');
        });
        this.connections = {};
    }
}

class ServerRelayConnection {
    constructor(roomCode, myPeerId, targetPeerId, targetAlias, targetRole, manager, isOpen = false) {
        this.roomCode = roomCode;
        this.myPeerId = myPeerId;
        this.peer = targetPeerId;
        this.targetAlias = targetAlias;
        this.targetRole = targetRole;
        this.manager = manager;
        this.open = isOpen;

        this.eventListeners = {
            'open': [],
            'data': [],
            'close': []
        };
    }

    on(event, callback) {
        if (this.eventListeners[event]) {
            if (!this.eventListeners[event].includes(callback)) {
                this.eventListeners[event].push(callback);
            }
        }
    }

    trigger(event, ...args) {
        if (this.eventListeners[event]) {
            this.eventListeners[event].forEach(cb => {
                try { cb(...args); } catch(e) { console.error(e); }
            });
        }
    }

    send(payload) {
        fetch(getServerUrl('/api/send-message'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                roomCode: this.roomCode,
                senderId: this.myPeerId,
                targetId: this.peer,
                payload: payload
            })
        }).catch(err => {
            console.error('[SSE] Failed to send message:', err);
        });
    }
}

class SyncWaveApp {
    constructor() {
        this.role = null; // 'host' or 'client'
        this.peerId = null;
        this.roomCode = null;
        this.peer = null;
        this.connections = {}; // PeerID -> DataConnection
        this.broadcastChannel = null;
        // Auto-detect localhost to bypass WebRTC loopback blocks!
        this.isBroadcastMode = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        this.permissions = 'everyone'; // 'admins' or 'everyone'
        this.isInitializingRoom = false;

        // Audio Engine
        this.audioContext = null;
        this.audioElement = new Audio();
        this.audioElement.crossOrigin = "anonymous";
        this.audioSource = null;
        this.gainNode = null;
        this.analyser = null;
        this.panner = null; // Spatial audio panner

        // Sync State
        this.isPlaying = false;
        this.clockOffset = 0; // ms: hostTime - clientTime
        this.rtt = 0; // ms: round trip time
        this.syncThreshold = 15; // ms: target tolerance
        this.syncSamples = [];
        this.hostPlaybackState = {
            currentTime: 0,
            timestamp: 0, // local performance.now() when track position was reported
            isPlaying: false,
            trackIndex: 0
        };

        // Spatial Room Editor State
        this.listenerPos = { x: 174, y: 170 }; // center of stage canvas
        this.devicePositions = {}; // id -> {x, y, name, role}
        this.stageWidth = 348;
        this.stageHeight = 340;
        this.spatialAudioEnabled = true;
        this.rotateAudioEnabled = false;
        this.rotationAngle = 0;
        this.spatialMinVolume = 0.15; // 15% default floor
        this.circleRadius = 130;

        // Tracks Library starts empty
        this.tracks = [];
        this.currentTrackIndex = 0;
        this.customAudioBlob = null;

        // UI & Canvas
        this.visualizerMode = 'circular'; // 'circular', 'bars', 'wave'
        this.canvas = null;
        this.ctx = null;
        this.particleCanvas = null;
        this.particleCtx = null;
        this.particles = [];

        // Initialize
        this.initDOM();
        // Particle engine removed for cleaner solid UI
    }

    initDOM() {
        // Leave Room functionality
        const btnLeave = document.getElementById('btn-leave-room');
        if (btnLeave) {
            btnLeave.addEventListener('click', async () => {
                const payload = { type: this.role === 'host' ? 'HOST_LEAVING' : 'CLIENT_LEAVING', peerId: this.peerId };
                if (this.isBroadcastMode) this.sendChannelMessage(payload);
                Object.values(this.connections).forEach(c => c.send(payload));

                if (this.role === 'host' && Object.keys(this.devicePositions).length <= 1 && this.roomCode) {
                    await fetch(getServerUrl('/api/destroy-room'), {
                        method: 'POST',
                        body: JSON.stringify({ roomCode: this.roomCode })
                    }).catch(e => e);
                }

                sessionStorage.removeItem('syncwave_state');
                window.location.reload();
            });
        }

        window.addEventListener('beforeunload', () => {
            const payload = { type: this.role === 'host' ? 'HOST_LEAVING' : 'CLIENT_LEAVING', peerId: this.peerId };
            if (this.isBroadcastMode) this.sendChannelMessage(payload);
            Object.values(this.connections).forEach(c => c.send(payload));

            if (this.role === 'host' && Object.keys(this.devicePositions).length <= 1 && this.roomCode) {
                if (navigator.sendBeacon) {
                    navigator.sendBeacon(getServerUrl('/api/destroy-room'), JSON.stringify({ roomCode: this.roomCode }));
                }
            }
        });


        // Copy Invite Link functionality
        const btnCopyCode = document.getElementById('btn-copy-code');
        if (btnCopyCode) {
            btnCopyCode.addEventListener('click', () => {
                const url = window.location.origin + window.location.pathname + '#' + this.roomCode;
                navigator.clipboard.writeText(url).then(() => {
                    btnCopyCode.innerHTML = `<span style="display:flex; align-items:center; justify-content:center; gap:6px; color: #1ed760;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Link Copied!</span>`;
                    setTimeout(() => {
                        btnCopyCode.innerHTML = 'Copy Invite Link';
                    }, 2500);
                }).catch(err => {
                    console.error("Failed to copy link:", err);
                    this.showToast("Failed to copy link!");
                });
            });
        }

        // Welcome screen navigation and sub-forms
        document.getElementById('btn-welcome-host').addEventListener('click', () => {
            this.pendingRole = 'host';
            document.getElementById('welcome-main-options').style.display = 'none';
            document.getElementById('welcome-name-screen').style.display = 'flex';
            document.getElementById('welcome-device-name').value = this.generateUniqueFriendlyName(); 
        });

        document.getElementById('btn-welcome-client').addEventListener('click', () => {
            // Show join screen, hide main options
            document.getElementById('welcome-main-options').style.display = 'none';
            document.getElementById('welcome-join-screen').style.display = 'flex';
            document.getElementById('welcome-join-name').value = this.generateUniqueFriendlyName();
        });

        document.getElementById('btn-welcome-back').addEventListener('click', () => {
            // Back to main welcome options
            document.getElementById('welcome-join-screen').style.display = 'none';
            document.getElementById('welcome-main-options').style.display = 'flex';
            document.getElementById('welcome-alert').style.display = 'none';
        });

        document.getElementById('btn-welcome-join-submit').addEventListener('click', () => {
            const code = document.getElementById('welcome-join-code').value.trim();
            const alias = document.getElementById('welcome-join-name').value.trim();
            const alertBox = document.getElementById('welcome-alert');

            if (!code || code.length !== 6 || isNaN(code)) {
                alertBox.textContent = "Please enter a valid 6-digit numeric room code.";
                alertBox.style.display = 'block';
                return;
            }

            if (!alias) {
                alertBox.textContent = "Please enter a name.";
                alertBox.style.display = 'block';
                return;
            }

            alertBox.style.display = 'none';

            // Set pending role for client
            this.pendingRole = 'client';
            this.currentAlias = alias; // Set it immediately so that the network gets the correct name!
            
            // Connect using the chosen name
            this.setupRole('client', alias);
            setTimeout(() => this.joinRoom(), 300);

            // Hide the join screen/overlay directly!
            document.getElementById('welcome-overlay').style.display = 'none';
        });

        document.getElementById('btn-welcome-name-submit').addEventListener('click', () => {
            const alias = document.getElementById('welcome-device-name').value.trim();
            if (!alias) {
                this.showErrorMessage("Please enter a name.");
                return;
            }

            if (this.pendingRole === 'host') {
                document.getElementById('welcome-overlay').style.display = 'none';
                this.setupRole('host', alias);
                setTimeout(() => this.createRoom(), 300);
            }
        });

        // Check for URL hash room parameter for quick scan-join
        const handleHashJoin = () => {
            const hash = window.location.hash ? window.location.hash.substring(1).trim().toUpperCase() : null;
            if (hash && hash.length === 6) {
                document.getElementById('welcome-join-code').value = hash;
                document.getElementById('welcome-main-options').style.display = 'none';
                document.getElementById('welcome-join-screen').style.display = 'flex';
                document.getElementById('welcome-join-name').value = this.generateUniqueFriendlyName();
            }
        };
        handleHashJoin();
        window.addEventListener('hashchange', handleHashJoin);

        // QR Scanner Logic
        const btnScanQr = document.getElementById('btn-scan-qr');
        const qrContainer = document.getElementById('qr-reader-container');
        const btnCloseScanner = document.getElementById('btn-close-scanner');
        let html5QrCode = null;

        const closeScanner = () => {
            if (html5QrCode) {
                html5QrCode.stop().then(() => {
                    html5QrCode.clear();
                    qrContainer.style.display = 'none';
                }).catch(err => {
                    qrContainer.style.display = 'none';
                });
            } else {
                qrContainer.style.display = 'none';
            }
        };

        if (btnScanQr) {
            btnScanQr.addEventListener('click', () => {
                qrContainer.style.display = 'flex';
                html5QrCode = new Html5Qrcode("qr-reader");
                const onScanSuccess = (decodedText, decodedResult) => {
                    // Extract code from full URL or just raw 6-digits
                    const match = decodedText.match(/#(\d{6})$/);
                    if (match && match[1]) {
                        document.getElementById('welcome-join-code').value = match[1];
                        closeScanner();
                        document.getElementById('btn-welcome-join-submit').click();
                    } else if (/^\d{6}$/.test(decodedText)) {
                        document.getElementById('welcome-join-code').value = decodedText;
                        closeScanner();
                        document.getElementById('btn-welcome-join-submit').click();
                    } else {
                        this.showErrorMessage("Invalid SyncWave QR Code");
                    }
                };

                html5QrCode.start(
                    { facingMode: "environment" },
                    { fps: 10, qrbox: { width: 250, height: 250 } },
                    onScanSuccess,
                    (errorMessage) => { /* ignore continuous scan errors */ }
                ).catch((err) => {
                    this.showErrorMessage("Camera access denied or unavailable.");
                    qrContainer.style.display = 'none';
                });
            });
        }

        if (btnCloseScanner) {
            btnCloseScanner.addEventListener('click', closeScanner);
        }


        // Permission Toggles
        const btnPermEveryone = document.getElementById('btn-perm-everyone');
        const btnPermAdmins = document.getElementById('btn-perm-admins');

        const setPermissions = (perm) => {
            if (this.role !== 'host') {
                this.showToast("Only the Host can change room permissions!");
                return;
            }
            this.permissions = perm;
            if (perm === 'everyone') {
                btnPermEveryone.classList.add('active');
                btnPermAdmins.classList.remove('active');
            } else {
                btnPermAdmins.classList.add('active');
                btnPermEveryone.classList.remove('active');
            }

            const payload = { type: 'PERMISSION_UPDATE', permissions: perm };
            if (this.isBroadcastMode) {
                this.sendChannelMessage(payload);
            } else {
                Object.values(this.connections).forEach(c => c.send(payload));
            }
            this.showToast(`Permissions updated to: ${perm.toUpperCase()}`);
        };

        btnPermEveryone.addEventListener('click', () => setPermissions('everyone'));
        btnPermAdmins.addEventListener('click', () => setPermissions('admins'));

        // Audio controls
        document.getElementById('btn-play-pause').addEventListener('click', () => this.togglePlayback());
        document.getElementById('volume-slider').addEventListener('input', (e) => this.setVolume(e.target.value));
        document.getElementById('btn-next-track').addEventListener('click', () => this.nextTrack());
        document.getElementById('btn-prev-track').addEventListener('click', () => this.previousTrack());
        document.getElementById('btn-forward').addEventListener('click', () => this.seekBy(10));
        document.getElementById('btn-rewind').addEventListener('click', () => this.seekBy(-10));

        // Spatial Audio Toggles
        const toggleSpatial = document.getElementById('btn-spatial-toggle');
        const toggleRotate = document.getElementById('btn-rotate-toggle');

        if (toggleSpatial) {
            toggleSpatial.addEventListener('change', (e) => {
                this.spatialAudioEnabled = e.target.checked;
                
                if (!this.spatialAudioEnabled) {
                    this.rotateAudioEnabled = false;
                    if (toggleRotate) toggleRotate.checked = false;
                    
                    // Reset listener position to center logically
                    this.updateListenerPosition(0, 0);
                    if (this.pannerNode) {
                        this.pannerNode.positionX.value = 0;
                        this.pannerNode.positionY.value = 0;
                        this.pannerNode.positionZ.value = 0;
                    }
                } else {
                    this.calculateSpatialAudio();
                }
            });
        }

        if (toggleRotate) {
            toggleRotate.addEventListener('change', (e) => {
                if (!this.spatialAudioEnabled && e.target.checked) {
                    this.showToast("Enable Spatial Audio first!");
                    e.target.checked = false;
                    return;
                }
                this.rotateAudioEnabled = e.target.checked;
                
                if (!this.rotateAudioEnabled) {
                    // Return listener to center
                    const centerX = this.stageWidth / 2;
                    const centerY = this.stageHeight / 2;
                    const listenerEl = document.getElementById('listener');
                    if (listenerEl) {
                        listenerEl.style.left = `${centerX}px`;
                        listenerEl.style.top = `${centerY}px`;
                    }
                    this.listenerPos = { x: centerX, y: centerY };
                    this.calculateSpatialAudio();
                    this.broadcastStageNodeMove('listener', centerX, centerY);
                } else {
                    // Arrange all devices in a circle so we can rotate properly!
                    if (this.role === 'host') {
                        this.arrangeDevicesInCircle();
                    }
                }
            });
        }

        const minVolSlider = document.getElementById('min-volume-slider');
        if (minVolSlider) {
            minVolSlider.addEventListener('input', (e) => {
                document.getElementById('min-vol-label').textContent = `${e.target.value}%`;
                this.spatialMinVolume = parseInt(e.target.value, 10) / 100;
                this.calculateSpatialAudio();
            });
        }

        // Dropzone Custom Audio
        const dropzone = document.getElementById('dropzone');
        const fileInput = document.getElementById('file-input');
        dropzone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.handleCustomAudio(e));

        // mp3.pm Search Integration
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && searchInput.value.trim()) {
                    this.performMp3Search(searchInput.value.trim());
                }
            });
        }

        // Drag & drop handlers for upload
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--neon-pink)';
        });
        dropzone.addEventListener('dragleave', () => {
            dropzone.style.borderColor = 'var(--border-color)';
        });
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--border-color)';
            if (e.dataTransfer.files.length > 0) {
                this.handleCustomAudio({ target: { files: e.dataTransfer.files } });
            }
        });

        // Chat Messaging handlers
        const chatInput = document.getElementById('chat-input');
        const btnSendChat = document.getElementById('btn-send-chat');

        const sendChatMessage = () => {
            const msg = chatInput.value.trim();
            if (!msg) return;

            // Render locally
            this.appendChatMessage(this.currentAlias, msg, true);
            chatInput.value = '';

            // Broadcast over network
            const payload = { type: 'CHAT_MESSAGE', sender: this.currentAlias, text: msg };
            if (this.isBroadcastMode) {
                this.sendChannelMessage(payload);
            }
            // Always attempt WebRTC transmission for external clients
            Object.values(this.connections).forEach(conn => conn.send(payload));
        };

        btnSendChat.addEventListener('click', sendChatMessage);
        chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendChatMessage(); });

        // Render library
        this.renderLibrary();

        // Canvases
        this.canvas = document.getElementById('visualizer-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvases();
        window.addEventListener('resize', () => this.resizeCanvases());

        // Visualizer Mode toggle
        document.getElementById('visualizer-canvas').addEventListener('click', () => {
            const modes = ['circular', 'bars', 'wave'];
            const nextIndex = (modes.indexOf(this.visualizerMode) + 1) % modes.length;
            this.visualizerMode = modes[nextIndex];
            this.showToast(`Visualizer mode: ${this.visualizerMode.toUpperCase()}`);
        });

        // Initialize stage interaction
        this.initStage();

        // Continuous render loop for visualizer
        requestAnimationFrame(() => this.drawVisualizer());

        // Audio Element updates
        this.audioElement.addEventListener('timeupdate', () => this.updateProgressBar());
        this.audioElement.addEventListener('ended', () => this.handleTrackEnded());
        this.audioElement.addEventListener('loadedmetadata', () => {
            if (this.audioElement.duration && this.audioElement.duration !== Infinity) {
                document.getElementById('total-time').textContent = this.formatTime(this.audioElement.duration);
            }
        });

        // Slider seek
        document.getElementById('progress-bar').addEventListener('click', (e) => this.handleProgressBarClick(e));

        // Auto-Resume Session Prompt
        const savedSession = sessionStorage.getItem('syncwave_state');
        // Do not auto-resume if the user specifically scanned a new QR code hash
        if (savedSession && !window.location.hash) {
            try {
                const state = JSON.parse(savedSession);
                if (state.role && state.roomCode) {
                    document.getElementById('welcome-main-options').style.display = 'none';
                    document.getElementById('welcome-join-screen').style.display = 'none';
                    document.getElementById('welcome-rejoin-screen').style.display = 'flex';
                    document.getElementById('rejoin-room-code-display').textContent = state.roomCode;

                    document.getElementById('btn-welcome-rejoin').onclick = () => {
                        document.getElementById('welcome-overlay').style.display = 'none';
                        this.setupRole(state.role, state.alias);

                        if (state.role === 'host') {
                            this.roomCode = state.roomCode;

                            // Dual-Boot on Rejoin!
                            if (this.isBroadcastMode) {
                                this.setupBroadcastChannel(this.roomCode);
                            }
                            this.initPeer(`syncwave-${this.roomCode}`, () => {
                                this.showRoomCode(this.roomCode);
                            });
                        } else {
                            document.getElementById('welcome-join-code').value = state.roomCode;
                            this.joinRoom();
                        }
                    };

                    document.getElementById('btn-welcome-leave-rejoin').onclick = () => {
                        sessionStorage.removeItem('syncwave_state');
                        document.getElementById('welcome-rejoin-screen').style.display = 'none';
                        document.getElementById('welcome-main-options').style.display = 'flex';
                    };
                }
            } catch (e) {
                console.error("Session restore failed", e);
                sessionStorage.removeItem('syncwave_state');
            }
        }
    }

    showToast(message) {
        // Disabled per user request
        return;
    }

    async performMp3Search(query) {
        const resultsContainer = document.getElementById('search-results-container');
        if (!resultsContainer) return;

        resultsContainer.style.display = 'block';
        resultsContainer.innerHTML = '<div style="color: var(--accent); text-align: center;">Searching Jamendo Library...</div>';

        try {
            const res = await fetch(getServerUrl(`/api/search-mp3?q=${encodeURIComponent(query)}`));
            const data = await res.json();

            if (data.success && data.results.length > 0) {
                resultsContainer.innerHTML = '<div style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px;">Jamendo Results</div>';
                data.results.forEach(track => {
                    const el = document.createElement('div');
                    el.style.cssText = 'padding: 8px; border-bottom: 1px solid #333; display: flex; justify-content: space-between; align-items: center; cursor: pointer; transition: 0.2s;';
                    el.innerHTML = `
                        <div style="display:flex; flex-direction:column; overflow:hidden;">
                            <strong style="color: #fff; font-size: 13px; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">${track.title}</strong>
                            <span style="color: var(--text-muted); font-size: 11px;">${track.artist || 'Unknown Artist'}</span>
                        </div>
                        <button style="background: var(--accent); color: #000; border: none; border-radius: 4px; padding: 4px 8px; font-weight: bold; cursor: pointer; font-size: 11px;">Play & DL</button>
                    `;
                    el.onmouseover = () => el.style.background = '#222';
                    el.onmouseout = () => el.style.background = 'transparent';
                    el.onclick = () => {
                        resultsContainer.innerHTML = '<div style="color: var(--neon-blue); text-align: center;">Downloading from Jamendo... Please wait.</div>';
                        this.downloadAndPlayWebTrack(track);
                    };
                    resultsContainer.appendChild(el);
                });
            } else {
                resultsContainer.innerHTML = '<div style="color: #ff5555; text-align: center;">No results found on mp3.pm.</div>';
            }
        } catch (e) {
            resultsContainer.innerHTML = '<div style="color: #ff5555; text-align: center;">Error contacting mp3.pm search.</div>';
        }
    }

    async downloadAndPlayWebTrack(trackInfo) {
        const resultsContainer = document.getElementById('search-results-container');
        try {
            const res = await fetch(getServerUrl('/api/download-mp3'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    downloadUrl: trackInfo.downloadUrl,
                    fileName: `${trackInfo.title} - ${trackInfo.artist}.mp3`,
                    roomCode: this.roomCode || 'LOCAL',
                    user: this.currentAlias
                })
            });

            const data = await res.json();
            if (data.success) {
                if (resultsContainer) resultsContainer.style.display = 'none';

                // Add to our tracks library
                const newTrack = {
                    name: trackInfo.title,
                    artist: trackInfo.artist || 'Jamendo',
                    url: `/app_data/audio_uploads/${this.roomCode}/${data.savedAs}`,
                    duration: trackInfo.duration || 'Live'
                };

                this.tracks.push(newTrack);
                this.renderLibrary();

                // Broadcast to network so clients get the track!
                if (this.role === 'host') {
                    const trackMetadata = {
                        type: 'NETWORK_AUDIO_TRACK',
                        track: newTrack
                    };
                    if (this.isBroadcastMode) {
                        this.sendChannelMessage(trackMetadata);
                    }
                    Object.values(this.connections).forEach(conn => conn.send(trackMetadata));
                }

                // Jump to the new track and play
                const newIndex = this.tracks.length - 1;
                this.loadTrack(newIndex);
                this.audioElement.play().catch(e => e);
                this.isPlaying = true;
                this.updatePlayPauseUI(true);
                this.broadcastPlaybackState();
            } else {
                if (resultsContainer) resultsContainer.innerHTML = '<div style="color: #ff5555; text-align: center;">Download failed.</div>';
            }
        } catch (e) {
            if (resultsContainer) resultsContainer.innerHTML = '<div style="color: #ff5555; text-align: center;">Download error.</div>';
        }
    }

    initBackgroundParticles() {
        this.particleCanvas = document.getElementById('particle-canvas');
        this.particleCtx = this.particleCanvas.getContext('2d');

        const resizeParticles = () => {
            this.particleCanvas.width = window.innerWidth;
            this.particleCanvas.height = window.innerHeight;
        };
        resizeParticles();
        window.addEventListener('resize', resizeParticles);

        // Generate floating stars/particles
        for (let i = 0; i < 60; i++) {
            this.particles.push({
                x: Math.random() * this.particleCanvas.width,
                y: Math.random() * this.particleCanvas.height,
                size: Math.random() * 2 + 0.5,
                speedX: (Math.random() - 0.5) * 0.3,
                speedY: (Math.random() - 0.5) * 0.3,
                opacity: Math.random() * 0.5 + 0.2,
                hue: 0 // Pure neutral grayscale
            });
        }

        const animateParticles = () => {
            this.particleCtx.clearRect(0, 0, this.particleCanvas.width, this.particleCanvas.height);

            this.particles.forEach(p => {
                p.x += p.speedX;
                p.y += p.speedY;

                // wrap around
                if (p.x < 0) p.x = this.particleCanvas.width;
                if (p.x > this.particleCanvas.width) p.x = 0;
                if (p.y < 0) p.y = this.particleCanvas.height;
                if (p.y > this.particleCanvas.height) p.y = 0;

                // Draw glowing particle
                this.particleCtx.beginPath();
                this.particleCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                this.particleCtx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
                this.particleCtx.shadowBlur = 4;
                this.particleCtx.shadowColor = `rgba(255, 255, 255, ${p.opacity})`;
                this.particleCtx.fill();
                this.particleCtx.shadowBlur = 0; // reset
            });

            requestAnimationFrame(animateParticles);
        };
        animateParticles();
    }

    resizeCanvases() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
    }

    initAudio() {
        if (this.audioContext) return;

        // Initialize standard Web Audio API
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioContextClass();

        // Source node from audio element
        this.audioSource = this.audioContext.createMediaElementSource(this.audioElement);

        // Volume master gain node
        this.gainNode = this.audioContext.createGain();
        this.gainNode.gain.setValueAtTime(0.8, this.audioContext.currentTime);

        // Analyser for real-time visualization
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 512;

        // 3D Spatial Audio Node (PannerNode)
        this.panner = this.audioContext.createStereoPanner();
        this.panner.pan.setValueAtTime(0, this.audioContext.currentTime);

        // Connection chain
        this.audioSource.connect(this.analyser);
        this.analyser.connect(this.panner);
        this.panner.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);

        if (this.tracks && this.tracks.length > 0) {
            this.loadTrack(this.currentTrackIndex);
        }
    }

    setupRole(role, customName = null) {
        this.role = role;
        document.getElementById('welcome-overlay').classList.add('hidden');
        this.showToast(`Mode configured as: ${role.toUpperCase()}`);

        // Initialize Audio context early upon user interaction to prevent chrome autoplay block
        this.initAudio();

        const generatedName = customName || this.generateFriendlyName();
        // Fallback for alias value across app instead of input element
        this.currentAlias = generatedName;

        if (role === 'host') {
            const player = document.querySelector('.bottom-player');
            if (player) {
                player.style.opacity = '1';
                player.style.pointerEvents = 'all';
            }

            // Re-enable music controls for host (especially after migration)
            const playerControls = document.querySelector('.player-controls');
            if (playerControls) {
                playerControls.style.display = 'flex';
            }
            const progressBar = document.getElementById('progress-bar');
            if (progressBar) {
                progressBar.style.pointerEvents = 'all';
            }

            // Add self to devices positions
            this.devicePositions['host'] = {
                x: 174,
                y: 40,
                name: generatedName,
                role: 'host',
                synced: true
            };

            document.getElementById('dropzone').style.opacity = '1';
            document.getElementById('dropzone').style.pointerEvents = 'all';
        } else {
            // Clients rely on Javascript permission checks for playback control,
            // but we MUST leave the UI enabled so they can adjust their own Volume Slider!
            document.getElementById('dropzone').style.opacity = '0.4';
            document.getElementById('dropzone').style.pointerEvents = 'none';

            // Enable music controls for clients so they can interact globally
            const playerControls = document.querySelector('.player-controls');
            if (playerControls) {
                playerControls.style.display = 'flex';
            }
            const progressBar = document.getElementById('progress-bar');
            if (progressBar) {
                progressBar.style.pointerEvents = 'all';
            }

            // Add self to devices
            this.devicePositions['self'] = {
                x: 174,
                y: 300,
                name: generatedName,
                role: 'client',
                synced: false
            };
        }

        this.renderStageNodes();
        this.updateDeviceListUI();
    }

    generateFriendlyName() {
        const adjectives = ['Neon', 'Solar', 'Quantum', 'Glitch', 'Cyber', 'Sonic', 'Aero', 'Astro', 'Lunar', 'Echo'];
        const devices = ['Device', 'Pod', 'Node', 'Pulse', 'Station', 'Beam', 'Deck', 'Synth', 'Wave', 'Core'];
        return adjectives[Math.floor(Math.random() * adjectives.length)] + ' ' +
            devices[Math.floor(Math.random() * devices.length)];
    }

    generateUniqueFriendlyName() {
        let name = this.generateFriendlyName();
        let isUnique = false;
        let attempts = 0;
        while (!isUnique && attempts < 50) {
            isUnique = !Object.values(this.devicePositions).some(device => 
                device.name && device.name.toLowerCase() === name.toLowerCase()
            );
            if (!isUnique) {
                name = this.generateFriendlyName();
                attempts++;
            }
        }
        return name;
    }

    /* --- NETWORKING & SYNC PROTOCOL --- */

    async createRoom() {
        if (this.isInitializingRoom) return;
        this.isInitializingRoom = true;

        // Generate a strictly 6-digit numeric room code between 100000 and 999999
        const roomCode = Math.floor(100000 + Math.random() * 900000).toString();
        this.roomCode = roomCode;
        this.initAudio(); // Initialize audio engine upon user gesture

        // Save session state to prevent accidental drops on reload
        sessionStorage.setItem('syncwave_state', JSON.stringify({
            role: 'host',
            roomCode: roomCode,
            alias: this.currentAlias || "Host"
        }));

        // INSTANTLY reveal the room code in the UI (bypassing strict browser file:/// security blocks)
        this.showRoomCode(roomCode);

        // --- SECURE DATABASE LOGGING ---
        fetch(getServerUrl('/api/create-room'), {
            method: 'POST',
            body: JSON.stringify({ roomCode, hostName: this.currentAlias || "Host" })
        }).catch(e => console.log("Database logging skipped locally."));

        // Boot up BOTH Local Mesh and Global WebRTC simultaneously!
        if (this.isBroadcastMode) {
            this.setupBroadcastChannel(roomCode);
        }

        // ALWAYS initialize WebRTC so external devices (via Cloudflare) can join!
        this.initPeer(`syncwave-${roomCode}`, () => {
            this.showToast(`Room ${roomCode} active on Local Mesh & WebRTC!`);
            this.isInitializingRoom = false;
        });
    }

    async joinRoom() {
        if (this.isInitializingRoom) return;
        this.isInitializingRoom = true;

        const inputElement = document.getElementById('welcome-join-code');
        const inputCode = inputElement ? inputElement.value.trim() : null;
        if (!inputCode || inputCode.length !== 6 || isNaN(inputCode)) {
            this.showErrorMessage("Please enter a valid 6-digit numeric room code.");
            this.isInitializingRoom = false;
            return;
        }

        try {
            const res = await fetch(getServerUrl(`/api/check-room?roomCode=${inputCode}`));
            const data = await res.json();
            if (data.closed) {
                this.showErrorMessage("This room has been closed since everyone left.");
                this.isInitializingRoom = false;
                return;
            }
        } catch (e) {
            this.isInitializingRoom = false;
        }

        this.roomCode = inputCode;
        this.initAudio(); // Initialize audio engine upon user gesture

        // Save session state to prevent accidental drops on reload
        sessionStorage.setItem('syncwave_state', JSON.stringify({
            role: 'client',
            roomCode: inputCode,
            alias: this.currentAlias || "Client"
        }));

        if (this.isBroadcastMode) {
            this.setupBroadcastChannel(inputCode);
            this.showRoomCode(inputCode);
            this.showToast(`Connected to Room ${inputCode} via Broadcast Channel!`);
            this.isInitializingRoom = false;

            // Announce presence
            this.sendChannelMessage({
                type: 'JOIN_REQUEST',
                name: this.currentAlias || "Client Node"
            });
        } else {
            // Connect using WebRTC PeerJS
            this.initPeer(null, () => {
                this.showToast(`Connecting to host via WebRTC...`);
                this.showRoomCode(inputCode);
                const conn = this.peer.connect(`syncwave-${inputCode}`);
                this.setupConnection(conn);
                this.isInitializingRoom = false;
            });
        }
    }

    initPeer(id, onOpenCallback) {
        // Connect using our ultra-fast and reliable Server HTTP Relay
        try {
            this.peer = new ServerRelayManager(this.roomCode, id, this.role, this.currentAlias, this);

            this.peer.on('open', (peerId) => {
                this.peerId = peerId;
                if (onOpenCallback) onOpenCallback();
                this.updateSystemStatus(true, false);
            });

            this.peer.on('connection', (conn) => {
                this.setupConnection(conn);
            });

            this.peer.on('error', (err) => {
                console.error("Relay Connection Error:", err);
                this.showErrorMessage(`Relay Connection Error: ${err.message}`);
                this.updateSystemStatus(false, false);
            });
        } catch (e) {
            console.error("Failed to init Server HTTP Relay:", e);
            this.showErrorMessage("Could not initialize Server HTTP Relay.");
        }
    }

    setupConnection(conn) {
        this.connections[conn.peer] = conn;

        const handleOpen = () => {
            this.showToast(`Device connected: ${conn.peer}`);
            this.updateSystemStatus(true, true);

            if (this.role === 'client') {
                this.hostPeerId = conn.peer;
                this.startClockSync();
            }

            // Send client name
            conn.send({
                type: 'CLIENT_INFO',
                name: this.currentAlias || "Connected Client",
                role: this.role
            });

            // If Host, synchronize initial state — send full library + current playback
            if (this.role === 'host') {
                // Send full track library so the client gets ALL previously uploaded tracks
                if (this.tracks.length > 0) {
                    conn.send({
                        type: 'LIBRARY_UPDATE',
                        tracks: this.tracks,
                        currentTrackIndex: this.currentTrackIndex
                    });
                }

                conn.send({
                    type: 'PLAYBACK_STATE',
                    trackIndex: this.currentTrackIndex,
                    currentTime: this.audioElement.currentTime,
                    isPlaying: this.isPlaying,
                    timestamp: performance.now(),
                    currentTrack: this.tracks[this.currentTrackIndex]
                });
            }
        };

        if (conn.open) {
            handleOpen();
        } else {
            conn.on('open', handleOpen);
        }

        conn.on('data', (data) => {
            this.handleIncomingData(data, conn.peer);
        });

        conn.on('close', () => {
            // Toast disabled: this.showToast(`Connection closed: ${conn.peer}`);
            delete this.connections[conn.peer];
            delete this.devicePositions[conn.peer];
            this.renderStageNodes();
            this.updateDeviceListUI();

            // HOST BROADCASTS THE REMOVAL TO ALL OTHER CLIENTS
            if (this.role === 'host') {
                Object.values(this.connections).forEach(c => c.send({
                    type: 'ROOM_DEVICES_UPDATE',
                    devices: this.devicePositions
                }));
            }

            if (Object.keys(this.connections).length === 0) {
                this.updateSystemStatus(true, false);
            }

            if (this.role === 'client' && conn.peer === this.hostPeerId) {
                this.promoteToHost();
            }
        });
    }

    /* --- CROSS-TAB BROADCAST CHANNEL FALLBACK --- */

    setupBroadcastChannel(roomCode) {
        if (this.broadcastChannel) {
            this.broadcastChannel.close();
        }

        if (!this.peerId) {
            const localSenderId = this.role === 'host' ? 'host' : 'client_' + Math.random().toString(36).substring(7);
            this.peerId = localSenderId;
        }

        this.broadcastChannel = new BroadcastChannel(`syncwave_room_${roomCode}`);
        this.broadcastChannel.onmessage = (event) => {
            this.handleIncomingChannelMessage(event.data);
        };

        this.updateSystemStatus(true, true);
    }

    sendChannelMessage(data) {
        if (this.broadcastChannel) {
            // Attach unique ID to know who sent what
            data.senderId = this.peerId;
            this.broadcastChannel.postMessage(data);
        }
    }

    handleIncomingChannelMessage(data) {
        if (data.senderId === 'host' && this.role === 'client') {
            // Client receives Host messages
            this.handleIncomingData(data, 'host');
        } else if (data.senderId !== 'host' && this.role === 'host') {
            // Host receives Client messages
            this.handleIncomingData(data, data.senderId);
        }
    }

    /* --- PROTOCOL STATE HANDLER (DATA PARSER) --- */

    handleIncomingData(data, senderId) {
        switch (data.type) {
            case 'HOST_LEAVING':
                delete this.devicePositions['host'];
                this.renderStageNodes();
                this.updateDeviceListUI();
                if (this.role === 'client') {
                    this.promoteToHost();
                }
                break;
            case 'CLIENT_LEAVING':
                const leavingId = data.peerId || senderId;
                delete this.connections[leavingId];
                delete this.devicePositions[leavingId];
                this.renderStageNodes();
                this.updateDeviceListUI();

                if (this.role === 'host') {
                    Object.values(this.connections).forEach(c => c.send({
                        type: 'ROOM_DEVICES_UPDATE',
                        devices: this.devicePositions
                    }));
                }
                break;
            case 'NEW_HOST_CLAIMED':
                if (this.role === 'client' && this.isPromoting) {
                    this.isPromoting = false; // Someone else claimed it in broadcast mode
                }
                break;
            case 'CLIENT_PLAY_COMMAND':
                if (this.role === 'host') {
                    if (data.action === 'PLAY') {
                        if (!this.isPlaying) this.togglePlayback();
                    } else if (data.action === 'PAUSE') {
                        if (this.isPlaying) this.togglePlayback();
                    } else if (data.action === 'SEEK') {
                        this.audioElement.currentTime = data.targetTime;
                        this.updateProgressBar();
                        this.broadcastPlaybackState();
                    } else if (data.action === 'NEXT') {
                        this.nextTrack();
                    } else if (data.action === 'PREV') {
                        this.previousTrack();
                    }
                }
                break;
            case 'PERMISSION_UPDATE':
                this.permissions = data.permissions;
                const btnE = document.getElementById('btn-perm-everyone');
                const btnA = document.getElementById('btn-perm-admins');
                if (btnE && btnA) {
                    if (data.permissions === 'everyone') {
                        btnE.classList.add('active');
                        btnA.classList.remove('active');
                    } else {
                        btnA.classList.add('active');
                        btnE.classList.remove('active');
                    }
                }
                break;
            case 'CHAT_MESSAGE':
                this.appendChatMessage(data.sender, data.text, false);
                // HOST RELAY: Bounce message to all other clients so the whole room sees it
                if (this.role === 'host') {
                    Object.values(this.connections).forEach(conn => {
                        if (conn.peer !== senderId) {
                            conn.send(data);
                        }
                    });
                }
                break;
            case 'CLIENT_INFO':
                this.devicePositions[senderId] = {
                    x: 0,
                    y: 0,
                    name: data.name,
                    role: data.role || 'client',
                    synced: false
                };
                
                if (this.role === 'host') {
                    this.arrangeDevicesInCircle();
                    this.updateDeviceListUI();
                    const updatePayload = {
                        type: 'ROOM_DEVICES_UPDATE',
                        devices: this.devicePositions
                    };
                    if (this.isBroadcastMode) this.sendChannelMessage(updatePayload);
                    Object.values(this.connections).forEach(c => c.send(updatePayload));
                } else {
                    this.renderStageNodes();
                    this.updateDeviceListUI();
                }
                break;

            case 'ROOM_DEVICES_UPDATE':
                if (this.role === 'client') {
                    this.devicePositions = data.devices;
                    this.renderStageNodes();
                    this.updateDeviceListUI();
                }
                break;

            case 'JOIN_REQUEST':
                if (this.role === 'host') {
                    // Send back presence
                    this.devicePositions[senderId] = {
                        x: 0,
                        y: 0,
                        name: data.name,
                        role: 'client',
                        synced: false
                    };
                    
                    this.arrangeDevicesInCircle();
                    this.updateDeviceListUI();

                    this.sendChannelMessage({
                        type: 'PLAYBACK_STATE',
                        trackIndex: this.currentTrackIndex,
                        currentTime: this.audioElement.currentTime,
                        isPlaying: this.isPlaying,
                        timestamp: performance.now()
                    });
                }
                break;

            case 'UPDATE_NAME':
                if (this.role === 'host' && this.devicePositions[senderId]) {
                    this.devicePositions[senderId].name = data.name;
                    this.updateDeviceListUI();
                    this.renderStageNodes();
                    
                    // Broadcast updated layout names
                    Object.values(this.connections).forEach(c => c.send({
                        type: 'ROOM_DEVICES_UPDATE',
                        devices: this.devicePositions
                    }));
                    if (this.isBroadcastMode) {
                        this.sendChannelMessage({
                            type: 'ROOM_DEVICES_UPDATE',
                            devices: this.devicePositions
                        });
                    }
                }
                break;

            case 'LIBRARY_UPDATE':
                if (this.role === 'client') {
                    this.tracks = data.tracks || [];
                    this.currentTrackIndex = data.currentTrackIndex || 0;
                    this.renderLibrary();
                }
                break;

            case 'PLAYBACK_STATE':
                // Ensure we have the track globally
                let mappedIndex = data.trackIndex;
                if (data.currentTrack) {
                    const existingIndex = this.tracks.findIndex(t => t.url === data.currentTrack.url);
                    if (existingIndex === -1) {
                        this.tracks.push(data.currentTrack);
                        this.renderLibrary();
                        mappedIndex = this.tracks.length - 1;
                    } else {
                        mappedIndex = existingIndex;
                    }
                }

                if (this.role === 'client') {
                    this.handleHostStateUpdate({...data, trackIndex: mappedIndex});
                } else if (this.role === 'host' && this.permissions === 'everyone') {
                    if (mappedIndex !== this.currentTrackIndex) {
                        this.loadTrack(mappedIndex);
                    }
                    if (data.isPlaying && this.audioElement.paused) {
                        this.audioElement.play().catch(e => e);
                        this.isPlaying = true;
                        this.updatePlayPauseUI(true);
                    } else if (!data.isPlaying && !this.audioElement.paused) {
                        this.audioElement.pause();
                        this.isPlaying = false;
                        this.updatePlayPauseUI(false);
                    }
                    this.audioElement.currentTime = data.currentTime;
                    this.broadcastPlaybackState(); // Relay to other clients
                }
                break;

            case 'PING':
                // Send PONG immediately
                const pongResponse = {
                    type: 'PONG',
                    t0: data.t0, // client local time when ping sent
                    t1: performance.now(), // host local time when ping received
                    t2: performance.now(), // host local time when pong sent
                    audioTime: this.audioElement.currentTime,
                    isPlaying: this.isPlaying
                };

                if (this.isBroadcastMode) {
                    this.sendChannelMessage(pongResponse);
                } if (this.connections[senderId]) {
                    this.connections[senderId].send(pongResponse);
                }
                break;

            case 'PONG':
                if (this.role === 'client') {
                    this.handlePong(data);
                }
                break;

            case 'NETWORK_AUDIO_TRACK':
                if (this.role === 'client') {
                    const exists = this.tracks.find(t => t.url === data.track.url);
                    if (!exists) {
                        this.tracks.push(data.track);
                        // Pre-load the track so it's ready when PLAYBACK_STATE arrives
                        this.currentTrackIndex = this.tracks.length - 1;
                        this.renderLibrary();
                        this.loadTrack(this.currentTrackIndex);
                    }
                } else if (this.role === 'host' && this.permissions === 'everyone') {
                    // Client uploaded a track, host needs to broadcast it to others
                    const exists = this.tracks.find(t => t.url === data.track.url);
                    if (!exists) {
                        this.tracks.push(data.track);
                        this.currentTrackIndex = this.tracks.length - 1;
                        this.renderLibrary();
                        this.loadTrack(this.currentTrackIndex);

                        if (!this.isBroadcastMode) {
                            Object.values(this.connections).forEach(conn => {
                                if (conn.peer !== senderId) {
                                    conn.send(data);
                                }
                            });
                        }
                    }
                }
                break;

            case 'CUSTOM_AUDIO_HEADER':
                document.getElementById('upload-progress-container').style.display = 'block';
                document.getElementById('upload-status-text').textContent = 'Downloading Track...';
                document.getElementById('upload-progress-bar').style.width = '0%';
                document.getElementById('upload-percentage').textContent = '0%';

                this.customAudioTransferState = {
                    name: data.name,
                    size: data.size,
                    type: data.type,
                    chunks: [],
                    receivedSize: 0
                };
                break;

            case 'CUSTOM_AUDIO_CHUNK':
                if (this.customAudioTransferState) {
                    this.customAudioTransferState.chunks.push(data.chunk);
                    this.customAudioTransferState.receivedSize += data.chunk.byteLength || data.chunk.size || 0;

                    const progress = Math.round((this.customAudioTransferState.receivedSize / this.customAudioTransferState.size) * 100);

                    // Update UI
                    document.getElementById('upload-progress-bar').style.width = `${progress}%`;
                    document.getElementById('upload-percentage').textContent = `${progress}%`;

                    if (this.customAudioTransferState.receivedSize >= this.customAudioTransferState.size) {
                        document.getElementById('upload-status-text').textContent = 'Processing Audio...';

                        // Assemble blob and load
                        const blob = new Blob(this.customAudioTransferState.chunks, { type: this.customAudioTransferState.type });
                        const objectUrl = URL.createObjectURL(blob);

                        this.customAudioBlob = blob;
                        this.tracks.push({
                            name: this.customAudioTransferState.name,
                            artist: "Host Shared",
                            url: objectUrl,
                            duration: "Local"
                        });

                        this.renderLibrary();
                        this.loadTrack(this.tracks.length - 1);
                        this.customAudioTransferState = null;

                        setTimeout(() => {
                            document.getElementById('upload-progress-container').style.display = 'none';
                        }, 2000);
                    }
                }
                break;

            case 'STAGE_NODE_MOVE':
                if (this.devicePositions[data.nodeId]) {
                    this.devicePositions[data.nodeId].x = data.x;
                    this.devicePositions[data.nodeId].y = data.y;
                    this.updateStageNodePositionUI(data.nodeId, data.x, data.y);

                    // Re-calculate spatial panning on this client if it is 'self'
                    if (data.nodeId === 'self' || (this.role === 'client' && data.nodeId === this.peerId)) {
                        this.calculateSpatialAudio();
                    }
                }
                break;
        }
    }

    /* --- NTP PRECISION AUDIO SYNCHRONIZER ENGINE --- */

    promoteToHost() {
        if (this.isPromoting) return;
        this.isPromoting = true;

        this.showToast("Host left! Attempting to take over host privileges...");

        if (this.isBroadcastMode) {
            setTimeout(() => {
                if (this.role === 'host' || !this.isPromoting) return;
                this.becomeHost();
                this.sendChannelMessage({ type: 'NEW_HOST_CLAIMED', senderId: this.currentAlias });
            }, Math.random() * 1500);
        } else {
            if (this.peer) {
                this.peer.destroy();
            }
            setTimeout(() => {
                this.initPeer(`syncwave-${this.roomCode}`, () => {
                    this.becomeHost();
                });
            }, 500 + Math.random() * 2000);
        }
    }

    becomeHost() {
        if (this.devicePositions['self']) delete this.devicePositions['self'];
        if (this.peerId && this.devicePositions[this.peerId]) delete this.devicePositions[this.peerId];
        
        this.setupRole('host', this.currentAlias);
        document.getElementById('dropzone').style.opacity = '1';
        document.getElementById('dropzone').style.pointerEvents = 'all';
        this.showRoomCode(this.roomCode);
        this.showToast("You are now acting as the Host!");
        this.isPromoting = false;

        // Broadcast to clients that we are the new host
        Object.values(this.connections).forEach(c => c.send({
            type: 'ROOM_DEVICES_UPDATE',
            devices: this.devicePositions
        }));
    }

    startClockSync() {
        this.syncSamples = [];
        // Blast 5 rapid pings initially to quickly build the latency profile
        for (let i = 0; i < 5; i++) {
            setTimeout(() => this.sendPing(), i * 250);
        }

        // Continuous background telemetry to measure drift and keep clocks aligned indefinitely
        if (this.clockSyncInterval) clearInterval(this.clockSyncInterval);
        this.clockSyncInterval = setInterval(() => {
            this.sendPing();
        }, 2000);
    }

    sendPing() {
        const pingPayload = {
            type: 'PING',
            t0: performance.now()
        };

        if (this.isBroadcastMode) {
            this.sendChannelMessage(pingPayload);
        } if (this.hostPeerId && this.connections[this.hostPeerId]) {
            this.connections[this.hostPeerId].send(pingPayload);
        }
    }

    handlePong(data) {
        const t3 = performance.now(); // client receive time
        const t0 = data.t0; // client original send time
        const t1 = data.t1; // host receive time
        const t2 = data.t2; // host send time

        // NTP Mathematics:
        // RTT (Round Trip Time) = (t3 - t0) - (t2 - t1)
        // ClockOffset = ((t1 - t0) + (t2 - t3)) / 2
        const rtt = (t3 - t0) - (t2 - t1);
        const offset = ((t1 - t0) + (t2 - t3)) / 2;

        this.rtt = rtt;

        // Filter out spike samples to prevent synchronization jitter
        this.syncSamples.push({ rtt, offset });
        if (this.syncSamples.length > 15) { // Expanded sample size for stable statistical median
            this.syncSamples.shift();
        }

        // Advanced cloud tunnel smoothing:
        // 1. Find the lowest RTT currently in the samples
        const minRtt = Math.min(...this.syncSamples.map(s => s.rtt));

        // 2. Filter out high-latency proxy spikes (anything > minRtt + 15ms)
        const validSamples = this.syncSamples.filter(s => s.rtt <= minRtt + 15);

        // 3. Compute stable mathematical average of valid clock offsets to bypass proxy delays
        let totalOffset = 0;
        validSamples.forEach(s => totalOffset += s.offset);
        this.clockOffset = totalOffset / validSamples.length;

        // Host state extrapolation
        if (!this.hostPlaybackState) {
            this.hostPlaybackState = {};
        }
        this.hostPlaybackState.currentTime = data.audioTime;
        this.hostPlaybackState.timestamp = t2; // Host performance time
        this.hostPlaybackState.isPlaying = data.isPlaying;
        this.hostPlaybackState.ignitionDelayMs = 0; // CRITICAL: Clear ignition delay so PONGs don't trigger false pre-buffers!

        // Force diagnostic UI to be visible
        const diagEl = document.getElementById('diag-rtt');
        if (diagEl && diagEl.parentElement) {
            diagEl.parentElement.style.opacity = '1';
        }

        this.executeSynchronization();
    }

    executeSynchronization() {
        if (this.role !== 'client') return;

        // 2. Extrapolate correct target audio position
        const localNow = performance.now();
        const hostNow = localNow + this.clockOffset;
        let timeElapsedSinceSnapshot = (hostNow - this.hostPlaybackState.timestamp) / 1000;

        let targetAudioTime = this.hostPlaybackState.currentTime;

        if (this.hostPlaybackState.isPlaying) {
            targetAudioTime += timeElapsedSinceSnapshot;
        }

        // 1. Match active play/pause states
        if (this.hostPlaybackState.isPlaying && this.audioElement.paused) {
            this.audioElement.play().catch(e => console.log("Play blocked, awaiting user click", e));
            this.isPlaying = true;
            const artwork = document.querySelector('.center-artwork');
            if (artwork) artwork.classList.add('playing');
            this.updatePlayPauseUI(true);
        } else if (!this.hostPlaybackState.isPlaying && !this.audioElement.paused) {
            this.audioElement.pause();
            this.isPlaying = false;
            const artwork = document.querySelector('.center-artwork');
            if (artwork) artwork.classList.remove('playing');
            this.updatePlayPauseUI(false);
            if (this.ignitionTimeout) {
                clearTimeout(this.ignitionTimeout);
                this.ignitionTimeout = null;
            }
        }

        if (!this.isPlaying) {
            // If the host is paused, we still need to apply scrub/seek updates instantly
            if (Math.abs(this.audioElement.currentTime - targetAudioTime) > 0.5) {
                this.audioElement.currentTime = targetAudioTime;
                this.updateProgressBar();
            }
            return;
        }

        // Adjust for physical DAC hardware latency
        const baseLatency = this.audioContext.baseLatency || 0;
        const outputLatency = this.audioContext.outputLatency || 0;
        targetAudioTime += (baseLatency + outputLatency);

        const clientAudioTime = this.getHighResAudioTime();

        // Drift in milliseconds
        const drift = (targetAudioTime - clientAudioTime) * 1000;

        // Realtime Diagnostic Dashboard updates
        document.getElementById('diag-rtt').textContent = Math.round(this.rtt);
        document.getElementById('diag-offset').textContent = (this.clockOffset > 0 ? '+' : '') + Math.round(this.clockOffset);
        document.getElementById('diag-drift').textContent = Math.round(Math.abs(drift));

        const statusBadge = document.getElementById('sync-status-badge');

        // Precision steering algorithm:
        if (Math.abs(drift) > 200) {
            // Case A: Large drift (> 200ms) -> Perform a rapid soft-seek
            if (statusBadge) {
                statusBadge.textContent = 'Syncing...';
                statusBadge.className = 'device-status-badge syncing';
            }

            // Fade volume down, seek, and fade volume back up instantly to prevent hard speaker pops
            const currentVol = this.gainNode.gain.value;
            this.gainNode.gain.setValueAtTime(currentVol, this.audioContext.currentTime);
            this.gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.05);

            const seekDelayMs = 60;
            setTimeout(() => {
                // Crucial: targetAudioTime was calculated before the timeout. We must add the timeout delay 
                // so the client lands exactly on the host's current position, not its past position!
                this.audioElement.currentTime = targetAudioTime + (seekDelayMs / 1000.0);
                this.gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
                this.gainNode.gain.linearRampToValueAtTime(currentVol, this.audioContext.currentTime + 0.15);
            }, seekDelayMs);

            // Reset playback speed to standard
            this.audioElement.playbackRate = 1.0;

        } else if (Math.abs(drift) > this.syncThreshold) {
            // Case B: Small drift (15ms - 200ms) -> Advanced Proportional Audio Steering
            // Gently steer speed proportionally to drift size. Maximum adjustment cap is 2% to keep pitch shifting inaudible.
            if (statusBadge) {
                statusBadge.textContent = 'Steering';
                statusBadge.className = 'device-status-badge drifting';
            }

            const maxSteerPercent = 0.02; // safe pitch boundary
            const steerFactor = (drift / 200.0) * maxSteerPercent;
            const targetRate = 1.0 + Math.max(-maxSteerPercent, Math.min(maxSteerPercent, steerFactor));

            this.audioElement.playbackRate = targetRate;
        } else {
            // Case C: Locked In (< 15ms alignment) -> Perfectly in sync!
            if (statusBadge) {
                statusBadge.textContent = 'Locked In';
                statusBadge.className = 'device-status-badge synced';
            }
            this.audioElement.playbackRate = 1.0;

            if (this.devicePositions['self']) {
                this.devicePositions['self'].synced = true;
                this.updateDeviceListUI();
            }
        }
    }

    handleHostStateUpdate(data) {
        this.hostPlaybackState = data;

        let targetIndex = data.trackIndex;
        // Dynamically find the correct track index based on URL in case the Client missed previous uploads
        if (data.currentTrack) {
            const foundIndex = this.tracks.findIndex(t => t.url === data.currentTrack.url);
            if (foundIndex !== -1) {
                targetIndex = foundIndex;
            }
        }

        // Sync track index if mismatched or if no track is currently loaded into the physical audio element
        if (targetIndex !== this.currentTrackIndex || !this.audioElement.src || this.audioElement.src === window.location.href || this.audioElement.src.endsWith('/')) {
            this.loadTrack(targetIndex);
        }

        this.executeSynchronization();
    }

    /* --- PLAYBACK MANAGEMENT & INTERFACES --- */

    getHighResAudioTime() {
        if (!this.isPlaying) {
            this.highResTimeAnchor = null; // Force anchor reset to prevent pause-accumulation
            return this.audioElement.currentTime;
        }

        // If anchor is missing (just resumed) or low-res time has ticked forward, resync
        if (!this.highResTimeAnchor || this.audioElement.currentTime !== this.lastLowResTime) {
            this.lastLowResTime = this.audioElement.currentTime;
            this.highResTimeAnchor = this.audioContext.currentTime;
        }

        const elapsedSinceAnchor = this.audioContext.currentTime - this.highResTimeAnchor;

        // Because the audioElement's currentTime updates periodically, 
        // adding the elapsed Web Audio hardware time provides perfect sub-millisecond precision
        return this.lastLowResTime + (elapsedSinceAnchor * this.audioElement.playbackRate);
    }

    loadTrack(index) {
        if (!this.tracks || this.tracks.length === 0 || index >= this.tracks.length) return;
        this.currentTrackIndex = index;
        const track = this.tracks[index];

        // Update interface titles ONLY in the bottom player
        const bottomPlayerName = document.querySelector('.bottom-player .track-name');
        if (bottomPlayerName) bottomPlayerName.textContent = track.name;
        
        const bottomPlayerArtist = document.querySelector('.bottom-player .track-artist');
        if (bottomPlayerArtist) bottomPlayerArtist.textContent = track.artist;
        document.getElementById('total-time').textContent = track.duration;

        // --- SECURE DATABASE LOGGING ---
        if (this.role === 'host') {
            fetch(getServerUrl('/api/play-song'), {
                method: 'POST',
                body: JSON.stringify({
                    roomCode: this.roomCode,
                    trackName: track.name,
                    user: this.currentAlias || "Host"
                })
            }).catch(e => console.log("Database logging skipped locally."));
        }

        // Highlights active track card in library
        document.querySelectorAll('.track-item').forEach((item, i) => {
            if (i === index) item.classList.add('active');
            else item.classList.remove('active');
        });

        // Set Audio source
        if (track.blobUrl) {
            this.audioElement.src = track.blobUrl;
        } else {
            this.audioElement.src = track.url;
        }

        this.audioElement.load();

        // Reset progress bar
        document.getElementById('progress-fill').style.width = '0%';
        document.getElementById('progress-handle').style.left = '0%';

        this.showToast(`Loaded track: ${track.name}`);

        // Recalculate physical surround layout configurations
        this.calculateSpatialAudio();
    }

    togglePlayback() {
        this.initAudio(); // safe guarantee

        if (this.role === 'client') {
            // Client asks host to perform the play/pause logic for global ignition sync
            const payload = {
                type: 'CLIENT_PLAY_COMMAND',
                action: this.isPlaying ? 'PAUSE' : 'PLAY'
            };

            if (this.isBroadcastMode) {
                this.sendChannelMessage(payload);
            } if (this.connections[this.hostPeerId]) {
                this.connections[this.hostPeerId].send(payload);
            }
            return;
        }

        if (this.isPlaying) {
            this.audioElement.pause();
            this.isPlaying = false;
            this.updatePlayPauseUI(false);
            this.broadcastPlaybackState();
        } else {
            this.audioContext.resume();
            this.isPlaying = true;
            this.updatePlayPauseUI(true);

            this.broadcastPlaybackState(0);
            this.audioElement.play().catch(e => console.error("Play blocked:", e));
        }
    }

    broadcastPermissions() {
        const payload = { type: 'PERMISSION_UPDATE', permissions: this.permissions };
        if (this.isBroadcastMode) this.sendChannelMessage(payload);
        Object.values(this.connections).forEach(conn => conn.send(payload));
    }

    broadcastPlaybackState(ignitionDelayMs = 0) {
        if (this.role !== 'host' && this.permissions !== 'everyone') return;

        const statePayload = {
            type: 'PLAYBACK_STATE',
            trackIndex: this.currentTrackIndex,
            currentTime: this.getHighResAudioTime(),
            isPlaying: this.isPlaying,
            timestamp: performance.now(),
            ignitionDelayMs: ignitionDelayMs,
            senderId: this.peerId || 'host',
            currentTrack: this.tracks[this.currentTrackIndex] // Send full URL so clients can stream immediately!
        };

        if (this.isBroadcastMode) {
            this.sendChannelMessage(statePayload);
        }

        // Always try WebRTC for internet clients
        if (this.role === 'host') {
            Object.values(this.connections).forEach(conn => conn.send(statePayload));
        } if (this.connections[this.hostPeerId]) {
            this.connections[this.hostPeerId].send(statePayload);
        }
    }

    seekBy(seconds) {
        const duration = this.audioElement.duration || 0;
        let newTime = this.audioElement.currentTime + seconds;
        if (newTime < 0) newTime = 0;
        if (duration > 0 && newTime > duration) newTime = duration;

        if (this.role === 'client') {
            const payload = { type: 'CLIENT_PLAY_COMMAND', action: 'SEEK', targetTime: newTime };
            if (this.isBroadcastMode) this.sendChannelMessage(payload);
            if (this.connections[this.hostPeerId]) this.connections[this.hostPeerId].send(payload);
            return;
        }

        this.audioElement.currentTime = newTime;
        this.updateProgressBar();
        this.broadcastPlaybackState();
    }

    nextTrack() {
        if (this.role === 'client') {
            const payload = { type: 'CLIENT_PLAY_COMMAND', action: 'NEXT' };
            if (this.isBroadcastMode) this.sendChannelMessage(payload);
            if (this.connections[this.hostPeerId]) this.connections[this.hostPeerId].send(payload);
            return;
        }
        if (this.tracks.length === 0) return;

        let nextIndex = this.currentTrackIndex + 1;
        if (nextIndex >= this.tracks.length) nextIndex = 0; // loop back to start

        this.loadTrack(nextIndex);
        if (this.isPlaying) {
            this.audioElement.play().catch(e => console.log(e));
        }
        this.broadcastPlaybackState();
    }

    previousTrack() {
        if (this.role === 'client') {
            const payload = { type: 'CLIENT_PLAY_COMMAND', action: 'PREV' };
            if (this.isBroadcastMode) this.sendChannelMessage(payload);
            if (this.connections[this.hostPeerId]) this.connections[this.hostPeerId].send(payload);
            return;
        }
        if (this.tracks.length === 0) return;

        let prevIndex = this.currentTrackIndex - 1;
        if (prevIndex < 0) prevIndex = this.tracks.length - 1; // loop to end

        this.loadTrack(prevIndex);
        if (this.isPlaying) {
            this.audioElement.play().catch(e => console.log(e));
        }
        this.broadcastPlaybackState();
    }

    setVolume(value) {
        if (!this.gainNode) return;
        // Logarithmic volume scaling for natural hearing curve
        const volume = Math.pow(value, 2);
        this.gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
    }

    updateProgressBar() {
        const duration = this.audioElement.duration || 1;
        const currentTime = this.audioElement.currentTime;
        const percent = (currentTime / duration) * 100;

        document.getElementById('progress-fill').style.width = `${percent}%`;
        document.getElementById('progress-handle').style.left = `${percent}%`;

        document.getElementById('current-time').textContent = this.formatTime(currentTime);
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }

    handleProgressBarClick(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const width = rect.width;
        const percent = clickX / width;

        const duration = this.audioElement.duration || 0;
        this.audioElement.currentTime = percent * duration;

        this.updateProgressBar();
        this.broadcastPlaybackState();
    }

    handleTrackEnded() {
        if (this.role === 'host') {
            // Auto advance track
            const nextIndex = (this.currentTrackIndex + 1) % this.tracks.length;
            this.loadTrack(nextIndex);

            // Auto play next
            setTimeout(() => {
                this.audioElement.play();
                this.isPlaying = true;
                this.broadcastPlaybackState();
            }, 500);
        }
    }

    /* --- SECURE BACKEND AUDIO STREAMING --- */

    handleCustomAudio(e) {
        const file = e.target.files[0];
        if (!file) return;

        document.getElementById('upload-progress-container').style.display = 'block';
        document.getElementById('upload-status-text').textContent = 'Uploading to Server...';
        document.getElementById('upload-progress-bar').style.width = '100%';

        const alias = this.role === 'host' ? 'Host' : (this.peerId || 'Client');
        const apiUrl = getServerUrl('/api/upload-log');

        fetch(apiUrl, {
            method: 'POST',
            headers: {
                'X-User': encodeURIComponent(alias),
                'X-File-Name': encodeURIComponent(file.name),
                'X-Room-Code': encodeURIComponent(this.roomCode || 'Unknown_Room')
            },
            body: file
        })
            .then(res => res.json())
            .then(data => {
                document.getElementById('upload-progress-container').style.display = 'none';
                if (data.success && data.savedAs) {
                    const fileUrl = getServerUrl(`/app_data/audio_uploads/${this.roomCode}/${data.savedAs}`);

                    const customTrack = {
                        name: file.name.substring(0, file.name.lastIndexOf('.')),
                        artist: "Network Audio",
                        url: fileUrl,
                        blobUrl: fileUrl, // Backwards compatibility
                        duration: "Live"
                    };

                    this.tracks.push(customTrack);
                    this.currentTrackIndex = this.tracks.length - 1;
                    this.renderLibrary();
                    this.loadTrack(this.currentTrackIndex);

                    if (this.role === 'host') {
                        // Broadcast the new track metadata first so all clients add it to their libraries
                        const trackMetadata = {
                            type: 'NETWORK_AUDIO_TRACK',
                            track: customTrack
                        };

                        if (this.isBroadcastMode) {
                            this.sendChannelMessage(trackMetadata);
                        }
                        // Always try WebRTC for internet clients
                        Object.values(this.connections).forEach(conn => conn.send(trackMetadata));

                        // Auto-play the uploaded track so all clients sync immediately
                        this.audioContext.resume();
                        this.isPlaying = true;
                        this.updatePlayPauseUI(true);
                        this.audioElement.play().catch(e => console.error("Upload auto-play blocked:", e));

                        // Give clients a brief moment to register the NETWORK_AUDIO_TRACK before receiving PLAYBACK_STATE
                        setTimeout(() => {
                            this.broadcastPlaybackState();
                        }, 300);
                    }
                }
            })
            .catch(err => {
                console.error("Upload failed", err);
                document.getElementById('upload-progress-container').style.display = 'none';
                this.showErrorMessage("Failed to upload to server.");
            });
    }

    assembleCustomAudio() {
        const state = this.customAudioTransferState;
        if (!state) return;

        let blob;
        if (state.chunks[0] instanceof Blob) {
            blob = state.chunks[0];
        } else {
            blob = new Blob(state.chunks, { type: state.type });
        }

        const objectURL = URL.createObjectURL(blob);

        const customTrack = {
            name: state.name,
            artist: "Host Shared Track",
            url: objectURL,
            blobUrl: objectURL,
            duration: "N/A"
        };

        this.tracks.push(customTrack);
        this.currentTrackIndex = this.tracks.length - 1;

        this.renderLibrary();
        this.loadTrack(this.currentTrackIndex);

        document.getElementById('dropzone').querySelector('span').textContent = "File synchrony matched!";
        this.showToast(`Custom track successfully received and synced!`);

        // Clean up uploader states
        this.customAudioTransferState = null;
    }

    renderLibrary() {
        const container = document.getElementById('tracks-container');
        container.innerHTML = '';

        this.tracks.forEach((track, i) => {
            const el = document.createElement('div');
            el.className = `track-item ${i === this.currentTrackIndex ? 'active' : ''}`;
            el.draggable = this.role === 'host';
            el.style.display = 'flex';
            el.style.alignItems = 'center';
            el.style.padding = '8px 10px';
            el.style.borderBottom = '1px solid #222';
            
            let html = '';
            
            // Drag handle (Host only)
            if (this.role === 'host') {
                html += `
                <div class="track-drag-handle" style="cursor: grab; color: #555; margin-right: 12px; display: flex; align-items: center;" title="Drag to reorder">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
                        <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
                        <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
                    </svg>
                </div>`;
            }

            // Index
            html += `<div class="track-index" style="width: 25px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: bold; margin-right: 10px; cursor: pointer;">${i + 1}</div>`;

            // Track details
            html += `
                <div class="track-details" style="flex: 1; overflow: hidden; cursor: pointer;">
                    <div class="track-name" style="font-weight: bold; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; font-size: 14px;">${track.name}</div>
                    <div class="track-artist" style="color: var(--text-muted); font-size: 12px;">${track.artist}</div>
                </div>
                <div class="track-duration" style="color: var(--text-muted); font-size: 12px; margin-right: ${this.role === 'host' ? '15px' : '0'}; cursor: pointer;">${track.duration}</div>
            `;

            // Remove button (Host only)
            if (this.role === 'host') {
                html += `
                <div class="track-remove-btn" style="cursor: pointer; color: #777; display: flex; align-items: center;" title="Remove track">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M19 13H5v-2h14v2z" />
                    </svg>
                </div>`;
            }

            el.innerHTML = html;

            if (this.role === 'host') {
                el.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', i);
                    e.dataTransfer.effectAllowed = 'move';
                    el.style.opacity = '0.4';
                });
                el.addEventListener('dragend', (e) => {
                    el.style.opacity = '1';
                });
                el.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                });
                el.addEventListener('drop', (e) => {
                    e.preventDefault();
                    const draggedIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
                    const targetIndex = i;
                    if (draggedIndex === targetIndex || isNaN(draggedIndex)) return;

                    const draggedTrack = this.tracks[draggedIndex];
                    this.tracks.splice(draggedIndex, 1);
                    this.tracks.splice(targetIndex, 0, draggedTrack);

                    if (this.currentTrackIndex === draggedIndex) {
                        this.currentTrackIndex = targetIndex;
                    } else if (this.currentTrackIndex > draggedIndex && this.currentTrackIndex <= targetIndex) {
                        this.currentTrackIndex--;
                    } else if (this.currentTrackIndex < draggedIndex && this.currentTrackIndex >= targetIndex) {
                        this.currentTrackIndex++;
                    }

                    this.renderLibrary();
                    this.broadcastLibraryUpdate();
                });

                const removeBtn = el.querySelector('.track-remove-btn');
                if (removeBtn) {
                    removeBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.tracks.splice(i, 1);
                        
                        if (this.currentTrackIndex === i) {
                            this.audioElement.pause();
                            this.isPlaying = false;
                            this.updatePlayPauseUI(false);
                            if (this.tracks.length > 0) {
                                if (this.currentTrackIndex >= this.tracks.length) {
                                    this.currentTrackIndex = 0;
                                }
                                this.loadTrack(this.currentTrackIndex);
                            } else {
                                this.currentTrackIndex = 0;
                                document.getElementById('current-track-name').textContent = "No track selected";
                                document.getElementById('current-track-artist').textContent = "Waiting for Host";
                                document.getElementById('current-time').textContent = "0:00";
                                document.getElementById('total-time').textContent = "0:00";
                                this.audioElement.src = '';
                            }
                        } else if (this.currentTrackIndex > i) {
                            this.currentTrackIndex--;
                        }
                        
                        this.renderLibrary();
                        this.broadcastLibraryUpdate();
                    });
                }
            }

            const playAction = () => {
                if (this.role === 'host') {
                    if (this.currentTrackIndex !== i || !this.isPlaying) {
                        this.loadTrack(i);
                        this.isPlaying = false;
                        this.togglePlayback();
                    } else {
                        this.togglePlayback();
                    }
                } else {
                    this.showToast("Only the Host can select tracks.");
                }
            };

            const details = el.querySelector('.track-details');
            if (details) details.addEventListener('click', playAction);
            const indexEl = el.querySelector('.track-index');
            if (indexEl) indexEl.addEventListener('click', playAction);

            container.appendChild(el);
        });
    }

    broadcastLibraryUpdate() {
        if (this.role !== 'host') return;
        const payload = {
            type: 'LIBRARY_UPDATE',
            tracks: this.tracks,
            currentTrackIndex: this.currentTrackIndex
        };
        if (this.isBroadcastMode) {
            this.sendChannelMessage(payload);
        }
        // ALWAYS send to SSE relay connections (Cloudflare clients don't have BroadcastChannel)
        Object.values(this.connections).forEach(c => c.send(payload));
    }

    /* --- VIRTUAL ACCOUSTIC ROOM PANNING ENGINE --- */

    initStage() {
        const stage = document.getElementById('stage');

        // Dynamically observe stage size so the circle always fits
        if (stage) {
            const resizeObserver = new ResizeObserver(entries => {
                for (let entry of entries) {
                    if (entry.contentRect.width > 0) {
                        this.stageWidth = entry.contentRect.width;
                        this.stageHeight = entry.contentRect.height;
                        if (this.role === 'host') {
                            this.arrangeDevicesInCircle();
                        }
                        
                        // Ensure listener (green dot) stays in bounds when shrinking
                        const listenerEl = document.getElementById('listener');
                        if (listenerEl) {
                            let newX = Math.max(10, Math.min(this.stageWidth - 40, this.listenerPos.x));
                            let newY = Math.max(10, Math.min(this.stageHeight - 40, this.listenerPos.y));
                            if (newX !== this.listenerPos.x || newY !== this.listenerPos.y) {
                                this.listenerPos = { x: newX, y: newY };
                                listenerEl.style.left = `${newX}px`;
                                listenerEl.style.top = `${newY}px`;
                                this.calculateSpatialAudio();
                                this.broadcastStageNodeMove('listener', newX, newY);
                            }
                        }
                    }
                }
            });
            resizeObserver.observe(stage);
        }

        // Drag listener setup
        const listenerEl = document.getElementById('listener');
        this.makeDraggable(listenerEl, 'listener');

        // Position listener initially
        listenerEl.style.left = `${this.listenerPos.x}px`;
        listenerEl.style.top = `${this.listenerPos.y}px`;

        // Position host speaker node
        const hostEl = document.getElementById('host-node');
        if (hostEl) {
            hostEl.style.left = `174px`;
            hostEl.style.top = `40px`;
            // Do not blindly overwrite devicePositions['host'] here as it destroys the name set in setupRole!
            if (!this.devicePositions['host']) {
                this.devicePositions['host'] = { x: 174, y: 40, name: 'Host', role: 'host', synced: true };
            }
        }
    }

    makeDraggable(element, nodeId) {
        let offsetX = 0, offsetY = 0, initialX = 0, initialY = 0;

        const dragStart = (e) => {
            if (!this.spatialAudioEnabled || this.rotateAudioEnabled) {
                // Do not allow manual dragging if spatial is disabled or auto-rotating
                return;
            }
            e.preventDefault();
            // support touch
            const clientX = e.type === "touchstart" ? e.touches[0].clientX : e.clientX;
            const clientY = e.type === "touchstart" ? e.touches[0].clientY : e.clientY;

            initialX = clientX;
            initialY = clientY;

            document.addEventListener('mouseup', dragEnd);
            document.addEventListener('mousemove', dragMove);
            document.addEventListener('touchend', dragEnd);
            document.addEventListener('touchmove', dragMove);
        };

        const dragMove = (e) => {
            const clientX = e.type === "touchmove" ? e.touches[0].clientX : e.clientX;
            const clientY = e.type === "touchmove" ? e.touches[0].clientY : e.clientY;

            offsetX = clientX - initialX;
            offsetY = clientY - initialY;

            initialX = clientX;
            initialY = clientY;

            let newX = element.offsetLeft + offsetX;
            let newY = element.offsetTop + offsetY;

            // Boundary constraints
            newX = Math.max(10, Math.min(this.stageWidth - 40, newX));
            newY = Math.max(10, Math.min(this.stageHeight - 40, newY));

            element.style.left = `${newX}px`;
            element.style.top = `${newY}px`;

            if (nodeId === 'listener') {
                this.listenerPos = { x: newX, y: newY };
                // Send new listener coordinate update to clients
                this.broadcastStageNodeMove('listener', newX, newY);
                this.calculateSpatialAudio();
            } else {
                if (this.devicePositions[nodeId]) {
                    this.devicePositions[nodeId].x = newX;
                    this.devicePositions[nodeId].y = newY;
                    this.broadcastStageNodeMove(nodeId, newX, newY);

                    if (nodeId === 'self' || (this.role === 'client' && nodeId === this.peerId)) {
                        this.calculateSpatialAudio();
                    }
                }
            }
        };

        const dragEnd = () => {
            document.removeEventListener('mouseup', dragEnd);
            document.removeEventListener('mousemove', dragMove);
            document.removeEventListener('touchend', dragEnd);
            document.removeEventListener('touchmove', dragMove);
        };

        element.addEventListener('mousedown', dragStart);
        element.addEventListener('touchstart', dragStart, { passive: false });
    }

    arrangeDevicesInCircle() {
        const centerX = this.stageWidth / 2;
        const centerY = this.stageHeight / 2;
        // Dynamically calculate radius to fit any screen size (leaving a 40px margin)
        const radius = Math.max(50, Math.min(this.stageWidth, this.stageHeight) / 2 - 40);

        const devices = Object.keys(this.devicePositions);
        const total = devices.length;

        devices.forEach((id, index) => {
            // Start angle at -90 degrees (12 o'clock) so 2 devices are strictly opposite (top/bottom) and 3 form a perfect triangle
            const angle = (index / total) * Math.PI * 2 - (Math.PI / 2);
            this.devicePositions[id].x = centerX + Math.cos(angle) * radius - 8;
            this.devicePositions[id].y = centerY + Math.sin(angle) * radius - 8;
        });

        this.renderStageNodes();
        
        // Notify clients of the updated arrangement
        if (this.role === 'host') {
            Object.values(this.connections).forEach(c => c.send({
                type: 'ROOM_DEVICES_UPDATE',
                devices: this.devicePositions
            }));
            if (this.isBroadcastMode) {
                this.sendChannelMessage({
                    type: 'ROOM_DEVICES_UPDATE',
                    devices: this.devicePositions
                });
            }
        }
    }

    broadcastStageNodeMove(nodeId, x, y) {
        const payload = {
            type: 'STAGE_NODE_MOVE',
            nodeId: nodeId === 'listener' ? 'listener' : (this.role === 'host' ? 'host' : 'self'),
            x,
            y
        };

        if (this.isBroadcastMode) {
            this.sendChannelMessage(payload);
        } Object.values(this.connections).forEach(conn => { conn.send(payload); });
    }

    renderStageNodes() {
        const stage = document.getElementById('stage');
        if (!stage) return;

        // Remove existing client node elements
        stage.querySelectorAll('.device-node').forEach(el => {
            if (el.id !== 'host-node') el.remove();
        });

        // Draw all connected devices
        Object.entries(this.devicePositions).forEach(([id, device]) => {
            if (id === 'host') {
                const hostNode = document.getElementById('host-node');
                if (hostNode) {
                    hostNode.style.left = `${device.x}px`;
                    hostNode.style.top = `${device.y}px`;
                    const label = hostNode.querySelector('.device-label');
                    if (label && device.name) {
                        label.textContent = device.name;
                    }
                }
                return; // already handled by HTML element
            }
            
            const isSelf = id === 'self' || (this.role === 'client' && id === this.peerId);

            const node = document.createElement('div');
            node.className = `device-node ${device.synced ? '' : 'un-synced'}`;
            node.setAttribute('data-id', id);
            node.style.position = 'absolute';
            node.style.zIndex = '15';
            node.style.left = `${device.x}px`;
            node.style.top = `${device.y}px`;
            
            // Add a distinct border for the local user so they can find their speaker
            if (isSelf) {
                node.style.borderColor = '#1ed760';
                node.style.boxShadow = '0 0 10px rgba(30, 215, 96, 0.5)';
            }
            
            node.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z"/></svg>
                <div class="device-label">${device.name}</div>
            `;

            // Only allow dragging nodes if Host, or dragging 'self' if Client
            if (this.role === 'host' || isSelf) {
                this.makeDraggable(node, id);
            }

            stage.appendChild(node);
        });
    }

    updateStageNodePositionUI(nodeId, x, y) {
        // Node updates from WebRTC network
        let el = null;
        if (nodeId === 'listener') {
            el = document.getElementById('listener');
            this.listenerPos = { x, y };
        } else if (nodeId === 'host') {
            el = document.getElementById('host-node');
        } else {
            // Find by data-id matching or fallback to self
            el = document.querySelector(`.device-node[data-id="${nodeId}"]`);
            if (!el && nodeId === 'self') {
                el = document.querySelector(`.device-node[data-id="${this.peerId}"]`);
            }
        }

        if (el) {
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
        }
    }

    calculateSpatialAudio() {
        if (!this.panner || !this.audioContext) return;

        if (!this.spatialAudioEnabled) {
            this.panner.pan.setValueAtTime(0, this.audioContext.currentTime);
            const baseVol = document.getElementById('volume-slider')?.value || 0.8;
            this.gainNode.gain.setValueAtTime(baseVol, this.audioContext.currentTime);
            return;
        }

        // Core Spatial Audio formula:
        // We calculate distance and direction of the active speaker relative to the listener.
        let speakerPos = null;
        if (this.role === 'host') {
            speakerPos = this.devicePositions['host'];
        } else {
            speakerPos = this.devicePositions['self'] || this.devicePositions[this.peerId];
        }

        if (!speakerPos) return;

        const dx = speakerPos.x - this.listenerPos.x;
        const dy = speakerPos.y - this.listenerPos.y;

        const distance = Math.sqrt(dx * dx + dy * dy);

        // Stereo panning value between -1.0 (full left) and 1.0 (full right)
        // Normalize dx to the scale of the stage width
        const maxStageWidth = this.stageWidth / 2;
        let pan = dx / maxStageWidth;
        pan = Math.max(-1.0, Math.min(1.0, pan));

        // Spatial Audio Attenuation (Sound fades over distance)
        const maxDistance = Math.sqrt(this.stageWidth * this.stageWidth + this.stageHeight * this.stageHeight);
        
        // Map distance [0, maxDistance] -> attenuation [1.0, spatialMinVolume]
        let attenuation = 1.0 - (distance / maxDistance) * (1.0 - this.spatialMinVolume);
        attenuation = Math.max(this.spatialMinVolume, Math.min(1.0, attenuation));

        // Set Audio Node Properties
        this.panner.pan.setValueAtTime(pan, this.audioContext.currentTime);

        // If Host, update overall playback master gain, but since volume slider also acts on gain:
        const baseVolume = Math.pow(document.getElementById('volume-slider').value, 2);
        this.gainNode.gain.setValueAtTime(baseVolume * attenuation, this.audioContext.currentTime);

        // Visual diagnostics output
        document.getElementById('diag-rtt').parentElement.style.opacity = '1';
        console.log(`Spatial calculations updated: Pan: ${pan.toFixed(2)}, Attenuation: ${attenuation.toFixed(2)}`);
    }

    /* --- UI UPDATING ROUTINES --- */

    fetchRoomAudioHistory() {
        const apiUrl = getServerUrl(`/api/room-songs?roomCode=${this.roomCode}`);
        fetch(apiUrl)
            .then(res => res.json())
            .then(data => {
                if (data.success && data.songs && data.songs.length > 0) {
                    data.songs.forEach(song => {
                        const fileUrl = getServerUrl(`/app_data/audio_uploads/${this.roomCode}/${song.savedAs}`);
                        const exists = this.tracks.find(t => t.url === fileUrl);
                        if (!exists) {
                            this.tracks.push({
                                name: song.originalName.substring(0, song.originalName.lastIndexOf('.')),
                                artist: "Room Upload",
                                url: fileUrl,
                                blobUrl: fileUrl,
                                duration: "Archived"
                            });
                        }
                    });
                    this.renderLibrary();
                }
            })
            .catch(e => console.log("Could not fetch room history"));
    }

    showRoomCode(code) {
        this.fetchRoomAudioHistory(); // Automatically pull historic tracks!
        
        // Silently update the URL so it matches the shareable QR code link
        if (window.location.hash !== `#${code}`) {
            window.history.replaceState(null, '', `#${code}`);
        }

        const roomDisplay = document.querySelector('#main-room-display') || document.querySelector('.room-display');
        if (roomDisplay) roomDisplay.style.display = 'block';

        document.getElementById('room-code-val').textContent = code;

        const createBox = document.getElementById('create-room-box');
        if (createBox) createBox.style.display = 'none';

        const joinBox = document.getElementById('join-room-box');
        if (joinBox) joinBox.style.display = 'none';

        // Generate dynamic monochrome scan-to-join URL explicitly for the Cloudflare hosted domain
        const joinUrl = `https://syncwave.inwd.online/#${code}`;

        // Clear previous QR code canvas/image
        const qrContainer = document.getElementById('host-qr-container');
        if (qrContainer) {
            qrContainer.innerHTML = '';

            // Render QR Code using the CDN library
            if (window.QRCode) {
                new QRCode(qrContainer, {
                    text: joinUrl,
                    width: 120,
                    height: 120,
                    colorDark: "#000000",
                    colorLight: "#ffffff",
                    correctLevel: QRCode.CorrectLevel.M
                });
            }
        }
    }

    copyRoomCode() {
        const code = document.getElementById('room-code-val').textContent;
        const joinUrl = `https://syncwave.inwd.online/#${code}`;
        navigator.clipboard.writeText(joinUrl).then(() => {
            this.showToast("Room invitation link copied!");
        });
    }

    updatePlayPauseUI(playing) {
        const btn = document.getElementById('btn-play-pause');
        if (playing) {
            btn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
        } else {
            btn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
        }
    }

    updateSystemStatus(connected, active) {
        const dot = document.getElementById('sys-status-dot');
        const text = document.getElementById('sys-status-text');

        if (connected && active) {
            dot.className = 'status-dot synced';
            text.textContent = `Active Room: ${this.roomCode}`;
        } else if (connected) {
            dot.className = 'status-dot active';
            text.textContent = 'Waiting for connection...';
        } else {
            dot.className = 'status-dot';
            text.textContent = 'Disconnected';
        }
    }

    updateDeviceListUI() {
        const list = document.getElementById('devices-list-container');
        if (!list) return;
        list.innerHTML = '';

        Object.entries(this.devicePositions).forEach(([id, device]) => {
            // Determine if this entry belongs to the local user
            const isSelf = id === 'self' || (this.role === 'host' && id === 'host') || (this.role === 'client' && id === this.peerId);
            const isHost = device.role === 'host';

            // Color Logic: Self = Green, Host = Yellow, Others = Blue
            let color = '#00aaff'; // Blue
            let badgeText = isSelf ? 'You' : (isHost ? 'Host' : 'Client');

            if (isSelf) {
                color = '#1ed760'; // Green
            } else if (isHost) {
                color = '#ffcc00'; // Yellow
            }

            const card = document.createElement('div');
            card.className = `user-row ${isSelf ? 'active-user' : ''}`;

            card.innerHTML = `
                <div class="avatar" style="color: #000; background: ${color}; font-size: 14px;">
                    ${isHost ? '👑' : '🔊'}
                </div>
                <div style="display:flex; flex-direction:column; gap:2px; flex: 1;">
                    <span class="name" style="font-weight: 600; font-size: 13px;">
                        ${device.name}
                        ${isSelf ? '<span class="edit-name-btn" title="Rename" style="cursor:pointer; margin-left:5px; opacity:0.6; font-size:11px;">✏️</span>' : ''}
                    </span>
                </div>
                <span class="badge" style="background: ${color}; color: #000; margin-left: auto; font-size: 10px; padding: 2px 6px; border-radius: 10px; font-weight: bold;">
                    ${badgeText}
                </span>
            `;
            list.appendChild(card);

            if (isSelf) {
                const editBtn = card.querySelector('.edit-name-btn');
                if (editBtn) {
                    editBtn.addEventListener('click', () => {
                        const newName = prompt("Enter new name:", device.name);
                        if (newName && newName.trim()) {
                            const alias = newName.trim();
                            // Check uniqueness
                            const exists = Object.entries(this.devicePositions).some(([oid, odev]) => {
                                if (oid === id || oid === 'self' || oid === this.peerId || oid === 'host') return false;
                                return odev.name && odev.name.toLowerCase() === alias.toLowerCase();
                            });
                            
                            if (exists) {
                                this.showErrorMessage("That name is already in use in this room. Please choose another.");
                                return;
                            }
                            
                            this.currentAlias = alias;
                            if (this.devicePositions['self']) this.devicePositions['self'].name = alias;
                            if (this.devicePositions[this.peerId]) this.devicePositions[this.peerId].name = alias;
                            if (this.role === 'host' && this.devicePositions['host']) this.devicePositions['host'].name = alias;
                            
                            const payload = { type: 'UPDATE_NAME', name: alias };
                            if (this.isBroadcastMode) this.sendChannelMessage(payload);
                            Object.values(this.connections).forEach(c => c.send(payload));
                            
                            this.updateDeviceListUI();
                        }
                    });
                }
            }
        });
    }

    showErrorMessage(msg) {
        const alertBox = document.getElementById('alert-box');
        if (alertBox) {
            alertBox.textContent = msg;
            alertBox.style.display = 'block';
            setTimeout(() => { alertBox.style.display = 'none'; }, 5000);
        }

        const welcomeAlert = document.getElementById('welcome-alert');
        if (welcomeAlert) {
            welcomeAlert.textContent = msg;
            welcomeAlert.style.display = 'block';
            setTimeout(() => { welcomeAlert.style.display = 'none'; }, 6000);
        }
    }

    /* --- REAL-TIME AUDIO FREQUENCY SPECTRUM VISUALIZER --- */

    drawVisualizer() {
        requestAnimationFrame(() => this.drawVisualizer());

        // --- SPATIAL ROTATION LOGIC ---
        if (this.rotateAudioEnabled && this.spatialAudioEnabled) {
            this.rotationAngle += 0.015;
            const centerX = this.stageWidth / 2;
            const centerY = this.stageHeight / 2;
            const radius = 90; // rotation radius matches device circle!
            
            const newX = centerX + Math.cos(this.rotationAngle) * radius - 8; // Adjust for node width
            const newY = centerY + Math.sin(this.rotationAngle) * radius - 8;
            
            const listenerEl = document.getElementById('listener');
            if (listenerEl) {
                listenerEl.style.left = `${newX}px`;
                listenerEl.style.top = `${newY}px`;
                
                this.listenerPos = { x: newX, y: newY };
                this.calculateSpatialAudio();
                
                // Throttle network broadcast to avoid overwhelming the socket (approx ~10 times a sec)
                if (Math.random() < 0.15) {
                    this.broadcastStageNodeMove('listener', newX, newY);
                }
            }
        }
        // ------------------------------

        if (!this.analyser) {
            // Draw pretty idle waveform
            this.drawIdleWaveform();
            return;
        }

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);

        // --- SPECTRAL FLUX BEAT DETECTION ---
        let flux = 0;
        if (!this.lastSpectrum) this.lastSpectrum = new Uint8Array(bufferLength);
        if (!this.fluxHistory) this.fluxHistory = [];

        for (let i = 0; i < bufferLength; i++) {
            let diff = dataArray[i] - this.lastSpectrum[i];
            if (diff > 0) flux += diff; // Half-wave rectification
            this.lastSpectrum[i] = dataArray[i];
        }

        this.fluxHistory.push(flux);
        if (this.fluxHistory.length > 45) this.fluxHistory.shift();

        let avgFlux = this.fluxHistory.reduce((a, b) => a + b, 0) / this.fluxHistory.length;

        // Peak picking detection
        const varianceMultiplier = 1.35;
        if (flux > avgFlux * varianceMultiplier && flux > 500 && !this.beatLock) {
            this.beatLock = true;
            // Trigger visual beat event
            const artwork = document.querySelector('.center-artwork');
            if (artwork) {
                artwork.style.transform = 'scale(1.08)';
                artwork.style.boxShadow = '0 0 40px var(--neon-cyan)';
                setTimeout(() => {
                    artwork.style.transform = 'scale(1)';
                    artwork.style.boxShadow = '0 0 20px rgba(0,255,255,0.2)';
                    this.beatLock = false;
                }, 150);
            }
        } else if (this.beatLock && flux < avgFlux) {
            this.beatLock = false; // Reset lock when energy dips
        }
        // -------------------------------------

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.visualizerMode === 'circular') {
            this.drawCircularVisualizer(dataArray, bufferLength);
        } else if (this.visualizerMode === 'bars') {
            this.drawBarsVisualizer(dataArray, bufferLength);
        } else if (this.visualizerMode === 'wave') {
            const timeData = new Uint8Array(bufferLength);
            this.analyser.getByteTimeDomainData(timeData);
            this.drawWaveformVisualizer(timeData, bufferLength);
        }
    }

    drawIdleWaveform() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.lineWidth = 2;

        const time = performance.now() * 0.003;

        // Draw elegant intersecting white and muted silver waves
        this.ctx.beginPath();
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        for (let i = 0; i < this.canvas.width; i++) {
            const y = this.canvas.height / 2 + Math.sin(i * 0.01 + time) * 15;
            if (i === 0) this.ctx.moveTo(i, y);
            else this.ctx.lineTo(i, y);
        }
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        for (let i = 0; i < this.canvas.width; i++) {
            const y = this.canvas.height / 2 + Math.cos(i * 0.008 - time) * 10;
            if (i === 0) this.ctx.moveTo(i, y);
            else this.ctx.lineTo(i, y);
        }
        this.ctx.stroke();
    }

    drawCircularVisualizer(dataArray, bufferLength) {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const baseRadius = Math.min(centerX, centerY) * 0.45;

        // Calculate dynamic pulse based on lower bass frequencies
        let bassSum = 0;
        for (let i = 0; i < 15; i++) {
            bassSum += dataArray[i];
        }
        const bassAverage = bassSum / 15;
        const pulse = (bassAverage / 255) * 20;
        const radius = baseRadius + pulse;

        const innerRadius = Math.max(0, radius - 10);
        const outerRadius = Math.max(innerRadius + 1, radius + 40);

        // Draw circular rings glowing in clean monochrome
        const gradient = this.ctx.createRadialGradient(centerX, centerY, innerRadius, centerX, centerY, outerRadius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius + 20, 0, Math.PI * 2);
        this.ctx.fillStyle = gradient;
        this.ctx.fill();

        // Draw frequency bands in radial form
        const bars = 100;
        this.ctx.lineWidth = 3;

        for (let i = 0; i < bars; i++) {
            const value = dataArray[Math.floor(i * (bufferLength / 1.5) / bars)];
            const barHeight = (value / 255) * 55;

            const angle = (i / bars) * Math.PI * 2;
            const x1 = centerX + Math.cos(angle) * radius;
            const y1 = centerY + Math.sin(angle) * radius;
            const x2 = centerX + Math.cos(angle) * (radius + barHeight);
            const y2 = centerY + Math.sin(angle) * (radius + barHeight);

            // Monochromatic silver-to-white sweep
            const lightness = 40 + (i / bars) * 60; // 40% to 100% white
            this.ctx.strokeStyle = `hsla(0, 0%, ${lightness}%, 0.85)`;

            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(x2, y2);
            this.ctx.stroke();
        }

        // Inner circle borders
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
    }

    drawBarsVisualizer(dataArray, bufferLength) {
        const barWidth = (this.canvas.width / 40);
        this.ctx.lineWidth = 1;

        const gradient = this.ctx.createLinearGradient(0, this.canvas.height, 0, 0);
        gradient.addColorStop(0, '#222222');
        gradient.addColorStop(0.5, '#777777');
        gradient.addColorStop(1, '#ffffff');

        for (let i = 0; i < 40; i++) {
            const value = dataArray[i * 4];
            const percent = value / 255;
            const barHeight = percent * this.canvas.height * 0.7;

            const x = i * (barWidth + 4) + 16;
            const y = this.canvas.height - barHeight - 16;

            // Draw modern rounded tech bars in monochrome
            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.roundRect(x, y, barWidth, barHeight, 6);
            this.ctx.fill();
        }
    }

    drawWaveformVisualizer(timeData, bufferLength) {
        this.ctx.lineWidth = 3;

        const grad = this.ctx.createLinearGradient(0, 0, this.canvas.width, 0);
        grad.addColorStop(0, '#555555');
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(1, '#555555');
        this.ctx.strokeStyle = grad;

        this.ctx.beginPath();
        const sliceWidth = this.canvas.width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            const v = timeData[i] / 128.0;
            const y = (v * this.canvas.height) / 2;

            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }

            x += sliceWidth;
        }

        this.ctx.lineTo(this.canvas.width, this.canvas.height / 2);
        this.ctx.stroke();
    }

    appendChatMessage(sender, text, isSelf) {
        const chatBox = document.getElementById('chat-box');
        if (!chatBox) return;

        const msgDiv = document.createElement('div');
        msgDiv.style.background = isSelf ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.6)';
        msgDiv.style.padding = '8px 12px';
        msgDiv.style.borderRadius = '8px';
        msgDiv.style.fontSize = '12px';
        msgDiv.style.alignSelf = isSelf ? 'flex-end' : 'flex-start';
        msgDiv.style.maxWidth = '85%';
        msgDiv.style.border = isSelf ? '1px solid rgba(255,255,255,0.3)' : '1px solid rgba(255,255,255,0.05)';

        msgDiv.innerHTML = `<strong style="color: ${isSelf ? '#fff' : 'var(--text-muted)'}; font-size: 10px; display: block; margin-bottom: 3px;">${sender}</strong><span style="color: #fff; word-break: break-word;">${text}</span>`;

        chatBox.appendChild(msgDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    }
}

// Instantiate App
window.addEventListener('DOMContentLoaded', () => {
    window.app = new SyncWaveApp();
});

