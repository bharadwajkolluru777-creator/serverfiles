const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 5000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// Data directories
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
}

// Helper to init files
function initJSON(filename) {
    const filePath = path.join(dataDir, filename);
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify([]));
    }
    return filePath;
}

const usersFile = initJSON('users.json');
const tasksFile = initJSON('tasks.json');
const habitsFile = initJSON('habits.json');
const habitLogsFile = initJSON('habit_logs.json');
const wealthFile = initJSON('wealth_logs.json');

// Helper to read/write JSON
function readJSON(filePath) {
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch(e) {
        return [];
    }
}
function writeJSON(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// --- AUTH API ---
app.post('/api/auth/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({error: 'Missing fields'});
    
    const users = readJSON(usersFile);
    if (users.find(u => u.username === username)) {
        return res.status(400).json({error: 'Username exists'});
    }
    
    const userId = 'u_' + Date.now();
    users.push({ id: userId, username, password });
    writeJSON(usersFile, users);
    
    res.json({ userId, username });
});

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    const users = readJSON(usersFile);
    const user = users.find(u => u.username === username && u.password === password);
    
    if (!user) return res.status(401).json({error: 'Invalid credentials'});
    res.json({ userId: user.id, username: user.username });
});

// Auth Middleware
function requireAuth(req, res, next) {
    const userId = req.headers['user-id'];
    if (!userId) return res.status(401).json({error: 'Unauthorized'});
    req.userId = userId;
    next();
}

// Get Profile info
app.get('/api/auth/profile', requireAuth, (req, res) => {
    const users = readJSON(usersFile);
    const user = users.find(u => u.id === req.userId);
    if (!user) return res.status(404).json({error: 'User not found'});
    res.json({ username: user.username, password: user.password });
});

// Change Password
app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const { newPassword } = req.body;
    if (!newPassword) return res.status(400).json({error: 'New passphrase required'});
    
    const users = readJSON(usersFile);
    const userIndex = users.findIndex(u => u.id === req.userId);
    if (userIndex === -1) return res.status(404).json({error: 'User not found'});
    
    users[userIndex].password = newPassword;
    writeJSON(usersFile, users);
    res.json({ success: true, message: 'Passphrase changed successfully' });
});

// --- TASKS API ---
app.get('/api/tasks', requireAuth, (req, res) => {
    const tasks = readJSON(tasksFile).filter(t => t.userId === req.userId);
    res.json(tasks.reverse());
});

app.delete('/api/tasks/clear-all', requireAuth, (req, res) => {
    let tasks = readJSON(tasksFile);
    tasks = tasks.filter(t => t.userId !== req.userId);
    writeJSON(tasksFile, tasks);
    res.json({ success: true, message: 'All tasks cleared successfully' });
});

app.post('/api/tasks', requireAuth, (req, res) => {
    const { name, completed = false, priority = false, date = null, type = 'normal', time = null, description = '', color = '',
            isRoutine = false, routineStartDate = null, routineEndDate = null, routineStartTime = null, routineEndTime = null, routineFrequency = null } = req.body;
    const tasks = readJSON(tasksFile);
    const newTask = {
        id: Date.now(),
        userId: req.userId,
        name, completed, priority, date, type, time, description, color,
        isRoutine, routineStartDate, routineEndDate, routineStartTime, routineEndTime, routineFrequency
    };
    tasks.push(newTask);
    writeJSON(tasksFile, tasks);
    res.json(newTask);
});

app.patch('/api/tasks/:id', requireAuth, (req, res) => {
    const { completed, name, date, time, description, color, priority, type,
            isRoutine, routineStartDate, routineEndDate, routineStartTime, routineEndTime, routineFrequency } = req.body;
    const id = parseInt(req.params.id);
    const tasks = readJSON(tasksFile);
    const taskIndex = tasks.findIndex(t => t.id === id && t.userId === req.userId);
    if (taskIndex === -1) return res.status(404).json({error: 'Not found'});
    
    const task = tasks[taskIndex];
    if (completed !== undefined) task.completed = completed;
    if (name !== undefined) task.name = name;
    if (date !== undefined) task.date = date;
    if (time !== undefined) task.time = time;
    if (description !== undefined) task.description = description;
    if (color !== undefined) task.color = color;
    if (priority !== undefined) task.priority = priority;
    if (type !== undefined) task.type = type;
    
    if (isRoutine !== undefined) task.isRoutine = isRoutine;
    if (routineStartDate !== undefined) task.routineStartDate = routineStartDate;
    if (routineEndDate !== undefined) task.routineEndDate = routineEndDate;
    if (routineStartTime !== undefined) task.routineStartTime = routineStartTime;
    if (routineEndTime !== undefined) task.routineEndTime = routineEndTime;
    if (routineFrequency !== undefined) task.routineFrequency = routineFrequency;
    
    writeJSON(tasksFile, tasks);
    res.json(task);
});

app.delete('/api/tasks/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);
    let tasks = readJSON(tasksFile);
    tasks = tasks.filter(t => !(t.id === id && t.userId === req.userId));
    writeJSON(tasksFile, tasks);
    res.json({ success: true, id });
});

// --- WEALTH API ---
app.get('/api/wealth', requireAuth, (req, res) => {
    const logs = readJSON(wealthFile).filter(w => w.userId === req.userId);
    res.json(logs.reverse());
});

app.post('/api/wealth', requireAuth, (req, res) => {
    const { date, type, category, amount, description } = req.body;
    const logs = readJSON(wealthFile);
    const newLog = { id: Date.now(), userId: req.userId, date, type, category, amount, description };
    logs.push(newLog);
    writeJSON(wealthFile, logs);
    res.json(newLog);
});

app.patch('/api/wealth/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);
    const { date, type, category, amount, description } = req.body;
    const logs = readJSON(wealthFile);
    const logIndex = logs.findIndex(l => l.id === id && l.userId === req.userId);
    if (logIndex === -1) return res.status(404).json({error: 'Not found'});
    
    logs[logIndex] = { ...logs[logIndex], date, type, category, amount, description };
    writeJSON(wealthFile, logs);
    res.json(logs[logIndex]);
});

app.delete('/api/wealth/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);
    let logs = readJSON(wealthFile);
    logs = logs.filter(l => !(l.id === id && l.userId === req.userId));
    writeJSON(wealthFile, logs);
    res.json({ success: true });
});

// --- HABITS API ---
app.get('/api/habits', requireAuth, (req, res) => {
    const habits = readJSON(habitsFile).filter(h => h.userId === req.userId);
    const allLogs = readJSON(habitLogsFile);
    
    const result = habits.map(h => ({
        ...h,
        logs: allLogs.filter(l => l.habit_id === h.id && l.userId === req.userId).map(l => l.date)
    }));
    res.json(result);
});

app.post('/api/habits', requireAuth, (req, res) => {
    const { name, color, time = null } = req.body;
    const habits = readJSON(habitsFile);
    const newHabit = { id: Date.now(), userId: req.userId, name, color, streak: 0, time };
    habits.push(newHabit);
    writeJSON(habitsFile, habits);
    res.json({ ...newHabit, logs: [] });
});

app.post('/api/habits/toggle', requireAuth, (req, res) => {
    const { habit_id, date } = req.body;
    let logs = readJSON(habitLogsFile);
    const existingIndex = logs.findIndex(l => l.habit_id === habit_id && l.date === date && l.userId === req.userId);
    
    if (existingIndex !== -1) {
        logs.splice(existingIndex, 1);
        writeJSON(habitLogsFile, logs);
        res.json({ status: 'removed' });
    } else {
        logs.push({ id: Date.now(), userId: req.userId, habit_id, date });
        writeJSON(habitLogsFile, logs);
        res.json({ status: 'added' });
    }
});

app.delete('/api/habits/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);
    let habits = readJSON(habitsFile);
    habits = habits.filter(h => !(h.id === id && h.userId === req.userId));
    writeJSON(habitsFile, habits);
    
    let logs = readJSON(habitLogsFile);
    logs = logs.filter(l => !(l.habit_id === id && l.userId === req.userId));
    writeJSON(habitLogsFile, logs);
    
    res.json({ success: true });
});

// Serve the Login page for the root route by default
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
