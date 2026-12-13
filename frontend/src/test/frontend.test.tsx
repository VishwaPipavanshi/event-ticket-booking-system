import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

describe('Event Ticket Booking Frontend Workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('supports animated customer auth switching, registration, and login', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/register') && init?.method === 'POST') {
        return jsonResponse(
          {
            customer: {
              id: 'cust-1',
              email: 'jane@example.com',
              role: 'customer',
              status: 'active',
              full_name: 'Jane Doe',
            },
          },
          201,
        );
      }
      if (url.endsWith('/auth/login') && init?.method === 'POST') {
        return jsonResponse({ access_token: 'cust-token', token_type: 'bearer' }, 200);
      }
      if (url.endsWith('/auth/me')) {
        return jsonResponse({
          id: 'cust-1',
          email: 'jane@example.com',
          role: 'customer',
          status: 'active',
          full_name: 'Jane Doe',
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/auth');
    render(<App />);

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /create account/i }));
    expect(
      screen.getByRole('heading', { name: /create your account/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Jane Doe' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'jane@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'weak' },
    });
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create customer account/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /^upcoming events$/i }),
      ).toBeInTheDocument();
    });
  });

  it('shows pending approval view for unapproved administrator registrations', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/register') && init?.method === 'POST') {
        return jsonResponse(
          {
            admin: {
              id: 'adm-pending',
              email: 'newadmin@example.com',
              full_name: 'Alex Admin',
              role: 'event_admin',
              approval_status: 'pending',
              account_status: 'active',
            },
          },
          201,
        );
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/admin/auth');
    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: /request access/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Alex Admin' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'newadmin@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit admin application/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /approval pending/i })).toBeInTheDocument();
    });
  });

  it('displays events, disables Book when sold out or started, and confirms bookings', async () => {
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'cust-token', roleType: 'customer' }),
    );

    const events = [
      {
        id: 'evt-open',
        event_code: 'CON-101',
        name: 'Aurora Synth Night',
        venue: 'Grand Hall',
        category: 'concert',
        description: 'Live electronic showcase',
        event_date: futureDate,
        ticket_price: '45.00',
        total_seats: 100,
        available_seats: 8,
      },
      {
        id: 'evt-soldout',
        event_code: 'SPT-202',
        name: 'Finals Match',
        venue: 'City Stadium',
        category: 'sports',
        description: 'Championship game',
        event_date: futureDate,
        ticket_price: '75.00',
        total_seats: 50,
        available_seats: 0,
      },
      {
        id: 'evt-past',
        event_code: 'CNF-303',
        name: 'Morning Keynote',
        venue: 'Expo Room',
        category: 'conference',
        description: 'Already started',
        event_date: pastDate,
        ticket_price: '20.00',
        total_seats: 40,
        available_seats: 15,
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return jsonResponse({
          id: 'cust-1',
          email: 'jane@example.com',
          role: 'customer',
          status: 'active',
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events });
      }
      if (url.includes('/events/search')) {
        return jsonResponse({ events: [events[0]] });
      }
      if (url.endsWith('/events/evt-open/book') && init?.method === 'POST') {
        return jsonResponse(
          {
            booking: {
              id: 'book-1',
              user_id: 'cust-1',
              event_id: 'evt-open',
              event_snapshot: {
                event_code: 'CON-101',
                name: 'Aurora Synth Night',
                venue: 'Grand Hall',
                event_date: futureDate,
                ticket_price: '45.00',
              },
              tickets: 2,
              ticket_price: '45.00',
              total_price: '90.00',
              booking_date: new Date().toISOString(),
              status: 'confirmed',
              cancelled_at: null,
            },
          },
          201,
        );
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/events');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Aurora Synth Night')).toBeInTheDocument();
    });

    const soldOutCard = screen.getByTestId('event-card-evt-soldout');
    expect(within(soldOutCard).getByRole('button', { name: /sold out/i })).toBeDisabled();

    const startedCard = screen.getByTestId('event-card-evt-past');
    expect(within(startedCard).getByRole('button', { name: /event started/i })).toBeDisabled();

    const openCard = screen.getByTestId('event-card-evt-open');
    fireEvent.click(within(openCard).getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/number of tickets/i), {
      target: { value: '2' },
    });
    expect(within(dialog).getByText(/\$90\.00/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    });
  });

  it('shows Cancel button only on eligible bookings and updates cancelled booking', async () => {
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'cust-token', roleType: 'customer' }),
    );

    const bookings = [
      {
        id: 'book-active',
        user_id: 'cust-1',
        event_id: 'evt-1',
        event_snapshot: {
          event_code: 'CON-101',
          name: 'Aurora Synth Night',
          venue: 'Grand Hall',
          event_date: futureDate,
          ticket_price: '45.00',
        },
        tickets: 2,
        ticket_price: '45.00',
        total_price: '90.00',
        booking_date: new Date().toISOString(),
        status: 'confirmed',
        cancelled_at: null,
      },
      {
        id: 'book-cancelled',
        user_id: 'cust-1',
        event_id: 'evt-2',
        event_snapshot: {
          event_code: 'SPT-202',
          name: 'Finals Match',
          venue: 'City Stadium',
          event_date: futureDate,
          ticket_price: '50.00',
        },
        tickets: 1,
        ticket_price: '50.00',
        total_price: '50.00',
        booking_date: new Date().toISOString(),
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return jsonResponse({
          id: 'cust-1',
          email: 'jane@example.com',
          role: 'customer',
          status: 'active',
        });
      }
      if (url.endsWith('/bookings/me')) {
        return jsonResponse({ bookings });
      }
      if (url.endsWith('/bookings/book-active/cancel') && init?.method === 'POST') {
        return jsonResponse({
          booking: {
            ...bookings[0],
            status: 'cancelled',
            cancelled_at: new Date().toISOString(),
          },
        });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/bookings');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Aurora Synth Night')).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]);
    const confirmModal = screen.getByRole('dialog');
    fireEvent.click(within(confirmModal).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    });
  });

  it('supports super_admin event management and admin approvals', async () => {
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'admin-token', roleType: 'admin' }),
    );

    const events = [
      {
        id: 'evt-1',
        event_code: 'EVT-1',
        name: 'Tech Conference',
        venue: 'Hall A',
        category: 'conference',
        description: 'Annual summit',
        event_date: futureDate,
        ticket_price: '100.00',
        total_seats: 100,
        available_seats: 80,
      },
    ];

    const pendingAdmins = [
      {
        id: 'adm-2',
        email: 'pending@example.com',
        full_name: 'Pending Admin',
        role: 'event_admin',
        approval_status: 'pending',
        account_status: 'active',
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/me')) {
        return jsonResponse({
          id: 'super-1',
          email: 'super@example.com',
          full_name: 'Super Admin',
          role: 'super_admin',
          approval_status: 'approved',
          account_status: 'active',
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events });
      }
      if (url.includes('/admin/approvals') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ admins: pendingAdmins });
      }
      if (url.endsWith('/admin/approvals/adm-2') && init?.method === 'PATCH') {
        return jsonResponse({
          admin: {
            ...pendingAdmins[0],
            approval_status: 'approved',
            approved_by: 'super-1',
            approved_at: new Date().toISOString(),
          },
        });
      }
      if (url.endsWith('/events/evt-1/add-seats') && init?.method === 'POST') {
        return jsonResponse({
          event: { ...events[0], total_seats: 150, available_seats: 130 },
        });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/admin');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Tech Conference')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /add seats/i }));
    const seatDialog = screen.getByRole('dialog');
    fireEvent.change(within(seatDialog).getByLabelText(/seats to add/i), {
      target: { value: '50' },
    });
    fireEvent.click(within(seatDialog).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(screen.getByText(/130 \/ 150 seats/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /admin approvals/i }));
    await waitFor(() => {
      expect(screen.getByText('pending@example.com')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^approve$/i }));
    await waitFor(() => {
      expect(screen.getByText(/^approved$/i)).toBeInTheDocument();
    });
  });

  it('hides Admin Approvals tab for event_admin and supports creating and deleting events', async () => {
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'event-admin-token', roleType: 'admin' }),
    );

    const createdEvent = {
      id: 'evt-new',
      event_code: 'NEW-101',
      name: 'Indie Jazz Fest',
      venue: 'Blue Note',
      category: 'concert',
      description: 'Live jazz',
      event_date: futureDate,
      ticket_price: '35.00',
      total_seats: 120,
      available_seats: 120,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/me')) {
        return jsonResponse({
          id: 'evt-adm-1',
          email: 'evtadmin@example.com',
          full_name: 'Event Admin',
          role: 'event_admin',
          approval_status: 'approved',
          account_status: 'active',
        });
      }
      if (url.endsWith('/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ events: [] });
      }
      if (url.endsWith('/events') && init?.method === 'POST') {
        return jsonResponse({ event: createdEvent }, 201);
      }
      if (url.endsWith('/events/evt-new') && init?.method === 'DELETE') {
        return jsonResponse({
          message: 'Event deleted successfully',
          event: createdEvent,
        });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/admin');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/event manager/i)).toBeInTheDocument();
    });
    expect(
      screen.queryByRole('tab', { name: /admin approvals/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+ create event/i }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText(/event code/i), {
      target: { value: 'NEW-101' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/event name/i), {
      target: { value: 'Indie Jazz Fest' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/venue/i), {
      target: { value: 'Blue Note' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/event date/i), {
      target: { value: '2027-05-01' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/event time/i), {
      target: { value: '19:00' },
    });
    fireEvent.click(
      within(createDialog).getByRole('button', { name: /^create event$/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Indie Jazz Fest')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: /delete event/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText('Indie Jazz Fest')).not.toBeInTheDocument();
    });
  });

  it('lets visitors browse categories and events without login, puts Admin Portal in footer, and prompts sign-in on booking', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    window.history.pushState({}, '', '/');
    render(<App />);

    const header = screen.getByRole('banner');
    expect(within(header).queryByText(/admin portal/i)).not.toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('button', { name: /admin portal/i })).toBeInTheDocument();

    // Category cards (Music, Dance, Games) filter events immediately without signing in
    expect(screen.getByRole('heading', { name: /explore event categories/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /dance choreography nights/i }));

    await waitFor(() => {
      expect(screen.getByText('Rhythm & Motion Dance Gala')).toBeInTheDocument();
      expect(screen.queryByText('Neon Pulse Electronic Festival')).not.toBeInTheDocument();
    });

    // Attempting to book without signing in prompts Sign In to Book
    fireEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /sign in to book/i })).toBeInTheDocument();
  });

  it('renders QR ticket passes on My Bookings and auto-generates event codes in Admin Create modal', async () => {
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'cust-token', roleType: 'customer' }),
    );

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return jsonResponse({
          id: 'cust-1',
          email: 'jane@example.com',
          role: 'customer',
          status: 'active',
        });
      }
      if (url.endsWith('/bookings/me')) {
        return jsonResponse({
          bookings: [
            {
              id: 'book-qr-1',
              user_id: 'cust-1',
              event_id: 'evt-1',
              event_snapshot: {
                event_code: 'MUS-2027-101',
                name: 'Neon Pulse Electronic Festival',
                venue: 'Starlight Open Arena',
                event_date: futureDate,
                ticket_price: '65.00',
              },
              tickets: 2,
              ticket_price: '65.00',
              total_price: '130.00',
              booking_date: new Date().toISOString(),
              status: 'confirmed',
              cancelled_at: null,
            },
          ],
        });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/bookings');
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('img', {
          name: /qr ticket for neon pulse electronic festival/i,
        }),
      ).toBeInTheDocument();
    });

    cleanup();

    // Verify Admin Create Event modal auto-generates event code and uses themed custom dropdown
    window.localStorage.setItem(
      'stagepass_auth_session',
      JSON.stringify({ token: 'admin-token', roleType: 'admin' }),
    );
    const adminFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/me')) {
        return jsonResponse({
          id: 'adm-1',
          email: 'admin@example.com',
          role: 'event_admin',
          approval_status: 'approved',
          account_status: 'active',
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', adminFetch);

    window.history.pushState({}, '', '/admin');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /\+ create event/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /\+ create event/i }));
    const dialog = screen.getByRole('dialog');
    const codeInput = within(dialog).getByLabelText(/event code/i) as HTMLInputElement;
    expect(codeInput.value).toMatch(/^CON-\d{4}-\d{4}$/);

    // Custom themed dropdown switches category and auto-updates code prefix
    const categoryTrigger = within(dialog).getByRole('button', { name: /category/i });
    fireEvent.click(categoryTrigger);
    fireEvent.click(within(dialog).getByRole('option', { name: /dance/i }));
    expect(codeInput.value).toMatch(/^DAN-\d{4}-\d{4}$/);
  });
});
