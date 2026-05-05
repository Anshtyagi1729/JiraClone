// Redirect logged-in users straight to dashboard
if (getToken()) window.location.href = '/dashboard.html';

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert('login-error');

  const btn = document.getElementById('login-btn');
  btn.disabled = true;
  btn.textContent = 'Signing in...';

  try {
    const email    = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const data = await api.post('/auth/login', { email, password });

    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    window.location.href = '/dashboard.html';
  } catch (err) {
    showAlert('login-error', err.message);
    btn.disabled = false;
    btn.textContent = 'Sign in';
  }
});
