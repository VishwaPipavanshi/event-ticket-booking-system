import { useEffect, useState, type FormEvent } from 'react';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listAdminApprovals,
  listUpcomingEvents,
  updateAdminApproval,
  updateEvent,
} from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CustomSelect } from '../components/CustomSelect';
import { ShieldIcon, TicketIcon, XIcon } from '../components/Icons';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from '../context/useAuth';
import { EVENT_CATEGORIES, generateEventCode } from '../data/showcaseEvents';
import type { AdminPublic, EventItem } from '../types/api';

interface AdminDashboardPageProps {
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const CATEGORY_OPTIONS = EVENT_CATEGORIES.map((cat) => ({
  value: cat.id,
  label: cat.label,
}));

const TIME_PRESETS = ['10:00', '17:00', '18:30', '19:30', '20:30'];

function splitLocalDateTime(isoString: string): { date: string; time: string } {
  const date = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
      date.getDate(),
    )}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

function getTodayDateString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate(),
  )}`;
}

export function AdminDashboardPage({ onToast }: AdminDashboardPageProps) {
  const { token, admin } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';

  const [activeTab, setActiveTab] = useState<'events' | 'approvals'>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [approvals, setApprovals] = useState<AdminPublic[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [formCode, setFormCode] = useState('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [formName, setFormName] = useState('');
  const [formVenue, setFormVenue] = useState('');
  const [formCategory, setFormCategory] = useState('concert');
  const [formDescription, setFormDescription] = useState('');
  const [formDateOnly, setFormDateOnly] = useState('');
  const [formTimeOnly, setFormTimeOnly] = useState('19:30');
  const [formPrice, setFormPrice] = useState('25.00');
  const [formSeats, setFormSeats] = useState('100');
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('50');
  const [isAddingSeats, setIsAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    async function init() {
      if (!token) {
        return;
      }
      try {
        const eventsList = await listUpcomingEvents(token);
        if (!cancelled) {
          setEvents(eventsList);
        }
        if (isSuperAdmin) {
          const adminsList = await listAdminApprovals(token);
          if (!cancelled) {
            setApprovals(adminsList);
          }
        }
      } catch (err) {
        if (!cancelled) {
          onToast(
            'error',
            err instanceof Error ? err.message : 'Failed to load admin data.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [token, isSuperAdmin, onToast]);

  const openCreateModal = () => {
    setEditingEvent(null);
    const defaultCategory = 'concert';
    setFormCategory(defaultCategory);
    setFormCode(generateEventCode(defaultCategory));
    setCodeManuallyEdited(false);
    setFormName('');
    setFormVenue('');
    setFormDescription('');
    setFormDateOnly('');
    setFormTimeOnly('19:30');
    setFormPrice('49.99');
    setFormSeats('100');
    setEventModalOpen(true);
  };

  const openEditModal = (evt: EventItem) => {
    setEditingEvent(evt);
    setFormCode(evt.event_code);
    setCodeManuallyEdited(true);
    setFormName(evt.name);
    setFormVenue(evt.venue);
    setFormCategory(evt.category);
    setFormDescription(evt.description || '');
    const parts = splitLocalDateTime(evt.event_date);
    setFormDateOnly(parts.date);
    setFormTimeOnly(parts.time);
    setFormPrice(String(evt.ticket_price));
    setFormSeats(String(evt.total_seats));
    setEventModalOpen(true);
  };

  const handleCategoryChange = (nextCategory: string) => {
    setFormCategory(nextCategory);
    if (!editingEvent && !codeManuallyEdited) {
      setFormCode(generateEventCode(nextCategory));
    }
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      return;
    }
    const totalSeats = Number(formSeats);
    if (!Number.isInteger(totalSeats) || totalSeats < 1) {
      onToast('error', 'Total seats must be a whole number of at least 1.');
      return;
    }

    setIsSavingEvent(true);
    try {
      const isoDate = new Date(`${formDateOnly}T${formTimeOnly}`).toISOString();
      if (editingEvent) {
        const updated = await updateEvent(token, editingEvent.id, {
          event_code: formCode.trim(),
          name: formName.trim(),
          venue: formVenue.trim(),
          category: formCategory,
          description: formDescription.trim() || null,
          event_date: isoDate,
          ticket_price: formPrice,
          total_seats: totalSeats,
        });
        setEvents((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        onToast('success', `Updated ${updated.name}.`);
      } else {
        const created = await createEvent(token, {
          event_code: formCode.trim(),
          name: formName.trim(),
          venue: formVenue.trim(),
          category: formCategory,
          description: formDescription.trim() || null,
          event_date: isoDate,
          ticket_price: formPrice,
          total_seats: totalSeats,
        });
        setEvents((prev) => [...prev, created]);
        onToast('success', `Created ${created.name}.`);
      }
      setEventModalOpen(false);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Could not save event.',
      );
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleAddSeatsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !seatTarget) {
      return;
    }
    const seats = Number(seatsToAdd);
    if (!Number.isInteger(seats) || seats < 1) {
      onToast('error', 'Seats to add must be at least 1.');
      return;
    }
    setIsAddingSeats(true);
    try {
      const updated = await addEventSeats(token, seatTarget.id, seats);
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      onToast('success', `Added ${seats} seats to ${updated.name}.`);
      setSeatTarget(null);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Could not add seats.',
      );
    } finally {
      setIsAddingSeats(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteEvent(token, deleteTarget.id);
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      onToast('success', `Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Could not delete event.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleApprovalDecision = async (
    targetId: string,
    decision: 'approved' | 'rejected',
  ) => {
    if (!token) {
      return;
    }
    try {
      const updated = await updateAdminApproval(token, targetId, decision);
      setApprovals((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      onToast('success', `Administrator ${updated.email} marked ${decision}.`);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update approval.',
      );
    }
  };

  const totalSeatsCount = events.reduce((acc, e) => acc + e.total_seats, 0);
  const availableSeatsCount = events.reduce(
    (acc, e) => acc + e.available_seats,
    0,
  );
  const pendingCount = approvals.filter(
    (a) => a.approval_status === 'pending',
  ).length;

  return (
    <div className="bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="animate-fade-up animate-gradient-flow flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-violet-950 p-6 text-white shadow-xl">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-violet-300 uppercase">
              <ShieldIcon className="h-4 w-4" />
              {admin?.role}
            </span>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">
              Administrator Dashboard
            </h1>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5"
          >
            + Create Event
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="animate-fade-up stagger-1 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Upcoming Events
            </span>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {events.length}
            </p>
          </div>
          <div className="animate-fade-up stagger-2 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Seats Available / Total
            </span>
            <p className="mt-2 text-3xl font-extrabold text-indigo-700">
              {availableSeatsCount} / {totalSeatsCount}
            </p>
          </div>
          <div className="animate-fade-up stagger-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              {isSuperAdmin ? 'Pending Admin Requests' : 'Role Permissions'}
            </span>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {isSuperAdmin ? pendingCount : 'Event Manager'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Admin sections"
          className="mt-8 flex gap-2 border-b border-slate-200 pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'events'}
            onClick={() => setActiveTab('events')}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'events'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Manage Events
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'approvals'}
              onClick={() => setActiveTab('approvals')}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                activeTab === 'approvals'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Admin Approvals ({pendingCount})
            </button>
          )}
        </div>

        {isLoading ? (
          <LoadingSpinner label="Loading administrator workspace..." />
        ) : activeTab === 'events' ? (
          <div className="animate-panel-switch mt-6 space-y-4">
            {events.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <TicketIcon className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-600">
                  No upcoming events found. Create your first event to begin.
                </p>
              </div>
            ) : (
              events.map((evt) => (
                <div
                  key={evt.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                        {evt.event_code}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 capitalize">
                        {evt.category}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">
                      {evt.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {evt.venue} • {new Date(evt.event_date).toLocaleString()}{' '}
                      • ${Number(evt.ticket_price).toFixed(2)} •{' '}
                      <span className="font-semibold text-slate-900">
                        {evt.available_seats} / {evt.total_seats} seats
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSeatTarget(evt);
                        setSeatsToAdd('50');
                      }}
                      className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      Add Seats
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(evt)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(evt)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="animate-panel-switch mt-6 space-y-4">
            {approvals.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
                No administrator applications found.
              </div>
            ) : (
              approvals.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {item.full_name || 'Administrator Applicant'}
                    </p>
                    <p className="text-sm text-slate-600">{item.email}</p>
                    <div className="mt-2 flex gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                        {item.role}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 capitalize ${
                          item.approval_status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.approval_status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.approval_status}
                      </span>
                    </div>
                  </div>

                  {item.approval_status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalDecision(item.id, 'approved')
                        }
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalDecision(item.id, 'rejected')
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {eventModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          >
            <div className="animate-scale-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <div className="animate-gradient-flow h-1.5 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />
              <div className="p-6">
                <div className="flex items-center justify-between">
                  <h2
                    id="event-modal-title"
                    className="text-xl font-bold text-slate-900"
                  >
                    {editingEvent ? 'Update Event' : 'Create New Event'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEventModalOpen(false)}
                    aria-label="Close event dialog"
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <XIcon />
                  </button>
                </div>

                <form onSubmit={handleSaveEvent} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label
                          htmlFor="evt-code"
                          className="block text-xs font-semibold text-slate-600"
                        >
                          Event Code (Auto-generated)
                        </label>
                        {!editingEvent && (
                          <button
                            type="button"
                            onClick={() => {
                              setCodeManuallyEdited(false);
                              setFormCode(generateEventCode(formCategory));
                            }}
                            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                          >
                            Regenerate
                          </button>
                        )}
                      </div>
                      <input
                        id="evt-code"
                        required
                        value={formCode}
                        onChange={(e) => {
                          setCodeManuallyEdited(true);
                          setFormCode(e.target.value);
                        }}
                        placeholder="CON-2026-4821"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <CustomSelect
                        id="evt-category"
                        label="Category"
                        value={formCategory}
                        options={CATEGORY_OPTIONS}
                        onChange={handleCategoryChange}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="evt-name"
                      className="mb-1 block text-xs font-semibold text-slate-600"
                    >
                      Event Name
                    </label>
                    <input
                      id="evt-name"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="evt-venue"
                      className="mb-1 block text-xs font-semibold text-slate-600"
                    >
                      Venue
                    </label>
                    <input
                      id="evt-venue"
                      required
                      value={formVenue}
                      onChange={(e) => setFormVenue(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="evt-date-only"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Event Date
                        </label>
                        <input
                          id="evt-date-only"
                          type="date"
                          min={getTodayDateString()}
                          required
                          value={formDateOnly}
                          onChange={(e) => setFormDateOnly(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="evt-time-only"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Event Time
                        </label>
                        <input
                          id="evt-time-only"
                          type="time"
                          required
                          value={formTimeOnly}
                          onChange={(e) => setFormTimeOnly(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold text-slate-500">
                        Quick time:
                      </span>
                      {TIME_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFormTimeOnly(preset)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                            formTimeOnly === preset
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="evt-price"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Ticket Price ($)
                      </label>
                      <input
                        id="evt-price"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formPrice}
                        onChange={(e) => setFormPrice(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="evt-seats"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Total Seats
                      </label>
                      <input
                        id="evt-seats"
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={formSeats}
                        onChange={(e) => setFormSeats(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="evt-desc"
                      className="mb-1 block text-xs font-semibold text-slate-600"
                    >
                      Description
                    </label>
                    <textarea
                      id="evt-desc"
                      rows={3}
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setEventModalOpen(false)}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingEvent}
                      className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-60"
                    >
                      {isSavingEvent
                        ? 'Saving...'
                        : editingEvent
                          ? 'Save Changes'
                          : 'Create Event'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {seatTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-seats-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          >
            <div className="animate-scale-in w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2
                id="add-seats-title"
                className="text-lg font-bold text-slate-900"
              >
                Add Seats — {seatTarget.name}
              </h2>
              <form onSubmit={handleAddSeatsSubmit} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="seats-to-add"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    Seats to add
                  </label>
                  <input
                    id="seats-to-add"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={seatsToAdd}
                    onChange={(e) => setSeatsToAdd(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSeatTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingSeats}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                  >
                    {isAddingSeats ? 'Adding...' : 'Add Seats'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Event?"
          description={
            deleteTarget
              ? `Soft-delete "${deleteTarget.name}" (${deleteTarget.event_code})? It will no longer appear in upcoming listings.`
              : ''
          }
          confirmLabel="Delete Event"
          cancelLabel="Keep Event"
          isSubmitting={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </div>
  );
}
