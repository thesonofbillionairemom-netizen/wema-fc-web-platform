import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArchiveRestore,
  Download,
  FileText,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { AuditLogRecord } from '@/src/types/club';
import { SecurityEventRecord } from '@/src/types/rbac';
import {
  ArchivedRecordItem,
  exportClubArchiveBackup,
  fetchArchivedContentSummary,
  restoreArchivedRecord,
} from '@/src/services/backupService';
import { getDateKeyInClubTimezone } from '@/src/utils/matchTime';

interface SecurityAndBackupsPanelProps {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  isSuperAdmin: boolean;
  canViewAllAuditLogs: boolean;
  canExportData: boolean;
  canRestoreArchived: boolean;
  auditLogs: AuditLogRecord[];
  securityEvents: SecurityEventRecord[];
  onRefresh: () => Promise<void>;
}

export function SecurityAndBackupsPanel({
  actorUid,
  actorEmail,
  actorRole,
  isSuperAdmin,
  canViewAllAuditLogs,
  canExportData,
  canRestoreArchived,
  auditLogs,
  securityEvents,
  onRefresh,
}: SecurityAndBackupsPanelProps) {
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActorFilter, setAuditActorFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditCollectionFilter, setAuditCollectionFilter] = useState('all');
  const [auditFromDate, setAuditFromDate] = useState('');
  const [auditToDate, setAuditToDate] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'info' | 'warning' | 'critical'>('all');

  const [exporting, setExporting] = useState(false);
  const [archivedItems, setArchivedItems] = useState<ArchivedRecordItem[]>([]);
  const [loadingArchived, setLoadingArchived] = useState(false);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadArchived = useCallback(async () => {
    if (!canRestoreArchived && !isSuperAdmin) return;
    setLoadingArchived(true);
    try {
      const list = await fetchArchivedContentSummary();
      setArchivedItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to scan archived records.');
    } finally {
      setLoadingArchived(false);
    }
  }, [canRestoreArchived, isSuperAdmin]);

  useEffect(() => {
    void loadArchived();
  }, [loadArchived]);

  const collectionsInLogs = useMemo(() => {
    return Array.from(new Set(auditLogs.map((l) => l.collectionName))).sort();
  }, [auditLogs]);

  const actorsInLogs = useMemo(() => {
    return Array.from(new Set(auditLogs.map((l) => l.actorEmail).filter(Boolean))).sort();
  }, [auditLogs]);

  const actionsInLogs = useMemo(() => {
    return Array.from(new Set(auditLogs.map((l) => l.action).filter(Boolean))).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditCollectionFilter !== 'all' && log.collectionName !== auditCollectionFilter) {
        return false;
      }
      if (auditActorFilter !== 'all' && log.actorEmail !== auditActorFilter) {
        return false;
      }
      if (auditActionFilter !== 'all' && log.action !== auditActionFilter) {
        return false;
      }
      if (auditFromDate || auditToDate) {
        const ms = Date.parse(log.timestamp);
        if (Number.isFinite(ms)) {
          const logDateKey = getDateKeyInClubTimezone(ms);
          if (auditFromDate && logDateKey < auditFromDate) return false;
          if (auditToDate && logDateKey > auditToDate) return false;
        }
      }
      if (!q) return true;
      const hay =
        `${log.action} ${log.collectionName} ${log.summary} ${log.actorEmail} ${log.previousValue || ''} ${log.newValue || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    auditLogs,
    auditCollectionFilter,
    auditActorFilter,
    auditActionFilter,
    auditFromDate,
    auditToDate,
    auditSearch,
  ]);

  const filteredSecurityEvents = useMemo(() => {
    if (severityFilter === 'all') return securityEvents;
    return securityEvents.filter((ev) => ev.severity === severityFilter);
  }, [securityEvents, severityFilter]);

  const handleExportBackup = async () => {
    setExporting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const result = await exportClubArchiveBackup({
        uid: actorUid,
        email: actorEmail,
        role: actorRole,
      });
      setFeedback(
        `Downloaded verified club backup "${result.filename}" containing ${result.recordCount} records.`,
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export backup bundle.');
    } finally {
      setExporting(false);
    }
  };

  const handleRestore = async (
    item: ArchivedRecordItem,
    targetStatus: 'draft' | 'published',
  ) => {
    const key = `${item.collectionName}:${item.id}`;
    setRestoringKey(key);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await restoreArchivedRecord({
        actorUid,
        actorEmail,
        actorRole,
        collectionName: item.collectionName,
        recordId: item.id,
        title: item.title,
        targetStatus,
      });
      setFeedback(`Restored "${item.title}" (${item.collectionLabel}) to ${targetStatus}.`);
      await Promise.all([loadArchived(), onRefresh()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to restore archived record.');
    } finally {
      setRestoringKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-sans text-sm text-emerald-900"
        >
          {feedback}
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

      {/* Backups & Archive Restore Row */}
      {(canExportData || canRestoreArchived || isSuperAdmin) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canExportData || isSuperAdmin) && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                  <Download className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                    Data Continuity
                  </p>
                  <h2 className="type-card-title uppercase text-[#0B162C]">
                    Full-Club JSON Backup
                  </h2>
                </div>
              </div>
              <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">
                Export an offline archival snapshot of club ownership, settings, draft layouts,
                roles, trophies, media metadata, players, legends, history, lineups, fixtures, news,
                and audit logs.
              </p>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportBackup()}
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2.5 font-sans text-sm font-semibold text-white hover:bg-[#132240] disabled:opacity-60"
              >
                <Download className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                <span>{exporting ? 'Preparing Archive Bundle...' : 'Download Club Backup (.json)'}</span>
              </button>
            </div>
          )}

          {(canRestoreArchived || isSuperAdmin) && (
            <div
              className={`rounded-xl border border-slate-200 bg-white p-6 shadow-xs ${
                canExportData || isSuperAdmin ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                    <ArchiveRestore className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                      Soft-Delete Recovery
                    </p>
                    <h2 className="type-card-title uppercase text-[#0B162C]">
                      Archived Records Center ({archivedItems.length})
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingArchived}
                  onClick={() => void loadArchived()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:border-[#0B162C]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingArchived ? 'animate-spin' : ''}`} />
                  <span>Scan Archive</span>
                </button>
              </div>

              {archivedItems.length === 0 ? (
                <p className="mt-4 font-sans text-sm text-slate-600">
                  No archived club records are currently awaiting recovery.
                </p>
              ) : (
                <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {archivedItems.map((item) => {
                    const key = `${item.collectionName}:${item.id}`;
                    return (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
                      >
                        <div className="min-w-0">
                          <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                            {item.collectionLabel}
                          </p>
                          <p className="truncate font-sans text-sm font-semibold text-[#0B162C]">
                            {item.title}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={restoringKey === key}
                            onClick={() => void handleRestore(item, 'draft')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs font-semibold text-[#0B162C]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Restore Draft</span>
                          </button>
                          <button
                            type="button"
                            disabled={restoringKey === key}
                            onClick={() => void handleRestore(item, 'published')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[#0B162C] px-2.5 py-1 font-sans text-xs font-semibold text-white"
                          >
                            <RotateCcw className="h-3 w-3 text-[#C89B3C]" />
                            <span>Restore Live</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Security Events (Super Admin Only) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Platform Owner Security Telemetry
              </p>
              <h2 className="type-card-title uppercase text-[#0B162C]">
                Security Events &amp; Access History ({filteredSecurityEvents.length})
              </h2>
            </div>
          </div>

          {isSuperAdmin && (
            <select
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'all' | 'info' | 'warning' | 'critical')
              }
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs font-semibold"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </select>
          )}
        </div>

        {!isSuperAdmin ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            Platform-wide security telemetry, unauthorized access warnings, and owner lock events
            are restricted exclusively to the permanent Super Administrator.
          </p>
        ) : filteredSecurityEvents.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            No security events match the selected filter.
          </p>
        ) : (
          <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
            {filteredSecurityEvents.map((ev) => (
              <div
                key={ev.id}
                className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3 font-sans text-xs ${
                  ev.severity === 'critical'
                    ? 'border-red-200 bg-red-50/70'
                    : ev.severity === 'warning'
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-slate-200 bg-[#F8FAFC]'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#0B162C] uppercase">
                    [{ev.severity}] {ev.eventType.replace(/_/g, ' ')}
                  </p>
                  <p className="text-slate-700">{ev.details}</p>
                </div>
                <span className="text-slate-500">
                  {ev.actorEmail} · {new Date(ev.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log Trail */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
                Append-Only Accountability Trail
              </p>
              <h2 className="type-card-title uppercase text-[#0B162C]">
                {canViewAllAuditLogs
                  ? `Club-Wide Audit Logs (${filteredLogs.length})`
                  : `Your Activity Logs (${filteredLogs.length})`}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search actor, summary, action..."
              className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1.5 font-sans text-xs"
            />
            <select
              value={auditActorFilter}
              onChange={(e) => setAuditActorFilter(e.target.value)}
              aria-label="Filter by administrator"
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
            >
              <option value="all">All Administrators</option>
              {actorsInLogs.map((actor) => (
                <option key={actor} value={actor}>
                  {actor}
                </option>
              ))}
            </select>
            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              aria-label="Filter by action"
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
            >
              <option value="all">All Actions</option>
              {actionsInLogs.map((act) => (
                <option key={act} value={act}>
                  {act.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <select
              value={auditCollectionFilter}
              onChange={(e) => setAuditCollectionFilter(e.target.value)}
              aria-label="Filter by collection"
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-sans text-xs"
            >
              <option value="all">All Collections</option>
              {collectionsInLogs.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 font-sans text-[11px] text-slate-600">
              <span>From:</span>
              <input
                type="date"
                value={auditFromDate}
                onChange={(e) => setAuditFromDate(e.target.value)}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs text-[#0B162C]"
              />
            </label>
            <label className="flex items-center gap-1 font-sans text-[11px] text-slate-600">
              <span>To:</span>
              <input
                type="date"
                value={auditToDate}
                onChange={(e) => setAuditToDate(e.target.value)}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-sans text-xs text-[#0B162C]"
              />
            </label>
            {(auditSearch ||
              auditActorFilter !== 'all' ||
              auditActionFilter !== 'all' ||
              auditCollectionFilter !== 'all' ||
              auditFromDate ||
              auditToDate) && (
              <button
                type="button"
                onClick={() => {
                  setAuditSearch('');
                  setAuditActorFilter('all');
                  setAuditActionFilter('all');
                  setAuditCollectionFilter('all');
                  setAuditFromDate('');
                  setAuditToDate('');
                }}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-sans text-xs font-semibold text-[#0B162C] hover:bg-slate-100"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="mt-4 font-sans text-sm text-slate-600">
            No audit entries match the current filter.
          </p>
        ) : (
          <div className="mt-4 max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 font-sans text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0B162C] uppercase">
                      {log.action.replace(/_/g, ' ')}
                    </span>{' '}
                    <span className="font-semibold text-[#9A7220]">· {log.collectionName}</span>{' '}
                    <span className="text-slate-700">· {log.summary}</span>
                  </div>
                  <span className="text-slate-500">
                    {log.actorEmail}
                    {log.actorRole ? ` (${log.actorRole})` : ''} ·{' '}
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                {(log.previousValue || log.newValue || log.approvalStatus) && (
                  <div className="mt-1.5 flex flex-wrap gap-3 border-t border-slate-200/70 pt-1.5 text-[11px] text-slate-600">
                    {log.previousValue && (
                      <span>
                        <strong>From:</strong> {log.previousValue}
                      </span>
                    )}
                    {log.newValue && (
                      <span>
                        <strong>To:</strong> {log.newValue}
                      </span>
                    )}
                    {log.approvalStatus && (
                      <span>
                        <strong>Status:</strong> {log.approvalStatus}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
