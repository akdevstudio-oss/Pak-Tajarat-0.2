// Export Utilities for Enterprise Affiliate Module

export const exportToCSV = (data: any[], filename: string) => {
  if (!data || data.length === 0) return;
  const keys = Object.keys(data[0]);
  const headers = keys.join(',');
  const rows = data.map(item =>
    keys.map(key => {
      const val = item[key];
      if (typeof val === 'object' && val !== null) {
        return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
      }
      return `"${String(val ?? '').replace(/"/g, '""')}"`;
    }).join(',')
  ).join('\n');

  const blob = new Blob([`${headers}\n${rows}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportToExcel = (data: any[], filename: string, sheetName = 'Report') => {
  if (!data || data.length === 0) return;
  const keys = Object.keys(data[0]);
  
  let xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="${sheetName}">
<Table>
<Row>`;

  // Headers
  keys.forEach(k => {
    xml += `<Cell><Data ss:Type="String">${k}</Data></Cell>`;
  });
  xml += `</Row>`;

  // Rows
  data.forEach(row => {
    xml += `<Row>`;
    keys.forEach(k => {
      const val = row[k];
      const isNum = typeof val === 'number';
      xml += `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${String(val ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</Data></Cell>`;
    });
    xml += `</Row>`;
  });

  xml += `</Table></Worksheet></Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportToPDF = (title: string, columns: string[], rows: (string | number)[][], filename: string) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #18181b; }
          .header { border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
          .title { font-size: 20px; font-weight: bold; color: #064e3b; }
          .meta { font-size: 11px; color: #6b7280; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11px; }
          th { background: #064e3b; color: white; text-align: left; padding: 8px 12px; font-weight: 600; }
          td { border-bottom: 1px solid #e5e7eb; padding: 8px 12px; }
          tr:nth-child(even) { background: #f9fafb; }
          .footer { margin-top: 30px; border-top: 1px solid #e5e7eb; pt: 12px; font-size: 10px; color: #9ca3af; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">Pak-Tajarat E-Commerce Platform</div>
            <div style="font-size: 14px; font-weight: 600; color: #10b981;">${title}</div>
          </div>
          <div class="meta">
            Generated On: ${new Date().toLocaleString()}<br/>
            Record Count: ${rows.length} entries
          </div>
        </div>

        <table>
          <thead>
            <tr>
              ${columns.map(c => `<th>${c}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `<tr>${r.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>

        <div class="footer">
          Pak-Tajarat Enterprise Affiliate Module &bull; Confidential Administrative Report
        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
};
