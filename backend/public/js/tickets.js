initSidebar('tickets');

// Reload table after creating a ticket from the global modal
window.onTicketCreated = loadTickets;

let allTickets = [];
let projects   = [];

async function init() {
  projects = await api.get('/projects');

  // Populate project filter
  const projectFilter = document.getElementById('filter-project');
  projects.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    projectFilter.appendChild(opt);
  });

  await loadTickets();
}

async function loadTickets() {
  const params = buildQueryParams();
  allTickets = await api.get('/tasks' + (params ? '?' + params : ''));
  renderTickets(allTickets);
}

function buildQueryParams() {
  const parts = [];
  const project  = document.getElementById('filter-project').value;
  const status   = document.getElementById('filter-status').value;
  const priority = document.getElementById('filter-priority').value;
  const assignee = document.getElementById('filter-assignee').value;
  const me       = getUser();

  if (project)  parts.push('projectId='  + project);
  if (status)   parts.push('status='     + status);
  if (priority) parts.push('priority='   + priority);
  if (assignee === 'me') parts.push('assignedTo=' + me.id);

  return parts.join('&');
}

function applyFilters() { loadTickets(); }

function clearFilters() {
  document.getElementById('filter-project').value  = '';
  document.getElementById('filter-status').value   = '';
  document.getElementById('filter-priority').value = '';
  document.getElementById('filter-assignee').value = '';
  loadTickets();
}

function renderTickets(tickets) {
  const tbody = document.getElementById('tickets-body');
  if (tickets.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty"><p>No tickets found.</p></td></tr>';
    return;
  }
  tbody.innerHTML = tickets.map(t => `
    <tr>
      <td>
        <a href="/project.html?id=${t.project_id}">${esc(t.title)}</a>
      </td>
      <td class="text-muted">${esc(t.project_name || '-')}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${priorityBadge(t.priority)}</td>
      <td>${esc(t.assignee_name || '-')}</td>
      <td class="text-muted">${esc(t.sprint_name || '-')}</td>
      <td class="${isOverdue(t.due_date, t.status) ? 'text-red' : 'text-muted'}">${formatDate(t.due_date)}</td>
    </tr>
  `).join('');
}

init();
