/**
 * ==========================================================================
 * IOM ACCESS CONTROL & VISITOR MANAGEMENT SYSTEM - OFFLINE ENGINE
 * ==========================================================================
 */

const AppState = {
    session: { isAuthenticated: false, user: null },
    employees: [],
    logs: [],
    activeSection: 'sec-registration',
    activeTab: 'tab-car-register',
    currentSorting: { column: 'entryTime', order: 'desc' },
    quickFilterMode: null // Options: null, 'INSIDE_PEOPLE', 'INSIDE_VEHICLES'
};

const DEFAULT_EMPLOYEES = [
    { id: "ALS030244", name: "Goerges Alexandre", sex: "Male", position: "Driver", unit: "CCCM" },
    { id: "ALS458965", name: "Junior Pataud", sex: "Male", position: "IT Support Officer", unit: "DRU" },
    { id: "ALS25859", name: "Tanes Joseph", sex: "Male", position: "Protection Assistant", unit: "Protection" },
    { id: "ALS8955257", name: "Ezra Alexis", sex: "Female", position: "WASH Specialist", unit: "WASH" }
];

function initOfflineDatabase() {
    if (!localStorage.getItem('iom_db_employees')) {
        localStorage.setItem('iom_db_employees', JSON.stringify(DEFAULT_EMPLOYEES));
    }
    if (!localStorage.getItem('iom_db_logs')) {
        localStorage.setItem('iom_db_logs', JSON.stringify([]));
    }
    AppState.employees = JSON.parse(localStorage.getItem('iom_db_employees'));
    AppState.logs = JSON.parse(localStorage.getItem('iom_db_logs'));
    
    const cachedSession = localStorage.getItem('iom_db_session');
    if (cachedSession) {
        AppState.session = JSON.parse(cachedSession);
        if (AppState.session.isAuthenticated) bypassToApplicationWorkspace();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initOfflineDatabase();
    runClockEngine();
    bindUserInterfaceEvents();
    evaluateGlobalExitConstraints();
    refreshDashboardMetrics();
    renderLogsRegistryTable();
});

function runClockEngine() {
    const timerDisplay = document.getElementById('live-clock');
    setInterval(() => {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const formattedStamp = `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        if(timerDisplay) timerDisplay.innerHTML = `<i class="fa-regular fa-clock"></i> ${formattedStamp}`;
    }, 1000);
}

function bindUserInterfaceEvents() {
    document.getElementById('login-form').addEventListener('submit', execLoginValidation);
    document.getElementById('btn-logout').addEventListener('click', execLogoutSequence);

    // Sidebar navigation
    document.querySelectorAll('.sidebar-menu .menu-item').forEach(menuNode => {
        menuNode.addEventListener('click', (e) => {
            const targetID = e.currentTarget.getAttribute('data-target');
            document.querySelectorAll('.sidebar-menu .menu-item').forEach(m => m.classList.remove('active'));
            e.currentTarget.classList.add('active');
            document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
            document.getElementById(targetID).classList.add('active');
            AppState.activeSection = targetID;
            if(targetID === 'sec-dashboard') refreshDashboardMetrics();
            if(targetID === 'sec-logs') renderLogsRegistryTable();
        });
    });

    // Registration Tabs
    document.querySelectorAll('.tab-btn').forEach(tabNode => {
        tabNode.addEventListener('click', (e) => {
            const tabTarget = e.currentTarget.getAttribute('data-tab');
            document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
            e.currentTarget.classList.add('active');
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
            document.getElementById(tabTarget).classList.add('active');
            AppState.activeTab = tabTarget;
        });
    });

    // AGENT #1: Save vehicle only
    document.getElementById('btn-submit-just-vehicle').addEventListener('click', saveAgentOneVehicleOnly);

    // License Plate Scanner Simulator
    document.getElementById('btn-simulate-scan').addEventListener('click', () => {
        const dummyPlates = ["IOM-8541", "UN-3622", "IOM-0294", "MOTO-7411", "IOM-5526"];
        document.getElementById('car-reg-plate').value = dummyPlates[Math.floor(Math.random() * dummyPlates.length)];
        triggerNotificationToast("Plate scanned!", "success");
    });

    // AGENT #2: Selection grid tiles links
    document.querySelectorAll('.grid-cards-selection .selection-card').forEach(tile => {
        tile.addEventListener('click', (e) => {
            const mode = e.currentTarget.getAttribute('data-mode');
            buildAgentTwoDynamicFormWorkspace(mode);
        });
    });

    document.getElementById('btn-back-to-hub').addEventListener('click', () => {
        document.getElementById('register-all-dynamic-zone').classList.add('visual-hidden');
        document.getElementById('register-all-hub').classList.remove('visual-hidden');
    });

    // MONITORING & INTERCEPTION OF SELECT UNIT "OTHER"
    const visitorUnitSelect = document.getElementById('visitor-unit');
    const otherUnitWrapper = document.getElementById('visitor-other-unit-wrapper');
    visitorUnitSelect.addEventListener('change', () => {
        if (visitorUnitSelect.value === 'Other') {
            otherUnitWrapper.classList.remove('visual-hidden');
            document.getElementById('visitor-unit-other-text').setAttribute('required', 'true');
        } else {
            otherUnitWrapper.classList.add('visual-hidden');
            document.getElementById('visitor-unit-other-text').removeAttribute('required');
        }
    });

    // QUICK ACTION FILTERS
    const btnPeople = document.getElementById('btn-filter-inside-people');
    const btnVehicles = document.getElementById('btn-filter-inside-vehicles');
    const btnClear = document.getElementById('btn-clear-quick-filters');

    btnPeople.addEventListener('click', () => {
        btnVehicles.classList.remove('active');
        btnPeople.classList.add('active');
        btnClear.classList.remove('visual-hidden');
        AppState.quickFilterMode = 'INSIDE_PEOPLE';
        renderLogsRegistryTable();
    });

    btnVehicles.addEventListener('click', () => {
        btnPeople.classList.remove('active');
        btnVehicles.classList.add('active');
        btnClear.classList.remove('visual-hidden');
        AppState.quickFilterMode = 'INSIDE_VEHICLES';
        renderLogsRegistryTable();
    });

    btnClear.addEventListener('click', () => {
        btnPeople.classList.remove('active');
        btnVehicles.classList.remove('active');
        btnClear.classList.add('visual-hidden');
        AppState.quickFilterMode = null;
        renderLogsRegistryTable();
    });

    document.getElementById('btn-global-exit').addEventListener('click', pipelineGlobalExitExecution);
    document.getElementById('log-search').addEventListener('input', renderLogsRegistryTable);
    document.getElementById('filter-unit').addEventListener('change', renderLogsRegistryTable);
    document.getElementById('filter-access').addEventListener('change', renderLogsRegistryTable);
    document.getElementById('filter-status').addEventListener('change', renderLogsRegistryTable);

    document.getElementById('export-excel').addEventListener('click', () => fireReportDownloadPipeline('excel'));
    document.getElementById('export-csv').addEventListener('click', () => fireReportDownloadPipeline('csv'));
    document.getElementById('export-pdf').addEventListener('click', () => fireReportDownloadPipeline('pdf'));
    document.getElementById('btn-close-visitor-modal').addEventListener('click', () => toggleModalDisplay('visitor-modal', false));
    document.getElementById('btn-cancel-visitor').addEventListener('click', () => toggleModalDisplay('visitor-modal', false));
    document.getElementById('visitor-form').addEventListener('submit', processVisitorFormCommit);
}

/**
 * MODIFIED LOGIN CREDS MANAGER (Admin1 / Admin1)
 */
function execLoginValidation(e) {
    e.preventDefault();
    const user = document.getElementById('username').value.trim();
    const pass = document.getElementById('password').value;
    
    // Updated conditions according to requested requirements
    if (user === "Admin1" && pass === "Admin1") {
        AppState.session.isAuthenticated = true;
        AppState.session.user = "Admin1";
        localStorage.setItem('iom_db_session', JSON.stringify(AppState.session));
        bypassToApplicationWorkspace();
        triggerNotificationToast("Logged in successfully.", "success");
    } else {
        document.getElementById('login-error').classList.remove('visual-hidden');
    }
}

function bypassToApplicationWorkspace() {
    document.getElementById('login-page').classList.add('visual-hidden');
    document.getElementById('app-page').classList.remove('visual-hidden');
}

function execLogoutSequence() {
    AppState.session.isAuthenticated = false;
    localStorage.removeItem('iom_db_session');
    document.getElementById('login-form').reset();
    document.getElementById('app-page').classList.add('visual-hidden');
    document.getElementById('login-page').classList.remove('visual-hidden');
}

function toggleModalDisplay(id, visible) {
    const node = document.getElementById(id);
    if(visible) node.classList.remove('visual-hidden');
    else node.classList.add('visual-hidden');
}

function triggerNotificationToast(msg, type = "success") {
    const container = document.getElementById('toast-container');
    const box = document.createElement('div');
    box.className = `toast ${type}`;
    box.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>${msg}</span>`;
    container.appendChild(box);
    setTimeout(() => { box.remove(); }, 3500);
}

function showSystemConfirmDialog(htmlText, confirmCallback) {
    const overlay = document.getElementById('dialog-modal');
    document.getElementById('dialog-message-zone').innerHTML = htmlText;
    const actionsArea = document.getElementById('dialog-actions-zone');
    actionsArea.innerHTML = '';
    if (confirmCallback) {
        const cBtn = document.createElement('button'); cBtn.className = "btn btn-secondary"; cBtn.innerText = "Cancel"; cBtn.onclick = () => overlay.classList.add('visual-hidden');
        const okBtn = document.createElement('button'); okBtn.className = "btn btn-primary"; okBtn.innerText = "Confirm"; okBtn.onclick = () => { confirmCallback(); overlay.classList.add('visual-hidden'); };
        actionsArea.appendChild(cBtn); actionsArea.appendChild(okBtn);
    } else {
        const okBtn = document.createElement('button'); okBtn.className = "btn btn-primary"; okBtn.innerText = "OK"; okBtn.onclick = () => overlay.classList.add('visual-hidden');
        actionsArea.appendChild(okBtn);
    }
    overlay.classList.remove('visual-hidden');
}

/**
 * LOOKUP ENGINE WITH SEX ATTRIBUTE SUPPORT
 */
let runtimeVisitorInterceptionCallback = null;

function setupAutomatedLookupEngine(inputNode, dropdownNode, selectionCallback) {
    inputNode.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        dropdownNode.innerHTML = '';
        if(query.length < 1) { dropdownNode.classList.add('visual-hidden'); return; }

        const filtered = AppState.employees.filter(emp => 
            emp.id.toLowerCase().includes(query) || emp.name.toLowerCase().includes(query)
        );

        if (filtered.length === 0) {
            const rowAction = document.createElement('div');
            rowAction.className = "autocomplete-item justify-center";
            rowAction.innerHTML = `<button type="button" class="btn btn-danger btn-block"><i class="fa-solid fa-user-plus"></i> Nouveau</button>`;
            rowAction.onclick = () => {
                dropdownNode.classList.add('visual-hidden');
                runtimeVisitorInterceptionCallback = (newVisitorProfile) => { selectionCallback(newVisitorProfile); };
                document.getElementById('visitor-form').reset();
                document.getElementById('visitor-other-unit-wrapper').classList.add('visual-hidden');
                toggleModalDisplay('visitor-modal', true);
            };
            dropdownNode.appendChild(rowAction);
        } else {
            filtered.forEach(emp => {
                const row = document.createElement('div');
                row.className = "autocomplete-item";
                row.innerHTML = `
                    <div>
                        <strong>${emp.name}</strong> 
                        <div class="emp-meta">
                            <span>ID: ${emp.id}</span> • <span>${emp.unit}</span> • <span>[${emp.sex}]</span>
                        </div>
                    </div>
                `;
                row.onclick = () => {
                    inputNode.value = emp.name;
                    dropdownNode.classList.add('visual-hidden');
                    selectionCallback(emp);
                };
                dropdownNode.appendChild(row);
            });
        }
        dropdownNode.classList.remove('visual-hidden');
    });
}

function processVisitorFormCommit(e) {
    e.preventDefault();
    const name = document.getElementById('visitor-name').value.trim();
    const sex = document.getElementById('visitor-sex').value;
    const customId = document.getElementById('visitor-custom-id').value.trim().toUpperCase();
    
    let unit = document.getElementById('visitor-unit').value;
    if (unit === 'Other') {
        unit = document.getElementById('visitor-unit-other-text').value.trim() || "Other";
    }
    
    const visitorRecord = {
        id: customId,
        name: name,
        sex: sex,
        position: "Visitor",
        unit: unit
    };
    toggleModalDisplay('visitor-modal', false);
    if (runtimeVisitorInterceptionCallback) runtimeVisitorInterceptionCallback(visitorRecord);
}

/**
 * AGENT #1 CORE: VEHICLES RECORDING LOGIC
 */
function saveAgentOneVehicleOnly() {
    const type = document.getElementById('car-reg-type').value;
    const plate = document.getElementById('car-reg-plate').value.trim().toUpperCase();
    if(!plate) {
        triggerNotificationToast("Please enter or scan a plate number first.", "danger");
        return;
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');

    const vehicleLog = {
        id: "VEHICLE",
        name: `${type} Entry`,
        sex: "N/A",
        position: "N/A",
        unit: "VEHICLE_ONLY",
        accessType: type,
        vehicleType: type,
        plateNumber: plate,
        entryDate: `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`,
        entryTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
        exitTime: null,
        status: "INSIDE"
    };

    AppState.logs.push(vehicleLog);
    localStorage.setItem('iom_db_logs', JSON.stringify(AppState.logs));
    triggerNotificationToast(`Vehicle Entry logged for Plate: ${plate}`, "success");
    document.getElementById('car-reg-plate').value = '';
}

/**
 * AGENT #2 CORE: DISTINGUISH CHAUFFEUR AND PASSENGERS
 */
function buildAgentTwoDynamicFormWorkspace(mode) {
    document.getElementById('register-all-hub').classList.add('visual-hidden');
    const workspaceZone = document.getElementById('register-all-dynamic-zone');
    const formRoot = document.getElementById('dynamic-zone-form-root');
    const headerTitle = document.getElementById('dynamic-zone-title');

    headerTitle.innerText = `Register People — ${mode.toUpperCase()} MODE`;
    formRoot.innerHTML = '';
    workspaceZone.classList.remove('visual-hidden');

    if (mode === 'Car' || mode === 'Motorcycle') {
        formRoot.innerHTML = `
            <div class="row-form" style="margin-bottom: 20px; max-width: 400px;">
                <div class="input-group">
                    <label for="all-reg-count">Total people in vehicle (Chauffeur + Passagers)</label>
                    <input type="number" id="all-reg-count" min="1" max="25" value="1" required>
                </div>
            </div>
            <div id="dynamic-occupants-fields-root"></div>
            <button type="button" class="btn btn-primary btn-block" id="btn-submit-all-people" style="margin-top: 15px;"><i class="fa-solid fa-save"></i> Save Personnel Entries</button>
        `;

        const countField = document.getElementById('all-reg-count');
        const container = document.getElementById('dynamic-occupants-fields-root');

        const generatePeopleFields = () => {
            const count = parseInt(countField.value) || 1;
            container.innerHTML = '';
            for (let i = 1; i <= count; i++) {
                const isFirst = (i === 1);
                const roleLabel = isFirst ? "Chauffeur" : `Passager #${i - 1}`;
                const cardClass = isFirst ? "passenger-card-unit driver-unit" : "passenger-card-unit";
                const iconType = isFirst ? "fa-id-card" : "fa-user";

                const subCard = document.createElement('div');
                subCard.className = cardClass;
                subCard.innerHTML = `
                    <h5><i class="fa-solid ${iconType}"></i> ${roleLabel}</h5>
                    <div class="input-group search-container">
                        <input type="text" class="occupant-lookup-field" data-index="${i}" placeholder="Search Name, ID or click Nouveau..." autocomplete="off">
                        <div class="autocomplete-dropdown visual-hidden" id="dropdown-occ-${i}"></div>
                    </div>
                    <div class="occupant-details-feedback-zone visual-hidden" id="feedback-occ-${i}"></div>
                `;
                container.appendChild(subCard);

                const sField = subCard.querySelector('.occupant-lookup-field');
                const dField = subCard.querySelector('.autocomplete-dropdown');
                const fField = subCard.querySelector('.occupant-details-feedback-zone');

                setupAutomatedLookupEngine(sField, dField, (selectedProfile) => {
                    sField.value = selectedProfile.name;
                    sField.setAttribute('data-payload', JSON.stringify(selectedProfile));
                    fField.innerHTML = `<div style="font-size:0.8rem; color:var(--color-iom); margin-top:5px;">✓ Selected: <b>${selectedProfile.name}</b> (${selectedProfile.id}) - ${selectedProfile.sex}</div>`;
                    fField.classList.remove('visual-hidden');
                });
            }
        };

        generatePeopleFields();
        countField.addEventListener('change', generatePeopleFields);
        document.getElementById('btn-submit-all-people').onclick = () => saveAgentTwoPeopleOnly(mode);

    } else if (mode === 'Pedestrian') {
        formRoot.innerHTML = `
            <div class="card" style="max-width: 500px; margin: 0 auto; border-style: dashed;">
                <div class="card-body">
                    <div class="input-group search-container">
                        <label style="font-weight:700;"><i class="fa-solid fa-person-walking"></i> Lookup Pedestrian</label>
                        <input type="text" id="pedestrian-lookup-field" placeholder="Search profile or click Nouveau..." autocomplete="off">
                        <div id="pedestrian-dropdown-node" class="autocomplete-dropdown visual-hidden"></div>
                    </div>
                    <div id="pedestrian-feedback-node" class="details-display-card visual-hidden"></div>
                </div>
            </div>
        `;

        setupAutomatedLookupEngine(
            document.getElementById('pedestrian-lookup-field'),
            document.getElementById('pedestrian-dropdown-node'),
            (selectedProfile) => {
                const feed = document.getElementById('pedestrian-feedback-node');
                feed.innerHTML = `
                    <div class="details-grid" style="margin-bottom: 12px;">
                        <div><h5>ID</h5><p>${selectedProfile.id}</p></div>
                        <div><h5>Name</h5><p>${selectedProfile.name}</p></div>
                        <div><h5>Sex</h5><p>${selectedProfile.sex || 'Male'}</p></div>
                        <div><h5>Unit</h5><p>${selectedProfile.unit}</p></div>
                    </div>
                    <button class="btn btn-primary btn-block" id="btn-commit-pedestrian"><i class="fa-solid fa-square-check"></i> Commit Pedestrian Entry</button>
                `;
                feed.classList.remove('visual-hidden');
                
                document.getElementById('btn-commit-pedestrian').onclick = () => {
                    const now = new Date();
                    const pad = (n) => String(n).padStart(2, '0');
                    const entry = {
                        id: selectedProfile.id, name: selectedProfile.name, sex: selectedProfile.sex || "Male",
                        position: selectedProfile.position || "Staff", unit: selectedProfile.unit,
                        accessType: "Pedestrian", vehicleType: "N/A", plateNumber: "N/A",
                        entryDate: `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`,
                        entryTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`, exitTime: null, status: "INSIDE"
                    };
                    AppState.logs.push(entry);
                    localStorage.setItem('iom_db_logs', JSON.stringify(AppState.logs));
                    triggerNotificationToast(`Entry registered for ${selectedProfile.name}`);
                    document.getElementById('btn-back-to-hub').click();
                };
            }
        );
    }
}

function saveAgentTwoPeopleOnly(mode) {
    const inputElements = document.querySelectorAll('.occupant-lookup-field');
    const verifiedPayloads = [];

    for (let el of inputElements) {
        const payloadData = el.getAttribute('data-payload');
        if(!payloadData) {
            triggerNotificationToast("Please choose or register a profile for all fields.", "danger");
            return;
        }
        verifiedPayloads.push(JSON.parse(payloadData));
    }

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');

    verifiedPayloads.forEach((profile, index) => {
        const actualPosition = (index === 0) ? `Driver (${profile.position})` : profile.position;
        
        const log = {
            id: profile.id, name: profile.name, sex: profile.sex || "Male",
            position: actualPosition, unit: profile.unit,
            accessType: mode, vehicleType: "N/A", plateNumber: "N/A",
            entryDate: `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`,
            entryTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`, exitTime: null, status: "INSIDE"
        };
        AppState.logs.push(log);
    });

    localStorage.setItem('iom_db_logs', JSON.stringify(AppState.logs));
    triggerNotificationToast(`Successfully saved entries for ${verifiedPayloads.length} person(s).`);
    document.getElementById('btn-back-to-hub').click();
}

/**
 * DASHBOARD METRICS CALCS
 */
function refreshDashboardMetrics() {
    const logs = AppState.logs;
    const carSum = logs.filter(l => l.vehicleType === 'Car').length;
    const motoSum = logs.filter(l => l.vehicleType === 'Motorcycle').length;
    const pedSum = logs.filter(l => l.accessType === 'Pedestrian').length;
    const peopleInside = logs.filter(l => l.status === 'INSIDE' && l.id !== "VEHICLE").length;

    document.getElementById('stat-cars').innerText = carSum;
    document.getElementById('stat-motos').innerText = motoSum;
    document.getElementById('stat-pedestrians').innerText = pedSum;
    document.getElementById('stat-total').innerText = peopleInside;
}

/**
 * DYNAMIC HEADERS AND CONDITIONAL DISPLAY ENGINE (VEHICLES VS PEOPLE)
 */
function renderLogsRegistryTable() {
    const thead = document.getElementById('logs-thead');
    const tbody = document.getElementById('logs-tbody');
    const emptyState = document.getElementById('table-empty-state');
    
    tbody.innerHTML = '';
    thead.innerHTML = '';

    const isVehicleMode = (AppState.quickFilterMode === 'INSIDE_VEHICLES');

    if (isVehicleMode) {
        thead.innerHTML = `
            <tr>
                <th>Vehicle Type</th>
                <th>Plate Number</th>
                <th>Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Status</th>
            </tr>
        `;
    } else {
        thead.innerHTML = `
            <tr>
                <th>ID/Visitor</th>
                <th>Full Name</th>
                <th>Sex</th>
                <th>Position</th>
                <th>Unit / Label</th>
                <th>Access Type</th>
                <th>Plate</th>
                <th>Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Status</th>
            </tr>
        `;
    }

    const query = document.getElementById('log-search').value.toLowerCase().trim();
    const fUnit = document.getElementById('filter-unit').value;
    const fAccess = document.getElementById('filter-access').value;
    const fStatus = document.getElementById('filter-status').value;

    let dataset = AppState.logs.filter(row => {
        const matchQ = row.id.toLowerCase().includes(query) || row.name.toLowerCase().includes(query) || row.plateNumber.toLowerCase().includes(query);
        let matchU = true;
        if (fUnit !== "") {
            if (fUnit === "Visitor") matchU = row.id.startsWith("VSTR-") || row.position === "Visitor";
            else if (fUnit === "VEHICLE_ONLY") matchU = (row.id === "VEHICLE");
            else matchU = (row.unit === fUnit);
        }
        const matchA = fAccess === "" || row.accessType === fAccess;
        const matchS = fStatus === "" || row.status === fStatus;

        let passMasterFilters = matchQ && matchU && matchA && matchS;

        if (passMasterFilters && AppState.quickFilterMode) {
            if (AppState.quickFilterMode === 'INSIDE_PEOPLE') {
                return row.status === 'INSIDE' && row.id !== 'VEHICLE';
            }
            if (AppState.quickFilterMode === 'INSIDE_VEHICLES') {
                return row.status === 'INSIDE' && row.id === 'VEHICLE';
            }
        }
        return passMasterFilters;
    });

    if(dataset.length === 0) {
        emptyState.classList.remove('visual-hidden');
        return;
    } else {
        emptyState.classList.add('visual-hidden');
    }

    dataset.forEach(row => {
        const tr = document.createElement('tr');
        const stClass = row.status.toLowerCase() === 'inside' ? 'inside' : 'exited';
        
        if (isVehicleMode) {
            tr.innerHTML = `
                <td><b>${row.accessType}</b></td>
                <td><code>${row.plateNumber}</code></td>
                <td>${row.entryDate}</td>
                <td>${row.entryTime}</td>
                <td>${row.exitTime || '--:--'}</td>
                <td><span class="status-pill ${stClass}">${row.status}</span></td>
            `;
        } else {
            tr.innerHTML = `
                <td><b>${row.id}</b></td>
                <td>${row.name}</td>
                <td>${row.sex}</td>
                <td><small>${row.position}</small></td>
                <td><span class="user-badge">${row.unit}</span></td>
                <td>${row.accessType}</td>
                <td><code>${row.plateNumber}</code></td>
                <td>${row.entryDate}</td>
                <td>${row.entryTime}</td>
                <td>${row.exitTime || '--:--'}</td>
                <td><span class="status-pill ${stClass}">${row.status}</span></td>
            `;
        }
        tbody.appendChild(tr);
    });
}

/**
 * GLOBAL EXIT
 */
function evaluateGlobalExitConstraints() {
    const d = new Date();
    const day = d.getDay();
    const hour = d.getHours();
    let allowed = false;
    
    if (day >= 1 && day <= 4) { if (hour >= 16 && hour < 17) allowed = true; } 
    else if (day === 5) { if (hour >= 14) allowed = true; }

    const exButton = document.getElementById('btn-global-exit');
    if(!allowed) {
        exButton.setAttribute('disabled', 'true');
        exButton.style.opacity = '0.35';
    } else {
        exButton.removeAttribute('disabled');
        exButton.style.opacity = '1';
    }
    return allowed;
}

function pipelineGlobalExitExecution() {
    if (!evaluateGlobalExitConstraints()) {
        showSystemConfirmDialog(`
            <h3 style="color:var(--color-danger);">Operation Blocked</h3>
            <p style="margin-top:10px; font-size:0.9rem;">Global Exit is only available during authorized hours.<br><br>
            <b>Mon - Thu:</b> 4:00 PM - 5:00 PM | <b>Friday:</b> From 2:00 PM onwards</p>
        `, null);
        return;
    }

    showSystemConfirmDialog(`
        <h3>Execute Global Compound Exit?</h3>
        <p style="margin-top:10px; font-size:0.85rem; color:var(--text-muted);">This action will check out ALL personnel and active vehicles currently inside.</p>
    `, () => {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const stampTime = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        let counter = 0;

        AppState.logs.forEach(log => {
            if (log.status === 'INSIDE') {
                log.status = 'EXITED';
                log.exitTime = stampTime;
                counter++;
            }
        });

        if (counter > 0) {
            localStorage.setItem('iom_db_logs', JSON.stringify(AppState.logs));
            refreshDashboardMetrics();
            renderLogsRegistryTable();
            triggerNotificationToast(`Global exit completed for ${counter} logs.`);
        }
    });
}

/**
 * FILE EXPORTS
 */
function fireReportDownloadPipeline(type) {
    if(AppState.logs.length === 0) return;
    const data = AppState.logs;
    const filename = `IOM_REPORTS_${new Date().toISOString().split('T')[0]}`;

    if (type === 'csv' || type === 'excel') {
        let text = "ID,Name,Sex,Position,Unit,AccessType,Plate,Date,TimeIn,TimeOut,Status\n";
        data.forEach(r => {
            text += `"${r.id}","${r.name}","${r.sex}","${r.position}","${r.unit}","${r.accessType}","${r.plateNumber}","${r.entryDate}","${r.entryTime}","${r.exitTime || ''}","${r.status}"\n`;
        });
        const ext = type === 'csv' ? '.csv' : '.xls';
        const mt = type === 'csv' ? 'text/csv;' : 'application/vnd.ms-excel;';
        const blob = new Blob([text], { type: mt });
        const trg = document.createElement('a'); trg.href = URL.createObjectURL(blob);
        trg.setAttribute('download', filename + ext); trg.click();
    } else if (type === 'pdf') {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape' });
        doc.setFont("Helvetica", "bold"); doc.text("IOM ACCESS CONTROL SYSTEM - REPORT", 14, 15);
        let y = 30;
        data.forEach(r => {
            doc.setFontSize(8);
            doc.text(`${r.id} | ${r.name} | ${r.unit} | ${r.accessType} | Plate: ${r.plateNumber} | In: ${r.entryTime} | Out: ${r.exitTime || '--'} | [${r.status}]`, 14, y);
            y += 8; if(y > 190) { doc.addPage(); y = 20; }
        });
        doc.save(filename + ".pdf");
    }
}