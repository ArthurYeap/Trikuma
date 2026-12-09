import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AssistantChatMessage,
  EventProject,
  PlanRevision,
  PublicUsageStatus,
} from '../../../types/trikuma';

export const SUGGESTED_ASSISTANT_PROMPTS = [
  'Change the event time to 2 PM–6 PM.',
  'Add 20 private chefs to the staffing requirements.',
  'Increase the catering budget.',
  'Add a student check-in lead.',
  'Reschedule the photography session.',
] as const;

interface PlanningAssistantPanelProps {
  event: EventProject;
  usageStatus: PublicUsageStatus | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isProposing: boolean;
  confirmingProposalId: string | null;
  undoingRevisionId: string | null;
  assistantError: string | null;
  onDismissError: () => void;
  onSubmitPrompt: (message: string) => void;
  onConfirmProposal: (proposalId: string) => void;
  onCancelProposal: (proposalId: string) => void;
  onUndoRevision: (revisionId: string) => void;
}

function formatResetTimeLabel(iso: string | undefined): string {
  if (!iso) return '00:00 UTC';
  try {
    const d = new Date(iso);
    return `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} local (00:00 UTC)`;
  } catch {
    return '00:00 UTC';
  }
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const PlanningAssistantPanel: React.FC<PlanningAssistantPanelProps> = ({
  event,
  usageStatus,
  isOpen,
  onOpenChange,
  isProposing,
  confirmingProposalId,
  undoingRevisionId,
  assistantError,
  onDismissError,
  onSubmitPrompt,
  onConfirmProposal,
  onCancelProposal,
  onUndoRevision,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'history'>('chat');
  const [drawerPrompt, setDrawerPrompt] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const messages: AssistantChatMessage[] = event.assistantMessages ?? [];
  const revisions: PlanRevision[] = event.revisionHistory ?? [];
  const pendingCount = messages.filter(
    (m) => m.proposal && m.proposalStatus === 'pending'
  ).length;

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeTab, messages.length, isProposing]);

  const tokensUsed = usageStatus?.tokensUsed ?? 0;
  const dailyTokenLimit = usageStatus?.dailyTokenLimit ?? 15000;
  const remainingTokens = usageStatus?.remainingTokens ?? dailyTokenLimit;
  const chatUsed = usageStatus?.chatMessagesUsed ?? 0;
  const dailyChatLimit = usageStatus?.dailyChatLimit ?? 20;
  const usagePct = Math.min(100, Math.round((tokensUsed / Math.max(1, dailyTokenLimit)) * 100));
  const isLimitReached = Boolean(usageStatus?.limitReached);
  const isWarning = Boolean(usageStatus?.warningThresholdReached) && !isLimitReached;

  const handleDrawerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = drawerPrompt.trim();
    if (!trimmed || isProposing || isLimitReached) return;
    setDrawerPrompt('');
    onSubmitPrompt(trimmed);
  };

  const handleQuickPromptClick = (promptText: string) => {
    if (isProposing || isLimitReached) {
      onOpenChange(true);
      return;
    }
    onOpenChange(true);
    setActiveTab('chat');
    onSubmitPrompt(promptText);
  };

  return (
    <>
      {/* Pop-out AI Chatbot Window */}
      {isOpen && (
        <div
          className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[430px] h-[min(640px,calc(100vh-6.5rem))] bg-[#FAF5EF] border border-[#38302B]/18 rounded-2xl flex flex-col shadow-2xl overflow-hidden"
          role="dialog"
          aria-label="Trikuma Planning Assistant"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#FFFDF9] border-b border-[#38302B]/12 flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#C9785D]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Trikuma Planning Assistant</span>
              </div>
              <h2 className="font-display text-sm font-semibold text-[#38302B] truncate mt-0.5">
                {event.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Minimize Planning Assistant"
              className="p-1.5 rounded-lg text-[#6E625A] hover:text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

            {/* Tabs */}
            <div className="px-5 pt-3 pb-2 bg-[#FFFDF9] border-b border-[#38302B]/10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'chat'
                    ? 'bg-[#38302B] text-[#FAF5EF]'
                    : 'text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF]'
                }`}
              >
                Chat &amp; Proposals ({messages.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[#38302B] text-[#FAF5EF]'
                    : 'text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF]'
                }`}
              >
                Revision History ({revisions.length})
              </button>
            </div>

            {/* Usage Meter Strip */}
            <div className="px-4 py-2.5 bg-[#E8D8C8]/30 border-b border-[#38302B]/10 space-y-1.5 shrink-0">
              <div className="flex flex-col gap-0.5 text-[11px] font-mono tabular-nums">
                <span className="text-[#38302B] font-medium">
                  You have used {tokensUsed.toLocaleString()} of your{' '}
                  {dailyTokenLimit.toLocaleString()} daily AI tokens
                </span>
                <span className="text-[#6E625A]">
                  {chatUsed}/{dailyChatLimit} chat messages · Resets{' '}
                  {formatResetTimeLabel(usageStatus?.resetsAt)}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#38302B]/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    isLimitReached
                      ? 'bg-[#B5543A]'
                      : isWarning
                      ? 'bg-[#C9785D]'
                      : 'bg-[#899078]'
                  }`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>
              {isWarning && (
                <p className="text-[11px] text-[#B5543A] flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>
                    Approaching daily limit ({remainingTokens.toLocaleString()} tokens
                    remaining).
                  </span>
                </p>
              )}
              {isLimitReached && (
                <p className="text-[11px] text-[#B5543A] flex items-center gap-1.5 font-medium">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Daily AI quota reached. Assistant inputs pause until reset; manual
                    editing and PDF export stay active.
                  </span>
                </p>
              )}
            </div>

            {/* Main Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {assistantError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#C9785D]/12 border border-[#C9785D]/35 text-xs text-[#38302B] flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#C9785D] shrink-0 mt-0.5" />
                    <span>{assistantError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissError}
                    className="text-[11px] font-medium text-[#8B5E46] hover:text-[#38302B] shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {activeTab === 'chat' ? (
                <>
                  {messages.length === 0 ? (
                    <div className="py-6 space-y-4">
                      <div className="rounded-xl border border-[#38302B]/10 bg-[#FFFDF9] p-4 space-y-2">
                        <p className="text-sm font-medium text-[#38302B]">
                          How Trikuma Planning Assistant works
                        </p>
                        <p className="text-xs text-[#6E625A] leading-relaxed">
                          Describe any adjustment to your event details, workstreams,
                          team &amp; staffing, schedule, budget, or checklist. Trikuma
                          will preview exact field-by-field changes and consequences for
                          your confirmation before applying anything.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-[#8B5E46]">
                          Suggested prompts
                        </p>
                        <div className="space-y-1.5">
                          {SUGGESTED_ASSISTANT_PROMPTS.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              disabled={isProposing || isLimitReached}
                              onClick={() => handleQuickPromptClick(prompt)}
                              className="w-full text-left px-3 py-2 rounded-lg border border-[#38302B]/12 bg-[#FFFDF9] text-xs text-[#38302B] hover:border-[#C9785D]/50 hover:bg-[#E8D8C8]/25 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`space-y-2 ${
                          msg.role === 'user' ? 'flex flex-col items-end' : ''
                        }`}
                      >
                        <div
                          className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed max-w-[92%] ${
                            msg.role === 'user'
                              ? 'bg-[#38302B] text-[#FAF5EF]'
                              : 'bg-[#FFFDF9] border border-[#38302B]/12 text-[#38302B]'
                          }`}
                        >
                          <p>{msg.content}</p>
                          {msg.clarificationQuestion &&
                            msg.clarificationQuestion !== msg.content && (
                              <p className="mt-2 pt-2 border-t border-[#38302B]/10 font-medium text-[#8B5E46]">
                                {msg.clarificationQuestion}
                              </p>
                            )}
                          <span
                            className={`block mt-1 text-[10px] font-mono tabular-nums ${
                              msg.role === 'user' ? 'text-[#E8D8C8]/80' : 'text-[#8B5E46]'
                            }`}
                          >
                            {msg.role === 'user' ? 'You' : 'Trikuma Assistant'} ·{' '}
                            {formatMessageTime(msg.timestamp)}
                          </span>
                        </div>

                        {/* Change Proposal Preview Card */}
                        {msg.proposal && (
                          <div className="w-full rounded-xl border border-[#C9785D]/40 bg-[#FFFDF9] p-3.5 space-y-3">
                            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#38302B]/10">
                              <div>
                                <p className="text-[11px] font-mono uppercase tracking-wide text-[#C9785D] font-medium">
                                  Proposed Plan Changes
                                </p>
                                <p className="text-xs font-semibold text-[#38302B] mt-0.5">
                                  {msg.proposal.summary}
                                </p>
                              </div>
                              {msg.proposalStatus === 'confirmed' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5D664B] shrink-0">
                                  <Check className="w-3.5 h-3.5" />
                                  Applied
                                </span>
                              )}
                              {msg.proposalStatus === 'cancelled' && (
                                <span className="text-[11px] font-medium text-[#6E625A] shrink-0">
                                  Cancelled
                                </span>
                              )}
                            </div>

                            <div className="space-y-2.5">
                              {msg.proposal.previews.map((preview) => (
                                <div
                                  key={preview.id}
                                  className="rounded-lg bg-[#FAF5EF] border border-[#38302B]/8 p-2.5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="font-medium text-[#8B5E46]">
                                      {preview.section}
                                    </span>
                                    <span className="text-[#6E625A] truncate">
                                      {preview.fieldLabel}
                                    </span>
                                  </div>
                                  <div className="space-y-0.5 pt-0.5">
                                    <p className="text-[11px] text-[#6E625A]">
                                      <span className="font-medium">Original:</span>{' '}
                                      <span className="line-through">
                                        {preview.originalValue}
                                      </span>
                                    </p>
                                    <p className="text-[11px] text-[#38302B]">
                                      <span className="font-medium text-[#5D664B]">
                                        Proposed:
                                      </span>{' '}
                                      {preview.proposedValue}
                                    </p>
                                  </div>
                                  <p className="text-[11px] text-[#6E625A]">
                                    {preview.explanation}
                                  </p>
                                  {preview.warning && (
                                    <p className="text-[11px] text-[#B5543A] flex items-start gap-1 pt-0.5">
                                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                      <span>{preview.warning}</span>
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>

                            {msg.proposal.consequences.length > 0 && (
                              <div className="rounded-lg bg-[#E8D8C8]/30 px-3 py-2 text-[11px] text-[#38302B] space-y-1">
                                <p className="font-medium text-[#8B5E46]">
                                  Downstream Consequences &amp; Checks
                                </p>
                                <ul className="space-y-0.5 text-[#6E625A]">
                                  {msg.proposal.consequences.map((c, idx) => (
                                    <li key={`cons-${idx}`}>• {c}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {msg.proposalStatus === 'pending' && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={
                                    confirmingProposalId === msg.proposal.proposalId
                                  }
                                  onClick={() =>
                                    onConfirmProposal(msg.proposal!.proposalId)
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] disabled:opacity-60 transition-colors cursor-pointer"
                                >
                                  {confirmingProposalId === msg.proposal.proposalId ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Applying &amp; Reviewing…</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Confirm Changes</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    confirmingProposalId === msg.proposal.proposalId
                                  }
                                  onClick={() =>
                                    onCancelProposal(msg.proposal!.proposalId)
                                  }
                                  className="px-3 py-2 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF] disabled:opacity-60 transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  {isProposing && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#38302B]/12 text-xs text-[#6E625A]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9785D]" />
                      <span>Preparing proposed changes for your review…</span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </>
              ) : (
                /* Revision History Tab */
                <div className="space-y-3">
                  {revisions.length === 0 ? (
                    <div className="rounded-xl border border-[#38302B]/10 bg-[#FFFDF9] p-5 text-center space-y-1.5">
                      <p className="text-sm font-medium text-[#38302B]">
                        No Confirmed Revisions Yet
                      </p>
                      <p className="text-xs text-[#6E625A]">
                        Confirmed assistant edits appear here with full before/after
                        snapshots and one-click undo.
                      </p>
                    </div>
                  ) : (
                    revisions.map((rev) => (
                      <div
                        key={rev.revisionId}
                        className="rounded-xl border border-[#38302B]/12 bg-[#FFFDF9] p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] text-[#8B5E46]">
                              {new Date(rev.timestamp).toLocaleString()} ·{' '}
                              {rev.revisionId}
                            </p>
                            <p className="font-semibold text-[#38302B] mt-0.5">
                              {rev.summary}
                            </p>
                          </div>
                          {rev.undone ? (
                            <span className="text-[11px] font-medium text-[#6E625A] shrink-0">
                              Undone
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={undoingRevisionId === rev.revisionId}
                              onClick={() => onUndoRevision(rev.revisionId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#38302B]/15 text-[11px] font-medium text-[#38302B] hover:bg-[#FAF5EF] disabled:opacity-55 transition-colors cursor-pointer shrink-0"
                            >
                              {undoingRevisionId === rev.revisionId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3 text-[#C9785D]" />
                              )}
                              <span>Undo</span>
                            </button>
                          )}
                        </div>

                        <p className="text-[11px] text-[#6E625A]">
                          <strong className="font-medium text-[#38302B]">
                            Request:
                          </strong>{' '}
                          &ldquo;{rev.userRequest}&rdquo;
                        </p>

                        <ul className="space-y-0.5 text-[11px] text-[#6E625A]">
                          {rev.changesApplied.map((change, idx) => (
                            <li key={`${rev.revisionId}-ch-${idx}`}>• {change}</li>
                          ))}
                        </ul>

                        {rev.reviewWarning && (
                          <div className="p-2 rounded bg-[#C9785D]/10 border border-[#C9785D]/30 text-[11px] text-[#38302B]">
                            {rev.reviewWarning}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Footer Input (on Chat tab) */}
            {activeTab === 'chat' && (
              <form
                onSubmit={handleDrawerSubmit}
                className="p-4 bg-[#FFFDF9] border-t border-[#38302B]/12 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={drawerPrompt}
                  onChange={(e) => setDrawerPrompt(e.target.value)}
                  disabled={isLimitReached}
                  placeholder={
                    isLimitReached
                      ? 'Daily AI quota reached'
                      : 'Describe a change or answer a follow-up…'
                  }
                  aria-label="Message Trikuma Planning Assistant"
                  className="flex-1 px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/65 focus:outline-none focus:border-[#C9785D] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!drawerPrompt.trim() || isProposing || isLimitReached}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                >
                  {isProposing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send</span>
                </button>
              </form>
            )}
          </div>
      )}

      {/* Floating Chatbot Launcher Button */}
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-expanded={isOpen}
        aria-label={
          isOpen
            ? 'Close Trikuma Planning Assistant'
            : 'Open Trikuma Planning Assistant'
        }
        className="fixed bottom-5 right-4 sm:right-6 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#38302B] text-[#FAF5EF] text-xs font-medium shadow-lg border border-[#FFFDF9]/15 hover:bg-[#C9785D] transition-colors cursor-pointer"
      >
        {isOpen ? (
          <X className="w-4 h-4 shrink-0" />
        ) : (
          <MessageSquare className="w-4 h-4 text-[#E8D8C8] shrink-0" />
        )}
        <span>{isOpen ? 'Close Assistant' : 'Planning Assistant'}</span>
        {!isOpen && pendingCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-[#C9785D] text-[#FFFDF9] text-[10px] font-mono tabular-nums leading-none">
            {pendingCount}
          </span>
        )}
      </button>
    </>
  );
};
