import { EventProject, ReviewFinding } from '../types/trikuma';

export const STAFFING_SYNC_FINDING_ID = 'rev-staffing-sync';

/**
 * Evaluates live Event Team & Staffing + Checklist Assignments against the latest
 * saved EventProject state so Devil's Advocate findings stay current after manual edits.
 */
export function evaluateStaffingReviewFinding(event: EventProject): ReviewFinding {
  const members = event.teamMembers ?? [];
  const suggestions = event.staffingSuggestions ?? [];
  const checklist = event.checklist ?? [];

  if (members.length === 0) {
    const pendingRoles = suggestions.filter((s) => s.status === 'suggested').length;
    return {
      id: STAFFING_SYNC_FINDING_ID,
      severity: 'Advisory',
      area: 'Team & Staffing',
      title: 'Staffing assignments need confirmation',
      detail:
        pendingRoles > 0
          ? `No confirmed team members have been added yet, and ${pendingRoles} AI-suggested role${
              pendingRoles === 1 ? ' remains' : 's remain'
            } unconfirmed. Add confirmed coordinators, staff, or volunteers rather than assuming coverage.`
          : 'No team members or volunteer leads have been recorded yet. Staffing assignments and task owners need confirmation.',
      recommendation:
        'Add confirmed team members in Section 03 (Event Team & Staffing) or accept suggested roles and assign checklist owners.',
      resolved: false,
    };
  }

  const unassignedTasks = checklist.filter(
    (t) => !t.assignee || t.assignee.trim().toLowerCase() === 'unassigned'
  );
  const unassignedHighOrDayOf = unassignedTasks.filter(
    (t) => t.priority === 'High' || t.phase === 'Day Of'
  );

  // Check concentration / simultaneous load on a single person
  const taskCountsByAssignee = new Map<string, number>();
  const dayOfOrHighCountsByAssignee = new Map<string, number>();
  for (const task of checklist) {
    const name = task.assignee?.trim();
    if (!name || name.toLowerCase() === 'unassigned') continue;
    taskCountsByAssignee.set(name, (taskCountsByAssignee.get(name) ?? 0) + 1);
    if (task.phase === 'Day Of' || task.priority === 'High') {
      dayOfOrHighCountsByAssignee.set(
        name,
        (dayOfOrHighCountsByAssignee.get(name) ?? 0) + 1
      );
    }
  }

  const overloadedPeople: string[] = [];
  for (const [person, highCount] of dayOfOrHighCountsByAssignee.entries()) {
    const totalCount = taskCountsByAssignee.get(person) ?? 0;
    if (
      (checklist.length >= 4 && totalCount >= Math.ceil(checklist.length * 0.65)) ||
      highCount >= 4
    ) {
      overloadedPeople.push(`${person} (${totalCount} tasks, ${highCount} high-priority/day-of)`);
    }
  }

  // Check uncovered high-priority suggested roles
  const memberRoleBlob = members
    .map((m) => `${m.role} ${m.responsibilities} ${m.memberType}`.toLowerCase())
    .join(' | ');
  const uncoveredHighSuggested = suggestions.filter((s) => {
    if (s.status !== 'suggested' || s.priority !== 'High') return false;
    const keywords = s.role
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);
    return !keywords.some((kw) => memberRoleBlob.includes(kw));
  });

  // Check capacity vs guest count
  const needsLargerVolunteerCapacity =
    event.guests >= 150 &&
    members.length <= 2 &&
    !members.some((m) => m.memberType === 'Volunteer' || m.memberType === 'Staff Member');

  const issues: string[] = [];
  if (unassignedHighOrDayOf.length > 0) {
    issues.push(
      `${unassignedHighOrDayOf.length} high-priority or day-of checklist task${
        unassignedHighOrDayOf.length === 1 ? ' is' : 's are'
      } still Unassigned`
    );
  } else if (unassignedTasks.length > 0) {
    issues.push(
      `${unassignedTasks.length} preparation checklist task${
        unassignedTasks.length === 1 ? ' is' : 's are'
      } still Unassigned`
    );
  }

  if (overloadedPeople.length > 0) {
    issues.push(`Heavy task concentration on ${overloadedPeople.join('; ')}`);
  }

  if (uncoveredHighSuggested.length > 0) {
    issues.push(
      `High-priority suggested role${
        uncoveredHighSuggested.length === 1 ? '' : 's'
      } without confirmed assignment: ${uncoveredHighSuggested
        .map((s) => s.role)
        .join(', ')}`
    );
  }

  if (needsLargerVolunteerCapacity) {
    issues.push(
      `Only ${members.length} team member${
        members.length === 1 ? '' : 's'
      } confirmed for ${event.guests} guests — volunteer or floor staff capacity may be tight`
    );
  }

  if (issues.length === 0) {
    return {
      id: STAFFING_SYNC_FINDING_ID,
      severity: 'Verified',
      area: 'Team & Staffing',
      title: 'Team assignments and task coverage verified',
      detail: `${members.length} confirmed team member${
        members.length === 1 ? '' : 's'
      } cover assigned roles and checklist responsibilities without single-person overload.`,
      recommendation:
        'Keep contact details and day-of shift timings current ahead of final crew briefing.',
      resolved: true,
    };
  }

  const isCritical =
    overloadedPeople.length > 0 ||
    unassignedHighOrDayOf.length >= 2 ||
    needsLargerVolunteerCapacity;

  return {
    id: STAFFING_SYNC_FINDING_ID,
    severity: isCritical ? 'Critical' : 'Advisory',
    area: 'Team & Staffing',
    title:
      overloadedPeople.length > 0
        ? 'Single team member carries excessive simultaneous responsibility'
        : needsLargerVolunteerCapacity
        ? 'Confirm staff & volunteer capacity for guest scale'
        : 'Open staffing and task assignment gaps remain',
    detail: `${issues.join('. ')}.`,
    recommendation:
      'Balance checklist assignments across confirmed team leads, fill open high-priority roles, or confirm additional volunteer support.',
    resolved: false,
  };
}

export function syncStaffingFindingOnEvent(event: EventProject): EventProject {
  const hasAnyPlan =
    event.agentDecomposition.length > 0 ||
    event.schedule.length > 0 ||
    event.checklist.length > 0 ||
    event.reviewFindings.length > 0 ||
    event.teamMembers.length > 0;

  if (!hasAnyPlan) return event;

  const updatedFinding = evaluateStaffingReviewFinding(event);
  const existingWithoutSync = event.reviewFindings.filter(
    (f) => f.id !== STAFFING_SYNC_FINDING_ID
  );

  // Place staffing review finding cleanly among findings
  const nextFindings = [...existingWithoutSync, updatedFinding];
  const hasOpenCritical = nextFindings.some(
    (f) => f.severity === 'Critical' && !f.resolved
  );
  const hasPlanData = event.schedule.length > 0;

  return {
    ...event,
    status:
      event.isDemo || hasPlanData
        ? hasOpenCritical
          ? 'In Review'
          : 'Reviewed'
        : event.status,
    reviewFindings: nextFindings,
  };
}
