// Auth Guard
const userId = localStorage.getItem('ff_userId');
const username = localStorage.getItem('ff_username');

function logout() {
    localStorage.removeItem('ff_userId');
    localStorage.removeItem('ff_username');
    window.location.href = '/login.html';
}

if (!userId) {
    logout();
} else {
    // Set username on load directly
    const uDisp = document.getElementById('auth-username-display');
    if (uDisp) uDisp.innerText = username;
}

// Fetch Interceptor for Auth
const originalFetch = window.fetch;
window.fetch = async function() {
    let [resource, config] = arguments;
    if (typeof resource === 'string' && resource.startsWith('/api/')) {
        config = config || {};
        config.headers = config.headers || {};
        config.headers['user-id'] = userId;
    }
    const response = await originalFetch.call(window, resource, config);
    if (response.status === 401) {
        logout();
    }
    return response;
};

// State
let currentView = 'dashboard';
let tasks = [];
let currentWeekStart = getMonday(new Date());
let currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

// Navigation
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const view = e.currentTarget.getAttribute('data-view');
        showView(view);
    });
});

function showView(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(`view-${viewId}`).classList.remove('hidden');
    currentView = viewId;
    
    const viewData = {
        'dashboard': { title: 'Dashboard', icon: 'dashboard' },
        'weekly': { title: 'Weekly Flow', icon: 'insights' },
        'calendar': { title: 'Calendar', icon: 'calendar_month' },
        'wealth': { title: 'Wealth Vault', icon: 'account_balance_wallet' },
        'habits': { title: 'Habit Tracker', icon: 'rebase_edit' },
        'settings': { title: 'Settings', icon: 'settings' }
    };
    
    const titleEl = document.getElementById('top-bar-title');
    const iconEl = document.getElementById('top-bar-icon');
    
    if (viewData[viewId]) {
        if (titleEl) titleEl.innerText = viewData[viewId].title;
        if (iconEl) iconEl.innerText = viewData[viewId].icon;
    }

    if (viewId === 'dashboard') renderDashboard();
    if (viewId === 'weekly') renderWeekly();
    if (viewId === 'calendar') renderCalendar();
    if (viewId === 'wealth') renderWealth();
    if (viewId === 'habits') renderHabits();
    if (viewId === 'settings') fetchProfile();
}

// Utils
function getTaskTime(name) {
    let match = name.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    let hours, minutes, ampm, rawMatch;
    
    if (match) {
        rawMatch = match[0];
        hours = parseInt(match[1]);
        minutes = parseInt(match[2]);
        ampm = match[3] ? match[3].toUpperCase() : null;
    } else {
        match = name.match(/^(\d{1,2})\s*(AM|PM)/i);
        if (match) {
            rawMatch = match[0];
            hours = parseInt(match[1]);
            minutes = 0;
            ampm = match[2].toUpperCase();
        } else {
            return null;
        }
    }
    
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    
    const minutesStr = minutes.toString().padStart(2, '0');
    const is24h = (localStorage.getItem('ff_clock_format') || '12h') === '24h';
    let timeString = '';
    
    if (is24h) {
        timeString = `${hours.toString().padStart(2, '0')}:${minutesStr}`;
    } else {
        let dispHours = hours % 12;
        if (dispHours === 0) dispHours = 12;
        const dispAmpm = hours >= 12 ? 'PM' : 'AM';
        timeString = `${dispHours}:${minutesStr} ${dispAmpm}`;
    }
    
    const cleanName = name.replace(rawMatch, '').replace(/^[-–—:\s]+/, '').trim();
    
    return {
        hours,
        minutes,
        sortVal: hours * 60 + minutes,
        timeString,
        cleanName: cleanName || name
    };
}

function formatDate(d) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function getMonday(d) {
    d = new Date(d);
    const day = d.getDay(), diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
}

function getWeekNumber(d) {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay()||7));
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    return Math.ceil(( ( (d.getTime() - yearStart.getTime()) / 86400000) + 1)/7);
}

// API
async function fetchTasks() {
    const res = await fetch('/api/tasks');
    if (!res.ok) return;
    tasks = await res.json();
    renderAllViews();
}

async function addTask(name, date = null, type = 'normal') {
    const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, date, type })
    });
    if (!res.ok) return;
    const task = await res.json();
    tasks.unshift(task);
    renderAllViews();
}

async function toggleTask(id, currentStatus) {
    const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !currentStatus })
    });
    if (!res.ok) return;
    const t = tasks.find(x => x.id === id);
    if (t) t.completed = !currentStatus;
    renderAllViews();
}

async function deleteTask(id) {
    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    if (!res.ok) return;
    tasks = tasks.filter(x => x.id !== id);
    renderAllViews();
}

function renderAllViews() {
    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'weekly') renderWeekly();
    if (currentView === 'calendar') renderCalendar();
}

// --- Dashboard ---


const dashInput = document.getElementById('dash-new-task');
dashInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && dashInput.value.trim()) {
        addTask(dashInput.value.trim());
        dashInput.value = '';
    }
});

function renderDashboard() {
    const list = document.getElementById('dash-task-list');
    list.innerHTML = '';
    
    const activeTasks = tasks.filter(t => (!t.date || t.date === formatDate(new Date())) && !t.completed).length;
    document.getElementById('dash-active-count').innerText = `${activeTasks} Active`;

    tasks.filter(t => !t.date || t.date === formatDate(new Date())).forEach(task => {
        const li = document.createElement('li');
        li.className = `flex items-center gap-3 p-3 bg-surface-container border hover:border-primary/40 transition-colors rounded ${task.completed ? 'opacity-50' : ''}`;
        
        li.innerHTML = `
            <div class="h-[20px] w-[20px] shrink-0 border cursor-pointer flex items-center justify-center transition-colors rounded-sm ${task.completed ? 'bg-secondary border-secondary' : 'border-outline hover:border-primary'}" onclick="toggleTask(${task.id}, ${task.completed})" style="width:20px;height:20px;">
                ${task.completed ? '<span class="material-symbols-outlined text-on-surface" style="font-size:14px; pointer-events:none;">check</span>' : ''}
            </div>
            <span class="font-code text-14 flex-1 ${task.completed ? 'line-through text-outline' : 'text-primary'}">${task.name}</span>
            <button class="text-outline hover:text-error transition-colors" onclick="deleteTask(${task.id})" style="background:none; border:none; cursor:pointer;">
                <span class="material-symbols-outlined text-14">delete</span>
            </button>
        `;
        list.appendChild(li);
    });

    // Upcoming Agenda
    const agendaList = document.getElementById('dash-agenda-list');
    agendaList.innerHTML = '';
    
    const todayStr = formatDate(new Date());
    
    // Set formatted date in the title
    const todayObj = new Date();
    const todayMonth = todayObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    const todayDay = todayObj.getDate();
    const todayYear = todayObj.getFullYear();
    const formattedToday = `${todayMonth} ${todayDay}, ${todayYear}`;
    const agendaDateEl = document.getElementById('dash-agenda-date');
    if (agendaDateEl) {
        agendaDateEl.innerText = `// ${formattedToday}`;
    }
    
    // Map tasks (strictly for today)
    const agendaTasks = tasks.filter(t => t.date && t.date === todayStr && !t.completed).map(t => ({
        ...t,
        isHabit: false
    }));
    
    // Map timed, incomplete habits for today
    const agendaHabits = habits.filter(h => h.time && !h.logs.includes(todayStr)).map(h => ({
        id: h.id,
        name: h.name,
        date: todayStr,
        time: h.time,
        color: h.color,
        isHabit: true,
        completed: false
    }));
    
    // Map active routine occurrences for today
    const agendaRoutines = [];
    const activeRoutines = tasks.filter(t => t.isRoutine);
    
    activeRoutines.forEach(r => {
        if (todayStr >= r.routineStartDate && todayStr <= r.routineEndDate) {
            agendaRoutines.push({
                id: `${r.id}_${todayStr}`,
                name: r.name,
                date: todayStr,
                time: r.routineStartTime,
                routineStartTime: r.routineStartTime,
                routineEndTime: r.routineEndTime,
                color: r.color,
                isHabit: false,
                isRoutine: true,
                completed: false
            });
        }
    });
    
    // Merge
    const mergedAgenda = [...agendaTasks, ...agendaHabits, ...agendaRoutines];
    
    function getAgendaItemTime(item) {
        const checkTime = item.isRoutine ? item.routineStartTime : item.time;
        if (checkTime) {
            let match = checkTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
            if (match) {
                let hours = parseInt(match[1]);
                let minutes = parseInt(match[2]);
                let ampm = match[3] ? match[3].toUpperCase() : null;
                if (ampm === 'PM' && hours < 12) hours += 12;
                if (ampm === 'AM' && hours === 12) hours = 0;
                
                const minutesStr = minutes.toString().padStart(2, '0');
                const is24h = (localStorage.getItem('ff_clock_format') || '12h') === '24h';
                let dispTime = '';
                if (is24h) {
                    dispTime = `${hours.toString().padStart(2, '0')}:${minutesStr}`;
                } else {
                    let dispHours = hours % 12;
                    if (dispHours === 0) dispHours = 12;
                    const dispAmpm = hours >= 12 ? 'PM' : 'AM';
                    dispTime = `${dispHours}:${minutesStr} ${dispAmpm}`;
                }
                return { sortVal: hours * 60 + minutes, timeString: dispTime, cleanName: item.name };
            }
        }
        return getTaskTime(item.name);
    }
    
    // Sort chronologically by date and then by parsed time
    mergedAgenda.sort((a, b) => {
        if (a.date !== b.date) {
            return a.date.localeCompare(b.date);
        }
        const timeA = getAgendaItemTime(a);
        const timeB = getAgendaItemTime(b);
        const valA = timeA ? timeA.sortVal : 9999;
        const valB = timeB ? timeB.sortVal : 9999;
        return valA - valB;
    });
    
    const upcoming = mergedAgenda;
    
    if (upcoming.length === 0) {
        agendaList.innerHTML = '<p class="text-outline text-14 text-center mt-8">No upcoming tasks.</p>';
    } else {
        upcoming.forEach((item, i) => {
            const isFirst = i === 0;
            const parsed = getAgendaItemTime(item);
            
            const isToday = item.date === todayStr;
            const timeText = item.isRoutine 
                ? `${item.routineStartTime || ''} - ${item.routineEndTime || ''}`.trim()
                : (parsed ? parsed.timeString : 'ALL DAY');
            const cleanName = parsed ? parsed.cleanName : item.name;
            
            // Determine if the time has been crossed
            const now = new Date();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const isCrossed = parsed && parsed.sortVal !== undefined && parsed.sortVal <= currentMinutes;
            
            // Set theme color for the item
            let itemColor = '#00DBE9'; // default cyan
            let badgeText = '';
            
            if (item.isHabit) {
                itemColor = item.color || '#33FF00';
                badgeText = 'HABIT';
            } else if (item.isRoutine) {
                itemColor = item.color || '#B162FF';
                badgeText = 'ROUTINE';
            } else {
                itemColor = '#00DBE9'; // Standard tasks are cyan
            }
            
            // 1. Column 1: Status Icon
            let statusIconHtml = '';
            if (isCrossed) {
                // Glowing green checkmark circle matching mock-up
                statusIconHtml = `
                    <div style="width: 28px; height: 28px; border-radius: 50%; border: 2px solid #33FF00; background-color: rgba(51, 255, 0, 0.05); box-shadow: 0 0 10px rgba(51, 255, 0, 0.4); display: flex; align-items: center; justify-content: center; color: #33FF00;">
                        <span class="material-symbols-outlined" style="font-size: 14px; font-weight: 900; line-height: 1;">check</span>
                    </div>
                `;
            } else {
                // Concentric double-ring target/reticle circle matching mock-up
                statusIconHtml = `
                    <div style="width: 28px; height: 28px; border-radius: 50%; border: 2px solid ${itemColor}; background-color: ${itemColor}05; box-shadow: 0 0 10px ${itemColor}30; display: flex; align-items: center; justify-content: center;">
                        <div style="width: 10px; height: 10px; border-radius: 50%; border: 2px solid ${itemColor}; background-color: transparent;"></div>
                    </div>
                `;
            }
            
            // 2. Column 2: Time
            let timeHtml = '';
            let startTime = '';
            let endTime = '';
            
            if (item.isRoutine) {
                startTime = item.routineStartTime;
                endTime = item.routineEndTime;
            } else if (item.time && item.time.includes(' - ')) {
                const parts = item.time.split(' - ');
                startTime = parts[0].trim();
                endTime = parts[1].trim();
            } else {
                startTime = timeText;
            }
            
            if (startTime && endTime) {
                timeHtml = `
                    <div class="flex flex-col" style="line-height: 1.25;">
                        <span class="font-code text-on-surface" style="font-size: 13px; font-weight: 700; color: #FFFFFF;">
                            ${startTime}
                        </span>
                        <span class="font-code" style="font-size: 10px; color: ${itemColor}aa; font-weight: 500;">
                            to ${endTime}
                        </span>
                    </div>
                `;
            } else {
                timeHtml = `
                    <span class="font-code text-on-surface" style="font-size: 13px; font-weight: 700; color: #FFFFFF;">
                        ${startTime || 'ALL DAY'}
                    </span>
                `;
            }
            
            // 3. Column 3: Title & Badge
            let titleHtml = '';
            if (badgeText) {
                titleHtml = `
                    <span style="color: ${itemColor}; font-weight: 700; font-size: 14px; text-shadow: 0 0 8px ${itemColor}20;">
                        ${cleanName}
                    </span>
                    <span class="font-code uppercase tracking-wider px-1.5 py-0.5 rounded border" style="font-size: 8px; background-color: ${itemColor}15; color: ${itemColor}; border-color: ${itemColor}30; margin-left: 8px;">
                        ${badgeText}
                    </span>
                `;
            } else {
                titleHtml = `
                    <span style="color: ${itemColor}; font-weight: 700; font-size: 14px; text-shadow: 0 0 8px ${itemColor}20;">
                        ${cleanName}
                    </span>
                `;
            }
            
            // Determine if the next item is crossed (for dynamic solid/dotted connection line segment)
            let connectionLineHtml = '';
            if (i < upcoming.length - 1) {
                const nextItem = upcoming[i + 1];
                const nextParsed = getAgendaItemTime(nextItem);
                const nextIsCrossed = nextParsed && nextParsed.sortVal !== undefined && nextParsed.sortVal <= currentMinutes;
                
                if (isCrossed && nextIsCrossed) {
                    connectionLineHtml = `
                        <div style="position: absolute; top: 42px; bottom: -42px; width: 3px; left: 20px; transform: translateX(-50%); background-color: rgba(226, 232, 240, 0.45); z-index: 5;"></div>
                    `;
                } else {
                    connectionLineHtml = `
                        <div style="position: absolute; top: 42px; bottom: -42px; width: 0; left: 20px; transform: translateX(-50%); border-left: 3px dotted rgba(226, 232, 240, 0.35); z-index: 5;"></div>
                    `;
                }
            }
            
            const div = document.createElement('div');
            div.className = 'flex items-start gap-4 py-1';
            div.style.position = 'relative';
            div.style.paddingTop = '10px';
            div.style.paddingBottom = '10px';
            div.innerHTML = `
                <!-- Connection line segment -->
                ${connectionLineHtml}
                
                <!-- Column 1: Status Indicator -->
                <div class="shrink-0 flex items-center justify-center" style="width: 40px; height: 40px;">
                    ${statusIconHtml}
                </div>
                
                <!-- Column 2: Time -->
                <div class="shrink-0 flex flex-col justify-center" style="width: 90px; padding-left: 4px; min-height: 40px;">
                    ${timeHtml}
                </div>
                
                <!-- Column 3: Title & Badge -->
                <div class="flex-1 min-w-0 flex items-center flex-wrap" style="padding-left: 8px; min-height: 40px;">
                    ${titleHtml}
                </div>
            `;
            agendaList.appendChild(div);
        });
    }
}

// --- Weekly Flow ---
function changeWeek(direction) {
    const cols = document.getElementById('weekly-columns');
    const minical = document.getElementById('weekly-minical');
    
    const oldMonth = currentWeekStart.getMonth();
    const oldYear = currentWeekStart.getFullYear();
    
    const targetDate = new Date(currentWeekStart);
    targetDate.setDate(targetDate.getDate() + (direction === 'next' ? 7 : -7));
    
    const newMonth = targetDate.getMonth();
    const newYear = targetDate.getFullYear();
    
    const monthChanged = (oldMonth !== newMonth) || (oldYear !== newYear);
    
    // Day columns always slide out down
    cols.style.animation = 'slideOutDown 0.15s ease-out forwards';
    if (monthChanged) {
        const animOut = direction === 'next' ? 'slideOutLeft 0.15s ease-out forwards' : 'slideOutRight 0.15s ease-out forwards';
        minical.style.animation = animOut;
    }
    
    setTimeout(() => {
        currentWeekStart.setDate(currentWeekStart.getDate() + (direction === 'next' ? 7 : -7));
        renderWeekly();
        
        // Day columns always slide in down
        cols.style.animation = 'slideInDown 0.15s ease-out forwards';
        if (monthChanged) {
            const animIn = direction === 'next' ? 'slideInRight 0.15s ease-out forwards' : 'slideInLeft 0.15s ease-out forwards';
            minical.style.animation = animIn;
        }
    }, 150);
}

document.getElementById('week-prev').addEventListener('click', () => changeWeek('prev'));
document.getElementById('week-today').addEventListener('click', () => {
    const cols = document.getElementById('weekly-columns');
    const minical = document.getElementById('weekly-minical');
    const today = getMonday(new Date());
    const diff = today.getTime() - currentWeekStart.getTime();
    if (diff === 0) return;
    
    const oldMonth = currentWeekStart.getMonth();
    const oldYear = currentWeekStart.getFullYear();
    const newMonth = today.getMonth();
    const newYear = today.getFullYear();
    const monthChanged = (oldMonth !== newMonth) || (oldYear !== newYear);
    
    // Day columns always slide out down
    cols.style.animation = 'slideOutDown 0.15s ease-out forwards';
    if (monthChanged) {
        const animOut = diff > 0 ? 'slideOutRight 0.15s ease-out forwards' : 'slideOutLeft 0.15s ease-out forwards';
        minical.style.animation = animOut;
    }
    
    setTimeout(() => {
        currentWeekStart = today;
        renderWeekly();
        
        // Day columns always slide in down
        cols.style.animation = 'slideInDown 0.15s ease-out forwards';
        if (monthChanged) {
            const animIn = diff > 0 ? 'slideInLeft 0.15s ease-out forwards' : 'slideInRight 0.15s ease-out forwards';
            minical.style.animation = animIn;
        }
    }, 150);
});
document.getElementById('week-next').addEventListener('click', () => changeWeek('next'));

function renderWeekly() {
    const subtitle = document.getElementById('weekly-subtitle');
    const colsContainer = document.getElementById('weekly-columns');
    
    // Generate dates
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(currentWeekStart);
        d.setDate(currentWeekStart.getDate() + i);
        weekDays.push(d);
    }
    
    const weekNum = getWeekNumber(currentWeekStart);
    subtitle.innerText = `Week ${weekNum} (${weekDays[0].toDateString().substring(4, 10)} - ${weekDays[6].toDateString().substring(4, 10)})`;
    
    // Render Mini Calendar
    renderMiniCalendar(weekDays);

    colsContainer.innerHTML = '';
    const dayNames = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    
    weekDays.forEach((day, index) => {
        const dateStr = formatDate(day);
        const dayTasks = tasks.filter(t => t.date === dateStr);
        const dayStatus = localStorage.getItem('ff_day_status_' + dateStr) || 'normal';
        
        const col = document.createElement('div');
        col.className = 'bg-surface-container border rounded p-4 h-full flex flex-col shrink-0';
        col.style.width = '280px';
        
        const statusSymbols = {
            'holiday': { icon: 'celebration', text: 'HOLIDAY', color: '#ffb3b3' },
            'vacation': { icon: 'flight_takeoff', text: 'VACATION', color: '#00dbe9' },
            'sick': { icon: 'sick', text: 'SICK LEAVE', color: '#FF3366' },
            'completed': { icon: 'task_alt', text: 'COMPLETED', color: '#33FF00' }
        };
        
        let contentHtml = '';
        
        if (dayStatus !== 'normal') {
            const sym = statusSymbols[dayStatus];
            contentHtml = `
                <div class="day-status-banner">
                    <span class="material-symbols-outlined" style="color: ${sym.color}; filter: drop-shadow(0 0 8px ${sym.color}40);">${sym.icon}</span>
                    <span style="color: ${sym.color}; font-weight: bold; letter-spacing: 0.1em;">${sym.text}</span>
                </div>
            `;
        } else {
            let taskListHtml = '';
            dayTasks.forEach(task => {
                let taskStyle = '';
                if (task.color) {
                    taskStyle = `border-left: 3px solid ${task.color}; padding-left: 8px;`;
                }
                taskListHtml += `
                    <li class="flex items-center gap-3 p-2 bg-surface hover:bg-surface-container-highest border border-transparent hover:border-outline-variant transition-colors group rounded ${task.completed ? 'opacity-50' : ''}" style="${taskStyle}">
                        <div onclick="toggleTask(${task.id}, ${task.completed})" class="shrink-0 border cursor-pointer flex items-center justify-center rounded-sm ${task.completed ? 'bg-secondary border-secondary' : 'border-outline hover:border-primary'}" style="width:16px;height:16px;">
                            ${task.completed ? '<span class="material-symbols-outlined text-on-surface" style="font-size:12px; pointer-events:none;">check</span>' : ''}
                        </div>
                        <span onclick="openTaskModal('${dateStr}', ${task.id})" class="font-code text-13 flex-1 cursor-pointer truncate ${task.completed ? 'line-through text-outline' : 'text-primary'}">${task.name}</span>
                    </li>
                `;
            });
            contentHtml = `
                <ul class="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-2 pr-2">
                    ${taskListHtml}
                </ul>
                <button class="btn-add-task-weekly" onclick="openTaskModal('${dateStr}')">
                    <span class="material-symbols-outlined" style="font-size: 14px;">add</span> ADD TASK
                </button>
            `;
        }
        
        const monthStr = day.toLocaleString('en-US', { month: 'short' }).toUpperCase();
        const activeClass = dayStatus !== 'normal' ? 'active-status' : '';
        const activeIcon = dayStatus !== 'normal' ? statusSymbols[dayStatus].icon : 'more_vert';
        
        col.innerHTML = `
            <div class="day-header-container">
                <h4 class="font-label-caps text-11 text-on-surface-variant uppercase tracking-widest font-bold">${dayNames[index]}, ${monthStr} ${day.getDate()}</h4>
                <div class="day-status-dropdown-wrapper">
                    <button class="day-status-btn ${activeClass}" title="Set day status">
                        <span class="material-symbols-outlined text-16">${activeIcon}</span>
                    </button>
                    <div class="day-status-menu hidden">
                        <div class="status-option" data-status="holiday"><span class="material-symbols-outlined" style="color: #ffb3b3;">celebration</span> Holiday</div>
                        <div class="status-option" data-status="vacation"><span class="material-symbols-outlined" style="color: #00dbe9;">flight_takeoff</span> Vacation</div>
                        <div class="status-option" data-status="sick"><span class="material-symbols-outlined" style="color: #FF3366;">sick</span> Sick</div>
                        <div class="status-option" data-status="completed"><span class="material-symbols-outlined" style="color: #33FF00;">task_alt</span> Completed</div>
                        <div class="status-option" data-status="normal"><span class="material-symbols-outlined" style="color: var(--outline);">check_circle</span> Normal Day</div>
                    </div>
                </div>
            </div>
            ${contentHtml}
        `;
        
        const dropdownBtn = col.querySelector('.day-status-btn');
        const dropdownMenu = col.querySelector('.day-status-menu');
        if (dropdownBtn && dropdownMenu) {
            dropdownBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                document.querySelectorAll('.day-status-menu').forEach(menu => {
                    if (menu !== dropdownMenu) menu.classList.add('hidden');
                });
                dropdownMenu.classList.toggle('hidden');
            });
            
            dropdownMenu.querySelectorAll('.status-option').forEach(option => {
                option.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const status = option.getAttribute('data-status');
                    dropdownMenu.classList.add('hidden');
                    
                    if (status === 'normal') {
                        localStorage.removeItem('ff_day_status_' + dateStr);
                    } else {
                        localStorage.setItem('ff_day_status_' + dateStr, status);
                        const dayTasks = tasks.filter(t => t.date === dateStr);
                        for (const task of dayTasks) {
                            await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
                        }
                        tasks = tasks.filter(t => t.date !== dateStr);
                    }
                    renderAllViews();
                });
            });
        }
        
        colsContainer.appendChild(col);
    });
}

function renderMiniCalendar(weekDays) {
    const minical = document.getElementById('weekly-minical');
    minical.innerHTML = '';
    
    const monthStart = new Date(currentWeekStart.getFullYear(), currentWeekStart.getMonth(), 1);
    const startDay = monthStart.getDay() === 0 ? 6 : monthStart.getDay() - 1; 
    const daysInMonth = new Date(currentWeekStart.getFullYear(), currentWeekStart.getMonth() + 1, 0).getDate();
    
    const header = document.createElement('div');
    header.className = 'text-10 font-label-caps uppercase tracking-wider mb-1 text-primary text-center';
    header.innerText = currentWeekStart.toLocaleString('default', { month: 'long', year: 'numeric' });
    minical.appendChild(header);

    let cellsHtml = '';
    let dayCount = 1;
    for (let i = 0; i < 42; i++) {
        if (i >= startDay && dayCount <= daysInMonth) {
            const d = new Date(currentWeekStart.getFullYear(), currentWeekStart.getMonth(), dayCount);
            const dateStr = formatDate(d);
            const isCurrentWeek = weekDays.some(wd => formatDate(wd) === dateStr);
            
            const cellStyle = isCurrentWeek 
                ? 'background-color: var(--primary); color: var(--on-primary); font-weight: bold; border-radius: 2px;' 
                : 'color: var(--outline); cursor: pointer;';
                
            cellsHtml += `<div class="flex items-center justify-center font-code" style="width: 18px; height: 18px; font-size: 9px; ${cellStyle}">${dayCount}</div>`;
            dayCount++;
        } else {
            cellsHtml += `<div style="width: 18px; height: 18px;"></div>`;
        }
    }
    
    minical.innerHTML = `
        <div class="font-label-caps uppercase tracking-wider mb-2" style="font-size: 10px; color: var(--on-surface);">
            ${currentWeekStart.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </div>
        <div class="grid grid-cols-7 gap-1">
            ${['M','T','W','T','F','S','S'].map(d => `<div class="text-outline text-center" style="font-size: 8px;">${d}</div>`).join('')}
            ${cellsHtml}
        </div>
    `;
}

// --- Calendar ---
document.getElementById('cal-prev').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
});
document.getElementById('cal-today').addEventListener('click', () => {
    const today = new Date();
    const targetMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    if (currentMonth.getFullYear() === targetMonth.getFullYear() && currentMonth.getMonth() === targetMonth.getMonth()) return;
    
    currentMonth = targetMonth;
    renderCalendar();
});
document.getElementById('cal-next').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
});

function renderCalendar() {
    document.getElementById('cal-title').innerText = currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' });
    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    
    const startDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay(); // 0-6 Sun-Sat
    const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    
    const todayStr = formatDate(new Date());

    let dayCount = 1;
    for (let i = 0; i < 42; i++) {
        const cell = document.createElement('div');
        
        if (i >= startDay && dayCount <= daysInMonth) {
            const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), dayCount);
            const dateStr = formatDate(d);
            const dayTasks = tasks.filter(t => t.date === dateStr);
            const isToday = dateStr === todayStr;
            
            cell.className = 'border-r border-b border-outline-variant bg-surface-container p-2 relative group transition-colors cursor-pointer hover:bg-surface-container-high flex flex-col overflow-hidden';
            cell.onclick = () => openDayTasksModal(dateStr);
            
            let todayStyle = isToday ? 'color: var(--primary); background-color: rgba(0, 219, 233, 0.2); padding: 4px 8px; border-radius: 4px;' : 'color: var(--outline);';
            cell.innerHTML = `<span class="font-label-caps text-11 font-bold shrink-0" style="${todayStyle}">${dayCount} ${isToday ? 'TODAY' : ''}</span>`;
            
            const ul = document.createElement('div');
            ul.className = 'mt-2 flex flex-col gap-1 overflow-y-auto custom-scrollbar flex-1';
            
            dayTasks.forEach(task => {
                const badge = document.createElement('div');
                badge.innerText = task.name;
                
                let badgeStyle = '';
                if (task.color) {
                    badgeStyle = `background-color: ${task.color}15; color: ${task.color}; border: 1px solid ${task.color}30;`;
                } else {
                    const isHighPriority = task.priority || task.type === 'dev';
                    badgeStyle = isHighPriority 
                        ? 'background-color: rgba(255, 51, 102, 0.2); color: var(--error); border: 1px solid rgba(255, 51, 102, 0.3);'
                        : 'background-color: var(--surface-container-high); color: var(--on-surface); border: 1px solid var(--outline-variant);';
                }
                
                badge.className = 'font-code text-10 px-2 py-1 rounded truncate shrink-0';
                badge.style.cssText = badgeStyle;
                badge.title = task.name;
                ul.appendChild(badge);
            });
            cell.appendChild(ul);
            dayCount++;
        } else {
            cell.className = 'border-r border-b border-outline-variant p-2';
            cell.style.backgroundColor = 'rgba(19, 20, 31, 0.5)';
        }
        grid.appendChild(cell);
    }
}

// --- Wealth Vault ---
let wealthLogs = [];
let editingWealthId = null;

async function fetchWealth() {
    const res = await fetch('/api/wealth');
    if (!res.ok) return;
    wealthLogs = await res.json();
    if (currentView === 'wealth') renderWealth();
}

const wealthSaveBtn = document.getElementById('wealth-save');
if (wealthSaveBtn) {
    wealthSaveBtn.addEventListener('click', async () => {
        const amount = parseFloat(document.getElementById('wealth-amount').value);
        const type = document.querySelector('input[name="wealth-type"]:checked').value;
        const category = document.getElementById('wealth-category').value;
        const desc = document.getElementById('wealth-desc').value;
        
        if (!amount || isNaN(amount)) return;
        
        const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        
        if (editingWealthId) {
            let logDate = date;
            const existingLog = wealthLogs.find(l => l.id === editingWealthId);
            if (existingLog) logDate = existingLog.date;
            
            const res = await fetch(`/api/wealth/${editingWealthId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ date: logDate, type, category, amount, description: desc })
            });
            if (!res.ok) return;
            
            editingWealthId = null;
            wealthSaveBtn.innerText = 'SAVE';
            wealthSaveBtn.style.backgroundColor = 'var(--primary)';
            document.getElementById('wealth-form-title').innerHTML = '<span class="material-symbols-outlined text-14">add_circle</span> Log Transaction';
        } else {
            const res = await fetch('/api/wealth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ date, type, category, amount, description: desc })
            });
            if (!res.ok) return;
        }
        
        document.getElementById('wealth-amount').value = '';
        document.getElementById('wealth-desc').value = '';
        
        // Reset sliding switch state to EXPENDITURE
        const toggleContainer = document.querySelector('.transaction-toggle-container');
        const toggleExp = document.getElementById('toggle-opt-expenditure');
        const toggleInc = document.getElementById('toggle-opt-income');
        if (toggleContainer && toggleExp && toggleInc) {
            toggleContainer.classList.remove('income-active');
            toggleExp.classList.add('active');
            toggleInc.classList.remove('active');
            const radioExp = toggleExp.querySelector('input');
            if (radioExp) radioExp.checked = true;
        }
        
        fetchWealth();
    });
}
// Toggle logic for sliding switch of transaction type
function initializeWealthToggle() {
    const toggleExp = document.getElementById('toggle-opt-expenditure');
    const toggleInc = document.getElementById('toggle-opt-income');
    const toggleContainer = document.querySelector('.transaction-toggle-container');
    
    if (toggleExp && toggleInc && toggleContainer) {
        const radioExp = toggleExp.querySelector('input');
        const radioInc = toggleInc.querySelector('input');
        
        toggleExp.addEventListener('click', () => {
            toggleContainer.classList.remove('income-active');
            toggleExp.classList.add('active');
            toggleInc.classList.remove('active');
            if (radioExp) radioExp.checked = true;
        });
        
        toggleInc.addEventListener('click', () => {
            toggleContainer.classList.add('income-active');
            toggleInc.classList.add('active');
            toggleExp.classList.remove('active');
            if (radioInc) radioInc.checked = true;
        });
    }
}
initializeWealthToggle();

function renderWealth() {
    let balance = 0;
    const historyContainer = document.getElementById('wealth-history');
    historyContainer.innerHTML = '';
    
    // We want chronological order for balance calc, but reverse chronological for display
    // So we calculate balance first
    wealthLogs.slice().reverse().forEach(log => {
        const amt = parseFloat(log.amount);
        if (log.type === 'INCOME') balance += amt;
        else balance -= amt;
    });

    wealthLogs.forEach(log => {
        const amt = parseFloat(log.amount);
        const isExp = log.type === 'EXPENDITURE';
        const typeBadge = isExp 
            ? '<span style="background: rgba(255,51,102,0.1); color: var(--error); padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid rgba(255,51,102,0.2);">EXPENDITURE</span>'
            : '<span style="background: rgba(51,255,0,0.1); color: var(--primary-accent); padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid rgba(51,255,0,0.2);">INCOME</span>';
        
        const amtStr = isExp ? `- ₹${amt.toFixed(2)}` : `+ ₹${amt.toFixed(2)}`;
        const amtColor = isExp ? 'var(--error)' : 'var(--primary-accent)';
        
        const row = document.createElement('div');
        row.className = 'grid grid-cols-12 gap-2 py-3 border-b border-outline-variant items-center font-code text-12 text-on-surface group';
        row.innerHTML = `
            <div class="col-span-2 text-outline text-11">${log.date}</div>
            <div class="col-span-2">${log.category}</div>
            <div class="col-span-2">${typeBadge}</div>
            <div class="col-span-3 text-outline truncate" title="${log.description}">${log.description || '-'}</div>
            <div class="col-span-2 text-right font-bold" style="color: ${amtColor}">${amtStr}</div>
            <div class="col-span-1 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onclick="startEditWealth(${log.id})" class="text-outline hover:text-primary"><span class="material-symbols-outlined text-14">edit</span></button>
                <button onclick="deleteWealth(${log.id})" class="text-outline hover:text-error"><span class="material-symbols-outlined text-14">delete</span></button>
            </div>
        `;
        historyContainer.appendChild(row);
    });
    
    const formattedBalance = balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.getElementById('wealth-balance').innerText = formattedBalance;
    
    // Sync with dashboard wealth elements
    const dashWealth = document.getElementById('dash-wealth');
    if (dashWealth) dashWealth.innerText = formattedBalance;
    
    const dashLogsCount = document.getElementById('dash-wealth-logs-count');
    if (dashLogsCount) {
        dashLogsCount.innerText = `${wealthLogs.length} Logs tracked`;
    }
}

function startEditWealth(id) {
    const log = wealthLogs.find(l => l.id === id);
    if (!log) return;
    
    editingWealthId = id;
    document.getElementById('wealth-amount').value = log.amount;
    document.getElementById('wealth-category').value = log.category;
    document.getElementById('wealth-desc').value = log.description || '';
    
    const radio = document.querySelector(`input[name="wealth-type"][value="${log.type}"]`);
    if (radio) {
        radio.checked = true;
        
        // Visually update the sliding switch state
        const toggleContainer = document.querySelector('.transaction-toggle-container');
        const toggleExp = document.getElementById('toggle-opt-expenditure');
        const toggleInc = document.getElementById('toggle-opt-income');
        if (toggleContainer && toggleExp && toggleInc) {
            if (log.type === 'EXPENDITURE') {
                toggleContainer.classList.remove('income-active');
                toggleExp.classList.add('active');
                toggleInc.classList.remove('active');
            } else {
                toggleContainer.classList.add('income-active');
                toggleInc.classList.add('active');
                toggleExp.classList.remove('active');
            }
        }
    }
    
    wealthSaveBtn.innerText = 'UPDATE';
    wealthSaveBtn.style.backgroundColor = 'var(--secondary)';
    document.getElementById('wealth-form-title').innerHTML = '<span class="material-symbols-outlined text-14">edit</span> Edit Transaction';
}

async function deleteWealth(id) {
    if (!confirm('Delete this transaction?')) return;
    const res = await fetch(`/api/wealth/${id}`, { method: 'DELETE' });
    if (!res.ok) return;
    fetchWealth();
}

// --- Habit Tracker ---
let habits = [];

async function fetchHabits() {
    const res = await fetch('/api/habits');
    if (!res.ok) return;
    habits = await res.json();
    if (currentView === 'habits') renderHabits();
    
    // Update Dashboard pulse
    const todayStr = formatDate(new Date());
    const total = habits.length;
    const completed = habits.filter(h => h.logs.includes(todayStr)).length;
    const elCompleted = document.getElementById('dash-habits-completed');
    const elTotal = document.getElementById('dash-habits-total');
    if (elCompleted) elCompleted.innerText = completed;
    if (elTotal) elTotal.innerText = `/ ${total}`;
}

// --- Dashboard Clock ---
function updateClock() {
    const now = new Date();
    const h = document.getElementById('clock-hours');
    const m = document.getElementById('clock-minutes');
    const s = document.getElementById('clock-seconds');
    const d = document.getElementById('clock-date');
    
    const clockFormat = localStorage.getItem('ff_clock_format') || '12h';
    let hrs = now.getHours();
    let ampmText = '';
    
    if (clockFormat === '12h') {
        const ampm = hrs >= 12 ? 'PM' : 'AM';
        hrs = hrs % 12 || 12;
        ampmText = ' ' + ampm;
    }
    
    if (h) h.innerText = hrs.toString().padStart(2, '0');
    if (m) m.innerText = now.getMinutes().toString().padStart(2, '0');
    if (s) s.innerText = ':' + now.getSeconds().toString().padStart(2, '0') + ampmText;
    if (d) d.innerText = now.toLocaleString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + ' // Vizianagaram, AP';
}
updateClock();
setInterval(updateClock, 1000);

// Habit creation is now handled via the pop-up modal.

async function toggleHabit(habitId, dateStr) {
    await fetch('/api/habits/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habit_id: habitId, date: dateStr })
    });
    fetchHabits();
}

async function deleteHabit(habitId) {
    await fetch(`/api/habits/${habitId}`, { method: 'DELETE' });
    fetchHabits();
}

function renderHabits() {
    const todayStr = formatDate(new Date());
    const cardsContainer = document.getElementById('habit-cards');
    const matrixContainer = document.getElementById('habit-matrix');
    
    cardsContainer.innerHTML = '';
    matrixContainer.innerHTML = '';
    
    // First, render the Add New Habit dashed trigger card
    const addTrigger = document.createElement('div');
    addTrigger.className = 'habit-box add-habit-box-trigger';
    addTrigger.innerHTML = `
        <span class="material-symbols-outlined text-primary font-bold" style="font-size: 36px;">add</span>
        <span class="font-label-caps text-10 text-outline tracking-wider font-bold">Track New Habit</span>
    `;
    addTrigger.onclick = openHabitModal;
    cardsContainer.appendChild(addTrigger);
    
    // Generate Last 7 Days
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(formatDate(d));
    }
    
    habits.forEach(habit => {
        const isCompletedToday = habit.logs.includes(todayStr);
        
        // Calculate Streak
        let streak = 0;
        let d = new Date();
        while (true) {
            const dStr = formatDate(d);
            if (habit.logs.includes(dStr)) {
                streak++;
                d.setDate(d.getDate() - 1);
            } else if (streak === 0 && dStr === todayStr) {
                // Not completed today yet, check yesterday
                d.setDate(d.getDate() - 1);
            } else {
                break;
            }
        }
        
        // 1. Render Card
        const card = document.createElement('div');
        card.className = 'habit-box';
        card.style.borderColor = isCompletedToday ? `${habit.color}50` : 'var(--outline-variant)';
        if (isCompletedToday) {
            card.style.boxShadow = `0 0 15px -3px ${habit.color}20`;
        }
        
        const timeHtml = habit.time 
            ? `<div class="flex items-center gap-1 text-outline font-code text-10 mt-1">
                 <span class="material-symbols-outlined" style="font-size: 12px;">schedule</span>
                 <span>${habit.time}</span>
               </div>` 
            : '';
            
        card.innerHTML = `
            <div class="flex items-start justify-between">
                <div class="flex-1 min-w-0 pr-2">
                    <span class="font-bold text-on-surface text-14 truncate block leading-tight ${isCompletedToday ? 'line-through text-outline' : ''}">${habit.name}</span>
                    ${timeHtml}
                </div>
                <div class="h-[22px] w-[22px] shrink-0 rounded flex items-center justify-center transition-all habit-checkbox-container" style="border: 1.5px solid ${habit.color}; ${isCompletedToday ? `background-color: ${habit.color};` : ''}">
                    ${isCompletedToday ? `<span class="material-symbols-outlined text-background text-16 font-bold habit-checkmark ${isCompletedToday ? 'check-pop-animate' : ''}">check</span>` : ''}
                </div>
            </div>
            
            <div class="flex items-center justify-between mt-auto">
                <div class="font-code text-10 border border-outline-variant rounded-full px-2 py-0.5 flex items-center gap-1" style="background-color: var(--surface-container);">
                    🔥 <span class="${streak > 0 ? 'text-on-surface font-bold' : 'text-outline'}">${streak}d</span>
                </div>
                <div class="flex items-center text-outline hover:text-error transition-colors cursor-pointer delete-habit-btn" style="padding: 4px;" title="Remove Habit">
                    <span class="material-symbols-outlined text-16">delete</span>
                </div>
            </div>
        `;
        
        card.onclick = (e) => {
            if (e.target.closest('.delete-habit-btn')) {
                deleteHabit(habit.id);
                return;
            }
            
            card.classList.add('card-pulse-animate');
            const checkContainer = card.querySelector('.habit-checkbox-container');
            if (checkContainer) {
                if (!isCompletedToday) {
                    checkContainer.style.backgroundColor = habit.color;
                    checkContainer.innerHTML = `<span class="material-symbols-outlined text-background text-16 font-bold habit-checkmark check-pop-animate">check</span>`;
                } else {
                    checkContainer.style.backgroundColor = 'transparent';
                    checkContainer.innerHTML = '';
                }
            }
            
            setTimeout(() => {
                toggleHabit(habit.id, todayStr);
            }, 300);
        };
        
        cardsContainer.appendChild(card);
        
        // 2. Render Matrix Row
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between py-2 border-b border-outline-variant';
        
        let squaresHtml = '';
        last7Days.forEach(dateStr => {
            const completed = habit.logs.includes(dateStr);
            squaresHtml += `<div class="w-4 h-4 rounded-sm" style="background-color: ${completed ? habit.color : 'var(--surface-container-highest)'};"></div>`;
        });
        
        row.innerHTML = `
            <div class="font-bold text-on-surface text-12 w-48 truncate">${habit.name}</div>
            <div class="flex items-center gap-2">${squaresHtml}</div>
            <div class="font-code text-11 border border-outline-variant rounded-full px-3 py-1 flex items-center gap-2">
                🔥 <span class="${streak > 0 ? 'text-on-surface' : 'text-outline'}">${streak} Day Streak</span>
            </div>
        `;
        matrixContainer.appendChild(row);
    });
}

// --- Settings View Controller ---
let settingsPassphrase = '';

function initializeClockFormatToggle() {
    const toggle12h = document.getElementById('toggle-clock-12h');
    const toggle24h = document.getElementById('toggle-clock-24h');
    const toggleContainer = document.getElementById('clock-format-toggle-container');
    
    if (toggle12h && toggle24h && toggleContainer) {
        const radio12h = toggle12h.querySelector('input');
        const radio24h = toggle24h.querySelector('input');
        
        const currentFormat = localStorage.getItem('ff_clock_format') || '12h';
        if (currentFormat === '12h') {
            toggleContainer.classList.remove('right-active');
            toggle12h.classList.add('active');
            toggle24h.classList.remove('active');
            if (radio12h) radio12h.checked = true;
        } else {
            toggleContainer.classList.add('right-active');
            toggle24h.classList.add('active');
            toggle12h.classList.remove('active');
            if (radio24h) radio24h.checked = true;
        }
        
        toggle12h.addEventListener('click', () => {
            if (localStorage.getItem('ff_clock_format') === '12h') return;
            localStorage.setItem('ff_clock_format', '12h');
            toggleContainer.classList.remove('right-active');
            toggle12h.classList.add('active');
            toggle24h.classList.remove('active');
            if (radio12h) radio12h.checked = true;
            updateClock();
            renderAllViews();
        });
        
        toggle24h.addEventListener('click', () => {
            if (localStorage.getItem('ff_clock_format') === '24h') return;
            localStorage.setItem('ff_clock_format', '24h');
            toggleContainer.classList.add('right-active');
            toggle24h.classList.add('active');
            toggle12h.classList.remove('active');
            if (radio24h) radio24h.checked = true;
            updateClock();
            renderAllViews();
        });
    }
}

async function fetchProfile() {
    try {
        const res = await fetch('/api/auth/profile');
        if (!res.ok) return;
        const data = await res.json();
        const userEl = document.getElementById('settings-username');
        const passEl = document.getElementById('settings-password-display');
        if (userEl) userEl.innerText = data.username;
        if (passEl) {
            passEl.value = data.password;
            settingsPassphrase = data.password;
        }
        initializeClockFormatToggle();
    } catch(e) {
        console.error('Failed to load profile details:', e);
    }
}

// Toggle password display reveal/hide
const btnTogglePw = document.getElementById('btn-toggle-settings-pw');
if (btnTogglePw) {
    btnTogglePw.addEventListener('click', () => {
        const passEl = document.getElementById('settings-password-display');
        const iconEl = btnTogglePw.querySelector('.material-symbols-outlined');
        if (passEl && iconEl) {
            if (passEl.type === 'password') {
                passEl.type = 'text';
                iconEl.innerText = 'visibility_off';
            } else {
                passEl.type = 'password';
                iconEl.innerText = 'visibility';
            }
        }
    });
}

// Update Passphrase Form
const formChangePw = document.getElementById('form-change-password');
if (formChangePw) {
    formChangePw.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPw = document.getElementById('new-passphrase').value;
        const confirmPw = document.getElementById('confirm-passphrase').value;
        const msgEl = document.getElementById('change-pw-message');
        
        if (!msgEl) return;
        msgEl.classList.remove('hidden', 'text-error', 'text-primary-accent');
        
        if (newPw !== confirmPw) {
            msgEl.innerText = 'Passphrases do not match.';
            msgEl.classList.add('text-error');
            msgEl.classList.remove('hidden');
            return;
        }
        
        try {
            const res = await fetch('/api/auth/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ newPassword: newPw })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to update passphrase');
            
            msgEl.innerText = 'Passphrase updated successfully.';
            msgEl.classList.add('text-primary-accent');
            msgEl.classList.remove('hidden');
            document.getElementById('new-passphrase').value = '';
            document.getElementById('confirm-passphrase').value = '';
            
            // Reload profile data
            fetchProfile();
        } catch(err) {
            msgEl.innerText = err.message;
            msgEl.classList.add('text-error');
            msgEl.classList.remove('hidden');
        }
    });
}

// Global click listener to close dropdowns when clicking outside
document.addEventListener('click', () => {
    document.querySelectorAll('.day-status-menu').forEach(menu => menu.classList.add('hidden'));
});

function parseTimeParts(timeStr) {
    if (!timeStr) return { hour: '', minute: '', ampm: '' };
    const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (match) {
        return {
            hour: match[1].padStart(2, '0'),
            minute: match[2],
            ampm: match[3] ? match[3].toUpperCase() : ''
        };
    }
    return { hour: '', minute: '', ampm: '' };
}

// --- Pop-up Modal Controllers ---
function openTaskModal(dateStr, taskId = null) {
    const modal = document.getElementById('task-modal');
    const form = document.getElementById('form-task-modal');
    const title = document.getElementById('task-modal-title');
    
    const idInput = document.getElementById('task-modal-id');
    const dateInput = document.getElementById('task-modal-date');
    const nameInput = document.getElementById('task-modal-name');
    const colorSelect = document.getElementById('task-modal-color');
    const descInput = document.getElementById('task-modal-desc');
    
    const startHourSelect = document.getElementById('task-modal-start-hour');
    const startMinSelect = document.getElementById('task-modal-start-minute');
    const startAmpmSelect = document.getElementById('task-modal-start-ampm');
    const endHourSelect = document.getElementById('task-modal-end-hour');
    const endMinSelect = document.getElementById('task-modal-end-minute');
    const endAmpmSelect = document.getElementById('task-modal-end-ampm');
    
    const isRoutineInput = document.getElementById('task-modal-is-routine');
    const routineOptions = document.getElementById('task-modal-routine-options');
    const routineStartDateInput = document.getElementById('task-modal-routine-start-date');
    const routineEndDateInput = document.getElementById('task-modal-routine-end-date');
    const routineStartTimeInput = document.getElementById('task-modal-routine-start-time');
    const routineEndTimeInput = document.getElementById('task-modal-routine-end-time');
    const routineFrequencySelect = document.getElementById('task-modal-routine-frequency');
    
    if (!modal || !form || !idInput || !dateInput || !nameInput || !colorSelect || !descInput) return;
    
    form.reset();
    idInput.value = '';
    dateInput.value = dateStr;
    
    // Reset Start/End time selects
    if (startHourSelect) startHourSelect.value = '';
    if (startMinSelect) startMinSelect.value = '';
    if (startAmpmSelect) startAmpmSelect.value = 'AM';
    if (endHourSelect) endHourSelect.value = '';
    if (endMinSelect) endMinSelect.value = '';
    if (endAmpmSelect) endAmpmSelect.value = '';
    
    // Reset routine fields
    if (isRoutineInput) isRoutineInput.checked = false;
    if (routineOptions) routineOptions.classList.add('hidden');
    if (routineStartDateInput) routineStartDateInput.value = dateStr || formatDate(new Date());
    if (routineEndDateInput) routineEndDateInput.value = dateStr || formatDate(new Date());
    if (routineStartTimeInput) routineStartTimeInput.value = '';
    if (routineEndTimeInput) routineEndTimeInput.value = '';
    if (routineFrequencySelect) routineFrequencySelect.value = 'everyday';
    
    if (taskId) {
        title.innerText = 'Edit Task';
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            idInput.value = task.id;
            nameInput.value = task.name;
            colorSelect.value = task.color || '';
            descInput.value = task.description || '';
            
            // Populate Start and End Time dropdowns
            if (task.time) {
                let startTimeStr = '';
                let endTimeStr = '';
                if (task.time.includes(' - ')) {
                    const parts = task.time.split(' - ');
                    startTimeStr = parts[0].trim();
                    endTimeStr = parts[1].trim();
                } else {
                    startTimeStr = task.time.trim();
                }
                
                const startParts = parseTimeParts(startTimeStr);
                if (startHourSelect) startHourSelect.value = startParts.hour;
                if (startMinSelect) startMinSelect.value = startParts.minute;
                if (startAmpmSelect) startAmpmSelect.value = startParts.ampm || 'AM';
                
                if (endTimeStr) {
                    const endParts = parseTimeParts(endTimeStr);
                    if (endHourSelect) endHourSelect.value = endParts.hour;
                    if (endMinSelect) endMinSelect.value = endParts.minute;
                    if (endAmpmSelect) endAmpmSelect.value = endParts.ampm || '';
                }
            }
            
            // Populate routine values
            if (task.isRoutine) {
                if (isRoutineInput) isRoutineInput.checked = true;
                if (routineOptions) routineOptions.classList.remove('hidden');
                if (routineStartDateInput) routineStartDateInput.value = task.routineStartDate || '';
                if (routineEndDateInput) routineEndDateInput.value = task.routineEndDate || '';
                if (routineStartTimeInput) routineStartTimeInput.value = task.routineStartTime || '';
                if (routineEndTimeInput) routineEndTimeInput.value = task.routineEndTime || '';
                if (routineFrequencySelect) routineFrequencySelect.value = task.routineFrequency || 'everyday';
            }
        }
    } else {
        title.innerText = 'Create New Task';
    }
    
    modal.classList.remove('hidden');
}

function closeTaskModal() {
    const modal = document.getElementById('task-modal');
    if (modal) modal.classList.add('hidden');
}

document.getElementById('btn-close-task-modal')?.addEventListener('click', closeTaskModal);
document.getElementById('btn-cancel-task-modal')?.addEventListener('click', closeTaskModal);

document.getElementById('task-modal-is-routine')?.addEventListener('change', (e) => {
    const routineOptions = document.getElementById('task-modal-routine-options');
    if (routineOptions) {
        if (e.target.checked) {
            routineOptions.classList.remove('hidden');
        } else {
            routineOptions.classList.add('hidden');
        }
    }
});

document.getElementById('form-task-modal')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('task-modal-id').value;
    const date = document.getElementById('task-modal-date').value;
    const name = document.getElementById('task-modal-name').value.trim();
    const color = document.getElementById('task-modal-color').value;
    const desc = document.getElementById('task-modal-desc').value.trim();
    
    // Construct task.time from dropdown inputs
    const startHour = document.getElementById('task-modal-start-hour')?.value || '';
    const startMin = document.getElementById('task-modal-start-minute')?.value || '';
    const startAmpm = document.getElementById('task-modal-start-ampm')?.value || 'AM';
    const endHour = document.getElementById('task-modal-end-hour')?.value || '';
    const endMin = document.getElementById('task-modal-end-minute')?.value || '';
    const endAmpm = document.getElementById('task-modal-end-ampm')?.value || '';
    
    let time = '';
    if (startHour && startMin) {
        time = `${startHour}:${startMin} ${startAmpm}`;
        if (endHour && endMin) {
            const finalEndAmpm = endAmpm || startAmpm;
            time += ` - ${endHour}:${endMin} ${finalEndAmpm}`;
        }
    }
    
    const isRoutine = document.getElementById('task-modal-is-routine')?.checked || false;
    const routineStartDate = document.getElementById('task-modal-routine-start-date')?.value || null;
    const routineEndDate = document.getElementById('task-modal-routine-end-date')?.value || null;
    const routineStartTime = document.getElementById('task-modal-routine-start-time')?.value.trim() || null;
    const routineEndTime = document.getElementById('task-modal-routine-end-time')?.value.trim() || null;
    const routineFrequency = document.getElementById('task-modal-routine-frequency')?.value || null;
    
    if (!name) return;
    
    const payload = {
        name, date, time, description: desc, color,
        isRoutine, routineStartDate, routineEndDate, routineStartTime, routineEndTime, routineFrequency
    };
    
    if (id) {
        const res = await fetch(`/api/tasks/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            const updatedTask = await res.json();
            const idx = tasks.findIndex(t => t.id === updatedTask.id);
            if (idx !== -1) tasks[idx] = updatedTask;
        }
    } else {
        const res = await fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            const newTask = await res.json();
            tasks.unshift(newTask);
        }
    }
    
    closeTaskModal();
    renderAllViews();
});

// --- Habit Modal Controllers ---
function openHabitModal() {
    const modal = document.getElementById('habit-modal');
    const form = document.getElementById('form-habit-modal');
    if (modal && form) {
        form.reset();
        modal.classList.remove('hidden');
    }
}

function closeHabitModal() {
    const modal = document.getElementById('habit-modal');
    if (modal) modal.classList.add('hidden');
}

document.getElementById('btn-close-habit-modal')?.addEventListener('click', closeHabitModal);
document.getElementById('btn-cancel-habit-modal')?.addEventListener('click', closeHabitModal);

document.getElementById('form-habit-modal')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('habit-modal-name').value.trim();
    const time = document.getElementById('habit-modal-time').value.trim() || null;
    const colorRadio = document.querySelector('input[name="habit-modal-color"]:checked');
    const color = colorRadio ? colorRadio.value : '#00DBE9';
    
    if (!name) return;
    
    const res = await fetch('/api/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, time })
    });
    
    if (res.ok) {
        closeHabitModal();
        fetchHabits();
    }
});

// --- Day Tasks Detail Modal Controllers ---
let selectedDayTasksDate = '';

function openDayTasksModal(dateStr) {
    selectedDayTasksDate = dateStr;
    const modal = document.getElementById('day-tasks-modal');
    if (!modal) return;
    
    // Set titles
    const parsedDate = new Date(dateStr);
    const dayName = parsedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    document.getElementById('day-tasks-modal-title').innerText = `Tasks for ${dayName}`;
    document.getElementById('day-tasks-modal-subtitle').innerText = `Date: ${dateStr}`;
    
    renderDayTasksModalList(dateStr);
    modal.classList.remove('hidden');
}

function closeDayTasksModal() {
    const modal = document.getElementById('day-tasks-modal');
    if (modal) modal.classList.add('hidden');
}

function renderDayTasksModalList(dateStr) {
    const listContainer = document.getElementById('day-tasks-modal-list');
    if (!listContainer) return;
    
    listContainer.innerHTML = '';
    const dayTasks = tasks.filter(t => t.date === dateStr);
    
    if (dayTasks.length === 0) {
        listContainer.innerHTML = `<li class="text-outline text-13 text-center py-6 font-code">No tasks scheduled for this day.</li>`;
        return;
    }
    
    dayTasks.forEach(task => {
        const li = document.createElement('li');
        li.className = `flex items-center gap-3 p-3 bg-surface-container border border-outline-variant rounded ${task.completed ? 'opacity-50' : ''}`;
        
        let taskStyle = '';
        if (task.color) {
            taskStyle = `border-left: 3px solid ${task.color}; padding-left: 8px;`;
        }
        li.style.cssText = taskStyle;
        
        li.innerHTML = `
            <div class="h-[18px] w-[18px] shrink-0 border cursor-pointer flex items-center justify-center transition-colors rounded-sm ${task.completed ? 'bg-secondary border-secondary' : 'border-outline hover:border-primary'}" onclick="event.stopPropagation(); toggleTaskFromDayModal(${task.id}, ${task.completed}, '${dateStr}')" style="width:18px;height:18px;">
                ${task.completed ? '<span class="material-symbols-outlined text-on-surface" style="font-size:12px; pointer-events:none;">check</span>' : ''}
            </div>
            <span class="font-code text-13 flex-1 ${task.completed ? 'line-through text-outline' : 'text-primary'} cursor-pointer" onclick="event.stopPropagation(); editTaskFromDayModal(${task.id}, '${dateStr}')">${task.name}</span>
            <button class="text-outline hover:text-error transition-colors" onclick="event.stopPropagation(); deleteTaskFromDayModal(${task.id}, '${dateStr}')" style="background:none; border:none; cursor:pointer; display:flex; align-items:center;">
                <span class="material-symbols-outlined text-14">delete</span>
            </button>
        `;
        listContainer.appendChild(li);
    });
}

window.toggleTaskFromDayModal = async function(id, currentStatus, dateStr) {
    const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !currentStatus })
    });
    if (!res.ok) return;
    const t = tasks.find(x => x.id === id);
    if (t) t.completed = !currentStatus;
    
    renderDayTasksModalList(dateStr);
    renderAllViews();
}

window.deleteTaskFromDayModal = async function(id, dateStr) {
    if (!confirm('Delete this task?')) return;
    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    if (!res.ok) return;
    tasks = tasks.filter(x => x.id !== id);
    
    renderDayTasksModalList(dateStr);
    renderAllViews();
}

window.editTaskFromDayModal = function(id, dateStr) {
    closeDayTasksModal();
    openTaskModal(dateStr, id);
}

document.getElementById('btn-close-day-tasks-modal')?.addEventListener('click', closeDayTasksModal);
document.getElementById('btn-close-day-tasks-footer')?.addEventListener('click', closeDayTasksModal);

document.getElementById('btn-add-task-day-modal')?.addEventListener('click', () => {
    if (!selectedDayTasksDate) return;
    closeDayTasksModal();
    openTaskModal(selectedDayTasksDate);
});

function populateMinuteSelects() {
    const startMinSelect = document.getElementById('task-modal-start-minute');
    const endMinSelect = document.getElementById('task-modal-end-minute');
    if (startMinSelect && endMinSelect) {
        let optionsHtml = '<option value="">MM</option>';
        for (let i = 0; i < 60; i++) {
            const val = i.toString().padStart(2, '0');
            optionsHtml += `<option value="${val}">${val}</option>`;
        }
        startMinSelect.innerHTML = optionsHtml;
        endMinSelect.innerHTML = optionsHtml;
    }
}

// Init
populateMinuteSelects();
fetchTasks();
fetchWealth();
fetchHabits();
