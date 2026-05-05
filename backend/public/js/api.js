// ---- Auth helpers ----
function getToken() { return localStorage.getItem('token'); }
function getUser()  { const u = localStorage.getItem('user'); return u ? JSON.parse(u) : null; }
function isAdmin()  { const u = getUser(); return u && u.role === 'admin'; }
function isPM()     { const u = getUser(); return u && (u.role === 'admin' || u.role === 'project_manager'); }

function requireAuth() {
  if (!getToken()) window.location.href = '/index.html';
}

function logout() {
  localStorage.clear();
  window.location.href = '/index.html';
}

// ---- Sidebar (rendered by JS to avoid duplication in every HTML page) ----
function initSidebar(activePage) {
  requireAuth();
  const user = getUser();

  document.querySelector('.sidebar').innerHTML = `
    <div class="sidebar-logo">MiniJira</div>
    <div class="sidebar-create">
      <button class="btn-create" onclick="openGlobalTicketModal()">+ New Ticket</button>
    </div>
    <nav class="sidebar-nav">
      <a href="/dashboard.html" ${activePage === 'dashboard' ? 'class="active"' : ''}>Dashboard</a>
      <a href="/tickets.html"   ${activePage === 'tickets'   ? 'class="active"' : ''}>All Tickets</a>
      <a href="/projects.html"  ${activePage === 'projects'  ? 'class="active"' : ''}>Projects</a>
      ${isAdmin() ? `<a href="/users.html" ${activePage === 'users' ? 'class="active"' : ''}>Users</a>` : ''}
    </nav>
    <div class="sidebar-footer">
      <div class="sidebar-user-name">${esc(user.name)}</div>
      <div class="sidebar-user-role">${user.role.replace(/_/g, ' ')}</div>
      <button class="btn-logout" onclick="logout()">Log out</button>
    </div>
  `;

  injectGlobalTicketModal();
}

// ---- Global "New Ticket" modal ----
function injectGlobalTicketModal() {
  if (document.getElementById('global-ticket-modal')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-backdrop" id="global-ticket-modal">
      <div class="modal modal-wide">
        <div class="modal-header">
          <span class="modal-title">New Ticket</span>
          <button class="modal-close" onclick="closeModal('global-ticket-modal')">&times;</button>
        </div>
        <div class="modal-body">
          <div class="alert alert-error" id="gt-error"></div>
          <div class="form-group">
            <label class="form-label">Project *</label>
            <select id="gt-project" class="form-select" onchange="onGlobalProjectChange()"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Title *</label>
            <input type="text" id="gt-title" class="form-input" placeholder="What needs to be done?">
          </div>
          <div class="form-group">
            <label class="form-label">Description</label>
            <textarea id="gt-desc" class="form-textarea" placeholder="Details..."></textarea>
          </div>
          <div class="two-col">
            <div class="form-group">
              <label class="form-label">Priority</label>
              <select id="gt-priority" class="form-select">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Status</label>
              <select id="gt-status" class="form-select">
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>
          <div class="two-col">
            <div class="form-group">
              <label class="form-label">Assignee</label>
              <select id="gt-assignee" class="form-select"><option value="">Unassigned</option></select>
            </div>
            <div class="form-group">
              <label class="form-label">Due Date</label>
              <input type="date" id="gt-due" class="form-input">
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="closeModal('global-ticket-modal')">Cancel</button>
          <button class="btn btn-primary" id="gt-save-btn" onclick="saveGlobalTicket()">Create Ticket</button>
        </div>
      </div>
    </div>
  `);
}

let _gtProjects = [];

async function openGlobalTicketModal() {
  hideAlert('gt-error');
  document.getElementById('gt-title').value    = '';
  document.getElementById('gt-desc').value     = '';
  document.getElementById('gt-priority').value = 'medium';
  document.getElementById('gt-status').value   = 'todo';
  document.getElementById('gt-due').value      = '';
  document.getElementById('gt-assignee').innerHTML = '<option value="">Unassigned</option>';

  try {
    _gtProjects = await api.get('/projects');
    const select = document.getElementById('gt-project');
    if (_gtProjects.length === 0) {
      select.innerHTML = '<option value="">No projects available</option>';
    } else {
      select.innerHTML = _gtProjects.map(p =>
        `<option value="${p.id}">${esc(p.name)}</option>`
      ).join('');
      await onGlobalProjectChange();
    }
    openModal('global-ticket-modal');
  } catch (err) {
    alert(err.message);
  }
}

async function onGlobalProjectChange() {
  const projectId = document.getElementById('gt-project').value;
  if (!projectId) return;
  try {
    const members = await api.get(`/projects/${projectId}/members`);
    document.getElementById('gt-assignee').innerHTML =
      '<option value="">Unassigned</option>' +
      members.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  } catch { /* ignore */ }
}

async function saveGlobalTicket() {
  const projectId  = document.getElementById('gt-project').value;
  const title      = document.getElementById('gt-title').value.trim();
  const desc       = document.getElementById('gt-desc').value.trim();
  const priority   = document.getElementById('gt-priority').value;
  const status     = document.getElementById('gt-status').value;
  const assignedTo = document.getElementById('gt-assignee').value || null;
  const dueDate    = document.getElementById('gt-due').value || null;

  if (!projectId) { showAlert('gt-error', 'Select a project.'); return; }
  if (!title)     { showAlert('gt-error', 'Title is required.'); return; }

  const btn = document.getElementById('gt-save-btn');
  btn.disabled = true;

  try {
    await api.post(`/projects/${projectId}/tasks`, { title, description: desc, priority, status, assignedTo, dueDate });
    closeModal('global-ticket-modal');
    // Reload current page data if it exposes a refresh function
    if (typeof window.onTicketCreated === 'function') window.onTicketCreated();
  } catch (err) {
    showAlert('gt-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

// ---- Central fetch wrapper ----
async function apiFetch(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  const token = getToken();
  if (token) opts.headers['Authorization'] = 'Bearer ' + token;
  if (body !== undefined) opts.body = JSON.stringify(body);

  const res = await fetch('/api' + path, opts);
  if (res.status === 401) {
    localStorage.clear();
    window.location.href = '/index.html';
    return;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const api = {
  get:    (path)       => apiFetch('GET',    path),
  post:   (path, body) => apiFetch('POST',   path, body),
  put:    (path, body) => apiFetch('PUT',    path, body),
  delete: (path)       => apiFetch('DELETE', path),
};

// ---- Date helpers ----
function formatDate(str) {
  if (!str) return '-';
  return new Date(str + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function isOverdue(dueDate, status) {
  if (!dueDate || status === 'done') return false;
  return new Date(dueDate) < new Date(new Date().toDateString());
}

// ---- Badge generators ----
function statusBadge(status) {
  const labels = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };
  return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
}

function priorityBadge(priority) {
  const labels = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
  return `<span class="badge badge-${priority}">${labels[priority] || priority}</span>`;
}

function roleBadge(role) {
  const labels = { admin: 'Admin', project_manager: 'Project Manager', developer: 'Developer' };
  return `<span class="badge badge-${role}">${labels[role] || role}</span>`;
}

function sprintBadge(status) {
  const labels = { planned: 'Planned', active: 'Active', completed: 'Completed' };
  return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
}

// ---- Modal helpers ----
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ---- Alert helpers ----
function showAlert(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
}
function hideAlert(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

// ---- XSS-safe string escaping ----
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
