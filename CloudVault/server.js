const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'cloud-vault-super-secret-key'; // In production, use environment variables

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to bypass ngrok browser warning
app.use((req, res, next) => {
    res.setHeader('ngrok-skip-browser-warning', 'true');
    next();
});

// Universal Logging Middleware
app.use((req, res, next) => {
    // Grab the real IP from Cloudflare, or fallback to the local IP
    const visitorIP = req.headers['cf-connecting-ip'] || req.socket.remoteAddress;
    
    // Print the IP, the HTTP method (GET/POST), and the page they visited
    console.log(`[VISITOR] IP: ${visitorIP} | Path: ${req.method} ${req.url}`);
    
    // Move on to the next function
    next();
});

// Directories setup
const dbDir = path.join(__dirname, 'database');
const uploadsDir = path.join(__dirname, 'uploads');
const trashDir = path.join(__dirname, 'trash');

if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir);
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
if (!fs.existsSync(trashDir)) fs.mkdirSync(trashDir);

// JSON Database file paths
const dbPath = path.join(dbDir, 'users.json');
const starredDbPath = path.join(dbDir, 'starred.json');
const foldersDbPath = path.join(dbDir, 'folders.json');

// Initialize JSON databases if they don't exist
if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify([]));
    console.log('Created new users.json database file.');
} else {
    console.log('Connected to existing users.json database file.');
}

if (!fs.existsSync(starredDbPath)) {
    fs.writeFileSync(starredDbPath, JSON.stringify({}));
    console.log('Created new starred.json database file.');
} else {
    console.log('Connected to existing starred.json database file.');
}

if (!fs.existsSync(foldersDbPath)) {
    fs.writeFileSync(foldersDbPath, JSON.stringify({})); // Structure: { "username": { "folders": [], "files": {} } }
    console.log('Created new folders.json database file.');
} else {
    console.log('Connected to existing folders.json database file.');
}

// Helper functions for reading/writing the Users DB
function readDB() {
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
}

function writeDB(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

// Helper functions for reading/writing the Starred DB
function readStarredDB() {
    const data = fs.readFileSync(starredDbPath, 'utf8');
    return JSON.parse(data);
}

function writeStarredDB(data) {
    fs.writeFileSync(starredDbPath, JSON.stringify(data, null, 2));
}

// Helper functions for reading/writing the Folders DB
function readFoldersDB() {
    const data = fs.readFileSync(foldersDbPath, 'utf8');
    return JSON.parse(data);
}

function writeFoldersDB(data) {
    fs.writeFileSync(foldersDbPath, JSON.stringify(data, null, 2));
}

// -------------------------------------------------------------------
// JWT Authentication Middleware
// -------------------------------------------------------------------
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    let token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    // Fallback to query parameter for third-party viewers (like Google Drive)
    if (!token && req.query.token) {
        token = req.query.token;
    }

    if (!token) return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ success: false, message: 'Invalid token.' });
        
        try {
            const users = readDB();
            const dbUser = users.find(u => u.username === user.username);
            if (dbUser && dbUser.blocked) {
                return res.status(403).json({ success: false, message: 'Your account has been blocked by the administrator.' });
            }
        } catch (dbErr) {
            console.error("Error reading DB in auth middleware:", dbErr);
        }

        req.user = user; // { username: "..." }
        next();
    });
}

// -------------------------------------------------------------------
// Multer Configuration for File Uploads
// -------------------------------------------------------------------
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // req.user is set by authenticateToken
        const userUploadsDir = path.join(uploadsDir, req.user.username);
        if (!fs.existsSync(userUploadsDir)) {
            fs.mkdirSync(userUploadsDir, { recursive: true });
        }
        cb(null, userUploadsDir);
    },
    filename: function (req, file, cb) {
        // Keep original filename, potentially add timestamp to prevent overwriting
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage });

// -------------------------------------------------------------------
// APIs
// -------------------------------------------------------------------

// Signup API
app.post('/api/signup', (req, res) => {
    const { name, dob, email, username, password, security_question, security_answer } = req.body;

    if (!name || !dob || !email || !username || !password || !security_question || !security_answer) {
        return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    try {
        const users = readDB();

        // Only enforce unique usernames (used as storage folder key)
        if (users.some(u => u.username === username)) {
            return res.status(409).json({ success: false, message: 'Username is already taken.' });
        }

        // Add user
        const newUser = {
            id: Date.now().toString(),
            name,
            dob,
            email,
            username,
            password,
            auth_type: req.body.auth_type || 'password', // 'password', 'pin', or 'pattern'
            security_question,
            security_answer,
            created_at: new Date().toISOString()
        };

        users.push(newUser);
        writeDB(users);

        // Create dedicated uploads folder for the user
        const userUploadsDir = path.join(uploadsDir, username);
        if (!fs.existsSync(userUploadsDir)) {
            fs.mkdirSync(userUploadsDir);
        }

        // Generate Token
        const token = jwt.sign({ username: newUser.username }, JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({ success: true, message: 'User created successfully.', token, userId: newUser.id });
    } catch (err) {
        console.error('Error during signup:', err);
        return res.status(500).json({ success: false, message: 'Failed to create user.' });
    }
});

// Login API
app.post('/api/login', (req, res) => {
    const { username, password, auth_type } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }

    try {
        const users = readDB();
        const user = users.find(u => u.username === username);

        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid username or credentials.' });
        }

        // Check if the user is blocked by admin
        if (user.blocked) {
            return res.status(403).json({ success: false, message: 'Your account has been blocked by the administrator. Please contact support.' });
        }

        // Enforce credential type if the user has one stored AND the client sent one
        if (auth_type && user.auth_type && user.auth_type !== auth_type) {
            return res.status(401).json({
                success: false,
                message: `Wrong credential type. This account uses ${user.auth_type} to login.`
            });
        }

        if (user.password !== password) {
            return res.status(401).json({ success: false, message: 'Invalid username or credentials.' });
        }

        // Strip password before sending user data
        const { password: _, security_answer: __, ...safeUser } = user;

        // Generate Token
        const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '7d' });

        res.status(200).json({ success: true, message: 'Login successful.', token, user: safeUser });
    } catch (err) {
        console.error('Error during login:', err);
        return res.status(500).json({ success: false, message: 'Server error during login.' });
    }
});

// Token Refresh Endpoint (Protected) — issue a fresh token for the same user
app.post('/api/auth/refresh', authenticateToken, (req, res) => {
    try {
        const newToken = jwt.sign({ username: req.user.username }, JWT_SECRET, { expiresIn: '7d' });
        res.status(200).json({ success: true, token: newToken });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to refresh token.' });
    }
});

// Verify Current User Credential (Protected)
app.post('/api/user/verify', authenticateToken, (req, res) => {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ success: false, message: 'Credential is required.' });
    try {
        const users = readDB();
        const user = users.find(u => u.username === req.user.username);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
        if (user.password !== credential) return res.status(401).json({ success: false, message: 'Incorrect credential.' });
        res.status(200).json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get Current User Profile (Protected)
app.get('/api/user/profile', authenticateToken, (req, res) => {
    try {
        const users = readDB();
        const user = users.find(u => u.username === req.user.username);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        // Return safe user data (no password, no security answer)
        // Include 'blocked' so the dashboard poller can detect account status changes
        const { password: _, security_answer: __, ...safeUser } = user;
        res.status(200).json({ success: true, user: safeUser });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch profile.' });
    }
});

// Update Current User Profile (Protected)
app.patch('/api/user/profile', authenticateToken, (req, res) => {
    const { name, email, dob } = req.body;
    if (!name && !email && !dob) {
        return res.status(400).json({ success: false, message: 'At least one field (name, email, dob) is required.' });
    }

    try {
        const users = readDB();
        const idx = users.findIndex(u => u.username === req.user.username);
        if (idx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        // Check if email is taken by another user
        if (email && users.some((u, i) => u.email === email && i !== idx)) {
            return res.status(409).json({ success: false, message: 'Email is already in use by another account.' });
        }

        if (name) users[idx].name = name;
        if (email) users[idx].email = email;
        if (dob) users[idx].dob = dob;

        writeDB(users);

        const { password: _, security_answer: __, ...safeUser } = users[idx];
        res.status(200).json({ success: true, message: 'Profile updated successfully.', user: safeUser });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update profile.' });
    }
});

// Change Password (Protected)
app.patch('/api/user/password', authenticateToken, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: 'Current and new password are required.' });
    }
    if (newPassword.length < 4) {
        return res.status(400).json({ success: false, message: 'New password must be at least 4 characters.' });
    }

    try {
        const users = readDB();
        const userIdx = users.findIndex(u => u.username === req.user.username);
        if (userIdx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        const user = users[userIdx];
        if (user.password !== currentPassword) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
        }

        users[userIdx].password = newPassword;
        writeDB(users);
        res.status(200).json({ success: true, message: 'Password updated successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update password.' });
    }
});

// Get User's Security Question (Unauthenticated)
app.post('/api/user/get-sq', (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ success: false, message: 'Username is required.' });
    try {
        const users = readDB();
        const user = users.find(u => u.username === username);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        res.status(200).json({ success: true, question: user.security_question });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Verify Security Question Answer (Unauthenticated)
app.post('/api/user/verify-sq', (req, res) => {
    const { username, answer } = req.body;
    if (!username || !answer) return res.status(400).json({ success: false, message: 'Username and answer are required.' });
    try {
        const users = readDB();
        const user = users.find(u => u.username === username);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        // simple case-insensitive comparison
        if (user.security_answer.toLowerCase().trim() !== answer.toLowerCase().trim()) {
            return res.status(401).json({ success: false, message: 'Incorrect answer.' });
        }
        res.status(200).json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Reset Password via Security Question (Unauthenticated)
app.patch('/api/user/password-reset-sq', (req, res) => {
    const { username, securityAnswer, newPassword } = req.body;
    if (!username || !securityAnswer || !newPassword) {
        return res.status(400).json({ success: false, message: 'Username, security answer, and new password are required.' });
    }
    if (newPassword.length < 4) {
        return res.status(400).json({ success: false, message: 'New password must be at least 4 characters.' });
    }

    try {
        const users = readDB();
        const userIdx = users.findIndex(u => u.username === username);
        if (userIdx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        const user = users[userIdx];
        if (user.security_answer.toLowerCase().trim() !== securityAnswer.toLowerCase().trim()) {
            return res.status(401).json({ success: false, message: 'Incorrect security answer.' });
        }

        users[userIdx].password = newPassword;
        writeDB(users);
        res.status(200).json({ success: true, message: 'Password reset successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to reset password.' });
    }
});

// Change Security Question (Protected)
app.patch('/api/user/security', authenticateToken, (req, res) => {
    const { security_question, security_answer, currentPassword } = req.body;
    if (!security_question || !security_answer || !currentPassword) {
        return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    try {
        const users = readDB();
        const userIdx = users.findIndex(u => u.username === req.user.username);
        if (userIdx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        const user = users[userIdx];
        if (user.password !== currentPassword) {
            return res.status(401).json({ success: false, message: 'Password is incorrect. Cannot update security question.' });
        }

        users[userIdx].security_question = security_question;
        users[userIdx].security_answer = security_answer;
        writeDB(users);
        res.status(200).json({ success: true, message: 'Security question updated successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update security question.' });
    }
});

// Upload File API (Protected)
app.post('/api/upload', authenticateToken, upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    // File holds: originalname, filename, path, size, mimetype
    res.status(200).json({
        success: true,
        message: 'File uploaded successfully!',
        file: {
            name: req.file.originalname,
            size: req.file.size,
            mimetype: req.file.mimetype,
            savedAs: req.file.filename
        }
    });
});

// Get User's Files API (Protected)
app.get('/api/files', authenticateToken, (req, res) => {
    const userUploadsDir = path.join(uploadsDir, req.user.username);

    if (!fs.existsSync(userUploadsDir)) {
        return res.status(200).json({ success: true, files: [] }); // Empty directory
    }

    try {
        const fileNames = fs.readdirSync(userUploadsDir);
        const files = fileNames.map(fileName => {
            const filePath = path.join(userUploadsDir, fileName);
            const stats = fs.statSync(filePath);

            // Extract the original name if we prefixed it with a timestamp
            const originalName = fileName.includes('-') ? fileName.substring(fileName.indexOf('-') + 1) : fileName;

            return {
                name: originalName,
                savedAs: fileName,
                size: stats.size,
                created: stats.birthtime,
                extension: path.extname(fileName).toLowerCase()
            };
        });

        res.status(200).json({ success: true, files });
    } catch (err) {
        console.error('Error reading files directory:', err);
        return res.status(500).json({ success: false, message: 'Failed to read files directory.' });
    }
});

// Serve a specific file (Protected) — with Range request support for audio/video streaming
app.get('/api/file/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const userUploadsDir = path.join(uploadsDir, req.user.username);
    const filePath = path.join(userUploadsDir, filename);

    // Prevent directory traversal
    if (!filePath.startsWith(userUploadsDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, message: 'File not found.' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filename).toLowerCase();

    // MIME type map
    const mimeTypes = {
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        '.m4a': 'audio/mp4',
        '.aac': 'audio/aac',
        '.flac': 'audio/flac',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
        '.avi': 'video/x-msvideo',
        '.webm': 'video/webm',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.pdf': 'application/pdf',
    };
    const mimeType = mimeTypes[ext] || 'application/octet-stream';

    // Handle Range requests (required for audio/video seeking in the browser)
    const rangeHeader = req.headers['range'];
    if (rangeHeader) {
        const parts = rangeHeader.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (start >= fileSize || end >= fileSize) {
            res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
            return;
        }

        const chunkSize = end - start + 1;
        const fileStream = fs.createReadStream(filePath, { start, end });

        res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunkSize,
            'Content-Type': mimeType,
        });

        fileStream.pipe(res);
    } else {
        // No range request — serve full file
        res.writeHead(200, {
            'Content-Length': fileSize,
            'Content-Type': mimeType,
            'Accept-Ranges': 'bytes',
        });
        fs.createReadStream(filePath).pipe(res);
    }
});

// Serve a specific file for a specific user (Admin Only)
app.get('/api/admin/users/:username/file/:filename', authenticateToken, (req, res) => {
    if (req.user.username !== 'Admin@777') {
        return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
    }

    const targetUsername = req.params.username;
    const filename = req.params.filename;
    const userUploadsDir = path.join(uploadsDir, targetUsername);
    const filePath = path.join(userUploadsDir, filename);

    // Prevent directory traversal
    if (!filePath.startsWith(userUploadsDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).json({ success: false, message: 'File not found.' });
    }
});

// Delete a specific file (Move to Trash) (Protected)
app.delete('/api/file/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const userUploadsDir = path.join(uploadsDir, req.user.username);
    const userTrashDir = path.join(trashDir, req.user.username);
    const filePath = path.join(userUploadsDir, filename);
    const trashPath = path.join(userTrashDir, filename);

    // Prevent directory traversal
    if (!filePath.startsWith(userUploadsDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (fs.existsSync(filePath)) {
        try {
            if (!fs.existsSync(userTrashDir)) {
                fs.mkdirSync(userTrashDir, { recursive: true });
            }
            fs.renameSync(filePath, trashPath);
            res.status(200).json({ success: true, message: 'File moved to trash successfully.' });
        } catch (err) {
            console.error('Error moving file to trash:', err);
            res.status(500).json({ success: false, message: 'Failed to move file to trash.' });
        }
    } else {
        res.status(404).json({ success: false, message: 'File not found.' });
    }
});

// Restore a file from trash (Protected)
app.patch('/api/trash/:filename/restore', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const userUploadsDir = path.join(uploadsDir, req.user.username);
    const userTrashDir = path.join(trashDir, req.user.username);
    const filePath = path.join(userUploadsDir, filename);
    const trashPath = path.join(userTrashDir, filename);

    if (!trashPath.startsWith(userTrashDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (fs.existsSync(trashPath)) {
        try {
            if (!fs.existsSync(userUploadsDir)) {
                fs.mkdirSync(userUploadsDir, { recursive: true });
            }
            fs.renameSync(trashPath, filePath);
            res.status(200).json({ success: true, message: 'File restored successfully.' });
        } catch (err) {
            console.error('Error restoring file:', err);
            res.status(500).json({ success: false, message: 'Failed to restore file.' });
        }
    } else {
        res.status(404).json({ success: false, message: 'File not found in trash.' });
    }
});

// Permanently delete a file from trash (Protected)
app.delete('/api/trash/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const userTrashDir = path.join(trashDir, req.user.username);
    const trashPath = path.join(userTrashDir, filename);

    if (!trashPath.startsWith(userTrashDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (fs.existsSync(trashPath)) {
        try {
            fs.unlinkSync(trashPath);
            res.status(200).json({ success: true, message: 'File permanently deleted.' });
        } catch (err) {
            console.error('Error deleting file permanently:', err);
            res.status(500).json({ success: false, message: 'Failed to permanently delete file.' });
        }
    } else {
        res.status(404).json({ success: false, message: 'File not found in trash.' });
    }
});

// Configuration
const TRASH_RETENTION_DAYS = 60;

// Get User's Trashed Files API (Protected)
app.get('/api/trash', authenticateToken, (req, res) => {
    const userTrashDir = path.join(trashDir, req.user.username);

    if (!fs.existsSync(userTrashDir)) {
        return res.status(200).json({ success: true, files: [] }); // Empty directory
    }

    try {
        const fileNames = fs.readdirSync(userTrashDir);
        const files = [];
        const now = new Date().getTime();
        const retentionMs = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

        for (const fileName of fileNames) {
            const filePath = path.join(userTrashDir, fileName);
            const stats = fs.statSync(filePath);

            // Cleanup check: If file has been here longer than TRASH_RETENTION_DAYS, delete it
            if (now - stats.mtimeMs > retentionMs) {
                try {
                    fs.unlinkSync(filePath);
                    continue; // Skip adding to the files array
                } catch (err) {
                    console.error(`Failed to auto-delete expired trash file ${fileName}:`, err);
                }
            }

            const originalName = fileName.includes('-') ? fileName.substring(fileName.indexOf('-') + 1) : fileName;

            files.push({
                name: originalName,
                savedAs: fileName,
                size: stats.size,
                created: stats.birthtime, // Using birthtime for user display
                deletedAt: stats.mtime,   // Using mtime since that's when it was moved to trash
                extension: path.extname(fileName).toLowerCase()
            });
        }

        res.status(200).json({ success: true, files });
    } catch (err) {
        console.error('Error reading trash directory:', err);
        return res.status(500).json({ success: false, message: 'Failed to read trash directory.' });
    }
});

// Serve a specific file from Trash (Protected)
app.get('/api/trash/file/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const userTrashDir = path.join(trashDir, req.user.username);
    const filePath = path.join(userTrashDir, filename);

    // Prevent directory traversal
    if (!filePath.startsWith(userTrashDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).json({ success: false, message: 'File not found in trash.' });
    }
});

// Rename a specific file (Protected)
app.patch('/api/file/:filename/rename', authenticateToken, (req, res) => {
    const oldFilename = req.params.filename;
    const { newName } = req.body;

    if (!newName) {
        return res.status(400).json({ success: false, message: 'New name is required.' });
    }

    const userUploadsDir = path.join(uploadsDir, req.user.username);
    const oldFilePath = path.join(userUploadsDir, oldFilename);

    // Prevent directory traversal
    if (!oldFilePath.startsWith(userUploadsDir)) {
        return res.status(403).json({ success: false, message: 'Forbidden access.' });
    }

    if (!fs.existsSync(oldFilePath)) {
        return res.status(404).json({ success: false, message: 'File not found.' });
    }

    // Keep the timestamp prefix but change the original filename part
    const timestampPrefix = oldFilename.includes('-') ? oldFilename.substring(0, oldFilename.indexOf('-') + 1) : '';
    // Ensure we keep the same extension if the user didn't provide one, or use the provided one
    const oldExt = path.extname(oldFilename);
    const newExt = path.extname(newName);

    const finalNewName = newExt ? newName : newName + oldExt;
    const newFilename = timestampPrefix + finalNewName;
    const newFilePath = path.join(userUploadsDir, newFilename);

    try {
        fs.renameSync(oldFilePath, newFilePath);

        // If the file was starred, update the starred.json reference
        const starred = readStarredDB();
        const username = req.user.username;
        if (starred[username] && starred[username].includes(oldFilename)) {
            starred[username] = starred[username].filter(f => f !== oldFilename);
            starred[username].push(newFilename);
            writeStarredDB(starred);
        }

        res.status(200).json({ success: true, message: 'File renamed successfully.', newFilename });
    } catch (err) {
        console.error('Error renaming file:', err);
        res.status(500).json({ success: false, message: 'Failed to rename file.' });
    }
});

// Toggle Star Status API (Protected)
app.post('/api/star/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const username = req.user.username;

    try {
        const starred = readStarredDB();
        if (!starred[username]) starred[username] = [];

        let isStarred = false;
        if (starred[username].includes(filename)) {
            // Unstar it
            starred[username] = starred[username].filter(f => f !== filename);
        } else {
            // Star it
            starred[username].push(filename);
            isStarred = true;
        }

        writeStarredDB(starred);
        res.status(200).json({ success: true, isStarred });
    } catch (err) {
        console.error('Error toggling star status:', err);
        res.status(500).json({ success: false, message: 'Failed to update star status.' });
    }
});

// Get User's Starred Files API (Protected)
app.get('/api/starred', authenticateToken, (req, res) => {
    const username = req.user.username;
    const userUploadsDir = path.join(uploadsDir, username);

    try {
        const starredDb = readStarredDB();
        const userStarred = starredDb[username] || [];

        if (userStarred.length === 0 || !fs.existsSync(userUploadsDir)) {
            return res.status(200).json({ success: true, files: [] });
        }

        const files = [];
        for (const fileName of userStarred) {
            const filePath = path.join(userUploadsDir, fileName);
            if (fs.existsSync(filePath)) {
                const stats = fs.statSync(filePath);
                const originalName = fileName.includes('-') ? fileName.substring(fileName.indexOf('-') + 1) : fileName;

                files.push({
                    name: originalName,
                    savedAs: fileName,
                    size: stats.size,
                    created: stats.birthtime,
                    extension: path.extname(fileName).toLowerCase()
                });
            } else {
                // File might have been permanently deleted outside the app, could clean up DB here
            }
        }

        res.status(200).json({ success: true, files });
    } catch (err) {
        console.error('Error fetching starred files:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch starred files.' });
    }
});

// -------------------------------------------------------------------
// Virtual Folders APIs
// -------------------------------------------------------------------

// Get User's Folders and File Mappings (Protected)
app.get('/api/folders', authenticateToken, (req, res) => {
    const username = req.user.username;
    try {
        const foldersDb = readFoldersDB();

        // Initialize if empty for this user
        if (!foldersDb[username]) {
            foldersDb[username] = { folders: [], files: {} };
            writeFoldersDB(foldersDb);
        }

        res.status(200).json({ success: true, data: foldersDb[username] });
    } catch (err) {
        console.error('Error fetching folders:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch folders.' });
    }
});

// Create a New Folder (Protected)
app.post('/api/folders', authenticateToken, (req, res) => {
    const username = req.user.username;
    const { folderName } = req.body;

    if (!folderName || typeof folderName !== 'string' || folderName.trim() === '') {
        return res.status(400).json({ success: false, message: 'Invalid folder name.' });
    }

    const cleanName = folderName.trim();

    try {
        const foldersDb = readFoldersDB();
        if (!foldersDb[username]) foldersDb[username] = { folders: [], files: {} };

        if (foldersDb[username].folders.includes(cleanName)) {
            return res.status(400).json({ success: false, message: 'Folder already exists.' });
        }

        foldersDb[username].folders.push(cleanName);
        writeFoldersDB(foldersDb);

        res.status(201).json({ success: true, message: 'Folder created.', data: foldersDb[username] });
    } catch (err) {
        console.error('Error creating folder:', err);
        res.status(500).json({ success: false, message: 'Failed to create folder.' });
    }
});

// Move a File to a Folder (Protected)
app.patch('/api/file/:filename/move', authenticateToken, (req, res) => {
    const username = req.user.username;
    const filename = req.params.filename;
    const { targetFolder } = req.body; // Can be a string (folder name) or null (root)

    try {
        const foldersDb = readFoldersDB();
        if (!foldersDb[username]) foldersDb[username] = { folders: [], files: {} };

        // Validate target folder exists (if not root)
        if (targetFolder !== null && !foldersDb[username].folders.includes(targetFolder)) {
            return res.status(400).json({ success: false, message: 'Target folder does not exist.' });
        }

        if (targetFolder === null) {
            // Remove from any folder (move to root)
            delete foldersDb[username].files[filename];
        } else {
            // Assign to folder
            foldersDb[username].files[filename] = targetFolder;
        }

        writeFoldersDB(foldersDb);
        res.status(200).json({ success: true, message: 'File moved successfully.' });
    } catch (err) {
        console.error('Error moving file:', err);
        res.status(500).json({ success: false, message: 'Failed to move file.' });
    }
});

// -------------------------------------------------------------------
// Admin APIs
// -------------------------------------------------------------------

// Get All Users (Admin Only)
app.get('/api/admin/users', authenticateToken, (req, res) => {
    // Basic verification that the logged-in user is the intended Admin
    if (req.user.username !== 'Admin@777') {
        return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
    }

    try {
        const users = readDB();

        // Return full users since this is an Admin panel request explicitly asking for all data
        res.status(200).json({ success: true, users: users });
    } catch (err) {
        console.error('Error fetching all users:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch users.' });
    }
});

// Get Files for a Specific User (Admin Only)
app.get('/api/admin/users/:username/files', authenticateToken, (req, res) => {
    // Verify that the logged-in user is the intended Admin
    if (req.user.username !== 'Admin@777') {
        return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
    }

    const targetUsername = req.params.username;
    const userUploadsDir = path.join(uploadsDir, targetUsername);

    if (!fs.existsSync(userUploadsDir)) {
        return res.status(200).json({ success: true, files: [] }); // Empty directory
    }

    try {
        const fileNames = fs.readdirSync(userUploadsDir);
        const files = fileNames.map(fileName => {
            const filePath = path.join(userUploadsDir, fileName);
            const stats = fs.statSync(filePath);

            const originalName = fileName.includes('-') ? fileName.substring(fileName.indexOf('-') + 1) : fileName;

            return {
                name: originalName,
                savedAs: fileName,
                size: stats.size,
                created: stats.birthtime,
                extension: path.extname(fileName).toLowerCase()
            };
        });

        res.status(200).json({ success: true, files });
    } catch (err) {
        console.error(`Error reading files directory for user ${targetUsername}:`, err);
        return res.status(500).json({ success: false, message: 'Failed to read files directory.' });
    }
});



// -------------------------------------------------------------------
// Admin User Action APIs (Block / Reset / Delete)
// -------------------------------------------------------------------
function isAdmin(req, res) {
    if (req.user.username !== 'Admin@777') {
        res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
        return false;
    }
    return true;
}

// Toggle Block/Unblock User (Admin Only)
app.patch('/api/admin/users/:username/block', authenticateToken, (req, res) => {
    if (!isAdmin(req, res)) return;
    const targetUsername = req.params.username;
    if (targetUsername === 'Admin@777') return res.status(400).json({ success: false, message: 'Cannot block the admin account.' });

    try {
        const users = readDB();
        const idx = users.findIndex(u => u.username === targetUsername);
        if (idx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        users[idx].blocked = !users[idx].blocked;
        writeDB(users);
        res.status(200).json({ success: true, blocked: users[idx].blocked, message: users[idx].blocked ? 'User blocked.' : 'User unblocked.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update user status.' });
    }
});

// Reset User Data — delete all uploaded files and trash (Admin Only)
app.delete('/api/admin/users/:username/data', authenticateToken, (req, res) => {
    if (!isAdmin(req, res)) return;
    const targetUsername = req.params.username;
    if (targetUsername === 'Admin@777') return res.status(400).json({ success: false, message: 'Cannot reset the admin account.' });

    try {
        const userUploadsDir = path.join(uploadsDir, targetUsername);
        const userTrashDir = path.join(trashDir, targetUsername);

        // Delete all files in uploads folder
        if (fs.existsSync(userUploadsDir)) {
            fs.readdirSync(userUploadsDir).forEach(f => fs.unlinkSync(path.join(userUploadsDir, f)));
        }
        // Delete all files in trash folder
        if (fs.existsSync(userTrashDir)) {
            fs.readdirSync(userTrashDir).forEach(f => fs.unlinkSync(path.join(userTrashDir, f)));
        }

        res.status(200).json({ success: true, message: 'All user data has been reset.' });
    } catch (err) {
        console.error('Error resetting user data:', err);
        res.status(500).json({ success: false, message: 'Failed to reset user data.' });
    }
});

// Delete User Account (Admin Only)
app.delete('/api/admin/users/:username', authenticateToken, (req, res) => {
    if (!isAdmin(req, res)) return;
    const targetUsername = req.params.username;
    if (targetUsername === 'Admin@777') return res.status(400).json({ success: false, message: 'Cannot delete the admin account.' });

    try {
        const users = readDB();
        const idx = users.findIndex(u => u.username === targetUsername);
        if (idx === -1) return res.status(404).json({ success: false, message: 'User not found.' });

        // Remove from users list
        users.splice(idx, 1);
        writeDB(users);

        // Delete all files for this user
        const userUploadsDir = path.join(uploadsDir, targetUsername);
        const userTrashDir = path.join(trashDir, targetUsername);
        if (fs.existsSync(userUploadsDir)) {
            fs.readdirSync(userUploadsDir).forEach(f => fs.unlinkSync(path.join(userUploadsDir, f)));
            fs.rmdirSync(userUploadsDir);
        }
        if (fs.existsSync(userTrashDir)) {
            fs.readdirSync(userTrashDir).forEach(f => fs.unlinkSync(path.join(userTrashDir, f)));
            fs.rmdirSync(userTrashDir);
        }

        res.status(200).json({ success: true, message: 'User account and all data deleted.' });
    } catch (err) {
        console.error('Error deleting user:', err);
        res.status(500).json({ success: false, message: 'Failed to delete user.' });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Cloud Vault Server running on http://localhost:${PORT}`);
});
