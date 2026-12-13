export type AccountRoleType = 'customer' | 'admin';

export interface CustomerPublic {
  id: string;
  email: string;
  role: 'customer';
  status: string;
  full_name?: string | null;
}

export type AdminRole = 'super_admin' | 'event_admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type AccountStatus = 'active' | 'suspended' | 'disabled';

export interface AdminPublic {
  id: string;
  email: string;
  full_name?: string | null;
  role: AdminRole;
  approval_status: ApprovalStatus;
  account_status: AccountStatus;
  approved_by?: string | null;
  approved_at?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'bearer';
}

export interface EventItem {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  event_date: string;
  ticket_price: string;
  total_seats: number;
  available_seats: number;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface EventCreatePayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  event_date: string;
  ticket_price: string;
  total_seats: number;
}

export interface EventUpdatePayload {
  event_code?: string;
  name?: string;
  venue?: string;
  category?: string;
  description?: string | null;
  event_date?: string;
  ticket_price?: string;
  total_seats?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
  min_price?: string;
  max_price?: string;
}

export interface EventSnapshot {
  event_code: string;
  name: string;
  venue: string;
  event_date: string;
  ticket_price: string;
}

export interface BookingItem {
  id: string;
  user_id: string;
  event_id: string;
  event_snapshot: EventSnapshot;
  tickets: number;
  ticket_price: string;
  total_price: string;
  booking_date: string;
  status: 'confirmed' | 'cancelled';
  cancelled_at?: string | null;
}

export interface StoredSession {
  token: string;
  roleType: AccountRoleType;
}
