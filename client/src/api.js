export async function api(path, { method = 'GET', body, ...options } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    ...options,
    ...(body === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new Error('Cannot reach LeaveDesk. Check your connection and try again.');
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // A wrong password or the initial signed-out check can also return 401.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('session-expired'));
    }
    const error = new Error(data?.message || 'Request failed. Check that the server is running.');
    error.status = response.status;
    throw error;
  }
  if (!data) throw new Error('The server returned an unexpected response. Please try again.');
  return data;
}
