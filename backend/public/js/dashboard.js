initSidebar('dashboard');

// Reload dashboard after a ticket is created from the global modal
window.onTicketCreated = loadDashboard;

const user = getUser();
const hour = new Date().getHours();
const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
document.getElementById('dash-greeting').textContent = `${greeting}, ${user.name.split(' ')[0]}`;

async function loadDashboard() {
  const data = await api.get('/dashboard');

  document.getElementById('stat-projects').textContent   = data.totalProjects;
  document.getElementById('stat-todo').textContent       = data.myTasks.todo;
  document.getElementById('stat-inprogress').textContent = data.myTasks.inProgress;
  document.getElementById('stat-done').textContent       = data.myTasks.done;

  renderMyTasks(data.myOpenTasks || []);
  renderOverdue(data.overdueTasks || []);
  renderRecent(data.recentTasks  || []);
}

function renderMyTasks(tasks) {
  const container = document.getElementById('my-tasks-list');
  if (tasks.length === 0) {
    container.innerHTML = '<div class="empty"><p>No open tasks assigned to you.</p></div>';
    return;
  }
  container.innerHTML = tasks.map(t => `
    <div class="task-row">
      <div class="task-row-title" onclick="window.location.href='/project.html?id=${t.project_id}'">${esc(t.title)}</div>
      <div class="task-row-meta">
        ${priorityBadge(t.priority)}
        ${statusBadge(t.status)}
        ${t.due_date ? `<span class="${isOverdue(t.due_date, t.status) ? 'text-red' : 'text-muted'}" style="font-size:12px">${formatDate(t.due_date)}</span>` : ''}
      </div>
    </div>
    <div class="task-row" style="padding-top:0;border-top:none;padding-bottom:4px">
      <span class="task-row-project">${esc(t.project_name || '')}</span>
    </div>
  `).join('<hr class="divider" style="margin:0">');
}

function renderOverdue(tasks) {
  if (tasks.length === 0) return;
  document.getElementById('overdue-section').style.display = 'block';
  document.getElementById('overdue-list').innerHTML = tasks.map(t => `
    <div class="task-row">
      <div class="task-row-title" onclick="window.location.href='/project.html?id=${t.project_id}'">${esc(t.title)}</div>
      <div class="task-row-meta">
        ${priorityBadge(t.priority)}
        <span class="text-red" style="font-size:12px">${formatDate(t.due_date)}</span>
      </div>
    </div>
  `).join('');
}

function renderRecent(tasks) {
  const tbody = document.getElementById('recent-body');
  if (tasks.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty"><p>No recent activity.</p></td></tr>';
    return;
  }
  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td>
        <a href="/project.html?id=${t.project_id}">${esc(t.title)}</a>
      </td>
      <td class="text-muted">${esc(t.project_name || '-')}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${priorityBadge(t.priority)}</td>
      <td>${esc(t.assignee_name || '-')}</td>
      <td class="${isOverdue(t.due_date, t.status) ? 'text-red' : 'text-muted'}">${formatDate(t.due_date)}</td>
    </tr>
  `).join('');
}

loadDashboard();
