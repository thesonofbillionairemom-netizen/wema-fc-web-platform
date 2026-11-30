import { useMemo, useState } from 'react';
import { Mail } from 'lucide-react';
import { ContactStatus, ContactSubmissionRecord } from '@/src/types/club';
import { updateContactSubmissionStatus } from '@/src/services/contentService';

interface GovernanceAndInboxPanelProps {
  actorUid: string;
  actorEmail: string;
  canManageInbox: boolean;
  submissions: ContactSubmissionRecord[];
  onRefresh: () => Promise<void>;
}

export function GovernanceAndInboxPanel({
  actorUid,
  actorEmail,
  canManageInbox,
  submissions,
  onRefresh,
}: GovernanceAndInboxPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ContactStatus>('all');
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  return (
    <div className="space-y-8">
      {msg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900"
        >
          {msg}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 font-sans text-sm text-red-900"
        >
          {errorMsg}
        </div>
      )}

      {/* Contact & Photo Consent Submissions */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Enquiries &amp; Consent Governance
              </p>
              <h2 className="type-card-title uppercase text-[#0B162C]">
                Community Inbox &amp; Photo Removal Requests ({filtered.length})
              </h2>
            </div>
          </div>

          {canManageInbox && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ContactStatus)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold"
            >
              <option value="all">All Enquiries</option>
              <option value="new">New Only</option>
              <option value="reviewed">Reviewed</option>
              <option value="resolved">Resolved</option>
            </select>
          )}
        </div>

        {!canManageInbox ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            Inbox enquiries containing sender contact information are restricted to administrators
            with <strong>Manage Community &amp; Inbox</strong> or approval authority.
          </p>
        ) : filtered.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            No contact or photo consent submissions match the current filter.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {filtered.map((sub) => (
              <div
                key={sub.id}
                className={`rounded-xl border p-4 ${
                  sub.category === 'Photo Consent / Removal Request'
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-slate-200 bg-[#F8FAFC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                      {sub.category} · {sub.status}
                    </p>
                    <h3 className="font-sans text-sm font-bold text-[#0B162C]">{sub.subject}</h3>
                    <p className="font-sans text-xs text-slate-600">
                      From {sub.senderName} ({sub.senderEmail}) ·{' '}
                      {new Date(sub.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <select
                    value={sub.status}
                    onChange={async (e) => {
                      setMsg(null);
                      setErrorMsg(null);
                      try {
                        const next = e.target.value as ContactStatus;
                        await updateContactSubmissionStatus(actorUid, actorEmail, sub.id, next);
                        setMsg(`Marked "${sub.subject}" as ${next}.`);
                        await onRefresh();
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error ? err.message : 'Unable to update enquiry status.',
                        );
                      }
                    }}
                    className="min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">
                  {sub.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
