import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import {
  BudgetItem,
  ChecklistTask,
  CurrencyCode,
  EventDetailsUpdate,
  EventProject,
  EventType,
  ScheduleItem,
  StrategicWorkstream,
  TeamMember,
  TeamMemberType,
  WorkstreamPriority,
  WorkstreamStatus,
} from '../../../types/trikuma';
import { processEventImageFile } from '../../../utils/imageUpload';
import { EventThumbnail } from '../../ui/EventThumbnail';

const EVENT_TYPES: EventType[] = [
  'Corporate Summit',
  'Private Gala',
  'Wedding & Reception',
  'Product Launch',
  'Executive Retreat',
  'Community Gathering',
];

const WORKSTREAM_PRIORITIES: WorkstreamPriority[] = ['High', 'Medium', 'Low'];
const WORKSTREAM_STATUSES: WorkstreamStatus[] = [
  'Not Started',
  'In Progress',
  'Ready',
  'Blocked',
  'Completed',
];
const BUDGET_STATUSES: BudgetItem['status'][] = ['Confirmed', 'Quoted', 'Estimated'];
const CHECKLIST_PHASES: ChecklistTask['phase'][] = [
  '60+ Days Out',
  '30 Days Out',
  'Event Week',
  'Day Of',
];

const MEMBER_TYPES: TeamMemberType[] = [
  'Event Planner / Main Coordinator',
  'Team Lead',
  'Staff Member',
  'Volunteer',
  'External Vendor',
];

function computeMinutesBetween(start: string, end: string): number | null {
  const matchStart = /^(\d{2}):(\d{2})$/.exec(start.trim());
  const matchEnd = /^(\d{2}):(\d{2})$/.exec(end.trim());
  if (!matchStart || !matchEnd) return null;
  const sMins = Number(matchStart[1]) * 60 + Number(matchStart[2]);
  const eMins = Number(matchEnd[1]) * 60 + Number(matchEnd[2]);
  if (eMins <= sMins) return null;
  return eMins - sMins;
}

const inputClass =
  'w-full px-3 py-2 text-xs sm:text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]';
const labelClass = 'block text-xs font-medium text-[#38302B] mb-1';

// ── 1. Event Overview Editor ──────────────────────────────────────────────────

interface EventDetailsEditorProps {
  event: EventProject;
  currency: CurrencyCode;
  onSave: (details: EventDetailsUpdate) => void;
  onCancel: () => void;
}

export const EventDetailsEditor: React.FC<EventDetailsEditorProps> = ({
  event,
  currency,
  onSave,
  onCancel,
}) => {
  const [name, setName] = useState(event.name);
  const [type, setType] = useState<EventType>(event.type);
  const [date, setDate] = useState(event.date);
  const [location, setLocation] = useState(event.location);
  const [budget, setBudget] = useState(String(event.budget));
  const [guests, setGuests] = useState(String(event.guests));
  const [requirements, setRequirements] = useState(event.requirements);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | undefined>(
    event.thumbnailUrl
  );
  const [imageError, setImageError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    setIsProcessingImage(true);
    try {
      const dataUrl = await processEventImageFile(file);
      setThumbnailUrl(dataUrl);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Could not process the selected picture.'
      );
    } finally {
      setIsProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBudget = Number(budget);
    const parsedGuests = Number(guests);
    if (!name.trim()) {
      setError('Event name cannot be empty.');
      return;
    }
    if (!date.trim()) {
      setError('Event date is required.');
      return;
    }
    if (!location.trim()) {
      setError('Location / venue is required.');
      return;
    }
    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      setError('Available budget must be greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedGuests) || parsedGuests < 1) {
      setError('Expected guest count must be at least 1.');
      return;
    }
    setError(null);
    onSave({
      name: name.trim(),
      type,
      date: date.trim(),
      location: location.trim(),
      budget: Math.round(parsedBudget),
      guests: Math.round(parsedGuests),
      requirements:
        requirements.trim() || 'Standard production and hospitality best practices.',
      thumbnailUrl,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-4 border-t border-[#38302B]/10">
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="edit-evt-name" className={labelClass}>
            Event Name
          </label>
          <input
            id="edit-evt-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="edit-evt-type" className={labelClass}>
            Event Type
          </label>
          <select
            id="edit-evt-type"
            value={type}
            onChange={(e) => setType(e.target.value as EventType)}
            className={inputClass}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="edit-evt-date" className={labelClass}>
            Date
          </label>
          <input
            id="edit-evt-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </div>
        <div>
          <label htmlFor="edit-evt-location" className={labelClass}>
            Location / Venue
          </label>
          <input
            id="edit-evt-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="edit-evt-budget" className={labelClass}>
            Available Budget ({currency})
          </label>
          <input
            id="edit-evt-budget"
            type="number"
            min={1}
            step={50}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor="edit-evt-guests" className={labelClass}>
            Expected Guests
          </label>
          <input
            id="edit-evt-guests"
            type="number"
            min={1}
            step={1}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label htmlFor="edit-evt-req" className={labelClass}>
          Requirements &amp; Notes
        </label>
        <textarea
          id="edit-evt-req"
          rows={3}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          className={`${inputClass} resize-y`}
        />
      </div>

      <div className="p-3 rounded-xl bg-[#FAF5EF] border border-[#38302B]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <EventThumbnail
            src={thumbnailUrl}
            alt={name.trim() || 'Event cover'}
            title={name.trim() || 'Event cover'}
            className="w-16 h-12 rounded-lg"
          />
          <div>
            <p className="text-xs font-medium text-[#38302B]">Event Picture</p>
            <p className="text-[11px] text-[#6E625A]">
              Update or clear the cover photo displayed across cards.
            </p>
            {imageError && (
              <p role="alert" className="text-[11px] text-[#B5543A] mt-0.5">
                {imageError}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            id="edit-evt-picture"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="sr-only"
          />
          <label
            htmlFor="edit-evt-picture"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38302B]/15 bg-[#FFFDF9] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#C9785D]" />
            <span>
              {isProcessingImage
                ? 'Processing…'
                : thumbnailUrl
                ? 'Change Picture'
                : 'Add Picture'}
            </span>
          </label>
          {thumbnailUrl && (
            <button
              type="button"
              onClick={() => {
                setThumbnailUrl(undefined);
                setImageError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#38302B]/12 text-xs text-[#B5543A] hover:bg-[#FFFDF9] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          Save Event Details
        </button>
      </div>
    </form>
  );
};

// ── 2. Strategic Workstream Editor ────────────────────────────────────────────

interface WorkstreamEditorProps {
  initial?: StrategicWorkstream;
  onSave: (workstream: Omit<StrategicWorkstream, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export const WorkstreamEditor: React.FC<WorkstreamEditorProps> = ({
  initial,
  onSave,
  onCancel,
}) => {
  const [workstream, setWorkstream] = useState(initial?.workstream ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [objective, setObjective] = useState(initial?.objective ?? '');
  const [whyItMatters, setWhyItMatters] = useState(initial?.whyItMatters ?? '');
  const [activitiesText, setActivitiesText] = useState(
    (initial?.activities ?? []).join('\n')
  );
  const [deliverablesText, setDeliverablesText] = useState(
    (initial?.deliverables ?? []).join('\n')
  );
  const [dependenciesText, setDependenciesText] = useState(
    (initial?.dependencies ?? []).join(', ')
  );
  const [sequencingNote, setSequencingNote] = useState(initial?.sequencingNote ?? '');
  const [priority, setPriority] = useState<WorkstreamPriority>(
    initial?.priority ?? 'Medium'
  );
  const [status, setStatus] = useState<WorkstreamStatus>(
    initial?.status ?? 'Not Started'
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workstream.trim()) {
      setError('Workstream name is required.');
      return;
    }
    if (!description.trim() || !objective.trim()) {
      setError('Please include a short description and objective.');
      return;
    }
    const activities = activitiesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (activities.length === 0) {
      setError('Add at least one actionable activity (one per line).');
      return;
    }

    const deliverables = deliverablesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const dependencies = dependenciesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setError(null);
    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      workstream: workstream.trim(),
      description: description.trim(),
      objective: objective.trim(),
      whyItMatters:
        whyItMatters.trim() ||
        'Supports reliable execution and prevents last-minute coordination gaps.',
      activities,
      deliverables,
      dependencies,
      sequencingNote:
        sequencingNote.trim() ||
        'Complete prerequisite approvals before locking final vendor execution.',
      priority,
      status,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-[#FAF5EF] border border-[#38302B]/15 space-y-3.5"
    >
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-1">
          <label className={labelClass}>Workstream Name</label>
          <input
            type="text"
            value={workstream}
            onChange={(e) => setWorkstream(e.target.value)}
            placeholder="e.g., Guest Arrival & Flow"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as WorkstreamPriority)}
            className={inputClass}
          >
            {WORKSTREAM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as WorkstreamStatus)}
            className={inputClass}
          >
            {WORKSTREAM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Short Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What this workstream organizes..."
            className={`${inputClass} resize-y`}
          />
        </div>
        <div>
          <label className={labelClass}>Objective</label>
          <textarea
            rows={2}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Target outcome for this area..."
            className={`${inputClass} resize-y`}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Why It Matters</label>
        <input
          type="text"
          value={whyItMatters}
          onChange={(e) => setWhyItMatters(e.target.value)}
          placeholder="Plain-language explanation of impact on guests or operations..."
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Actionable Activities (one per line)</label>
          <textarea
            rows={3}
            value={activitiesText}
            onChange={(e) => setActivitiesText(e.target.value)}
            placeholder="List key planning activities..."
            className={`${inputClass} resize-y`}
          />
        </div>
        <div>
          <label className={labelClass}>Required Deliverables (one per line)</label>
          <textarea
            rows={3}
            value={deliverablesText}
            onChange={(e) => setDeliverablesText(e.target.value)}
            placeholder="Signed contract, seating map, menu sheet..."
            className={`${inputClass} resize-y`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Dependencies (comma-separated)</label>
          <input
            type="text"
            value={dependenciesText}
            onChange={(e) => setDependenciesText(e.target.value)}
            placeholder="e.g., Venue Floorplan, Fire Permit"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Why Sequencing Matters</label>
          <input
            type="text"
            value={sequencingNote}
            onChange={(e) => setSequencingNote(e.target.value)}
            placeholder="Explain what must happen before downstream tasks..."
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          {initial ? 'Save Workstream' : 'Add Workstream'}
        </button>
      </div>
    </form>
  );
};

// ── 3. Team Member Editor ─────────────────────────────────────────────────────

interface TeamMemberEditorProps {
  initial?: Partial<TeamMember>;
  submitLabel?: string;
  onSave: (member: Omit<TeamMember, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export const TeamMemberEditor: React.FC<TeamMemberEditorProps> = ({
  initial,
  submitLabel,
  onSave,
  onCancel,
}) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [memberType, setMemberType] = useState<TeamMemberType>(
    initial?.memberType ?? 'Team Lead'
  );
  const [role, setRole] = useState(initial?.role ?? '');
  const [responsibilities, setResponsibilities] = useState(
    initial?.responsibilities ?? ''
  );
  const [contact, setContact] = useState(initial?.contact ?? '');
  const [availability, setAvailability] = useState(initial?.availability ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Team member name is required.');
      return;
    }
    if (!role.trim()) {
      setError('Role or position is required.');
      return;
    }
    if (!responsibilities.trim()) {
      setError('Please describe their responsibilities.');
      return;
    }
    setError(null);
    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      name: name.trim(),
      memberType,
      role: role.trim(),
      responsibilities: responsibilities.trim(),
      ...(contact.trim() ? { contact: contact.trim() } : {}),
      ...(availability.trim() ? { availability: availability.trim() } : {}),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-[#FAF5EF] border border-[#38302B]/15 space-y-3"
    >
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Maya Lin"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Team Category</label>
          <select
            value={memberType}
            onChange={(e) => setMemberType(e.target.value as TeamMemberType)}
            className={inputClass}
          >
            {MEMBER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Role / Position</label>
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g., Front-of-House Lead"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Responsibilities</label>
        <textarea
          rows={2}
          value={responsibilities}
          onChange={(e) => setResponsibilities(e.target.value)}
          placeholder="Key tasks, stations, or coordination scope..."
          className={`${inputClass} resize-y`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Contact Information (Optional)</label>
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Phone, email, or radio channel"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Availability (Optional)</label>
          <input
            type="text"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            placeholder="e.g., Full day 08:00–22:00, Setup shift only"
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          {submitLabel ?? (initial?.id ? 'Save Team Member' : 'Add Team Member')}
        </button>
      </div>
    </form>
  );
};

// ── 4. Schedule Item Editor ───────────────────────────────────────────────────

interface ScheduleItemEditorProps {
  initial?: ScheduleItem;
  workstreams: StrategicWorkstream[];
  onSave: (item: Omit<ScheduleItem, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export const ScheduleItemEditor: React.FC<ScheduleItemEditorProps> = ({
  initial,
  workstreams,
  onSave,
  onCancel,
}) => {
  const [startTime, setStartTime] = useState(initial?.startTime ?? '18:00');
  const [endTime, setEndTime] = useState(initial?.endTime ?? '19:00');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [workstreamId, setWorkstreamId] = useState(initial?.workstreamId ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Schedule block title is required.');
      return;
    }
    const mins = computeMinutesBetween(startTime, endTime);
    if (mins === null) {
      setError('Enter valid 24h HH:MM times where end time is after start time.');
      return;
    }
    if (!location.trim()) {
      setError('Location is required.');
      return;
    }
    setError(null);
    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      ...(workstreamId ? { workstreamId } : {}),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      durationMinutes: mins,
      title: title.trim(),
      location: location.trim(),
      notes: notes.trim() || 'No additional notes.',
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-[#FAF5EF] border border-[#38302B]/15 space-y-3"
    >
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className={labelClass}>Start Time (24h)</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </div>
        <div>
          <label className={labelClass}>End Time (24h)</label>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Block Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Guest Arrival & Check-In"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Location</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Main Hall"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Linked Workstream</label>
          <select
            value={workstreamId}
            onChange={(e) => setWorkstreamId(e.target.value)}
            className={inputClass}
          >
            <option value="">Unlinked / General</option>
            {workstreams.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.workstream}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelClass}>Operational Notes</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Load-in instructions, buffers, or cue details..."
          className={inputClass}
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          {initial ? 'Save Block' : 'Add Block'}
        </button>
      </div>
    </form>
  );
};

// ── 4. Budget Item Editor ─────────────────────────────────────────────────────

interface BudgetItemEditorProps {
  initial?: BudgetItem;
  currency: CurrencyCode;
  workstreams: StrategicWorkstream[];
  onSave: (item: Omit<BudgetItem, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export const BudgetItemEditor: React.FC<BudgetItemEditorProps> = ({
  initial,
  currency,
  workstreams,
  onSave,
  onCancel,
}) => {
  const [category, setCategory] = useState(initial?.category ?? '');
  const [vendor, setVendor] = useState(initial?.vendor ?? '');
  const [allocated, setAllocated] = useState(
    initial !== undefined ? String(initial.allocated) : ''
  );
  const [committed, setCommitted] = useState(
    initial !== undefined ? String(initial.committed) : '0'
  );
  const [status, setStatus] = useState<BudgetItem['status']>(
    initial?.status ?? 'Estimated'
  );
  const [workstreamId, setWorkstreamId] = useState(initial?.workstreamId ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim()) {
      setError('Budget category is required.');
      return;
    }
    const allocNum = Number(allocated);
    const commNum = Number(committed || 0);
    if (!Number.isFinite(allocNum) || allocNum < 0) {
      setError('Allocated amount must be zero or positive.');
      return;
    }
    if (!Number.isFinite(commNum) || commNum < 0) {
      setError('Committed amount must be zero or positive.');
      return;
    }
    setError(null);
    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      ...(workstreamId ? { workstreamId } : {}),
      category: category.trim(),
      vendor: vendor.trim() || 'Vendor TBD',
      allocated: Math.round(allocNum),
      committed: Math.round(commNum),
      status,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-[#FAF5EF] border border-[#38302B]/15 space-y-3"
    >
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Category</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g., Catering & Beverage"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Vendor</label>
          <input
            type="text"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            placeholder="Vendor or studio name"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as BudgetItem['status'])}
            className={inputClass}
          >
            {BUDGET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Allocated ({currency})</label>
          <input
            type="number"
            min={0}
            step={50}
            value={allocated}
            onChange={(e) => setAllocated(e.target.value)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Committed ({currency})</label>
          <input
            type="number"
            min={0}
            step={50}
            value={committed}
            onChange={(e) => setCommitted(e.target.value)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>Linked Workstream</label>
          <select
            value={workstreamId}
            onChange={(e) => setWorkstreamId(e.target.value)}
            className={inputClass}
          >
            <option value="">Unlinked / General</option>
            {workstreams.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.workstream}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          {initial ? 'Save Category' : 'Add Category'}
        </button>
      </div>
    </form>
  );
};

// ── 6. Checklist Task Editor ──────────────────────────────────────────────────

interface ChecklistTaskEditorProps {
  initial: ChecklistTask;
  workstreams: StrategicWorkstream[];
  teamMembers: TeamMember[];
  onSave: (task: Omit<ChecklistTask, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export const ChecklistTaskEditor: React.FC<ChecklistTaskEditorProps> = ({
  initial,
  workstreams,
  teamMembers,
  onSave,
  onCancel,
}) => {
  const [title, setTitle] = useState(initial.title);
  const [phase, setPhase] = useState<ChecklistTask['phase']>(initial.phase);
  const [assignee, setAssignee] = useState(initial.assignee || 'Unassigned');
  const [dueDate, setDueDate] = useState(initial.dueDate);
  const [priority, setPriority] = useState<ChecklistTask['priority']>(initial.priority);
  const [workstreamId, setWorkstreamId] = useState(initial.workstreamId ?? '');
  const [error, setError] = useState<string | null>(null);

  const hasMatchingMember = teamMembers.some(
    (m) => m.name.toLowerCase() === assignee.trim().toLowerCase()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title cannot be empty.');
      return;
    }
    setError(null);
    onSave({
      id: initial.id,
      ...(workstreamId ? { workstreamId } : {}),
      title: title.trim(),
      phase,
      assignee: assignee.trim() || 'Unassigned',
      dueDate: dueDate || initial.dueDate,
      priority,
      completed: initial.completed,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3.5 rounded-xl bg-[#FAF5EF] border border-[#38302B]/15 space-y-3"
    >
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B5543A]">
          {error}
        </p>
      )}
      <div>
        <label className={labelClass}>Task Description</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className={labelClass}>Phase</label>
          <select
            value={phase}
            onChange={(e) => setPhase(e.target.value as ChecklistTask['phase'])}
            className={inputClass}
          >
            {CHECKLIST_PHASES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Assignee</label>
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className={inputClass}
          >
            <option value="Unassigned">Unassigned</option>
            {teamMembers.map((member) => (
              <option key={member.id} value={member.name}>
                {member.name} — {member.role}
              </option>
            ))}
            {assignee !== 'Unassigned' && !hasMatchingMember && (
              <option value={assignee}>{assignee}</option>
            )}
          </select>
        </div>
        <div>
          <label className={labelClass}>Due Date</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </div>
        <div>
          <label className={labelClass}>Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as ChecklistTask['priority'])}
            className={inputClass}
          >
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="sm:w-64">
          <select
            aria-label="Linked workstream"
            value={workstreamId}
            onChange={(e) => setWorkstreamId(e.target.value)}
            className={inputClass}
          >
            <option value="">Unlinked / General Task</option>
            {workstreams.map((ws) => (
              <option key={ws.id} value={ws.id}>
                Workstream: {ws.workstream}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
          >
            Save Task
          </button>
        </div>
      </div>
    </form>
  );
};
