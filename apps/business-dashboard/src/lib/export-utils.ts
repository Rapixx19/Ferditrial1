/**
 * Export utilities for CSV and PDF generation
 */

// =============================================================================
// CSV EXPORT
// =============================================================================

export interface CSVColumn<T> {
  header: string;
  accessor: keyof T | ((row: T) => string | number);
}

/**
 * Converts data to CSV format and triggers download
 */
export function exportToCSV<T extends Record<string, unknown>>(
  data: T[],
  columns: CSVColumn<T>[],
  filename: string = 'export'
): void {
  if (data.length === 0) {
    console.warn('No data to export');
    return;
  }

  // Build CSV header
  const headers = columns.map(col => escapeCSVValue(col.header));

  // Build CSV rows
  const rows = data.map(row => {
    return columns.map(col => {
      const value = typeof col.accessor === 'function'
        ? col.accessor(row)
        : row[col.accessor];
      return escapeCSVValue(String(value ?? ''));
    });
  });

  // Combine header and rows
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');

  // Add BOM for Excel compatibility
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

  // Trigger download
  downloadBlob(blob, `${filename}.csv`);
}

/**
 * Escapes a value for CSV format
 */
function escapeCSVValue(value: string): string {
  // If value contains comma, newline, or quote, wrap in quotes and escape internal quotes
  if (value.includes(',') || value.includes('\n') || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// =============================================================================
// PDF EXPORT
// =============================================================================

export interface PDFSection {
  type: 'title' | 'subtitle' | 'paragraph' | 'table' | 'chart' | 'spacer';
  content?: string;
  data?: Record<string, unknown>[];
  columns?: { header: string; accessor: string }[];
  chartData?: { label: string; value: number }[];
}

export interface PDFOptions {
  title: string;
  subtitle?: string;
  orientation?: 'portrait' | 'landscape';
  sections: PDFSection[];
  footer?: string;
  logo?: string;
}

/**
 * Generates a PDF report using the browser's print functionality
 * For production, consider using a library like jsPDF or a server-side solution
 */
export function exportToPDF(options: PDFOptions): void {
  const { title, subtitle, sections, footer } = options;

  // Create a new window for printing
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups for this website to export PDF');
    return;
  }

  // Build HTML content
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${title}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          line-height: 1.6;
          color: #1f2937;
          padding: 40px;
        }
        .header {
          text-align: center;
          margin-bottom: 40px;
          padding-bottom: 20px;
          border-bottom: 2px solid #e5e7eb;
        }
        .header h1 {
          font-size: 28px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 8px;
        }
        .header p {
          font-size: 14px;
          color: #6b7280;
        }
        .section {
          margin-bottom: 30px;
        }
        .section-title {
          font-size: 18px;
          font-weight: 600;
          color: #111827;
          margin-bottom: 16px;
        }
        .section-subtitle {
          font-size: 14px;
          font-weight: 500;
          color: #4b5563;
          margin-bottom: 12px;
        }
        .section-paragraph {
          font-size: 14px;
          color: #4b5563;
          margin-bottom: 16px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        th, td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #e5e7eb;
        }
        th {
          background-color: #f9fafb;
          font-weight: 600;
          font-size: 12px;
          text-transform: uppercase;
          color: #6b7280;
        }
        td {
          font-size: 14px;
        }
        tr:hover {
          background-color: #f9fafb;
        }
        .chart-container {
          margin: 20px 0;
        }
        .bar-chart {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .bar-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .bar-label {
          width: 120px;
          font-size: 12px;
          color: #4b5563;
        }
        .bar-container {
          flex: 1;
          height: 24px;
          background-color: #f3f4f6;
          border-radius: 4px;
          overflow: hidden;
        }
        .bar-fill {
          height: 100%;
          background-color: #6366f1;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          padding-right: 8px;
        }
        .bar-value {
          font-size: 11px;
          font-weight: 500;
          color: white;
        }
        .spacer {
          height: 20px;
        }
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          font-size: 12px;
          color: #9ca3af;
        }
        .timestamp {
          font-size: 11px;
          color: #9ca3af;
          margin-top: 8px;
        }
        @media print {
          body {
            padding: 20px;
          }
          @page {
            margin: 1cm;
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${title}</h1>
        ${subtitle ? `<p>${subtitle}</p>` : ''}
        <p class="timestamp">Generated on ${new Date().toLocaleString()}</p>
      </div>

      ${sections.map(section => renderPDFSection(section)).join('')}

      ${footer ? `<div class="footer">${footer}</div>` : ''}

      <script>
        window.onload = function() {
          window.print();
          // Close window after print dialog closes (works in most browsers)
          window.onafterprint = function() {
            window.close();
          };
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

function renderPDFSection(section: PDFSection): string {
  switch (section.type) {
    case 'title':
      return `<h2 class="section-title">${section.content}</h2>`;

    case 'subtitle':
      return `<h3 class="section-subtitle">${section.content}</h3>`;

    case 'paragraph':
      return `<p class="section-paragraph">${section.content}</p>`;

    case 'spacer':
      return `<div class="spacer"></div>`;

    case 'table':
      if (!section.data || !section.columns) return '';
      return `
        <div class="section">
          <table>
            <thead>
              <tr>
                ${section.columns.map(col => `<th>${col.header}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${section.data.map(row => `
                <tr>
                  ${section.columns!.map(col => `<td>${row[col.accessor] ?? ''}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

    case 'chart': {
      if (!section.chartData) return '';
      const maxValue = Math.max(...section.chartData.map(d => d.value));
      return `
        <div class="section chart-container">
          <div class="bar-chart">
            ${section.chartData.map(item => `
              <div class="bar-row">
                <span class="bar-label">${item.label}</span>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${(item.value / maxValue) * 100}%">
                    <span class="bar-value">${item.value.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    default:
      return '';
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Triggers download of a blob
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Formats a date for export
 */
export function formatExportDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats currency for export
 */
export function formatExportCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value);
}

/**
 * Formats percentage for export
 */
export function formatExportPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/**
 * Generates a timestamped filename
 */
export function generateExportFilename(prefix: string): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  return `${prefix}-${dateStr}`;
}
