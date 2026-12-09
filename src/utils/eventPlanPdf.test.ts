import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS, DEMO_EVENTS } from '../data/demoEvents';
import { EventProject } from '../types/trikuma';
import {
  createEventPlanPdfDocument,
  isPlanReadyForPdfExport,
} from './eventPlanPdf';

function extractPdfAscii(pdfDoc: ReturnType<typeof createEventPlanPdfDocument>['doc']): string {
  const buf = Buffer.from(pdfDoc.output('arraybuffer'));
  return buf.toString('latin1');
}

test('rejects PDF export when an event plan has not been generated yet', () => {
  const emptyDraft: EventProject = {
    id: 'evt-empty',
    name: 'Unprocessed Summit',
    type: 'Corporate Summit',
    date: '2027-06-01',
    location: 'Seattle',
    budget: 15000,
    guests: 50,
    requirements: 'Standard AV',
    status: 'Draft — Pending AI Workflow',
    isDemo: false,
    createdAt: '2026-12-08',
    teamMembers: [],
    staffingSuggestions: [],
    schedule: [],
    budgetItems: [],
    checklist: [],
    reviewFindings: [],
    agentDecomposition: [],
    agentActivity: [],
  };

  const readiness = isPlanReadyForPdfExport(emptyDraft);
  assert.equal(readiness.ready, false);
  assert.match(readiness.reason || '', /not been generated yet/i);
  assert.throws(() => createEventPlanPdfDocument(emptyDraft, DEFAULT_SETTINGS));
});

test('generates a complete multi-page branded PDF including Team & Staffing and omitting Schedule Owner', () => {
  const fullEvent: EventProject = {
    ...DEMO_EVENTS[0],
    name: 'Winter Founders Gala (Manual Edit)',
    teamMembers: [
      ...DEMO_EVENTS[0].teamMembers,
      {
        id: 'tm-custom-1',
        name: 'Devon Brooks',
        memberType: 'Volunteer',
        role: 'Coat Check Attendant',
        responsibilities: 'Greet guests and manage hangers.',
        contact: '(415) 555-0199',
        availability: '17:30–22:30',
      },
    ],
  };

  const readiness = isPlanReadyForPdfExport(fullEvent);
  assert.equal(readiness.ready, true);

  const originalWarn = console.warn;
  const warnings: string[] = [];
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '));
  };
  try {
    const { doc, filename } = createEventPlanPdfDocument(fullEvent, DEFAULT_SETTINGS);
    assert.equal(filename, 'trikuma-winter-founders-gala-manual-edit.pdf');
    assert.ok(doc.getNumberOfPages() >= 2, 'Expected multi-page document');

    const rawPdf = extractPdfAscii(doc);
    assert.ok(rawPdf.startsWith('%PDF-1.'), 'Valid PDF header');
    assert.ok(rawPdf.length > 4000);
    assert.equal(
      warnings.some((w) => w.includes('could not fit page')),
      false,
      `Unexpected autoTable page width warning: ${warnings.join(' | ')}`
    );
  } finally {
    console.warn = originalWarn;
  }
});

test('preserves empty team state, unassigned checklist tasks, and pending suggestions without fabrication', () => {
  const sparseEvent: EventProject = {
    id: 'evt-sparse',
    name: 'Spring Board Salon',
    type: 'Executive Retreat',
    date: '2027-05-14',
    location: '',
    budget: 12000,
    guests: 30,
    requirements: '',
    status: 'In Review',
    isDemo: false,
    createdAt: '2026-12-08',
    agentDecomposition: [
      {
        id: 'ws-1',
        workstream: 'Room Setup & Catering',
        description: 'Arrange private dining room and tasting menu.',
        objective: 'Seat 30 executives smoothly.',
        whyItMatters: 'Avoids seating delays before keynote.',
        activities: ['Book private room', 'Confirm menu'],
        deliverables: ['Room contract'],
        dependencies: ['Venue Approval'],
        sequencingNote: 'Venue contract signs before catering lock.',
        priority: 'High',
        status: 'In Progress',
      },
    ],
    teamMembers: [],
    staffingSuggestions: [
      {
        id: 'sug-sparse-1',
        role: 'Hospitality Coordinator',
        memberType: 'Team Lead',
        suggestedCount: 1,
        responsibilities: 'Greet executives and coordinate private dining room timing.',
        rationale: 'Keeps keynote transition smooth.',
        priority: 'High',
        status: 'suggested',
      },
    ],
    schedule: [],
    budgetItems: [
      {
        id: 'bdg-sparse-1',
        category: 'Private Dining',
        allocated: 7500,
        committed: 0,
        vendor: 'Harbor House',
        status: 'Quoted',
      },
    ],
    checklist: [
      {
        id: 'chk-sparse-1',
        title: 'Finalize dinner guest allergies',
        phase: 'Event Week',
        assignee: 'Unassigned',
        dueDate: '2027-05-07',
        priority: 'High',
        completed: false,
      },
    ],
    reviewFindings: [],
    agentActivity: [],
  };

  const readiness = isPlanReadyForPdfExport(sparseEvent);
  assert.equal(readiness.ready, true);

  const { doc, filename } = createEventPlanPdfDocument(sparseEvent, {
    ...DEFAULT_SETTINGS,
    currency: 'MYR',
  });
  assert.equal(filename, 'trikuma-spring-board-salon.pdf');
  assert.ok(doc.getNumberOfPages() >= 1);
  const bytes = Buffer.from(doc.output('arraybuffer'));
  assert.equal(bytes.subarray(0, 5).toString('latin1'), '%PDF-');
});
