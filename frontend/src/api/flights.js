export async function getFlights() {
  const response = await fetch('/api/flights');
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to fetch flights');
  }
  return data.data || [];
}

export async function getFlightDetails(flightId) {
  const response = await fetch(`/api/flights/${flightId}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to fetch flight details');
  }
  return data.data;
}

export async function createFlight(token, flightData) {
  const response = await fetch('/api/flights', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(flightData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to create flight');
  }
  return data.data;
}
