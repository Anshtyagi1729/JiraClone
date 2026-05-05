initSidebar('projects');

const projectId = new URLSearchParams(location.search).get('id');
if (!projectId) window.location.href = '/projects.html';

let tasks    = [];
let sprints  = [];
let members  = [];
let allUsers = [];
let editingTaskId   = null;
let editingSprintId = null;

// --- Tab switching ---

function switchTab(name, btn) {
  ['board', 'backlog', 'sprints', 'members'].forEach(t => {
    document.getElementById('tab-' + t).style.display = 'none';
  });
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + name).style.display = 'block';
  btn.classList.add('active');
}

// --- Data loading ---

async function loadAll() {
  const [project, loadedTasks, loadedSprints, loadedMembers] = await Promise.all([
    api.get(`/projects/${projectId}`),
    api.get(`/projects/${projectId}/tasks`),
    api.get(`/projects/${projectId}/sprints`),
    api.get(`/projects/${projectId}/members`),
  ]);

  tasks   = loadedTasks;
  sprints = loadedSprints;
  members = loadedMembers;

  document.getElementById('project-name').textContent = project.name;
  document.getElementById('project-status-badge').innerHTML =
    `<span class="badge badge-${project.status}">${project.status}</span>`;

  if (isPM()) {
    document.getElementById('project-actions').innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="openEditProject()">Edit</button>
      ${isAdmin() ? `<button class="btn btn-danger btn-sm" onclick="deleteProject()">Delete</button>` : ''}
    `;
  }

  if (!isPM()) {
    document.getElementById('btn-new-sprint').style.display = 'none';
    document.getElementById('btn-add-member').style.display = 'none';
  }

  renderBoard();
  renderBacklog();
  renderSprints();
  renderMembers();

  // Load all users for dropdowns (PMs and admins can; devs use members only)
  try {
    allUsers = isPM() ? await api.get('/users') : members;
  } catch {
    allUsers = members;
  }
}

// --- Board ---

function renderBoard() {
  const cols = { todo: [], in_progress: [], done: [] };
  tasks.forEach(t => cols[t.status] && cols[t.status].push(t));

  for (const status of ['todo', 'in_progress', 'done']) {
    document.getElementById('count-' + status).textContent = cols[status].length;
    document.getElementById('col-' + status).innerHTML = cols[status].length
      ? cols[status].map(taskCard).join('')
      : '<div class="empty"><p>No tasks</p></div>';
  }
}

function taskCard(t) {
  const due    = t.due_date ? `<div class="task-card-due ${isOverdue(t.due_date, t.status) ? 'overdue' : ''}">${formatDate(t.due_date)}</div>` : '';
  const assign = t.assignee_name ? `<div class="task-card-assignee">${esc(t.assignee_name)}</div>` : '';
  return `
    <div class="task-card" onclick="openTaskModal(${t.id})">
      <div class="task-card-title">${esc(t.title)}</div>
      <div class="task-card-meta">${priorityBadge(t.priority)}</div>
      ${assign}${due}
    </div>
  `;
}

// --- Backlog ---

function renderBacklog() {
  const tbody = document.getElementById('backlog-body');
  if (tasks.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty"><p>No tasks yet.</p></td></tr>';
    return;
  }
  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td>${esc(t.title)}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${priorityBadge(t.priority)}</td>
      <td>${esc(t.sprint_name || '-')}</td>
      <td>${esc(t.assignee_name || '-')}</td>
      <td class="${isOverdue(t.due_date, t.status) ? 'text-red' : ''}">${formatDate(t.due_date)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-secondary btn-sm" onclick="openTaskModal(${t.id})">Edit</button>
          ${isPM() ? `<button class="btn btn-danger btn-sm" onclick="confirmDeleteTask(${t.id})">Delete</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// --- Sprints ---

function renderSprints() {
  const container = document.getElementById('sprints-list');
  if (sprints.length === 0) {
    container.innerHTML = '<div class="empty"><p>No sprints yet.</p></div>';
    return;
  }

  container.innerHTML = sprints.map(s => {
    const sprintTasks = tasks.filter(t => t.sprint_id === s.id);
    const statusActions = isPM() ? sprintStatusBtn(s) : '';
    const editActions = isPM() ? `
      <button class="btn btn-secondary btn-sm" onclick="openSprintModal(${s.id})">Edit</button>
      <button class="btn btn-danger btn-sm" onclick="deleteSprint(${s.id})">Delete</button>
    ` : '';

    return `
      <div class="sprint-section">
        <div class="sprint-header">
          <div class="sprint-header-left">
            <span class="sprint-name">${esc(s.name)}</span>
            ${sprintBadge(s.status)}
            <span class="sprint-dates">${formatDate(s.start_date)} - ${formatDate(s.end_date)}</span>
          </div>
          <div class="actions">${statusActions}${editActions}</div>
        </div>
        <div class="sprint-body">
          ${sprintTasks.length === 0
            ? '<div class="empty"><p>No tasks in this sprint.</p></div>'
            : `<table>
                <thead><tr><th>Title</th><th>Status</th><th>Priority</th><th>Assignee</th></tr></thead>
                <tbody>${sprintTasks.map(t => `
                  <tr>
                    <td><span style="cursor:pointer;color:var(--accent)" onclick="openTaskModal(${t.id})">${esc(t.title)}</span></td>
                    <td>${statusBadge(t.status)}</td>
                    <td>${priorityBadge(t.priority)}</td>
                    <td>${esc(t.assignee_name || '-')}</td>
                  </tr>`).join('')}
                </tbody>
              </table>`
          }
        </div>
      </div>
    `;
  }).join('');
}

function sprintStatusBtn(s) {
  if (s.status === 'planned')  return `<button class="btn btn-primary btn-sm" onclick="updateSprintStatus(${s.id}, 'active')">Start</button>`;
  if (s.status === 'active')   return `<button class="btn btn-secondary btn-sm" onclick="updateSprintStatus(${s.id}, 'completed')">Complete</button>`;
  return '';
}

// --- Members ---

function renderMembers() {
  const tbody = document.getElementById('members-body');
  tbody.innerHTML = members.map(m => `
    <tr>
      <td>${esc(m.name)}</td>
      <td>${esc(m.email)}</td>
      <td>${roleBadge(m.role)}</td>
      <td>
        ${isPM() ? `<button class="btn btn-danger btn-sm" onclick="removeMember(${m.id})">Remove</button>` : '-'}
      </td>
    </tr>
  `).join('');
}

// --- Task Modal ---

function buildSelectOptions(selectEl, items, valueKey, labelKey, selectedValue, emptyLabel) {
  selectEl.innerHTML = `<option value="">${emptyLabel}</option>` +
    items.map(i => `<option value="${i[valueKey]}" ${i[valueKey] == selectedValue ? 'selected' : ''}>${esc(i[labelKey])}</option>`).join('');
}

async function openTaskModal(taskId, defaultStatus) {
  editingTaskId = taskId;
  hideAlert('task-error');

  // Populate assignee and sprint selects
  buildSelectOptions(document.getElementById('task-assignee'), allUsers.length ? allUsers : members, 'id', 'name', null, 'Unassigned');
  buildSelectOptions(document.getElementById('task-sprint'), sprints, 'id', 'name', null, 'No Sprint');

  if (taskId) {
    const t = tasks.find(x => x.id === taskId) || await api.get(`/tasks/${taskId}`);
    document.getElementById('task-modal-title').textContent = 'Edit Task';
    document.getElementById('task-save-btn').textContent    = 'Save';
    document.getElementById('task-title').value    = t.title;
    document.getElementById('task-desc').value     = t.description || '';
    document.getElementById('task-status').value   = t.status;
    document.getElementById('task-priority').value = t.priority;
    document.getElementById('task-due').value      = t.due_date || '';
    document.getElementById('task-assignee').value = t.assigned_to || '';
    document.getElementById('task-sprint').value   = t.sprint_id || '';
    if (isPM()) document.getElementById('task-delete-btn').style.display = 'inline-flex';
  } else {
    document.getElementById('task-modal-title').textContent = 'New Task';
    document.getElementById('task-save-btn').textContent    = 'Create';
    document.getElementById('task-title').value    = '';
    document.getElementById('task-desc').value     = '';
    document.getElementById('task-status').value   = defaultStatus || 'todo';
    document.getElementById('task-priority').value = 'medium';
    document.getElementById('task-due').value      = '';
    document.getElementById('task-assignee').value = '';
    document.getElementById('task-sprint').value   = '';
    document.getElementById('task-delete-btn').style.display = 'none';
  }

  openModal('task-modal');
}

async function saveTask() {
  const title     = document.getElementById('task-title').value.trim();
  const desc      = document.getElementById('task-desc').value.trim();
  const status    = document.getElementById('task-status').value;
  const priority  = document.getElementById('task-priority').value;
  const assignedTo = document.getElementById('task-assignee').value || null;
  const sprintId  = document.getElementById('task-sprint').value || null;
  const dueDate   = document.getElementById('task-due').value || null;

  if (!title) { showAlert('task-error', 'Title is required.'); return; }

  const btn = document.getElementById('task-save-btn');
  btn.disabled = true;

  try {
    const body = { title, description: desc, status, priority, assignedTo, sprintId, dueDate };
    if (editingTaskId) {
      await api.put(`/tasks/${editingTaskId}`, body);
    } else {
      await api.post(`/projects/${projectId}/tasks`, body);
    }
    closeModal('task-modal');
    await refreshTasks();
  } catch (err) {
    showAlert('task-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

async function deleteCurrentTask() {
  if (!editingTaskId || !confirm('Delete this task?')) return;
  await confirmDeleteTask(editingTaskId);
  closeModal('task-modal');
}

async function confirmDeleteTask(id) {
  if (!confirm('Delete this task?')) return;
  try {
    await api.delete(`/tasks/${id}`);
    await refreshTasks();
  } catch (err) {
    alert(err.message);
  }
}

async function refreshTasks() {
  tasks = await api.get(`/projects/${projectId}/tasks`);
  renderBoard();
  renderBacklog();
  renderSprints();
}

// --- Sprint Modal ---

function openSprintModal(sprintId) {
  editingSprintId = sprintId;
  hideAlert('sprint-error');

  if (sprintId) {
    const s = sprints.find(x => x.id === sprintId);
    document.getElementById('sprint-modal-title').textContent = 'Edit Sprint';
    document.getElementById('sprint-save-btn').textContent    = 'Save';
    document.getElementById('sprint-name').value  = s.name;
    document.getElementById('sprint-goal').value  = s.goal || '';
    document.getElementById('sprint-start').value = s.start_date || '';
    document.getElementById('sprint-end').value   = s.end_date || '';
  } else {
    document.getElementById('sprint-modal-title').textContent = 'New Sprint';
    document.getElementById('sprint-save-btn').textContent    = 'Create';
    document.getElementById('sprint-name').value  = '';
    document.getElementById('sprint-goal').value  = '';
    document.getElementById('sprint-start').value = '';
    document.getElementById('sprint-end').value   = '';
  }

  openModal('sprint-modal');
}

async function saveSprint() {
  const name      = document.getElementById('sprint-name').value.trim();
  const goal      = document.getElementById('sprint-goal').value.trim();
  const startDate = document.getElementById('sprint-start').value;
  const endDate   = document.getElementById('sprint-end').value;

  if (!name) { showAlert('sprint-error', 'Sprint name is required.'); return; }

  const btn = document.getElementById('sprint-save-btn');
  btn.disabled = true;

  try {
    const body = { name, goal, startDate, endDate };
    if (editingSprintId) {
      await api.put(`/sprints/${editingSprintId}`, body);
    } else {
      await api.post(`/projects/${projectId}/sprints`, body);
    }
    closeModal('sprint-modal');
    await refreshSprints();
  } catch (err) {
    showAlert('sprint-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

async function updateSprintStatus(sprintId, status) {
  await api.put(`/sprints/${sprintId}`, { status });
  await refreshSprints();
}

async function deleteSprint(sprintId) {
  if (!confirm('Delete this sprint? Tasks will be unassigned from it.')) return;
  await api.delete(`/sprints/${sprintId}`);
  await refreshSprints();
}

async function refreshSprints() {
  sprints = await api.get(`/projects/${projectId}/sprints`);
  renderSprints();
}

// --- Members ---

async function openAddMemberModal() {
  hideAlert('member-error');
  try {
    const users = await api.get('/users');
    const memberIds = new Set(members.map(m => m.id));
    const nonMembers = users.filter(u => !memberIds.has(u.id));
    const select = document.getElementById('member-user-select');
    if (nonMembers.length === 0) {
      select.innerHTML = '<option value="">All users are already members</option>';
    } else {
      select.innerHTML = nonMembers.map(u =>
        `<option value="${u.id}">${esc(u.name)} (${esc(u.email)})</option>`
      ).join('');
    }
    openModal('member-modal');
  } catch (err) {
    alert(err.message);
  }
}

async function addMember() {
  const userId = document.getElementById('member-user-select').value;
  if (!userId) return;

  const btn = document.getElementById('member-save-btn');
  btn.disabled = true;

  try {
    await api.post(`/projects/${projectId}/members`, { userId: Number(userId) });
    closeModal('member-modal');
    members = await api.get(`/projects/${projectId}/members`);
    renderMembers();
  } catch (err) {
    showAlert('member-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

async function removeMember(userId) {
  if (!confirm('Remove this member from the project?')) return;
  await api.delete(`/projects/${projectId}/members/${userId}`);
  members = await api.get(`/projects/${projectId}/members`);
  renderMembers();
}

// --- Project edit/delete ---

async function openEditProject() {
  const p = await api.get(`/projects/${projectId}`);
  const name = prompt('Project name:', p.name);
  if (name === null) return;
  const desc = prompt('Description:', p.description || '');
  if (desc === null) return;
  await api.put(`/projects/${projectId}`, { name: name.trim(), description: desc.trim() });
  document.getElementById('project-name').textContent = name.trim();
}

async function deleteProject() {
  if (!confirm('Delete this project and all its data? This cannot be undone.')) return;
  await api.delete(`/projects/${projectId}`);
  window.location.href = '/projects.html';
}

loadAll();
