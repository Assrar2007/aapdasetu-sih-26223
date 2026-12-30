import type {
  CommunityReport,
  DataSource,
  IncidentRecord,
  IncidentStatus,
  ReportType,
} from '../types/domain';

export interface ReportFilterCriteria {
  query?: string;
  type?: ReportType | 'all';
  zone?: string | 'all';
  status?: IncidentStatus | 'all';
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string;   // YYYY-MM-DD
}

export interface IncidentFilterCriteria {
  query?: string;
  zone?: string | 'all';
  status?: IncidentStatus | 'all';
  source?: DataSource | 'all';
  dateFrom?: string;
  dateTo?: string;
}

function inDateRange(iso: string, dateFrom?: string, dateTo?: string): boolean {
  const day = iso.slice(0, 10);
  if (dateFrom && day < dateFrom) return false;
  if (dateTo && day > dateTo) return false;
  return true;
}

export function filterReports(
  reports: CommunityReport[],
  criteria: ReportFilterCriteria
): CommunityReport[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  return reports.filter((r) => {
    if (criteria.type && criteria.type !== 'all' && r.reportType !== criteria.type) return false;
    if (criteria.zone && criteria.zone !== 'all' && r.zone !== criteria.zone) return false;
    if (criteria.status && criteria.status !== 'all' && r.status !== criteria.status) return false;
    if (!inDateRange(r.createdAt, criteria.dateFrom, criteria.dateTo)) return false;
    if (q) {
      const hay = `${r.reporterLabel} ${r.zone} ${r.locationDescription} ${r.notes} ${r.reportType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterIncidents(
  incidents: IncidentRecord[],
  criteria: IncidentFilterCriteria
): IncidentRecord[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  return incidents.filter((inc) => {
    if (criteria.zone && criteria.zone !== 'all' && inc.zone !== criteria.zone) return false;
    if (criteria.status && criteria.status !== 'all' && inc.status !== criteria.status) return false;
    if (criteria.source && criteria.source !== 'all' && inc.source !== criteria.source) return false;
    if (!inDateRange(inc.createdAt, criteria.dateFrom, criteria.dateTo)) return false;
    if (q) {
      const hay = `${inc.id} ${inc.title} ${inc.zone} ${inc.triggerReason} ${inc.operatorLabel} ${inc.followUpAction}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
