import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarPlus, ImagePlus, Info, Trash2, Users } from 'lucide-react';
import {
  AppSettings,
  EventProject,
  EventType,
  TeamMember,
  TeamMemberType,
} from '../../types/trikuma';
import { formatCurrency, formatDisplayDate } from '../../utils/formatters';
import { processEventImageFile } from '../../utils/imageUpload';
import { EventThumbnail } from '../ui/EventThumbnail';
import { SurfaceCard } from '../ui/SurfaceCard';

interface CreateEventViewProps {
  settings: AppSettings;
  isGenerating?: boolean;
  onCreateEvent: (newEvent: EventProject) => void;
}

const EVENT_TYPES: EventType[] = [
  'Corporate Summit',
  'Private Gala',
  'Wedding & Reception',
  'Product Launch',
  'Executive Retreat',
  'Community Gathering',
];

const MEMBER_TYPES: TeamMemberType[] = [
  'Event Planner / Main Coordinator',
  'Team Lead',
  'Staff Member',
  'Volunteer',
  'External Vendor',
];

export const CreateEventView: React.FC<CreateEventViewProps> = ({
  settings,
  isGenerating = false,
  onCreateEvent,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<EventType>(settings.defaultEventType);
  const [date, setDate] = useState('2027-03-15');
  const [location, setLocation] = useState('');
  const [budgetInput, setBudgetInput] = useState('25000');
  const [guestsInput, setGuestsInput] = useState('120');
  const [requirements, setRequirements] = useState('');

  // Event picture upload state
  const [thumbnailUrl, setThumbnailUrl] = useState<string | undefined>(undefined);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Optional initial team members / volunteers staged at brief creation
  const [initialTeam, setInitialTeam] = useState<TeamMember[]>([]);
  const [memberName, setMemberName] = useState('');
  const [memberType, setMemberType] = useState<TeamMemberType>('Team Lead');
  const [memberRole, setMemberRole] = useState('');
  const [memberResp, setMemberResp] = useState('');
  const [teamDraftError, setTeamDraftError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);

  const parsedBudget = Math.max(0, Number(budgetInput) || 0);
  const parsedGuests = Math.max(1, Number(guestsInput) || 1);

  const briefMath = useMemo(() => {
    const contingency = Math.round(
      (parsedBudget * settings.defaultContingencyPct) / 100
    );
    const spendable = Math.max(0, parsedBudget - contingency);
    const perGuest = Math.round(parsedBudget / parsedGuests);
    return { contingency, spendable, perGuest };
  }, [parsedBudget, parsedGuests, settings.defaultContingencyPct]);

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

  const handleAddInitialTeamMember = () => {
    if (!memberName.trim() || !memberRole.trim()) {
      setTeamDraftError('Enter both a name and a role to add a team member.');
      return;
    }
    setTeamDraftError(null);
    setInitialTeam((prev) => [
      ...prev,
      {
        id: `tm-${Date.now()}-${prev.length}`,
        name: memberName.trim(),
        memberType,
        role: memberRole.trim(),
        responsibilities:
          memberResp.trim() || `Coordinate ${memberRole.trim()} duties.`,
      },
    ]);
    setMemberName('');
    setMemberRole('');
    setMemberResp('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter an event name.');
      return;
    }
    if (!date) {
      setFormError('Please choose a target event date.');
      return;
    }
    if (!location.trim()) {
      setFormError('Please specify a venue or city location.');
      return;
    }
    if (parsedBudget <= 0) {
      setFormError('Available budget must be greater than zero.');
      return;
    }
    if (parsedGuests <= 0) {
      setFormError('Expected guest count must be at least 1.');
      return;
    }

    setFormError(null);

    const newProject: EventProject = {
      id: `evt-${Date.now()}`,
      name: name.trim(),
      type,
      date,
      location: location.trim(),
      budget: parsedBudget,
      guests: parsedGuests,
      requirements:
        requirements.trim() || 'No additional constraints specified in initial brief.',
      status: 'Draft — Pending AI Workflow',
      isDemo: false,
      workflowOutcome: 'pending',
      revisionAttempts: 0,
      thumbnailUrl,
      createdAt: new Date().toISOString().slice(0, 10),
      teamMembers: initialTeam,
      staffingSuggestions: [],
      schedule: [],
      budgetItems: [],
      checklist: [],
      reviewFindings: [],
      agentDecomposition: [],
      agentActivity: [],
    };

    onCreateEvent(newProject);
  };

  const handleReset = () => {
    setName('');
    setType(settings.defaultEventType);
    setDate('2027-03-15');
    setLocation('');
    setBudgetInput('25000');
    setGuestsInput('120');
    setRequirements('');
    setThumbnailUrl(undefined);
    setImageError(null);
    setInitialTeam([]);
    setMemberName('');
    setMemberRole('');
    setMemberResp('');
    setTeamDraftError(null);
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#38302B] leading-tight">
          Create Event Brief
        </h1>
        <p className="text-sm text-[#6E625A] mt-1 leading-relaxed">
          Define your event parameters, cover picture, guest capacity, and optional
          starting team to stage a structured planning brief.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <SurfaceCard padding="lg" className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {formError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#C9785D]/10 border border-[#C9785D]/35 text-xs font-medium text-[#8B5E46]"
              >
                {formError}
              </div>
            )}

            <div>
              <label
                htmlFor="evt-name"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Event Name
              </label>
              <input
                id="evt-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Autumn Partner Dinner"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="evt-type"
                  className="block text-xs font-medium text-[#38302B] mb-1.5"
                >
                  Event Type
                </label>
                <select
                  id="evt-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as EventType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
                >
                  {EVENT_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="evt-date"
                  className="block text-xs font-medium text-[#38302B] mb-1.5"
                >
                  Event Date
                </label>
                <input
                  id="evt-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] font-mono focus:outline-none focus:border-[#C9785D]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="evt-location"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Location / Venue
              </label>
              <input
                id="evt-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Conservatory Hall, Portland OR"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="evt-budget"
                  className="block text-xs font-medium text-[#38302B] mb-1.5"
                >
                  Available Budget ({settings.currency})
                </label>
                <input
                  id="evt-budget"
                  type="number"
                  min={100}
                  step={100}
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] font-mono tabular-nums focus:outline-none focus:border-[#C9785D]"
                />
              </div>

              <div>
                <label
                  htmlFor="evt-guests"
                  className="block text-xs font-medium text-[#38302B] mb-1.5"
                >
                  Expected Guests
                </label>
                <input
                  id="evt-guests"
                  type="number"
                  min={1}
                  step={1}
                  value={guestsInput}
                  onChange={(e) => setGuestsInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] font-mono tabular-nums focus:outline-none focus:border-[#C9785D]"
                />
              </div>
            </div>

            {/* Event Picture Upload */}
            <div className="pt-2 border-t border-[#38302B]/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="evt-picture"
                  className="block text-xs font-medium text-[#38302B]"
                >
                  Event Picture (Optional)
                </label>
                {thumbnailUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setThumbnailUrl(undefined);
                      setImageError(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#B5543A] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove Picture</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3 rounded-xl bg-[#FAF5EF] border border-[#38302B]/12">
                <EventThumbnail
                  src={thumbnailUrl}
                  alt={name.trim() || 'Event cover preview'}
                  title={name.trim() || 'Event cover preview'}
                  className="w-24 h-16 rounded-lg"
                />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs text-[#6E625A]">
                    Upload a venue photo or mood-board image to identify this event across
                    your dashboard and plan.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      id="evt-picture"
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                    <label
                      htmlFor="evt-picture"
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
                    <span className="text-[11px] text-[#8B5E46]">
                      JPG, PNG or WebP
                    </span>
                  </div>
                  {imageError && (
                    <p role="alert" className="text-xs text-[#B5543A]">
                      {imageError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="evt-requirements"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Additional Requirements
              </label>
              <textarea
                id="evt-requirements"
                rows={4}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="Dietary restrictions, accessibility needs, AV setup, preferred atmosphere, weather contingencies..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D] resize-y leading-relaxed"
              />
            </div>

            {/* Optional Starting Team & Volunteers */}
            <div className="pt-2 border-t border-[#38302B]/10 space-y-3">
              <div>
                <p className="text-xs font-medium text-[#38302B] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#8B5E46]" />
                  <span>Starting Staff &amp; Volunteers (Optional)</span>
                </p>
                <p className="text-xs text-[#6E625A] mt-0.5">
                  Add known coordinators, staff, or volunteers so AI agents can tailor
                  staffing suggestions and checklist reviews accurately.
                </p>
              </div>

              {initialTeam.length > 0 && (
                <ul className="space-y-1.5">
                  {initialTeam.map((tm) => (
                    <li
                      key={tm.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF5EF] border border-[#38302B]/10 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#38302B]">{tm.name}</span>
                        <span className="text-[#8B5E46]"> · {tm.role}</span>
                        <span className="text-[#6E625A]"> ({tm.memberType})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setInitialTeam((prev) => prev.filter((item) => item.id !== tm.id))
                        }
                        aria-label={`Remove ${tm.name}`}
                        className="text-[#6E625A] hover:text-[#B5543A] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {teamDraftError && (
                <p role="alert" className="text-xs text-[#B5543A]">
                  {teamDraftError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Person or group name"
                  aria-label="Team member name"
                  className="px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
                />
                <select
                  value={memberType}
                  onChange={(e) => setMemberType(e.target.value as TeamMemberType)}
                  aria-label="Team member type"
                  className="px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
                >
                  {MEMBER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  placeholder="Role (e.g., AV Lead)"
                  aria-label="Team member role"
                  className="px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={memberResp}
                  onChange={(e) => setMemberResp(e.target.value)}
                  placeholder="Responsibilities (optional)"
                  aria-label="Team member responsibilities"
                  className="flex-1 px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
                />
                <button
                  type="button"
                  onClick={handleAddInitialTeamMember}
                  className="px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Add Person
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#38302B]/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 rounded-lg border border-[#38302B]/15 text-sm font-medium text-[#6E625A] hover:text-[#38302B] hover:bg-[#E8D8C8]/30 transition-colors cursor-pointer"
              >
                Reset Fields
              </button>

              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-sm font-medium hover:bg-[#B5654B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] cursor-pointer whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>{isGenerating ? 'Running Agents…' : 'Generate Plan'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </SurfaceCard>

        {/* Live Summary Rail */}
        <div className="lg:col-span-5 space-y-4">
          <SurfaceCard padding="md">
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Brief Summary
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Real-time envelope calculation from your inputs
            </p>

            <div className="mt-4 pt-4 border-t border-[#38302B]/10 space-y-3">
              <div className="flex items-start gap-3">
                <EventThumbnail
                  src={thumbnailUrl}
                  alt={name.trim() || 'Event preview'}
                  title={name.trim() || 'Event preview'}
                  className="w-16 h-12 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#38302B] truncate">
                    {name.trim() || 'Untitled Event Brief'}
                  </p>
                  <p className="text-xs text-[#6E625A] mt-0.5">
                    {type} · {formatDisplayDate(date)} · {location.trim() || 'Location TBD'}
                  </p>
                </div>
              </div>

              <dl className="pt-3 border-t border-[#38302B]/8 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[#6E625A]">Available Budget</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#38302B]">
                    {formatCurrency(parsedBudget, settings.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6E625A]">
                    Contingency Buffer ({settings.defaultContingencyPct}%)
                  </dt>
                  <dd className="font-mono tabular-nums text-[#8B5E46]">
                    {formatCurrency(briefMath.contingency, settings.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6E625A]">Net Vendor Allocation</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#38302B]">
                    {formatCurrency(briefMath.spendable, settings.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6E625A]">Confirmed Starting Team</dt>
                  <dd className="font-mono tabular-nums text-[#38302B]">
                    {initialTeam.length} {initialTeam.length === 1 ? 'person' : 'people'}
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#38302B]/8">
                  <dt className="text-[#6E625A]">Estimated Budget / Guest</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#C9785D]">
                    {formatCurrency(briefMath.perGuest, settings.currency)}
                  </dd>
                </div>
              </dl>
            </div>
          </SurfaceCard>

          <SurfaceCard padding="md" className="bg-[#E8D8C8]/30">
            <div className="flex items-start gap-3">
              <Info className="w-4 h-4 text-[#8B5E46] shrink-0 mt-0.5" />
              <div className="space-y-2 text-xs text-[#38302B] leading-relaxed">
                <p className="font-medium">Gemini Multi-Agent Workflow</p>
                <p className="text-[#6E625A]">
                  Clicking <span className="font-medium text-[#38302B]">Generate Plan</span>{' '}
                  launches Trikuma&apos;s three-agent pipeline: Mastermind structures
                  workstreams, Workhorse builds the schedule, budget, checklist, and
                  suggested staffing roles, and Devil&apos;s Advocate reviews for risks.
                </p>
                <p className="text-[#6E625A]">
                  Suggested staffing roles stay clearly marked as suggestions until you
                  confirm or assign real people.
                </p>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
};
