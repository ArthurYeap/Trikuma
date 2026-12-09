import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppSettings, CurrencyCode, EventProject } from '../types/trikuma';
import { formatCurrency, formatDisplayDate } from './formatters';

type RgbTuple = [number, number, number];

const COLORS: Record<string, RgbTuple> = {
  creamBg: [250, 245, 239], // #FAF5EF
  sandBg: [232, 216, 200], // #E8D8C8
  cardWhite: [255, 253, 249], // #FFFDF9
  terracotta: [201, 120, 93], // #C9785D
  walnut: [139, 94, 70], // #8B5E46
  espresso: [56, 48, 43], // #38302B
  muted: [110, 98, 90], // #6E625A
  sage: [137, 144, 120], // #899078
  border: [216, 204, 193],
};

function sanitizePdfText(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function isPlanReadyForPdfExport(event: EventProject | undefined): {
  ready: boolean;
  reason?: string;
} {
  if (!event) {
    return { ready: false, reason: 'Select an event before downloading a PDF.' };
  }
  const hasAnyPlanContent =
    event.agentDecomposition.length > 0 ||
    event.teamMembers.length > 0 ||
    event.staffingSuggestions.length > 0 ||
    event.schedule.length > 0 ||
    event.budgetItems.length > 0 ||
    event.checklist.length > 0 ||
    event.reviewFindings.length > 0;

  if (!hasAnyPlanContent) {
    return {
      ready: false,
      reason:
        'Plan has not been generated yet. Run the multi-agent workflow or add plan details before downloading.',
    };
  }
  return { ready: true };
}

function buildSafeFilename(eventName: string): string {
  const slug = eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `trikuma-${slug || 'event-plan'}.pdf`;
}

function formatBookingStatus(status: 'Confirmed' | 'Quoted' | 'Estimated'): string {
  if (status === 'Confirmed') return 'Confirmed';
  if (status === 'Quoted') return 'Quoted (Not Confirmed)';
  return 'Estimated (Not Booked)';
}

function deriveEventTimeSummary(event: EventProject): string {
  if (event.schedule.length === 0) {
    return 'Not yet scheduled (no timeline blocks)';
  }
  const sorted = [...event.schedule].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
  const firstStart = sorted[0]?.startTime;
  const lastEnd = sorted[sorted.length - 1]?.endTime;
  if (!firstStart || !lastEnd) return 'Times incomplete in schedule';
  return `${firstStart} - ${lastEnd} (from ${sorted.length} schedule block${
    sorted.length === 1 ? '' : 's'
  })`;
}

function deriveOverallReviewLabel(event: EventProject): string {
  if (event.workflowOutcome === 'failed' || event.workflowError) {
    return `Incomplete Review (${event.workflowError || 'Agent workflow paused'})`;
  }
  const unresolvedCritical = event.reviewFindings.filter(
    (f) => f.severity === 'Critical' && !f.resolved
  ).length;
  const unresolvedAdvisory = event.reviewFindings.filter(
    (f) => f.severity === 'Advisory' && !f.resolved
  ).length;

  if (event.reviewFindings.length === 0) {
    return 'No Devil\'s Advocate review recorded yet';
  }
  if (unresolvedCritical > 0) {
    return `Needs Attention - ${unresolvedCritical} unresolved critical risk${
      unresolvedCritical === 1 ? '' : 's'
    }${unresolvedAdvisory > 0 ? `, ${unresolvedAdvisory} advisory note(s)` : ''}`;
  }
  if (unresolvedAdvisory > 0) {
    return `Reviewed with ${unresolvedAdvisory} open advisory note${
      unresolvedAdvisory === 1 ? '' : 's'
    }`;
  }
  return `Verified & Approved (${event.status})`;
}

function collectMissingDataNotices(
  event: EventProject,
  currency: CurrencyCode
): string[] {
  const gaps: string[] = [];
  if (!event.date) gaps.push('Event date is missing.');
  if (!event.location) gaps.push('Venue / location is not specified.');
  if (!event.requirements) gaps.push('Event requirements were not provided.');
  if (event.agentDecomposition.length === 0) {
    gaps.push('Mastermind strategic workstreams have not been generated or added.');
  }
  if (event.teamMembers.length === 0) {
    gaps.push(
      'No confirmed event team members have been added yet (staffing assignments need confirmation).'
    );
  }
  if (event.schedule.length === 0) {
    gaps.push('Event schedule timeline has not been generated yet.');
  }
  if (event.budgetItems.length === 0) {
    gaps.push(
      `Budget breakdown has not been itemized (overall ceiling: ${formatCurrency(
        event.budget,
        currency
      )}).`
    );
  } else {
    const unconfirmedCount = event.budgetItems.filter(
      (b) => b.status !== 'Confirmed'
    ).length;
    if (unconfirmedCount > 0) {
      gaps.push(
        `${unconfirmedCount} of ${event.budgetItems.length} budget categories are Quoted or Estimated (not yet booked/confirmed).`
      );
    }
  }
  if (event.checklist.length === 0) {
    gaps.push('Preparation checklist has no tasks yet.');
  } else {
    const unassignedCount = event.checklist.filter(
      (t) => !t.assignee || t.assignee.trim().toLowerCase() === 'unassigned'
    ).length;
    if (unassignedCount > 0) {
      gaps.push(
        `${unassignedCount} checklist task${
          unassignedCount === 1 ? ' is' : 's are'
        } currently Unassigned.`
      );
    }
  }
  if (event.reviewFindings.length === 0) {
    gaps.push("Devil's Advocate risk review has not been completed.");
  }
  return gaps;
}

type DocWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

export function createEventPlanPdfDocument(
  event: EventProject,
  settings: AppSettings
): { doc: jsPDF; filename: string } {
  const check = isPlanReadyForPdfExport(event);
  if (!check.ready) {
    throw new Error(check.reason || 'Event plan is not ready for export.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  }) as DocWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 42;
  const contentWidth = pageWidth - marginX * 2;
  const bottomMargin = 52;
  const currency = settings.currency;
  let cursorY = 44;

  const getTableFinalY = (fallback: number) =>
    doc.lastAutoTable && typeof doc.lastAutoTable.finalY === 'number'
      ? doc.lastAutoTable.finalY
      : fallback;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > pageHeight - bottomMargin) {
      doc.addPage();
      cursorY = 54;
    }
  };

  const drawSectionHeading = (numberStr: string, title: string, subtitle?: string) => {
    ensureSpace(48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.terracotta);
    doc.text(sanitizePdfText(numberStr.toUpperCase()), marginX, cursorY);

    cursorY += 15;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.espresso);
    doc.text(sanitizePdfText(title), marginX, cursorY);

    cursorY += 6;
    doc.setDrawColor(...COLORS.terracotta);
    doc.setLineWidth(1.2);
    doc.line(marginX, cursorY, marginX + 42, cursorY);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.5);
    doc.line(marginX + 42, cursorY, marginX + contentWidth, cursorY);

    if (subtitle) {
      cursorY += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.muted);
      const lines = doc.splitTextToSize(sanitizePdfText(subtitle), contentWidth);
      doc.text(lines, marginX, cursorY);
      cursorY += lines.length * 11.5;
    } else {
      cursorY += 10;
    }
    cursorY += 4;
  };

  const drawMissingBanner = (text: string) => {
    ensureSpace(34);
    const wrapped = doc.splitTextToSize(sanitizePdfText(text), contentWidth - 20);
    const boxH = wrapped.length * 12 + 16;
    doc.setFillColor(...COLORS.creamBg);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.6);
    doc.roundedRect(marginX, cursorY, contentWidth, boxH, 4, 4, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);
    doc.text(wrapped, marginX + 10, cursorY + 14);
    cursorY += boxH + 12;
  };

  // ── COVER / TOP MASTHEAD (PAGE 1) ───────────────────────────────────────────
  doc.setFillColor(...COLORS.creamBg);
  doc.rect(0, 0, pageWidth, 122, 'F');

  doc.setDrawColor(...COLORS.terracotta);
  doc.setLineWidth(2.5);
  doc.line(0, 122, pageWidth, 122);

  // Brand mark + tagline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.espresso);
  doc.text('TRIKUMA', marginX, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.walnut);
  doc.text('Plan smarter. Celebrate better.', marginX + 64, 34);

  const exportedDateLabel = `Exported ${new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())}`;
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(exportedDateLabel, pageWidth - marginX, 34, { align: 'right' });

  // Event Title & Subtitle in header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...COLORS.espresso);
  const titleLines = doc.splitTextToSize(
    sanitizePdfText(event.name || 'Untitled Event Plan'),
    contentWidth
  );
  doc.text(titleLines.slice(0, 2), marginX, 64);

  const metaLine = `${event.type || 'Event Type Unspecified'}  |  ${formatDisplayDate(
    event.date
  )}  |  ${event.location || 'Location Not Specified'}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.walnut);
  doc.text(sanitizePdfText(metaLine), marginX, titleLines.length > 1 ? 104 : 88);

  cursorY = 146;

  // ── 1. EVENT OVERVIEW ───────────────────────────────────────────────────────
  drawSectionHeading(
    'Section 01',
    'Event Overview',
    'Core event brief parameters, capacity, budget ceiling, and recorded notes.'
  );

  const timeSummary = deriveEventTimeSummary(event);
  const overviewRows: [string, string][] = [
    ['Event Name', sanitizePdfText(event.name) || 'Not specified'],
    ['Event Type', sanitizePdfText(event.type) || 'Not specified'],
    ['Event Date', event.date ? formatDisplayDate(event.date) : 'Date not specified'],
    ['Event Time', sanitizePdfText(timeSummary)],
    ['Location / Venue', sanitizePdfText(event.location) || 'Location not confirmed'],
    [
      'Expected Guests',
      Number.isFinite(event.guests) && event.guests > 0
        ? `${event.guests} guests`
        : 'Not specified',
    ],
    [
      'Available Budget',
      Number.isFinite(event.budget) && event.budget > 0
        ? formatCurrency(event.budget, currency)
        : 'Not specified',
    ],
    ['Planner / Owner', sanitizePdfText(settings.plannerName) || 'Event Planner'],
    ['Current Plan Status', sanitizePdfText(event.status)],
    [
      'Requirements & Notes',
      sanitizePdfText(event.requirements) || 'No additional requirements provided.',
    ],
  ];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: COLORS.espresso,
      lineColor: COLORS.border,
      lineWidth: 0.5,
      cellPadding: { top: 6, right: 8, bottom: 6, left: 8 },
      overflow: 'linebreak',
    },
    columnStyles: {
      0: {
        cellWidth: 132,
        fontStyle: 'bold',
        fillColor: COLORS.creamBg,
        textColor: COLORS.walnut,
      },
      1: {
        fillColor: COLORS.cardWhite,
      },
    },
    body: overviewRows,
  });

  cursorY = getTableFinalY(cursorY) + 12;

  const missingNotices = collectMissingDataNotices(event, currency);
  if (missingNotices.length > 0) {
    ensureSpace(44);
    const noticeBody = missingNotices.map((msg) => `• ${msg}`).join('\n');
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      theme: 'plain',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: COLORS.espresso,
        fillColor: COLORS.sandBg,
        cellPadding: 8,
        overflow: 'linebreak',
      },
      headStyles: {
        fontStyle: 'bold',
        textColor: COLORS.walnut,
        fillColor: COLORS.sandBg,
        fontSize: 8.5,
        cellPadding: { top: 7, right: 8, bottom: 3, left: 8 },
      },
      head: [['Information Pending Confirmation or Not Yet Generated']],
      body: [[sanitizePdfText(noticeBody)]],
    });
    cursorY = getTableFinalY(cursorY) + 16;
  } else {
    cursorY += 8;
  }

  // ── 2. STRATEGIC PLAN — MASTERMIND ──────────────────────────────────────────
  drawSectionHeading(
    'Section 02',
    'Strategic Plan - Mastermind',
    'Workstreams, objectives, dependencies, priorities, and current readiness status.'
  );

  if (event.strategicPlan) {
    const stratRows: [string, string][] = [
      [
        'Planning Approach',
        sanitizePdfText(event.strategicPlan.planningThesis) || 'Not specified',
      ],
      [
        'Why Ordering Matters',
        sanitizePdfText(event.strategicPlan.sequencingRationale) || 'Not specified',
      ],
      [
        'Key Milestones',
        event.strategicPlan.milestones.length > 0
          ? event.strategicPlan.milestones
              .map((m) => `• ${sanitizePdfText(m)}`)
              .join('\n')
          : 'No milestones recorded.',
      ],
      [
        'Potential Bottlenecks',
        event.strategicPlan.bottlenecks.length > 0
          ? event.strategicPlan.bottlenecks
              .map((b) => `• ${sanitizePdfText(b)}`)
              .join('\n')
          : 'No bottlenecks recorded.',
      ],
    ];

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 6,
        overflow: 'linebreak',
      },
      columnStyles: {
        0: {
          cellWidth: 120,
          fontStyle: 'bold',
          fillColor: COLORS.creamBg,
          textColor: COLORS.walnut,
        },
        1: { fillColor: COLORS.cardWhite },
      },
      body: stratRows,
    });
    cursorY = getTableFinalY(cursorY) + 12;
  }

  if (event.agentDecomposition.length === 0) {
    drawMissingBanner(
      'No strategic workstreams are currently defined for this event.'
    );
  } else {
    const workstreamRows = event.agentDecomposition.map((ws, idx) => {
      const descObj = [
        ws.description ? sanitizePdfText(ws.description) : 'Description not provided.',
        ws.objective ? `Objective: ${sanitizePdfText(ws.objective)}` : '',
        ws.whyItMatters ? `Why it matters: ${sanitizePdfText(ws.whyItMatters)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const activitiesText =
        ws.activities.length > 0
          ? ws.activities.map((a) => `• ${sanitizePdfText(a)}`).join('\n')
          : 'No activities listed.';

      const depsText = [
        ws.dependencies.length > 0
          ? `Dependencies: ${ws.dependencies.map(sanitizePdfText).join(', ')}`
          : 'Dependencies: None listed',
        ws.deliverables.length > 0
          ? `Deliverables: ${ws.deliverables.map(sanitizePdfText).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      return [
        `W${idx + 1}. ${sanitizePdfText(ws.workstream)}`,
        descObj,
        activitiesText,
        depsText,
        `${ws.priority}\n(${ws.status})`,
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 5.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.walnut,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      columnStyles: {
        0: { cellWidth: 84, fontStyle: 'bold' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 130 },
        3: { cellWidth: 100 },
        4: { cellWidth: 59, halign: 'center' },
      },
      head: [
        [
          'Workstream',
          'Description & Objective',
          'Actionable Activities',
          'Dependencies & Deliverables',
          'Priority & Status',
        ],
      ],
      body: workstreamRows,
    });
    cursorY = getTableFinalY(cursorY) + 18;
  }

  // ── 3. EVENT TEAM & STAFFING ────────────────────────────────────────────────
  drawSectionHeading(
    'Section 03',
    'Event Team & Staffing',
    `Confirmed organizers, leads, staff, volunteers, and vendor contacts (${event.teamMembers.length} confirmed).`
  );

  if (event.teamMembers.length === 0) {
    drawMissingBanner(
      'No confirmed team members have been added yet. Staffing assignments remain pending confirmation.'
    );
  } else {
    const teamRows = event.teamMembers.map((member) => {
      const contactAvail = [
        member.contact ? `Contact: ${sanitizePdfText(member.contact)}` : '',
        member.availability
          ? `Availability: ${sanitizePdfText(member.availability)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      return [
        sanitizePdfText(member.name),
        sanitizePdfText(member.memberType),
        sanitizePdfText(member.role),
        sanitizePdfText(member.responsibilities),
        contactAvail || 'Not specified',
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 5.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.walnut,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      columnStyles: {
        0: { cellWidth: 82, fontStyle: 'bold' },
        1: { cellWidth: 78 },
        2: { cellWidth: 84 },
        3: { cellWidth: 'auto' },
        4: { cellWidth: 96 },
      },
      head: [
        [
          'Name',
          'Category',
          'Role / Position',
          'Responsibilities',
          'Contact & Availability',
        ],
      ],
      body: teamRows,
    });
    cursorY = getTableFinalY(cursorY) + 12;
  }

  const pendingSuggestions = event.staffingSuggestions.filter(
    (s) => s.status === 'suggested'
  );
  if (pendingSuggestions.length > 0) {
    ensureSpace(44);
    const suggestionRows = pendingSuggestions.map((sug) => [
      sanitizePdfText(sug.role),
      sanitizePdfText(sug.memberType),
      String(sug.suggestedCount),
      `${sanitizePdfText(sug.responsibilities)}\nRationale: ${sanitizePdfText(
        sug.rationale
      )}`,
      `${sug.priority} (Pending Confirmation)`,
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 5.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.sandBg,
        textColor: COLORS.espresso,
        fontStyle: 'bold',
        fontSize: 8,
      },
      columnStyles: {
        0: { cellWidth: 96, fontStyle: 'bold' },
        1: { cellWidth: 78 },
        2: { cellWidth: 38, halign: 'center' },
        3: { cellWidth: 'auto' },
        4: { cellWidth: 76, halign: 'center' },
      },
      head: [
        [
          'AI Suggested Role (Unconfirmed)',
          'Category',
          'Count',
          'Responsibilities & Rationale',
          'Priority & State',
        ],
      ],
      body: suggestionRows,
    });
    cursorY = getTableFinalY(cursorY) + 18;
  } else {
    cursorY += 6;
  }

  // ── 4. EVENT SCHEDULE — WORKHORSE ───────────────────────────────────────────
  drawSectionHeading(
    'Section 04',
    'Event Schedule - Workhorse',
    `Chronological run-of-show timeline (${event.schedule.length} scheduled block${
      event.schedule.length === 1 ? '' : 's'
    }).`
  );

  if (event.schedule.length === 0) {
    drawMissingBanner(
      'No event schedule blocks have been generated or added yet.'
    );
  } else {
    const sortedSchedule = [...event.schedule].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );
    const scheduleRows = sortedSchedule.map((item) => {
      const duration =
        typeof item.durationMinutes === 'number' && item.durationMinutes > 0
          ? `${item.durationMinutes} min`
          : 'Duration TBD';
      const detailText = item.notes
        ? `${sanitizePdfText(item.title)}\nNotes: ${sanitizePdfText(item.notes)}`
        : sanitizePdfText(item.title);
      return [
        `${sanitizePdfText(item.startTime)} - ${sanitizePdfText(item.endTime)}`,
        duration,
        detailText,
        sanitizePdfText(item.location) || 'TBD',
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 6,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.walnut,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      columnStyles: {
        0: { cellWidth: 78, fontStyle: 'bold' },
        1: { cellWidth: 56, halign: 'center' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 112 },
      },
      head: [['Time', 'Duration', 'Activity & Notes', 'Location']],
      body: scheduleRows,
    });
    cursorY = getTableFinalY(cursorY) + 18;
  }

  // ── 5. BUDGET BREAKDOWN — WORKHORSE ─────────────────────────────────────────
  drawSectionHeading(
    'Section 05',
    'Budget Breakdown - Workhorse',
    'Category allocations, committed spend, remaining headroom, and vendor confirmation status.'
  );

  const totalAllocated = event.budgetItems.reduce((sum, b) => sum + b.allocated, 0);
  const totalCommitted = event.budgetItems.reduce((sum, b) => sum + b.committed, 0);
  const remainingFromAllocated = event.budget - totalAllocated;
  const remainingFromCommitted = event.budget - totalCommitted;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: COLORS.espresso,
      lineColor: COLORS.border,
      lineWidth: 0.5,
      cellPadding: 6,
      halign: 'center',
    },
    headStyles: {
      fillColor: COLORS.sandBg,
      textColor: COLORS.espresso,
      fontStyle: 'bold',
    },
    head: [
      [
        'Available Budget',
        'Total Estimated (Allocated)',
        'Confirmed / Committed',
        'Remaining vs. Allocated',
        'Remaining vs. Committed',
      ],
    ],
    body: [
      [
        formatCurrency(event.budget, currency),
        formatCurrency(totalAllocated, currency),
        formatCurrency(totalCommitted, currency),
        formatCurrency(remainingFromAllocated, currency),
        formatCurrency(remainingFromCommitted, currency),
      ],
    ],
  });
  cursorY = getTableFinalY(cursorY) + 10;

  if (event.budgetItems.length === 0) {
    drawMissingBanner(
      'No budget line items have been generated or added yet. Only the overall available budget is recorded.'
    );
  } else {
    const budgetRows = event.budgetItems.map((item) => [
      sanitizePdfText(item.category),
      sanitizePdfText(item.vendor) || 'Vendor TBD',
      formatCurrency(item.allocated, currency),
      formatCurrency(item.committed, currency),
      formatBookingStatus(item.status),
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 6,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.walnut,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      footStyles: {
        fillColor: COLORS.sandBg,
        textColor: COLORS.espresso,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 118 },
        2: { cellWidth: 74, halign: 'right' },
        3: { cellWidth: 74, halign: 'right' },
        4: { cellWidth: 100, halign: 'center' },
      },
      head: [['Category', 'Vendor', 'Allocated', 'Committed', 'Booking Status']],
      body: budgetRows,
      foot: [
        [
          'Total',
          `${event.budgetItems.length} categories`,
          formatCurrency(totalAllocated, currency),
          formatCurrency(totalCommitted, currency),
          totalAllocated > event.budget ? 'Exceeds Ceiling' : 'Within Ceiling',
        ],
      ],
    });
    cursorY = getTableFinalY(cursorY) + 18;
  }

  // ── 6. PREPARATION CHECKLIST — WORKHORSE ────────────────────────────────────
  const completedCount = event.checklist.filter((t) => t.completed).length;
  drawSectionHeading(
    'Section 06',
    'Preparation Checklist - Workhorse',
    `${completedCount} of ${event.checklist.length} tasks marked completed; remaining tasks are pending action.`
  );

  if (event.checklist.length === 0) {
    drawMissingBanner('No preparation checklist tasks have been created yet.');
  } else {
    const checklistRows = event.checklist.map((task) => [
      task.completed ? 'Completed' : 'Pending',
      sanitizePdfText(task.title),
      sanitizePdfText(task.phase),
      sanitizePdfText(task.assignee) || 'Unassigned',
      task.dueDate ? formatDisplayDate(task.dueDate) : 'TBD',
      task.priority,
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 5.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.walnut,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      columnStyles: {
        0: { cellWidth: 62, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 68 },
        3: { cellWidth: 74 },
        4: { cellWidth: 66 },
        5: { cellWidth: 48, halign: 'center' },
      },
      head: [['Status', 'Task', 'Phase', 'Assignee', 'Due Date', 'Priority']],
      body: checklistRows,
    });
    cursorY = getTableFinalY(cursorY) + 18;
  }

  // ── 7. AI REVIEW — DEVIL'S ADVOCATE ─────────────────────────────────────────
  const overallReviewStatus = deriveOverallReviewLabel(event);
  drawSectionHeading(
    'Section 07',
    "AI Review - Devil's Advocate",
    `Overall Review Status: ${overallReviewStatus}`
  );

  if (event.reviewFindings.length === 0) {
    drawMissingBanner(
      "No Devil's Advocate review findings are available for this event yet."
    );
  } else {
    const reviewRows = event.reviewFindings.map((finding) => [
      finding.severity === 'Critical'
        ? 'Critical Risk'
        : finding.severity === 'Advisory'
        ? 'Advisory'
        : 'Verified',
      sanitizePdfText(finding.area),
      `${sanitizePdfText(finding.title)}\n${sanitizePdfText(finding.detail)}`,
      sanitizePdfText(finding.recommendation),
      finding.resolved ? 'Resolved' : 'Open',
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 52, bottom: bottomMargin },
      showHead: 'everyPage',
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLORS.espresso,
        lineColor: COLORS.border,
        lineWidth: 0.5,
        cellPadding: 5.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.terracotta,
        textColor: COLORS.cardWhite,
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: COLORS.creamBg,
      },
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold', halign: 'center' },
        1: { cellWidth: 74 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 156 },
        4: { cellWidth: 52, halign: 'center' },
      },
      head: [['Severity', 'Area', 'Finding & Risk Detail', 'Recommendation', 'State']],
      body: reviewRows,
    });
    cursorY = getTableFinalY(cursorY) + 12;
  }

  // ── RUNNING HEADER (PAGES 2+) & PAGE NUMBER FOOTER (ALL PAGES) ──────────────
  const totalPages = doc.getNumberOfPages();
  for (let pageIdx = 1; pageIdx <= totalPages; pageIdx++) {
    doc.setPage(pageIdx);

    if (pageIdx > 1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.walnut);
      doc.text('TRIKUMA', marginX, 28);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.muted);
      doc.text(
        sanitizePdfText(`${event.name} · Event Plan`),
        pageWidth - marginX,
        28,
        { align: 'right' }
      );

      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.5);
      doc.line(marginX, 34, pageWidth - marginX, 34);
    }

    const footerY = pageHeight - 24;
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.5);
    doc.line(marginX, footerY - 10, pageWidth - marginX, footerY - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text('Trikuma · Plan smarter. Celebrate better.', marginX, footerY);
    doc.text(`Page ${pageIdx} of ${totalPages}`, pageWidth - marginX, footerY, {
      align: 'right',
    });
  }

  return {
    doc,
    filename: buildSafeFilename(event.name),
  };
}

export async function downloadEventPlanPdf(
  event: EventProject,
  settings: AppSettings
): Promise<string> {
  // Yield one macrotask so React paints the loading state cleanly before synchronous PDF serialization
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 30);
  });

  const { doc, filename } = createEventPlanPdfDocument(event, settings);
  doc.save(filename);
  return filename;
}
