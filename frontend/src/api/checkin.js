export async function checkinPassenger(token, bookingId, seatNumber) {
  const response = await fetch('/api/checkin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ bookingId, seatNumber })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Check-in failed');
  }
  return data.data; // contains boardingPass, seatNumber, status
}

export async function getCheckinDetails(token, bookingId) {
  const response = await fetch(`/api/checkin/${bookingId}`, {
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    }
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to fetch check-in details');
  }
  return data.data;
}
