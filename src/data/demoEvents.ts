import { AppSettings, EventProject } from '../types/trikuma';

export const DEFAULT_SETTINGS: AppSettings = {
  plannerName: 'Clara Vance',
  currency: 'USD',
  defaultContingencyPct: 10,
  defaultEventType: 'Private Gala',
  sidebarCollapsedDefault: false,
  notifications: {
    riskAlerts: true,
    budgetThreshold: true,
  },
};

export const DEMO_EVENTS: EventProject[] = [
  {
    id: 'evt-founders-gala',
    name: 'Winter Founders Gala',
    type: 'Private Gala',
    date: '2027-01-22',
    location: 'Conservatory Hall, San Francisco',
    budget: 48000,
    guests: 140,
    requirements:
      'Candlelit long-table seated dinner, seasonal botanical centerpieces, acoustic string trio during reception, vegetarian and gluten-free tasting menu options, accessible coat check.',
    status: 'Reviewed',
    isDemo: true,
    thumbnailUrl: '/src/assets/images/venue_founders_gala_1796788475279.jpg',
    createdAt: '2026-11-14',
    strategicPlan: {
      planningThesis:
        'Organize the gala around a glass-house acoustic environment and winter evening arrival window, locking floorplan capacities and dietary counts before vendor load-in.',
      sequencingRationale:
        'Floorplan capacity and fire-marshal candle approvals must be locked first because long-table layouts dictate floral dimensions, acoustic mic placement, and foyer check-in flow.',
      milestones: [
        '45 days out: Lock conservatory fire-safety candle permit and floorplan',
        '30 days out: Finalize 140-guest RSVP count and allergy matrix with catering',
        '7 days out: Confirm express coat-check staffing and acoustic soundcheck slot',
      ],
      bottlenecks: [
        'January courtyard arrival rush can back up outside if single-desk check-in stalls',
        'Glass conservatory roof amplifies dinner speech echo unless directional mics are tuned early',
      ],
    },
    agentDecomposition: [
      {
        id: 'dec-1',
        workstream: 'Venue Space & Guest Arrival Flow',
        description:
          'Manage step-free arrival, coat check capacity, and candlelit long-table spacing for 140 guests.',
        objective:
          'Move 140 guests cleanly from courtyard entry into the conservatory within 45 minutes without outdoor cold queues.',
        whyItMatters:
          'First-impression congestion in cool January weather sets a stressed tone and delays reception aperitifs and dinner seating.',
        activities: [
          'Size foyer check-in to two express stations and 150 pre-numbered coat hangers',
          'Map wheelchair-accessible aisles between oak dining tables and emergency exits',
          'Secure conservatory fire-marshal sign-off for enclosed glass hurricane candles',
        ],
        deliverables: [
          'Scaled conservatory seating & aisle floorplan',
          'Signed fire-safety candle permit',
          'Front-of-house arrival staffing plan',
        ],
        dependencies: ['Conservatory Venue Contract', 'Final RSVP List'],
        sequencingNote:
          'Floorplan spacing and fire permit must finish before linen, floral, and coat-check layouts are ordered.',
        priority: 'High',
        status: 'In Progress',
      },
      {
        id: 'dec-2',
        workstream: 'Culinary & Dietary Matrix',
        description:
          'Coordinate the three-course seated dinner, wine pairings, vegetarian/gluten-free tasting plates, and espresso service.',
        objective:
          'Deliver synchronized three-course plating within budget while ensuring every dietary guest receives the right plate seamlessly.',
        whyItMatters:
          'Seated service for 140 people quickly stalls if allergy meals are improvised on the night or kitchen pacing slips past the toast.',
        activities: [
          'Verify 60/40 food-to-beverage allocation inside the $19,600 catering cap',
          'Map allergy and dietary seats discreetly onto kitchen plating sheets',
          'Align salad clearing and main course fire times around the 19:35 founder toast',
        ],
        deliverables: [
          'Approved seasonal menu & beverage pairing sheet',
          'Table-by-table dietary allergy key',
          'Catering service timing sheet',
        ],
        dependencies: ['Guest Dietary RSVPs', 'Venue Space & Guest Arrival Flow'],
        sequencingNote:
          'Guest dietary counts lock 30 days ahead so specialty ingredients and kitchen staffing can be finalized before table numbers print.',
        priority: 'High',
        status: 'Ready',
      },
      {
        id: 'dec-3',
        workstream: 'Atmosphere, Acoustic Trio & Run-of-Show',
        description:
          'Balance candlelight ambiance, botanical installations, string trio placement, and speech clarity in a glass venue.',
        objective:
          'Preserve intimate candlelight warmth while keeping acoustic music lush and spoken toasts crisp across the room.',
        whyItMatters:
          'Glass walls bounce sound harshly; uncalibrated microphones or rushed setup breaks the calm mood guests expect.',
        activities: [
          'Reserve a 4-hour daytime window for floral installation ahead of soundcheck',
          'Place acoustic trio in the west alcove and tune low-pass dinner mic EQ',
          'Coordinate valet staging 30 minutes before finale to avoid street congestion',
        ],
        deliverables: [
          'Master load-in & soundcheck call sheet',
          'Directional wireless mic & EQ plot',
          'Valet departure wave schedule',
        ],
        dependencies: ['Venue Space & Guest Arrival Flow', 'Culinary & Dietary Matrix'],
        sequencingNote:
          'Floral and table setup must wrap 40 minutes before soundcheck so audio techs can test microphones in a quiet room.',
        priority: 'Medium',
        status: 'Not Started',
      },
    ],
    teamMembers: [
      {
        id: 'tm-gala-1',
        name: 'Clara Vance',
        memberType: 'Event Planner / Main Coordinator',
        role: 'Lead Event Director',
        responsibilities:
          'Overall run-of-show oversight, vendor contract sign-off, and dietary matrix approval.',
        contact: 'clara@trikuma.events · Ch. 1',
        availability: 'Full day (12:00–23:30)',
      },
      {
        id: 'tm-gala-2',
        name: 'Marcus Thorne',
        memberType: 'Team Lead',
        role: 'Front-of-House & Arrival Lead',
        responsibilities:
          'Foyer dual-podium check-in, coat-check flow, and valet departure staging.',
        contact: '(415) 555-0148 · Ch. 2',
        availability: '16:30–23:00',
      },
      {
        id: 'tm-gala-3',
        name: 'Elena Sato',
        memberType: 'External Vendor',
        role: 'Acoustic & Audio Lead (Bay Audio)',
        responsibilities:
          'String trio amplification, glass conservatory mic EQ calibration, and toast audio cues.',
        contact: 'elena@bayaudio.example',
        availability: '15:30–22:30',
      },
    ],
    staffingSuggestions: [
      {
        id: 'sug-gala-1',
        role: 'Express Coat Check & Foyer Attendants',
        memberType: 'Staff Member',
        suggestedCount: 2,
        responsibilities:
          'Staff two check-in podiums and 150 pre-numbered coat hangers so 140 arrivals clear indoors without courtyard queues.',
        rationale:
          'Recommended to resolve the January courtyard entrance bottleneck flagged for 140 guests arriving within 45 minutes.',
        priority: 'High',
        status: 'suggested',
      },
      {
        id: 'sug-gala-2',
        role: 'Dietary & Allergy Table Captain',
        memberType: 'External Vendor',
        suggestedCount: 1,
        responsibilities:
          'Verify discrete allergy table markers with Hearthstone Catering before entree service.',
        rationale:
          'Protects plated service speed across vegetarian and gluten-free tasting tables.',
        priority: 'Medium',
        status: 'suggested',
      },
    ],
    schedule: [
      {
        id: 'sch-1',
        workstreamId: 'dec-3',
        startTime: '14:00',
        endTime: '16:30',
        durationMinutes: 150,
        title: 'Floral, Linen & Candlelight Installation',
        location: 'Main Glass Conservatory',
        notes: 'Verify 40-minute buffer before sound check; protect brick walkways during load-in.',
      },
      {
        id: 'sch-2',
        workstreamId: 'dec-3',
        startTime: '16:30',
        endTime: '17:30',
        durationMinutes: 60,
        title: 'Acoustic Trio & Wireless Mic Sound Check',
        location: 'West Alcove Stage',
        notes: 'Glass ceiling creates echo; calibrate warm low-pass EQ for dinner speeches.',
      },
      {
        id: 'sch-3',
        workstreamId: 'dec-1',
        startTime: '18:00',
        endTime: '19:00',
        durationMinutes: 60,
        title: 'Guest Arrival, Coat Check & Aperitif Hour',
        location: 'Entry Foyer & Courtyard',
        notes: 'QR check-in at two podiums; distribute dietary table markers discreetly.',
      },
      {
        id: 'sch-4',
        workstreamId: 'dec-2',
        startTime: '19:00',
        endTime: '20:45',
        durationMinutes: 105,
        title: 'Three-Course Seated Dinner & Founder Toast',
        location: 'Main Glass Conservatory',
        notes: 'Toast scheduled between salad clearing and entree service at 19:35.',
      },
      {
        id: 'sch-5',
        workstreamId: 'dec-3',
        startTime: '20:45',
        endTime: '22:30',
        durationMinutes: 105,
        title: 'Espresso Bar, Digestifs & Closing Mingling',
        location: 'South Lounge',
        notes: 'Valet staging begins at 22:00 to avoid exit congestion.',
      },
    ],
    budgetItems: [
      {
        id: 'bdg-1',
        workstreamId: 'dec-1',
        category: 'Venue Rental & Staffing',
        allocated: 12500,
        committed: 12500,
        vendor: 'Conservatory Hall Events',
        status: 'Confirmed',
      },
      {
        id: 'bdg-2',
        workstreamId: 'dec-2',
        category: 'Catering & Beverage',
        allocated: 19600,
        committed: 18900,
        vendor: 'Hearthstone Catering',
        status: 'Confirmed',
      },
      {
        id: 'bdg-3',
        workstreamId: 'dec-3',
        category: 'Floral & Tableware',
        allocated: 6200,
        committed: 5850,
        vendor: 'Atelier Flora',
        status: 'Quoted',
      },
      {
        id: 'bdg-4',
        workstreamId: 'dec-3',
        category: 'Live Acoustic & AV',
        allocated: 3900,
        committed: 3900,
        vendor: 'Bay Audio & Trio',
        status: 'Confirmed',
      },
      {
        id: 'bdg-5',
        workstreamId: 'dec-3',
        category: 'Lighting & Rentals',
        allocated: 2800,
        committed: 2450,
        vendor: 'Linen & Brass Co.',
        status: 'Estimated',
      },
      {
        id: 'bdg-6',
        category: 'Contingency Reserve',
        allocated: 3000,
        committed: 0,
        vendor: 'Unallocated Buffer',
        status: 'Estimated',
      },
    ],
    checklist: [
      {
        id: 'chk-1',
        workstreamId: 'dec-2',
        title: 'Confirm final guest count and dietary allergies with Hearthstone Catering',
        phase: '30 Days Out',
        assignee: 'Clara Vance',
        dueDate: '2026-12-28',
        priority: 'High',
        completed: true,
      },
      {
        id: 'chk-2',
        workstreamId: 'dec-1',
        title: 'Approve conservatory candle fire-safety permit with venue marshal',
        phase: '30 Days Out',
        assignee: 'Marcus Thorne',
        dueDate: '2027-01-04',
        priority: 'High',
        completed: true,
      },
      {
        id: 'chk-3',
        workstreamId: 'dec-2',
        title: 'Finalize oak table seating map and calligraphed place cards',
        phase: 'Event Week',
        assignee: 'Clara Vance',
        dueDate: '2027-01-16',
        priority: 'Medium',
        completed: false,
      },
      {
        id: 'chk-4',
        workstreamId: 'dec-1',
        title: 'Brief valet team on staggered departure wave and rainy-evening canopy',
        phase: 'Event Week',
        assignee: 'Marcus Thorne',
        dueDate: '2027-01-19',
        priority: 'Medium',
        completed: false,
      },
      {
        id: 'chk-5',
        workstreamId: 'dec-3',
        title: 'Conduct acoustic reverb test and wireless mic battery check',
        phase: 'Day Of',
        assignee: 'Elena Sato',
        dueDate: '2027-01-22',
        priority: 'High',
        completed: false,
      },
    ],
    reviewFindings: [
      {
        id: 'rev-1',
        severity: 'Advisory',
        area: 'Acoustic & Venue',
        title: 'Glass conservatory ceiling amplifies speech reverberation',
        detail:
          'At 140 seated guests, ambient dinner chatter combined with glass reflections can mask unamplified toasts.',
        recommendation:
          'Add two directional cardioid lapel mics and soft wool runners beneath the perimeter sideboard.',
        resolved: true,
      },
      {
        id: 'rev-2',
        severity: 'Critical',
        area: 'Logistics & Weather',
        title: 'January evening arrival queue exposed at courtyard entrance',
        detail:
          'With 140 guests arriving within a 45-minute window, single-desk coat check will create an outdoor queue in 52°F evening air.',
        recommendation:
          'Split check-in into two express stations inside the foyer and pre-stage 150 hangers.',
        resolved: false,
      },
      {
        id: 'rev-3',
        severity: 'Verified',
        area: 'Budget Allocation',
        title: 'Per-guest F&B ratio ($135/head) aligns with plated 3-course tier',
        detail:
          'Committed catering + beverage plus 6.25% contingency remains under the $48,000 ceiling.',
        recommendation: 'Keep $3,000 reserve untouched until final bar consumption reconciliation.',
        resolved: true,
      },
    ],
    agentActivity: [
      {
        id: 'act-1',
        agent: 'Mastermind',
        timestamp: 'Demo Trace · Step 1',
        action: 'Structured gala brief into 3 strategic workstreams, milestones, and arrival dependencies',
        outputSummary: 'Sequenced floorplan & permits ahead of catering and acoustic calibration.',
      },
      {
        id: 'act-2',
        agent: 'Workhorse',
        timestamp: 'Demo Trace · Step 2',
        action: 'Compiled 5-block timeline, 6-line budget ledger, and phased checklist',
        outputSummary: 'Allocated $45,000 across 5 vendor lines with $3,000 contingency reserve.',
      },
      {
        id: 'act-3',
        agent: 'DevilsAdvocate',
        timestamp: 'Demo Trace · Step 3',
        action: 'Audited foyer bottleneck, winter arrival temperature, and glass acoustic reflections',
        outputSummary: 'Flagged 1 critical check-in bottleneck and 1 acoustic advisory.',
      },
    ],
  },
  {
    id: 'evt-design-summit',
    name: 'Nordic Design & Craft Summit',
    type: 'Corporate Summit',
    date: '2027-02-18',
    location: 'Timber Atrium, Seattle',
    budget: 84500,
    guests: 320,
    requirements:
      'Full-day architecture and product design symposium, 4 keynote sessions, 2 breakout workshops, barista coffee bars, livestream recording, zero single-use plastics.',
    status: 'In Review',
    isDemo: true,
    thumbnailUrl: '/src/assets/images/venue_design_summit_1796788476785.jpg',
    createdAt: '2026-11-28',
    strategicPlan: {
      planningThesis:
        'Design the summit around 320-person movement physics between main hall and mezzanine studios while enforcing zero-plastic beverage circulation and live broadcast reliability.',
      sequencingRationale:
        'Speaker slide formatting and stage AV plots must lock weeks early because mezzanine room transitions and barista surges leave zero buffer for day-of technical fixes.',
      milestones: [
        '30 days out: Collect 16:9 speaker decks and confirm ceramic dishware circulation count',
        '14 days out: Validate dedicated fiber uplink and dual-camera livestream switching',
        'Day prior: Complete full atrium stage and espresso station dry run',
      ],
      bottlenecks: [
        'Morning espresso surge (08:00–08:50) for 320 guests outpaces dishwashing unless 450+ ceramic cups are pre-staged',
        'Backup livestream encoder package pushes AV quote $600 over original ceiling',
      ],
    },
    agentDecomposition: [
      {
        id: 'dec-s1',
        workstream: 'Multi-Track Room Flow & Transition Pacing',
        description:
          'Orchestrate registration check-in and smooth crowd movement between Main Timber Hall and Mezzanine Studios A & B.',
        objective:
          'Keep badge lines under 90 seconds and transition 320 attendees smoothly between keynotes, workshops, and lunch.',
        whyItMatters:
          'When 320 people leave one hall simultaneously via stairs and lifts, tight transitions cause late workshop starts and crowded corridors.',
        activities: [
          'Position 3 alphabetical badge kiosks in the lobby ahead of morning rush',
          'Build 15-minute movement buffers between keynotes and mezzanine breakouts',
          'Stagger lunch wing release by badge color to prevent buffet queues',
        ],
        deliverables: [
          'Lobby queue & wayfinding signage map',
          'Staggered session transition timetable',
        ],
        dependencies: ['Timber Atrium Elevator & Stair Capacity'],
        sequencingNote:
          'Transition buffers must be baked into the run-of-show before speaker slots and lunch service are published.',
        priority: 'High',
        status: 'Ready',
      },
      {
        id: 'dec-s2',
        workstream: 'Zero-Waste Catering & Espresso Circulation',
        description:
          'Deliver all-day pour-over coffee bars and networking lunch using zero single-use plastics.',
        objective:
          'Maintain fast morning coffee service and lunch turnaround using reusable ceramic dishware and compostables.',
        whyItMatters:
          'Single-use cups violate the core sustainability requirement, yet standard ceramic bussing slows down without extra cup buffer.',
        activities: [
          'Calculate peak morning cup turnover and pre-stage 450+ ceramic mugs',
          'Assign a dedicated dish-runner between espresso bar and scullery',
          'Coordinate dual-wing lunch station setup for 320 diners',
        ],
        deliverables: [
          'Ceramic rental inventory order',
          'Barista staffing & dish-clearing loop plan',
        ],
        dependencies: ['Pacific Table Dishware Inventory', 'Multi-Track Room Flow & Transition Pacing'],
        sequencingNote:
          'Dishware rental quantities depend on finalized attendance and session break timing.',
        priority: 'High',
        status: 'In Progress',
      },
      {
        id: 'dec-s3',
        workstream: 'Keynote Stage & Livestream Broadcast',
        description:
          'Deliver 4 recorded keynotes with live streaming, speaker confidence monitors, and backup uplink.',
        objective:
          'Ensure zero broadcast dropouts across all 4 keynotes while bringing AV spend back inside budget.',
        whyItMatters:
          'Keynote livestreaming leaves no room for dead links or unembedded speaker fonts during a live audience broadcast.',
        activities: [
          'Collect 16:9 slide decks and custom fonts from all 6 speakers 30 days out',
          'Verify dedicated fiber uplink bandwidth and dual-camera redundancy',
          'Reconcile $600 AV backup encoder overrun against speaker travel savings',
        ],
        deliverables: [
          'Tested speaker presentation master deck',
          'Broadcast redundancy & network check sign-off',
        ],
        dependencies: ['Cascade Live Media AV Quote'],
        sequencingNote:
          'AV budget approval and fiber network checks must clear before speaker rehearsals are scheduled.',
        priority: 'High',
        status: 'Blocked',
      },
    ],
    teamMembers: [
      {
        id: 'tm-sum-1',
        name: 'Clara Vance',
        memberType: 'Event Planner / Main Coordinator',
        role: 'Summit Producer',
        responsibilities:
          'Speaker communications, budget variance sign-off, and multi-track timing control.',
        contact: 'clara@trikuma.events',
        availability: '06:30–18:00',
      },
      {
        id: 'tm-sum-2',
        name: 'Soren Lindqvist',
        memberType: 'External Vendor',
        role: 'Broadcast & Stage AV Lead',
        responsibilities:
          'Fiber uplink testing, dual-camera livestream switching, and keynote deck QC.',
        contact: 'soren@cascadelivemedia.example',
        availability: '06:30–17:30',
      },
      {
        id: 'tm-sum-3',
        name: 'Maya Patel',
        memberType: 'Team Lead',
        role: 'Hospitality & Zero-Waste Lead',
        responsibilities:
          '450-cup ceramic dishware circulation, barista pacing, and speaker green room.',
        contact: '(206) 555-0192',
        availability: '07:00–17:00',
      },
    ],
    staffingSuggestions: [
      {
        id: 'sug-sum-1',
        role: 'Registration & Wayfinding Volunteers',
        memberType: 'Volunteer',
        suggestedCount: 4,
        responsibilities:
          'Staff 3 alphabetical badge kiosks during 07:30 arrival and guide 320 attendees toward Mezzanine Studios.',
        rationale:
          '320 guests moving between Main Hall and Mezzanine studios require active stairwell/lift guidance to keep transitions under 15 minutes.',
        priority: 'High',
        status: 'suggested',
      },
      {
        id: 'sug-sum-2',
        role: 'Dedicated Espresso Dish-Clearing Runner',
        memberType: 'Staff Member',
        suggestedCount: 2,
        responsibilities:
          'Run continuous ceramic mug clearance between the atrium coffee bars and scullery during morning rush.',
        rationale:
          'Zero single-use plastics policy causes espresso service backups without dedicated bussing loops.',
        priority: 'Medium',
        status: 'suggested',
      },
    ],
    schedule: [
      {
        id: 'sch-s1',
        workstreamId: 'dec-s1',
        startTime: '07:30',
        endTime: '08:45',
        durationMinutes: 75,
        title: 'Badge Pickup & Morning Pour-Over Service',
        location: 'Travertine Atrium Lobby',
        notes: '3 badge kiosks sorted alphabetically to keep wait under 90 seconds.',
      },
      {
        id: 'sch-s2',
        workstreamId: 'dec-s3',
        startTime: '09:00',
        endTime: '11:15',
        durationMinutes: 135,
        title: 'Opening Address & Materiality Keynotes',
        location: 'Main Timber Hall',
        notes: 'Livestream feed active; speaker confidence monitors tested at 08:15.',
      },
      {
        id: 'sch-s3',
        workstreamId: 'dec-s2',
        startTime: '11:30',
        endTime: '13:00',
        durationMinutes: 90,
        title: 'Breakout Workshops & Networking Lunch',
        location: 'Mezzanine Studios A & B',
        notes: 'Staggered lunch release prevents 320-person buffet bottleneck.',
      },
      {
        id: 'sch-s4',
        workstreamId: 'dec-s3',
        startTime: '13:15',
        endTime: '16:30',
        durationMinutes: 195,
        title: 'Afternoon Panels & Closing Fireside Dialogue',
        location: 'Main Timber Hall',
        notes: '15-minute afternoon espresso reset at 14:45.',
      },
    ],
    budgetItems: [
      {
        id: 'bdg-s1',
        workstreamId: 'dec-s1',
        category: 'Atrium & Breakout Studios',
        allocated: 24000,
        committed: 24000,
        vendor: 'Timber Atrium Venue',
        status: 'Confirmed',
      },
      {
        id: 'bdg-s2',
        workstreamId: 'dec-s2',
        category: 'All-Day Catering & Baristas',
        allocated: 26500,
        committed: 25200,
        vendor: 'Pacific Table & Roasters',
        status: 'Quoted',
      },
      {
        id: 'bdg-s3',
        workstreamId: 'dec-s3',
        category: 'Broadcast AV & Stage Design',
        allocated: 16500,
        committed: 17100,
        vendor: 'Cascade Live Media',
        status: 'Confirmed',
      },
      {
        id: 'bdg-s4',
        workstreamId: 'dec-s3',
        category: 'Speaker Honoraria & Travel',
        allocated: 9500,
        committed: 8400,
        vendor: 'Program Budget',
        status: 'Quoted',
      },
      {
        id: 'bdg-s5',
        workstreamId: 'dec-s1',
        category: 'Reusable Signage & Lanyards',
        allocated: 3500,
        committed: 3100,
        vendor: 'North Press Studio',
        status: 'Estimated',
      },
      {
        id: 'bdg-s6',
        category: 'Contingency Reserve',
        allocated: 4500,
        committed: 0,
        vendor: 'Unallocated Buffer',
        status: 'Estimated',
      },
    ],
    checklist: [
      {
        id: 'chk-s1',
        workstreamId: 'dec-s3',
        title: 'Lock keynote slide aspect ratios (16:9) and font embeds from all 6 speakers',
        phase: '30 Days Out',
        assignee: 'Soren Lindqvist',
        dueDate: '2027-01-20',
        priority: 'High',
        completed: true,
      },
      {
        id: 'chk-s2',
        workstreamId: 'dec-s2',
        title: 'Confirm compostable/ceramic dishware washing cycle capacity for 320 guests',
        phase: '30 Days Out',
        assignee: 'Maya Patel',
        dueDate: '2027-01-25',
        priority: 'High',
        completed: false,
      },
      {
        id: 'chk-s3',
        workstreamId: 'dec-s3',
        title: 'Test dedicated fiber uplink bandwidth for dual-camera livestream',
        phase: 'Event Week',
        assignee: 'Soren Lindqvist',
        dueDate: '2027-02-15',
        priority: 'High',
        completed: false,
      },
      {
        id: 'chk-s4',
        workstreamId: 'dec-s1',
        title: 'Arrange green-room hydration and quiet prep lounge for panelists',
        phase: 'Day Of',
        assignee: 'Unassigned',
        dueDate: '2027-02-18',
        priority: 'Low',
        completed: false,
      },
    ],
    reviewFindings: [
      {
        id: 'rev-s1',
        severity: 'Critical',
        area: 'Budget Variance',
        title: 'Broadcast AV quote exceeds allocated ceiling by $600',
        detail:
          'Cascade Live Media added a backup encoder and confidence monitor package bringing committed AV to $17,100 vs. $16,500 budgeted.',
        recommendation:
          'Reallocate $600 from Speaker Travel underspend ($1,100 remaining) rather than drawing down contingency.',
        resolved: false,
      },
      {
        id: 'rev-s2',
        severity: 'Advisory',
        area: 'Sustainability & Operations',
        title: 'Zero single-use plastics requires 2x ceramic cup inventory at espresso bar',
        detail:
          'Peak coffee surge (08:00–08:50) for 320 attendees outpaces standard bussing return rate.',
        recommendation:
          'Pre-stage 450 ceramic cups and assign one dedicated runner to espresso station clearance.',
        resolved: false,
      },
    ],
    agentActivity: [
      {
        id: 'act-s1',
        agent: 'Mastermind',
        timestamp: 'Demo Trace · Step 1',
        action: 'Structured summit into 3 strategic workstreams around movement physics and zero-waste coffee flow',
        outputSummary: 'Added 15-min transition buffers and flagged morning ceramic cup capacity.',
      },
      {
        id: 'act-s2',
        agent: 'Workhorse',
        timestamp: 'Demo Trace · Step 2',
        action: 'Generated AV, barista, and venue budget schedule totaling $80,000 + $4,500 reserve',
        outputSummary: 'Mapped 6 budget categories and 4 operational milestones.',
      },
      {
        id: 'act-s3',
        agent: 'DevilsAdvocate',
        timestamp: 'Demo Trace · Step 3',
        action: 'Detected $600 AV overrun and ceramic cup circulation shortage at morning peak',
        outputSummary: 'Status set to In Review until AV budget reallocation is confirmed.',
      },
    ],
  },
  {
    id: 'evt-garden-celebration',
    name: 'Solvay Garden Anniversary',
    type: 'Wedding & Reception',
    date: '2027-04-10',
    location: 'Villa Cypress Courtyard, Sonoma',
    budget: 36000,
    guests: 95,
    requirements:
      'Outdoor sunset ceremony under stone archway, family-style Mediterranean supper, market string lights, backup marquee plan in case of April rain.',
    status: 'Reviewed',
    isDemo: true,
    thumbnailUrl: '/src/assets/images/venue_garden_celebration_1796788476339.jpg',
    createdAt: '2026-12-01',
    strategicPlan: {
      planningThesis:
        'Anchor ceremony timing to April 10 golden-hour light while safeguarding the outdoor Mediterranean supper with a refundable 48-hour clear-span marquee hold.',
      sequencingRationale:
        'The weather canopy hold and sunset anchor time must be locked first because tent footprint and twilight timing govern chair arrangement, lighting timers, and supper pacing.',
      milestones: [
        '60 days out: Place refundable clear-span marquee weather hold deposit',
        '30 days out: Confirm Sonoma 22:00 outdoor amplified sound curfew compliance',
        '5 days out: Run go/no-go weather call with tent vendor based on forecast',
      ],
      bottlenecks: [
        'Waiting inside 48 hours to book a marquee during spring Sonoma weekends risks losing clear-span inventory',
      ],
    },
    agentDecomposition: [
      {
        id: 'dec-g1',
        workstream: 'Golden Hour Ceremony & Lighting Timing',
        description:
          'Align ceremony vows, portraits, and courtyard string-light illumination to Sonoma sunset.',
        objective:
          'Capture warm golden-hour light for vows and transition naturally into lit courtyard dining by 19:15.',
        whyItMatters:
          'Starting even 25 minutes late shifts family portraits into dark dusk and delays warm family-style dinner service.',
        activities: [
          'Anchor 17:00 ceremony start against April 10 sunset at 19:15',
          'Schedule courtyard market-light timer check before guest arrival',
          'Arrange 95 cross-back chairs in a curved amphitheater arc facing the stone archway',
        ],
        deliverables: [
          'Twilight ceremony & portrait cue sheet',
          'String-light timer & power distribution test',
        ],
        dependencies: ['Astronomical Sunset Table', 'Villa Cypress Power Access'],
        sequencingNote:
          'Ceremony start time locks first so photography, musicians, and supper kitchen timing all align backwards from dusk.',
        priority: 'High',
        status: 'Completed',
      },
      {
        id: 'dec-g2',
        workstream: 'Weather Backup & Courtyard Supper Logistics',
        description:
          'Protect the 95-guest family-style Mediterranean dinner from April showers and align with local sound rules.',
        objective:
          'Guarantee an uninterrupted outdoor celebration rain or shine while wrapping amplified music cleanly by 22:00.',
        whyItMatters:
          'Outdoor spring dinners without a pre-measured tent hold force last-minute indoor moves that break the garden atmosphere.',
        activities: [
          'Reserve refundable clear-span marquee matching the stone courtyard dimensions',
          'Establish a 48-hour weather decision gate on April 6 with zero cancellation penalty',
          'Confirm platter pacing and vegetarian counts with Osteria Sonoma',
        ],
        deliverables: [
          'Signed tent weather-hold agreement',
          'Courtyard supper platter & curfew schedule',
        ],
        dependencies: ['North Bay Tents Hold Contract', 'Sonoma Noise Curfew Rules'],
        sequencingNote:
          'Tent dimensions must be measured against the stone courtyard early so backup seating layouts fit 95 guests cleanly.',
        priority: 'High',
        status: 'Ready',
      },
    ],
    teamMembers: [
      {
        id: 'tm-gar-1',
        name: 'Clara Vance',
        memberType: 'Event Planner / Main Coordinator',
        role: 'Celebration Coordinator',
        responsibilities:
          'Ceremony timing cueing, golden-hour portrait transition, and catering pacing.',
        contact: 'clara@trikuma.events',
        availability: '13:30–22:30',
      },
      {
        id: 'tm-gar-2',
        name: 'Julian Morales',
        memberType: 'Team Lead',
        role: 'Site & Weather Contingency Lead',
        responsibilities:
          '48-hour clear-span marquee go/no-go call, power timer check, and 22:00 curfew shutoff.',
        contact: '(707) 555-0164',
        availability: '14:00–22:30',
      },
    ],
    staffingSuggestions: [
      {
        id: 'sug-gar-1',
        role: 'Courtyard Ushers & Lawn Transition Helpers',
        memberType: 'Volunteer',
        suggestedCount: 2,
        responsibilities:
          'Guide 95 guests from the stone archway ceremony to terrace lawn aperitivo and courtyard dinner tables.',
        rationale:
          'Keeps twilight transition inside 15 minutes so olive grove portraits stay on golden-hour schedule.',
        priority: 'Medium',
        status: 'suggested',
      },
    ],
    schedule: [
      {
        id: 'sch-g1',
        workstreamId: 'dec-g1',
        startTime: '15:30',
        endTime: '16:30',
        durationMinutes: 60,
        title: 'Courtyard Sound & String Light Test',
        location: 'Cypress Stone Archway',
        notes: 'Check dusk timer at 19:15 sunset.',
      },
      {
        id: 'sch-g2',
        workstreamId: 'dec-g1',
        startTime: '17:00',
        endTime: '17:40',
        durationMinutes: 40,
        title: 'Golden Hour Vow Renewal & Ceremony',
        location: 'Cypress Stone Archway',
        notes: '95 cross-back chairs arranged in curved amphitheater rows.',
      },
      {
        id: 'sch-g3',
        workstreamId: 'dec-g1',
        startTime: '17:45',
        endTime: '19:00',
        durationMinutes: 75,
        title: 'Aperitivo & Olive Grove Portraits',
        location: 'Terrace Lawn',
        notes: 'Passed flatbreads and sparkling rosé; acoustic guitar.',
      },
      {
        id: 'sch-g4',
        workstreamId: 'dec-g2',
        startTime: '19:00',
        endTime: '22:00',
        durationMinutes: 180,
        title: 'Family-Style Courtyard Supper & Dancing',
        location: 'Main Stone Courtyard',
        notes: 'Clear-span marquee on standby hold until 48 hours prior.',
      },
    ],
    budgetItems: [
      {
        id: 'bdg-g1',
        workstreamId: 'dec-g2',
        category: 'Courtyard Estate Rental',
        allocated: 9200,
        committed: 9200,
        vendor: 'Villa Cypress',
        status: 'Confirmed',
      },
      {
        id: 'bdg-g2',
        workstreamId: 'dec-g2',
        category: 'Family-Style Dinner & Wine',
        allocated: 13800,
        committed: 13400,
        vendor: 'Osteria Sonoma',
        status: 'Confirmed',
      },
      {
        id: 'bdg-g3',
        workstreamId: 'dec-g1',
        category: 'Florals & Linen Rentals',
        allocated: 4800,
        committed: 4650,
        vendor: 'Wild Thyme Studio',
        status: 'Confirmed',
      },
      {
        id: 'bdg-g4',
        workstreamId: 'dec-g2',
        category: 'Lighting, Chairs & Rain Hold',
        allocated: 4200,
        committed: 3800,
        vendor: 'North Bay Tents',
        status: 'Quoted',
      },
      {
        id: 'bdg-g5',
        workstreamId: 'dec-g1',
        category: 'Photography & Live Duo',
        allocated: 4000,
        committed: 4000,
        vendor: 'Lumen Film & Strings',
        status: 'Confirmed',
      },
    ],
    checklist: [
      {
        id: 'chk-g1',
        workstreamId: 'dec-g2',
        title: 'Place refundable rain-hold deposit on clear-span courtyard marquee',
        phase: '60+ Days Out',
        assignee: 'Clara Vance',
        dueDate: '2027-02-05',
        priority: 'High',
        completed: true,
      },
      {
        id: 'chk-g2',
        workstreamId: 'dec-g2',
        title: 'Confirm 22:00 amplified music curfew with Sonoma noise ordinance',
        phase: '30 Days Out',
        assignee: 'Julian Morales',
        dueDate: '2027-03-10',
        priority: 'Medium',
        completed: true,
      },
      {
        id: 'chk-g3',
        workstreamId: 'dec-g2',
        title: 'Finalize family-style platter pacing and vegetarian table counts',
        phase: 'Event Week',
        assignee: 'Unassigned',
        dueDate: '2027-04-04',
        priority: 'Medium',
        completed: false,
      },
    ],
    reviewFindings: [
      {
        id: 'rev-g1',
        severity: 'Verified',
        area: 'Weather Contingency',
        title: '48-hour clear-span marquee hold protects outdoor dinner',
        detail:
          'April Sonoma evenings carry a 20% light shower probability; rain-hold deposit secures rapid pivot without forcing an indoor venue move.',
        recommendation: 'Review 5-day forecast on April 6 with North Bay Tents.',
        resolved: true,
      },
    ],
    agentActivity: [
      {
        id: 'act-g1',
        agent: 'Mastermind',
        timestamp: 'Demo Trace · Step 1',
        action: 'Sequenced ceremony, aperitivo, and supper workstreams around April twilight curve',
        outputSummary: 'Locked 17:00 ceremony start and 48-hour tent hold milestone.',
      },
      {
        id: 'act-g2',
        agent: 'Workhorse',
        timestamp: 'Demo Trace · Step 2',
        action: 'Built $36,000 budget table including rain-hold tent allocation',
        outputSummary: 'All 5 vendor categories balanced at $35,050 committed.',
      },
      {
        id: 'act-g3',
        agent: 'DevilsAdvocate',
        timestamp: 'Demo Trace · Step 3',
        action: 'Verified April weather contingency and Sonoma 22:00 sound curfew',
        outputSummary: 'Zero unresolved critical risks.',
      },
    ],
  },
];
