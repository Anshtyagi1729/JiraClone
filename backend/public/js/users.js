// Only admins can access this page
if (!isAdmin()) window.location.href = '/dashboard.html';

initSidebar('users');

let users = [];
let editingUserId = null;
const currentUser = getUser();

async function loadUsers() {
  users = await api.get('/users');
  renderUsers();
}

function renderUsers() {
  const tbody = document.getElementById('users-body');
  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty"><p>No users found.</p></td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td>${esc(u.name)}</td>
      <td>${esc(u.email)}</td>
      <td>${roleBadge(u.role)}</td>
      <td>${formatDate(u.created_at)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-secondary btn-sm" onclick="openEditUser(${u.id})">Edit</button>
          ${u.id !== currentUser.id
            ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Delete</button>`
            : '<span class="text-muted" style="font-size:12px">You</span>'}
        </div>
      </td>
    </tr>
  `).join('');
}

function openNewUser() {
  editingUserId = null;
  document.getElementById('user-modal-title').textContent = 'New User';
  document.getElementById('user-save-btn').textContent    = 'Create';
  document.getElementById('user-name-input').value = '';
  document.getElementById('user-email').value      = '';
  document.getElementById('user-password').value   = '';
  document.getElementById('user-role-select').value = 'developer';
  document.getElementById('email-group').style.display    = 'block';
  document.getElementById('password-group').style.display = 'block';
  hideAlert('user-error');
  openModal('user-modal');
}

function openEditUser(id) {
  const u = users.find(x => x.id === id);
  if (!u) return;
  editingUserId = id;
  document.getElementById('user-modal-title').textContent = 'Edit User';
  document.getElementById('user-save-btn').textContent    = 'Save';
  document.getElementById('user-name-input').value     = u.name;
  document.getElementById('user-role-select').value    = u.role;
  document.getElementById('email-group').style.display    = 'none';
  document.getElementById('password-group').style.display = 'none';
  hideAlert('user-error');
  openModal('user-modal');
}

async function saveUser() {
  const name  = document.getElementById('user-name-input').value.trim();
  const email = document.getElementById('user-email').value.trim();
  const pass  = document.getElementById('user-password').value;
  const role  = document.getElementById('user-role-select').value;

  if (!name) { showAlert('user-error', 'Name is required.'); return; }
  if (!editingUserId && (!email || !pass)) {
    showAlert('user-error', 'Email and password are required.'); return;
  }

  const btn = document.getElementById('user-save-btn');
  btn.disabled = true;

  try {
    if (editingUserId) {
      await api.put(`/users/${editingUserId}`, { name, role });
    } else {
      await api.post('/users', { name, email, password: pass, role });
    }
    closeModal('user-modal');
    await loadUsers();
  } catch (err) {
    showAlert('user-error', err.message);
  } finally {
    btn.disabled = false;
  }
}

async function deleteUser(id) {
  if (!confirm('Delete this user?')) return;
  try {
    await api.delete(`/users/${id}`);
    await loadUsers();
  } catch (err) {
    alert(err.message);
  }
}

loadUsers();
