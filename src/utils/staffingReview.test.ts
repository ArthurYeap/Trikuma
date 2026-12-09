import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EVENTS } from '../data/demoEvents';
import { EventProject } from '../types/trikuma';
import {
  evaluateStaffingReviewFinding,
  STAFFING_SYNC_FINDING_ID,
  syncStaffingFindingOnEvent,
} from './staffingReview';

test('reports staffing assignments need confirmation when no team members exist', () => {
  const noTeamEvent: EventProject = {
    ...DEMO_EVENTS[0],
    teamMembers: [],
  };

  const finding = evaluateStaffingReviewFinding(noTeamEvent);
  assert.equal(finding.id, STAFFING_SYNC_FINDING_ID);
  assert.equal(finding.severity, 'Advisory');
  assert.match(finding.title, /need confirmation/i);
  assert.equal(finding.resolved, false);
});

test('flags critical concentration when one team member carries too many high-priority or total tasks', () => {
  const overloadedEvent: EventProject = {
    ...DEMO_EVENTS[0],
    teamMembers: [
      {
        id: 'tm-only',
        name: 'Clara Vance',
        memberType: 'Event Planner / Main Coordinator',
        role: 'Lead Planner',
        responsibilities: 'Everything',
      },
    ],
    checklist: [
      {
        id: 'c1',
        title: 'Task 1',
        phase: 'Day Of',
        assignee: 'Clara Vance',
        dueDate: '2027-01-22',
        priority: 'High',
        completed: false,
      },
      {
        id: 'c2',
        title: 'Task 2',
        phase: 'Day Of',
        assignee: 'Clara Vance',
        dueDate: '2027-01-22',
        priority: 'High',
        completed: false,
      },
      {
        id: 'c3',
        title: 'Task 3',
        phase: 'Day Of',
        assignee: 'Clara Vance',
        dueDate: '2027-01-22',
        priority: 'High',
        completed: false,
      },
      {
        id: 'c4',
        title: 'Task 4',
        phase: 'Day Of',
        assignee: 'Clara Vance',
        dueDate: '2027-01-22',
        priority: 'High',
        completed: false,
      },
    ],
  };

  const finding = evaluateStaffingReviewFinding(overloadedEvent);
  assert.equal(finding.severity, 'Critical');
  assert.match(finding.title, /excessive simultaneous responsibility/i);
});

test('transitions to Verified once team covers roles, high-priority suggestions are accepted, and tasks are balanced', () => {
  const balancedEvent: EventProject = {
    ...DEMO_EVENTS[0],
    guests: 100,
    staffingSuggestions: DEMO_EVENTS[0].staffingSuggestions.map((s) => ({
      ...s,
      status: 'accepted',
    })),
    checklist: DEMO_EVENTS[0].checklist.map((t, idx) => ({
      ...t,
      assignee: idx % 2 === 0 ? 'Clara Vance' : 'Marcus Thorne',
    })),
  };

  const synced = syncStaffingFindingOnEvent(balancedEvent);
  const staffingFinding = synced.reviewFindings.find(
    (f) => f.id === STAFFING_SYNC_FINDING_ID
  );
  assert.ok(staffingFinding);
  assert.equal(staffingFinding.severity, 'Verified');
  assert.equal(staffingFinding.resolved, true);
});
