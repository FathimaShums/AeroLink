export async function createBooking(token, bookingData) {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(bookingData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Booking creation failed');
  }
  return data.data;
}

export async function cancelBooking(token, bookingId) {
  const response = await fetch(`/api/bookings/${bookingId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Booking cancellation failed');
  }
  return data;
}

export async function getBooking(token, bookingId) {
  const response = await fetch(`/api/bookings/${bookingId}`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Booking details not found');
  }
  return data.data;
}
