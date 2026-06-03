export async function getBaggage(token, bookingId) {
  const response = await fetch(`/api/baggage/${bookingId}`, {
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    }
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to fetch baggage details');
  }
  return data.data || [];
}

export async function registerBaggage(token, bookingId, weight, tagNumber) {
  const response = await fetch('/api/baggage', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ bookingId, weight, tagNumber })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Baggage registration failed');
  }
  return data.data;
}

export async function updateBaggageStatus(token, baggageId, status) {
  const response = await fetch(`/api/baggage/${baggageId}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ status })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to update baggage status');
  }
  return data.data;
}

