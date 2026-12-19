document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    // Core Temp
    const valTemp = document.getElementById('val-temp');
    const ctxTemp = document.getElementById('chart-temp').getContext('2d');
    
    // CPU Usage
    const valCpu = document.getElementById('val-cpu');
    const ctxCpu = document.getElementById('chart-cpu').getContext('2d');
    
    // GPU Usage
    const valGpu = document.getElementById('val-gpu');
    const ctxGpu = document.getElementById('chart-gpu').getContext('2d');

    // RAM
    const valRam = document.getElementById('val-ram');
    const subRam = document.getElementById('sub-ram');
    const ctxRam = document.getElementById('chart-ram').getContext('2d');
    
    // ROM
    const valRom = document.getElementById('val-rom');
    const subRom = document.getElementById('sub-rom');
    const progRom = document.getElementById('prog-rom');

    // Network
    const valUp = document.getElementById('val-up');
    const valDown = document.getElementById('val-down');
    const speedTestBtn = document.getElementById('speed-test-btn');

    // Projects
    const servicesList = document.getElementById('services-list');
    const refreshBtn = document.getElementById('refresh-servers-btn');
    
    // Form & Modal
    const projectModal = document.getElementById('project-modal');
    const addNewBtn = document.getElementById('add-new-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const addProjectForm = document.getElementById('add-project-form');
    const editProjectId = document.getElementById('edit-project-id');
    const projectNameInput = document.getElementById('project-name');
    const projectZipInput = document.getElementById('project-zip');
    const projectPathInput = document.getElementById('project-path');
    const projectCmdInput = document.getElementById('project-cmd');
    const formTitle = document.getElementById('form-title');
    const submitBtn = document.getElementById('submit-btn');

    let isEditing = false;
    let serversData = [];

    // --- Helpers ---
    function bytesToGB(bytes) {
        return (bytes / (1024 * 1024 * 1024)).toFixed(2);
    }

    function bytesToMB(bytes) {
        if (!bytes) return "0.00";
        return (bytes / (1024 * 1024)).toFixed(2);
    }

    // --- Chart Initializations ---
    Chart.defaults.color = 'rgba(255,255,255,0.5)';
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { 
            legend: { display: false }, 
            tooltip: { 
                enabled: true,
                mode: 'index',
                intersect: false,
                callbacks: {
                    label: function(context) {
                        return context.parsed.y + (context.chart.canvas.id === 'chart-temp' ? ' °C' : ' %');
                    }
                }
            } 
        },
        interaction: {
            mode: 'nearest',
            axis: 'x',
            intersect: false
        },
        scales: {
            x: { 
                display: false 
            },
            y: { 
                display: true, 
                min: 0, max: 100, 
                ticks: { stepSize: 20, color: 'rgba(255,255,255,0.4)', font: {size: 10} }, 
                grid: { color: 'rgba(255,255,255,0.05)' } 
            }
        },
        elements: { point: { radius: 0, hitRadius: 10, hoverRadius: 4 }, line: { borderWidth: 2, tension: 0.4 } }
    };

    function createGradient(ctx, colorStart) {
        const gradient = ctx.createLinearGradient(0, 0, 0, 80);
        gradient.addColorStop(0, colorStart);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        return gradient;
    }

    const gradTemp = createGradient(ctxTemp, 'rgba(56, 189, 248, 0.4)');
    const gradCpu = createGradient(ctxCpu, 'rgba(192, 132, 252, 0.4)');
    const gradGpu = createGradient(ctxGpu, 'rgba(234, 179, 8, 0.4)');
    const gradRam = createGradient(ctxRam, 'rgba(74, 222, 128, 0.4)');

    const chartTemp = new Chart(ctxTemp, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#38bdf8', backgroundColor: gradTemp, fill: true }] }, options: chartOptions });
    const chartCpu = new Chart(ctxCpu, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#c084fc', backgroundColor: gradCpu, fill: true }] }, options: chartOptions });
    const chartGpu = new Chart(ctxGpu, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#eab308', backgroundColor: gradGpu, fill: true }] }, options: chartOptions });
    const chartRam = new Chart(ctxRam, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#4ade80', backgroundColor: gradRam, fill: true }] }, options: chartOptions });

    function updateChartFull(chart, labels, dataPoints) {
        chart.data.labels = labels;
        chart.data.datasets[0].data = dataPoints;
        chart.update();
    }

    // --- Fetch System Stats ---
    async function fetchStats() {
        try {
            const res = await fetch('/api/stats');
            if (!res.ok) throw new Error('Network response was not ok');
            const data = await res.json();
            
            const current = data.current;
            const history = data.history;

            const labels = history.map(h => h.timestamp);
            
            // Core Temp
            const temp = Math.round(current.cpuTemp.main || 0);
            valTemp.textContent = `${temp} °C`;
            const tempHistory = history.map(h => Math.round(h.cpuTemp.main || 0));
            updateChartFull(chartTemp, labels, tempHistory);

            // CPU Usage
            const cpuLoad = Math.round(current.cpuTemp.load || 0);
            valCpu.textContent = `${cpuLoad} %`;
            const cpuHistory = history.map(h => Math.round(h.cpuTemp.load || 0));
            updateChartFull(chartCpu, labels, cpuHistory);

            // GPU Usage
            const gpuLoad = Math.round(current.gpu?.load || 0);
            valGpu.textContent = `${gpuLoad} %`;
            const gpuHistory = history.map(h => Math.round(h.gpu?.load || 0));
            updateChartFull(chartGpu, labels, gpuHistory);

            // RAM
            const ramTotal = bytesToGB(current.memory.total);
            const ramUsed = bytesToGB(current.memory.used);
            const ramPct = Math.round((current.memory.used / current.memory.total) * 100);
            valRam.textContent = `${ramUsed} GB / ${ramTotal} GB`;
            subRam.textContent = `${ramPct}% Used`;
            const ramHistory = history.map(h => Math.round((h.memory.used / h.memory.total) * 100));
            updateChartFull(chartRam, labels, ramHistory);

            // ROM
            const romTotal = bytesToGB(current.disk.total);
            const romUsed = bytesToGB(current.disk.used);
            const romPct = current.disk.total ? Math.round((current.disk.used / current.disk.total) * 100) : 0;
            valRom.textContent = `${romUsed} GB / ${romTotal} GB`;
            subRom.textContent = `${romPct}% Used`;
            progRom.style.width = `${romPct}%`;

            // Phone Battery
            const valBattery = document.getElementById('val-battery');
            const subBattery = document.getElementById('sub-battery');
            const progBattery = document.getElementById('prog-battery');
            const iconBattery = document.getElementById('icon-battery');

            if (current.battery && valBattery) {
                const bat = current.battery;
                const pct = bat.percent || 0;
                valBattery.textContent = `${pct}%`;

                let statusLabel = bat.isCharging ? '⚡ Charging' : '🔋 Discharging';
                if (bat.statusText === 'FULL') statusLabel = '⚡ Full (Plugged In)';
                else if (bat.plugged && bat.plugged.includes('PLUGGED')) {
                    const plugType = bat.plugged.replace('PLUGGED_', '');
                    statusLabel = `⚡ Charging (${plugType})`;
                }

                subBattery.textContent = statusLabel;
                progBattery.style.width = `${pct}%`;

                if (bat.isCharging) {
                    iconBattery.className = 'fa-solid fa-bolt-lightning neon-text';
                    progBattery.style.background = '#38bdf8';
                } else if (pct <= 20) {
                    iconBattery.className = 'fa-solid fa-battery-quarter';
                    iconBattery.style.color = '#ef4444';
                    progBattery.style.background = '#ef4444';
                } else if (pct <= 50) {
                    iconBattery.className = 'fa-solid fa-battery-half';
                    iconBattery.style.color = '#f59e0b';
                    progBattery.style.background = '#f59e0b';
                } else {
                    iconBattery.className = 'fa-solid fa-battery-full';
                    iconBattery.style.color = '#4ade80';
                    progBattery.style.background = '#4ade80';
                }
            }

        } catch (err) {
            console.error('Failed to fetch stats', err);
        }
    }

    // --- Speed Test ---
    speedTestBtn.addEventListener('click', async () => {
        const originalText = speedTestBtn.innerHTML;
        speedTestBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Testing...';
        speedTestBtn.disabled = true;
        
        try {
            const res = await fetch('/api/speedtest');
            if (res.ok) {
                const data = await res.json();
                if (data.downloadMbps !== undefined) {
                    valDown.textContent = data.downloadMbps.toFixed(1);
                    valUp.textContent = data.uploadMbps.toFixed(1);
                } else {
                    valDown.textContent = (data.download / 125000).toFixed(1);
                    valUp.textContent = (data.upload / 125000).toFixed(1);
                }
            } else {
                valDown.textContent = "Err";
                valUp.textContent = "Err";
            }
        } catch (err) {
            valDown.textContent = "Err";
            valUp.textContent = "Err";
        }
        
        speedTestBtn.innerHTML = originalText;
        speedTestBtn.disabled = false;
    });

    // --- Fetch & Render Projects ---
    async function fetchServers() {
        try {
            const res = await fetch('/api/servers');
            serversData = await res.json();
            renderServers();
        } catch (err) {
            console.error('Failed to fetch servers', err);
            servicesList.innerHTML = `<div class="loading-state">Failed to load projects. Ensure backend is running.</div>`;
        }
    }

    function renderServers() {
        servicesList.innerHTML = '';
        if (serversData.length === 0) {
            servicesList.innerHTML = `<div class="loading-state">No projects found. Add one below!</div>`;
            return;
        }

        serversData.forEach(server => {
            const div = document.createElement('div');
            div.className = 'service-item glass-card';
            
            const isRunning = server.isRunning;
            const argsStr = Array.isArray(server.args) ? server.args.join(' ') : (server.args || '');
            const fullCmd = `${server.command || 'node'} ${argsStr}`.trim();
            
            div.innerHTML = `
                <div class="service-details">
                    <h4>
                        <div class="status-dot ${isRunning ? 'running' : ''}" title="${isRunning ? 'Running' : 'Stopped'}"></div>
                        ${server.name}
                    </h4>
                    <div class="path-text"><i class="fa-solid fa-folder-open"></i> ${server.path}</div>
                    <div class="cmd-text"><i class="fa-solid fa-terminal"></i> ${fullCmd}</div>
                </div>
                <div class="service-actions">
                    ${isRunning 
                        ? `<button class="glass-btn icon-btn btn-stop" onclick="stopServer('${server.id}')" title="Stop"><i class="fa-solid fa-stop"></i></button>`
                        : `<button class="glass-btn icon-btn btn-start" onclick="startServer('${server.id}')" title="Start"><i class="fa-solid fa-play"></i></button>
                           <button class="glass-btn icon-btn btn-edit" onclick="editServer('${server.id}')" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
                           <button class="glass-btn icon-btn btn-delete" onclick="deleteServer('${server.id}')" title="Delete"><i class="fa-solid fa-trash"></i></button>`
                    }
                </div>
            `;
            servicesList.appendChild(div);
        });
    }

    window.startServer = async (id) => {
        try {
            await fetch(`/api/servers/${id}/start`, { method: 'POST' });
            setTimeout(fetchServers, 500); // give it a moment to start
        } catch (e) { console.error(e); }
    };

    window.stopServer = async (id) => {
        try {
            await fetch(`/api/servers/${id}/stop`, { method: 'POST' });
            setTimeout(fetchServers, 500);
        } catch (e) { console.error(e); }
    };

    window.deleteServer = async (id) => {
        if (!confirm('Are you sure you want to delete this project?')) return;
        try {
            await fetch(`/api/servers/${id}`, { method: 'DELETE' });
            fetchServers();
        } catch (e) { console.error(e); }
    };

    window.editServer = (id) => {
        const server = serversData.find(s => s.id === id);
        if (!server) return;

        isEditing = true;
        editProjectId.value = server.id;
        projectNameInput.value = server.name;
        projectPathInput.value = server.path;
        projectCmdInput.value = `${server.command} ${server.args.join(' ')}`;
        
        formTitle.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Edit Project`;
        submitBtn.innerHTML = `<i class="fa-solid fa-check"></i> Save Changes`;
        
        projectModal.classList.add('show');
    };

    function resetForm() {
        isEditing = false;
        editProjectId.value = '';
        addProjectForm.reset();
        formTitle.innerHTML = `<i class="fa-solid fa-folder-plus"></i> Add New Path`;
        submitBtn.innerHTML = `<i class="fa-solid fa-check"></i> Save Project`;
        projectModal.classList.remove('show');
    }

    closeModalBtn.addEventListener('click', resetForm);
    addNewBtn.addEventListener('click', () => {
        resetForm();
        projectModal.classList.add('show');
    });

    addProjectForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        try {
            let res;
            if (!isEditing && projectZipInput.files.length > 0) {
                // Upload project via ZIP
                const formData = new FormData();
                formData.append('name', projectNameInput.value);
                formData.append('commandStr', projectCmdInput.value);
                formData.append('projectZip', projectZipInput.files[0]);

                submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Uploading...`;
                submitBtn.disabled = true;

                res = await fetch('/api/upload-project', {
                    method: 'POST',
                    body: formData
                });
            } else {
                if (!projectPathInput.value) {
                    alert("Please provide an Absolute Path or upload a ZIP file.");
                    return;
                }
                
                const payload = {
                    name: projectNameInput.value,
                    path: projectPathInput.value,
                    commandStr: projectCmdInput.value
                };

                const url = isEditing ? `/api/servers/${editProjectId.value}` : '/api/servers';
                const method = isEditing ? 'PUT' : 'POST';

                res = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            }

            submitBtn.disabled = false;
            submitBtn.innerHTML = isEditing ? `<i class="fa-solid fa-check"></i> Save Changes` : `<i class="fa-solid fa-check"></i> Save Project`;

            if (res.ok) {
                resetForm();
                fetchServers();
            } else {
                const errData = await res.json();
                alert(errData.error || 'Failed to save project');
            }
        } catch (error) {
            console.error(error);
            alert('Network error while saving project');
            submitBtn.disabled = false;
            submitBtn.innerHTML = isEditing ? `<i class="fa-solid fa-check"></i> Save Changes` : `<i class="fa-solid fa-check"></i> Save Project`;
        }
    });

    refreshBtn.addEventListener('click', fetchServers);

    // Initial fetch
    fetchStats();
    fetchServers();

    // Poll stats every 2 seconds
    setInterval(fetchStats, 2000);
    // Poll servers every 5 seconds (to catch exit codes automatically)
    setInterval(fetchServers, 5000);
});
