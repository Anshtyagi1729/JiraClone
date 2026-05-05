initSidebar('projects');

let projects = [];
let editingProjectId = null;

if (!isPM()) {
  document.getElementById('btn-new-project').style.display = 'none';
}

async function loadProjects() {
  projects = await api.get('/projects');
  renderProjects();
}

function renderProjects() {
  const tbody = document.getElementById('projects-body');
  if (projects.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty"><p>No projects yet.</p></td></tr>';
    return;
  }
  tbody.innerHTML = projects.map(p => `
    <tr>
      <td><a href="/project.html?id=${p.id}">${esc(p.name)}</a></td>
      <td class="text-muted">${esc(p.description || '-')}</td>
      <td><span class="badge badge-${p.status}">${p.status}</span></td>
      <td>${p.task_count}</td>
      <td>${p.member_count}</td>
      <td>${formatDate(p.created_at)}</td>
      <td>
        <div class="actions">
          <a href="/project.html?id=${p.id}" class="btn btn-secondary btn-sm">View</a>
          ${isPM() ? `<button class="btn btn-secondary btn-sm" onclick="openEditProject(${p.id})">Edit</button>` : ''}
          ${isAdmin() ? `<button class="btn btn-danger btn-sm" onclick="deleteProject(${p.id})">Delete</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

function openNewProject() {
  editingProjectId = null;
  document.getElementById('project-modal-title').textContent = 'New Project';
  document.getElementById('project-save-btn').textContent = 'Create';
  document.getElementById('proj-name').value = '';
  document.getElementById('proj-desc').value = '';
  document.getElementById('proj-status').value = 'active';
  hideAlert('project-error');
  openModal('project-modal');
}

function openEditProject(id) {
  const p = projects.find(x => x.id === id);
  if (!p) return;
  editingProjectId = id;
  document.getElementById('project-modal-title').textContent = 'Edit Project';
  document.getElementById('project-save-btn').textContent = 'Save';
  document.getElementById('proj-name').value = p.name;
  document.getElementById('proj-desc').value = p.description || '';
  document.getElementById('proj-status').value = p.status;
  hideAlert('project-error');
  openModal('project-modal');
}

async function saveProject() {
  const name   = document.getElementById('proj-name').value.trim();
  const desc   = document.getElementById('proj-desc').value.trim();
  const status = document.getElementById('proj-status').value;

  if (!name) { showAlert('project-error', 'Project name is required.'); return; }

  const btn = document.getElementById('project-save-btn');
  btn.disabled = true;

  try {
    if (editingProjectId) {
      await api.put(`/projects/${editingProjectId}`, { name, description: desc, status });
    } else {
      await api.post('/projects', { name, description: desc, status });
    }
    closeModal('project-modal');
    await loadProjects();
  } catch (err) {
    showAlert('project-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

async function deleteProject(id) {
  if (!confirm('Delete this project and all its tasks? This cannot be undone.')) return;
  try {
    await api.delete(`/projects/${id}`);
    await loadProjects();
  } catch (err) {
    alert(err.message);
  }
}

loadProjects();
