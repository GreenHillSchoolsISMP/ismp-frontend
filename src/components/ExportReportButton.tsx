import { useState } from 'react';
import { toApiError } from '../api/client';
import { downloadTicketExport, type ExportFormat } from '../api/supervisorActions';

interface ExportReportButtonProps {
  pushToast: (message: string, tone?: 'success' | 'error' | 'warning' | 'info') => void;
}

/** One button that opens a small CSV / XLSX choice and downloads from the server. */
export const ExportReportButton = ({ pushToast }: ExportReportButtonProps) => {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const run = async (format: ExportFormat) => {
    setOpen(false);
    setExporting(true);
    try {
      await downloadTicketExport(format);
      pushToast(`Report exported as ${format.toUpperCase()}`, 'success');
    } catch (error) {
      pushToast(`Export failed: ${toApiError(error).message}`, 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="gh-btn-outline"
        data-testid="export-report"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={exporting}
        onClick={() => setOpen((value) => !value)}
      >
        {exporting ? '📄 Exporting…' : '📄 Export Report'}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Export format"
          style={{
            position: 'absolute',
            right: 0,
            top: '100%',
            marginTop: 4,
            zIndex: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: 6,
            background: 'var(--gh-surface, #fff)',
            border: '1px solid var(--gh-border, #d0d5dd)',
            borderRadius: 8,
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="gh-btn-outline"
            data-testid="export-csv"
            onClick={() => void run('csv')}
          >
            Download CSV
          </button>
          <button
            type="button"
            role="menuitem"
            className="gh-btn-outline"
            data-testid="export-xlsx"
            onClick={() => void run('xlsx')}
          >
            Download XLSX
          </button>
        </div>
      )}
    </div>
  );
};