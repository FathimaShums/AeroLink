export async function login(username, password) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Login failed');
  }
  return data; // returns { success: true, data: { token, username, role } }
}

export async function register(username, password, role = 'passenger') {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, role })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Registration failed');
  }
  return data; // returns { success: true, data: { username, role } }
}
