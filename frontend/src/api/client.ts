import type {
  AdminPublic,
  ApprovalStatus,
  BookingItem,
  CustomerPublic,
  EventCreatePayload,
  EventItem,
  EventSearchFilters,
  EventUpdatePayload,
  TokenResponse,
} from '../types/api';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'
).replace(/\/$/, '');

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function extractErrorMessage(data: unknown, fallbackStatus: number): string {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (first && typeof first === 'object' && 'msg' in first) {
        return String((first as { msg: unknown }).msg);
      }
    }
  }
  return `Request failed with status ${fallbackStatus}`;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the server. Please check your connection and backend URL.',
      0,
    );
  }

  let parsed: unknown;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    parsed = await response.json().catch(() => null);
  } else {
    const raw = await response.text().catch(() => '');
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    throw new ApiClientError(
      extractErrorMessage(parsed, response.status),
      response.status,
    );
  }

  return parsed as T;
}

export async function registerCustomer(payload: {
  email: string;
  password: string;
  full_name?: string;
}): Promise<CustomerPublic> {
  const data = await request<{ customer: CustomerPublic }>('/auth/register', {
    method: 'POST',
    body: payload,
  });
  return data.customer;
}

export async function loginCustomer(payload: {
  email: string;
  password: string;
}): Promise<TokenResponse> {
  return request<TokenResponse>('/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchCurrentCustomer(
  token: string,
): Promise<CustomerPublic> {
  return request<CustomerPublic>('/auth/me', { token });
}

export async function registerAdmin(payload: {
  email: string;
  password: string;
  full_name?: string;
}): Promise<AdminPublic> {
  const data = await request<{ admin: AdminPublic }>('/admin/auth/register', {
    method: 'POST',
    body: payload,
  });
  return data.admin;
}

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<TokenResponse> {
  return request<TokenResponse>('/admin/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchCurrentAdmin(token: string): Promise<AdminPublic> {
  return request<AdminPublic>('/admin/auth/me', { token });
}

export async function listAdminApprovals(
  token: string,
  approvalStatus?: ApprovalStatus,
): Promise<AdminPublic[]> {
  const query = approvalStatus ? `?approval_status=${approvalStatus}` : '';
  const data = await request<{ admins: AdminPublic[] }>(
    `/admin/approvals${query}`,
    { token },
  );
  return data.admins;
}

export async function updateAdminApproval(
  token: string,
  adminId: string,
  approvalStatus: 'approved' | 'rejected',
): Promise<AdminPublic> {
  const data = await request<{ admin: AdminPublic }>(
    `/admin/approvals/${adminId}`,
    {
      method: 'PATCH',
      token,
      body: { approval_status: approvalStatus },
    },
  );
  return data.admin;
}

export async function listUpcomingEvents(token: string): Promise<EventItem[]> {
  const data = await request<{ events: EventItem[] }>('/events', { token });
  return data.events;
}

export async function searchEvents(
  token: string,
  filters: EventSearchFilters,
): Promise<EventItem[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value.trim() !== '') {
      params.set(key, value.trim());
    }
  }
  const qs = params.toString();
  const path = qs ? `/events/search?${qs}` : '/events/search';
  const data = await request<{ events: EventItem[] }>(path, { token });
  return data.events;
}

export async function getEventDetails(
  token: string,
  eventId: string,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(`/events/${eventId}`, {
    token,
  });
  return data.event;
}

export async function createEvent(
  token: string,
  payload: EventCreatePayload,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>('/events', {
    method: 'POST',
    token,
    body: payload,
  });
  return data.event;
}

export async function updateEvent(
  token: string,
  eventId: string,
  payload: EventUpdatePayload,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'PUT',
    token,
    body: payload,
  });
  return data.event;
}

export async function deleteEvent(
  token: string,
  eventId: string,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(`/events/${eventId}`, {
    method: 'DELETE',
    token,
  });
  return data.event;
}

export async function addEventSeats(
  token: string,
  eventId: string,
  seats: number,
): Promise<EventItem> {
  const data = await request<{ event: EventItem }>(
    `/events/${eventId}/add-seats`,
    {
      method: 'POST',
      token,
      body: { seats },
    },
  );
  return data.event;
}

export async function bookEventTickets(
  token: string,
  eventId: string,
  tickets: number,
  idempotencyKey?: string,
): Promise<BookingItem> {
  const data = await request<{ booking: BookingItem }>(
    `/events/${eventId}/book`,
    {
      method: 'POST',
      token,
      body: { tickets },
      headers: {
        'Idempotency-Key': idempotencyKey || generateIdempotencyKey(),
      },
    },
  );
  return data.booking;
}

export async function listMyBookings(token: string): Promise<BookingItem[]> {
  const data = await request<{ bookings: BookingItem[] }>('/bookings/me', {
    token,
  });
  return data.bookings;
}

export async function cancelBooking(
  token: string,
  bookingId: string,
): Promise<BookingItem> {
  const data = await request<{ booking: BookingItem }>(
    `/bookings/${bookingId}/cancel`,
    {
      method: 'POST',
      token,
    },
  );
  return data.booking;
}
