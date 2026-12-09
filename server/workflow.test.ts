import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyGeminiError,
  DEFAULT_RETRY_DELAYS_MS,
  GeminiWorkflowError,
  generateStructuredJson,
  getModelConfig,
} from './geminiClient.ts';
import {
  runMultiAgentWorkflow,
  type EventBriefInput,
} from './multiAgentWorkflow.ts';
import { Type } from '@google/genai';

const SAMPLE_BRIEF: EventBriefInput = {
  name: 'Test Conservatory Gala',
  type: 'Private Gala',
  date: '2027-04-12',
  location: 'Conservatory Hall',
  budget: 20000,
  currency: 'USD',
  guests: 80,
  requirements: 'Vegetarian menu and acoustic duo.',
  contingencyPct: 10,
  plannerName: 'Clara Vance',
};

const MASTERMIND_JSON = JSON.stringify({
  planningThesis: 'Intimate gala structured around acoustic dining.',
  sequencingRationale: 'Venue layout and candle rules must settle before dining seating and audio checks.',
  milestones: ['30 days out: Confirm menu and seating', 'Day of: 14:00 setup buffer'],
  bottlenecks: ['Foyer coat check bottleneck if single-desk check-in is used'],
  schedulingConstraints: ['14:00 setup buffer'],
  budgetGuidance: 'Keep 10% contingency reserve.',
  targetSpendableBudget: 18000,
  workstreams: [
    {
      workstream: 'Catering & Venue',
      description: 'Coordinate seated vegetarian dining and venue layout.',
      objective: 'Serve 80 guests smoothly under budget.',
      whyItMatters: 'Late menu lock delays kitchen prep and seating maps.',
      activities: ['Confirm vegetarian menu', 'Verify seating chart'],
      deliverables: ['Signed catering sheet', 'Floorplan diagram'],
      dependencies: ['Venue Contract'],
      sequencingNote: 'Menu selection locks before printing place cards.',
      priority: 'High',
      status: 'Ready',
    },
  ],
  workhorseDirectives: ['Stay under 20000 USD'],
});

const WORKHORSE_JSON = JSON.stringify({
  planSummary: 'Complete gala plan.',
  schedule: [
    {
      workstreamName: 'Catering & Venue',
      startTime: '18:00',
      endTime: '21:00',
      durationMinutes: 180,
      title: 'Reception & Dinner',
      location: 'Main Hall',
      notes: 'Acoustic duo throughout dinner.',
    },
  ],
  budgetItems: [
    {
      workstreamName: 'Catering & Venue',
      category: 'Catering & Venue',
      allocated: 18000,
      committed: 15000,
      vendor: 'Conservatory Catering',
      status: 'Confirmed',
    },
    {
      category: 'Contingency Reserve',
      allocated: 2000,
      committed: 0,
      vendor: 'Reserve',
      status: 'Estimated',
    },
  ],
  checklist: [
    {
      workstreamName: 'Catering & Venue',
      title: 'Confirm vegetarian plate count',
      phase: '30 Days Out',
      assignee: 'Unassigned',
      dueDate: '2027-03-12',
      priority: 'High',
    },
    {
      workstreamName: 'Catering & Venue',
      title: 'Check hall chair count',
      phase: 'Event Week',
      assignee: 'Invented Fake Name',
      dueDate: '2027-04-06',
      priority: 'Medium',
    },
  ],
  staffingSuggestions: [
    {
      role: 'Floor Hospitality Volunteer',
      memberType: 'Volunteer',
      suggestedCount: 2,
      responsibilities: 'Assist guests with coat check and table seating.',
      rationale: '80 guests arrive simultaneously before dinner.',
      priority: 'Medium',
    },
  ],
});

const DA_APPROVED_JSON = JSON.stringify({
  overallStatus: 'approved',
  verdictSummary: 'Budget and schedule meet all constraints.',
  issues: [
    {
      severity: 'Verified',
      area: 'Budget',
      title: 'Within 20,000 USD ceiling',
      detail: 'Total allocated is 20,000 USD.',
      recommendation: 'Keep reserve untouched.',
    },
  ],
});

const DA_NEEDS_REVISION_JSON = JSON.stringify({
  overallStatus: 'needs_revision',
  verdictSummary: 'Needs load-in buffer before guest arrival.',
  issues: [
    {
      severity: 'Critical',
      area: 'Schedule',
      title: 'Missing vendor setup buffer',
      detail: 'No setup block scheduled prior to 18:00 doors.',
      recommendation: 'Add 15:00-18:00 load-in block.',
    },
  ],
});

test('retries simulated 503 UNAVAILABLE up to 3 times with 2s/4s/8s exponential backoff and recovers', async () => {
  const sleepCalls: number[] = [];
  const statusNotices: string[] = [];
  let callCount = 0;

  assert.deepEqual([...DEFAULT_RETRY_DELAYS_MS], [2000, 4000, 8000]);

  const res = await generateStructuredJson<{ ok: boolean }>({
    agentName: 'Mastermind',
    systemInstruction: 'test',
    prompt: 'test',
    responseSchema: { type: Type.OBJECT, properties: { ok: { type: Type.BOOLEAN } } },
    primaryModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    sleepFn: async (ms) => {
      sleepCalls.push(ms);
    },
    onStatusNotice: (msg) => statusNotices.push(msg),
    generateContentFn: async () => {
      callCount += 1;
      if (callCount <= 3) {
        throw new Error(
          '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
        );
      }
      return { text: '{"ok":true}' };
    },
  });

  assert.equal(callCount, 4);
  assert.deepEqual(sleepCalls, [2000, 4000, 8000]);
  assert.equal(res.data.ok, true);
  assert.equal(res.modelUsed, 'gemini-4-hydrogen');
  assert.equal(res.usedFallback, false);
  assert.equal(res.retriesUsed, 3);
  assert.equal(statusNotices.length, 3);
});

test('falls back to configured stable Flash model when primary model repeatedly returns 503', async () => {
  const modelsCalled: string[] = [];
  const configsSeen: Record<string, unknown>[] = [];
  const sleepCalls: number[] = [];

  const { primaryModel, fallbackModel } = getModelConfig();
  assert.equal(primaryModel, 'gemini-4-hydrogen');
  assert.equal(fallbackModel, 'gemini-3.1-flash-lite');

  const res = await generateStructuredJson<{ ok: boolean }>({
    agentName: 'Workhorse',
    systemInstruction: 'test',
    prompt: 'test',
    responseSchema: { type: Type.OBJECT, properties: { ok: { type: Type.BOOLEAN } } },
    sleepFn: async (ms) => {
      sleepCalls.push(ms);
    },
    generateContentFn: async ({ model, config }) => {
      modelsCalled.push(model);
      configsSeen.push(config);
      if (model === 'gemini-4-hydrogen') {
        throw { status: 503, message: 'Service Unavailable' };
      }
      return { text: '{"ok":true}' };
    },
  });

  assert.equal(res.usedFallback, true);
  assert.equal(res.modelUsed, 'gemini-3.1-flash-lite');
  assert.equal(modelsCalled.filter((m) => m === 'gemini-4-hydrogen').length, 4);
  assert.equal(modelsCalled.filter((m) => m === 'gemini-3.1-flash-lite').length, 1);
  assert.deepEqual(sleepCalls, [2000, 4000, 8000]);
  // Fallback model gemini-3.1-flash-lite must not receive unsupported thinkingConfig
  const fallbackConfig = configsSeen[configsSeen.length - 1];
  assert.equal('thinkingConfig' in fallbackConfig, false);
});

test('does not retry permanent errors such as invalid API key (403) or malformed request (400) and returns friendly message', async () => {
  const sleepCalls: number[] = [];
  let calls = 0;

  await assert.rejects(
    async () =>
      generateStructuredJson({
        agentName: 'Mastermind',
        systemInstruction: 'test',
        prompt: 'test',
        responseSchema: { type: Type.OBJECT, properties: { ok: { type: Type.BOOLEAN } } },
        sleepFn: async (ms) => {
          sleepCalls.push(ms);
        },
        generateContentFn: async () => {
          calls += 1;
          throw new Error(
            '{"error":{"code":403,"message":"API_KEY_INVALID: API key not valid","status":"PERMISSION_DENIED"}}'
          );
        },
      }),
    (err: unknown) => {
      assert.ok(err instanceof GeminiWorkflowError);
      assert.equal(err.code, 'INVALID_API_KEY');
      assert.equal(err.retryable, false);
      assert.equal(err.message.includes('{'), false);
      return true;
    }
  );

  assert.equal(calls, 1);
  assert.equal(sleepCalls.length, 0);

  const badReq = classifyGeminiError({ status: 400, message: 'INVALID_ARGUMENT' });
  assert.equal(badReq.code, 'INVALID_REQUEST');
  assert.equal(badReq.retryable, false);
});

test('workflow preserves intermediate results when DevilsAdvocate fails and resumes without re-running Mastermind or Workhorse', async () => {
  const progressEvents: Awaited<ReturnType<typeof runMultiAgentWorkflow>>[] = [];
  const calledPrompts: string[] = [];

  // Run 1: Mastermind & Workhorse succeed, Devil's Advocate fails with 503 on both primary and fallback
  let caughtErr: GeminiWorkflowError | null = null;
  try {
    await runMultiAgentWorkflow(
      SAMPLE_BRIEF,
      (evt) => progressEvents.push(evt as never),
      undefined,
      {
        retryDelaysMs: [1, 1, 1],
        sleepFn: async () => {},
        generateContentFn: async ({ contents }) => {
          calledPrompts.push(contents.slice(0, 30));
          if (contents.includes('Analyze this event brief')) {
            return { text: MASTERMIND_JSON };
          }
          if (contents.includes('Convert the original brief')) {
            return { text: WORKHORSE_JSON };
          }
          throw { status: 503, message: 'UNAVAILABLE' };
        },
      }
    );
  } catch (err) {
    caughtErr = err as GeminiWorkflowError;
  }

  assert.ok(caughtErr instanceof GeminiWorkflowError);
  assert.equal(caughtErr.failedAgent, 'DevilsAdvocate');
  assert.match(caughtErr.message, /Devil's Advocate failed: Gemini is temporarily busy/);
  assert.equal(caughtErr.message.includes('{'), false);

  // Latest progress event must preserve both mastermindBrief and workhorsePlan
  const latestWithResume = [...progressEvents]
    .reverse()
    .find((e) => Boolean(e.resumeState?.workhorsePlan));
  assert.ok(latestWithResume?.resumeState?.mastermindBrief);
  assert.ok(latestWithResume?.resumeState?.workhorsePlan);
  assert.ok(latestWithResume?.resumeState?.strategicPlan);

  // Run 2: Resume using preserved resumeState — Mastermind & Workhorse should NOT be invoked again
  const resumedPrompts: string[] = [];
  const finalResult = await runMultiAgentWorkflow(
    {
      ...SAMPLE_BRIEF,
      resumeState: latestWithResume?.resumeState,
    },
    () => {},
    undefined,
    {
      retryDelaysMs: [1, 1, 1],
      sleepFn: async () => {},
      generateContentFn: async ({ contents }) => {
        resumedPrompts.push(contents.slice(0, 35));
        return { text: DA_APPROVED_JSON };
      },
    }
  );

  assert.equal(resumedPrompts.length, 1);
  assert.match(resumedPrompts[0], /^Audit the complete event plan/);
  assert.equal(finalResult.workflowOutcome, 'approved');
  assert.equal(finalResult.finalStatus, 'Reviewed');
  assert.ok(finalResult.strategicPlan?.milestones.length);
  assert.ok(finalResult.strategicPlan?.bottlenecks.length);
  assert.equal(finalResult.agentDecomposition?.[0]?.priority, 'High');
  assert.equal(finalResult.agentDecomposition?.[0]?.status, 'Ready');
  assert.equal(
    finalResult.checklist?.[0]?.workstreamId,
    finalResult.agentDecomposition?.[0]?.id
  );
});

test('workflow does not mark plan approved if critical issues remain after 2 revision attempts', async () => {
  const result = await runMultiAgentWorkflow(
    SAMPLE_BRIEF,
    () => {},
    undefined,
    {
      retryDelaysMs: [1, 1, 1],
      sleepFn: async () => {},
      generateContentFn: async ({ contents }) => {
        if (contents.includes('Analyze this event brief')) {
          return { text: MASTERMIND_JSON };
        }
        if (
          contents.includes('Convert the original brief') ||
          contents.includes('Revise your previous event plan')
        ) {
          return { text: WORKHORSE_JSON };
        }
        return { text: DA_NEEDS_REVISION_JSON };
      },
    }
  );

  assert.equal(result.revisionAttempt, 2);
  assert.equal(result.workflowOutcome, 'unresolved_warnings');
  assert.equal(result.finalStatus, 'In Review');
});

test('workflow omits schedule owner, leaves unconfirmed checklist tasks Unassigned, and marks staffing suggestions as pending confirmation', async () => {
  const result = await runMultiAgentWorkflow(
    {
      ...SAMPLE_BRIEF,
      teamMembers: [
        {
          id: 'tm-1',
          name: 'Clara Vance',
          memberType: 'Event Planner / Main Coordinator',
          role: 'Lead Planner',
          responsibilities: 'Overall coordination',
        },
      ],
    },
    () => {},
    undefined,
    {
      retryDelaysMs: [1, 1, 1],
      sleepFn: async () => {},
      generateContentFn: async ({ contents }) => {
        if (contents.includes('Analyze this event brief')) {
          return { text: MASTERMIND_JSON };
        }
        if (contents.includes('Convert the original brief')) {
          return { text: WORKHORSE_JSON };
        }
        return { text: DA_APPROVED_JSON };
      },
    }
  );

  assert.ok(result.schedule && result.schedule.length === 1);
  assert.equal('owner' in result.schedule[0], false);
  // Invented name must be sanitized to Unassigned rather than fabricating confirmation
  assert.equal(result.checklist?.[0]?.assignee, 'Unassigned');
  assert.equal(result.checklist?.[1]?.assignee, 'Unassigned');
  assert.equal(result.staffingSuggestions?.length, 1);
  assert.equal(result.staffingSuggestions?.[0]?.status, 'suggested');
  assert.equal(
    result.staffingSuggestions?.[0]?.role,
    'Floor Hospitality Volunteer'
  );
});
