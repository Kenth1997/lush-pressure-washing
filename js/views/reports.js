/* =========================================================
   Reports — day/week/month/custom range breakdown. Extends
   the original tracker's generateReport() to also fold in
   expenses and lead-source/service performance.
   ========================================================= */

let reportRange = null; // { from, to, label }

function reportPresetRange(preset) {
  const today = todayISO();
  if (preset === 'today') return { from: today, to: today, label: 'Today — ' + dateLabel(today) };
  if (preset === 'week') return { from: startOfWeekISO(today), to: today, label: 'This Week' };
  if (preset === 'month') return { from: today.slice(0, 7) + '-01', to: today, label: monthLabel(today.slice(0, 7)) };
  if (preset === 'lastmonth') {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    const m = localMonthStr(d);
    const firstOfNextMonth = localDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    return { from: m + '-01', to: addDays(firstOfNextMonth, -1), label: monthLabel(m) };
  }
  return null;
}

Views.reports = {
  label: 'Reports',
  render() {
    return `
    <div class="view-header">
      <div><h1>Reports</h1><p class="view-sub">Pick a range and get a full revenue, cost, and performance breakdown.</p></div>
    </div>

    <div class="panel">
      <div class="filters">
        <button class="ghost" onclick="runReport('today')">Today</button>
        <button class="ghost" onclick="runReport('week')">This Week</button>
        <button class="ghost" onclick="runReport('month')">This Month</button>
        <button class="ghost" onclick="runReport('lastmonth')">Last Month</button>
        <span class="small">Custom range:</span>
        <input type="date" id="report-from" />
        <input type="date" id="report-to" />
        <button class="primary" onclick="runReport('custom')">Generate</button>
        <span style="flex:1;"></span>
        <button class="ghost" onclick="window.print()">Print / Save as PDF</button>
      </div>
      <div id="report-output"><div class="empty-state">Pick a range above to generate a report.</div></div>
    </div>`;
  },
  afterRender() {
    document.getElementById('report-from').value = todayISO().slice(0, 7) + '-01';
    document.getElementById('report-to').value = todayISO();
  }
};

function runReport(preset) {
  let range;
  if (preset === 'custom') {
    const from = document.getElementById('report-from').value;
    const to = document.getElementById('report-to').value;
    if (!from || !to) return alert('Pick both a start and end date.');
    if (from > to) return alert('Start date must be before end date.');
    range = { from, to, label: dateLabel(from) + ' – ' + dateLabel(to) };
  } else {
    range = reportPresetRange(preset);
  }
  reportRange = range;
  renderReportOutput();
}

function renderReportOutput() {
  const out = document.getElementById('report-output');
  if (!reportRange) { out.innerHTML = '<div class="empty-state">Pick a range above to generate a report.</div>'; return; }
  const { from, to, label } = reportRange;
  const jobs = DB.getJobs().filter(j => j.date && j.date >= from && j.date <= to);
  const expenses = DB.getExpenses().filter(e => e.date && e.date >= from && e.date <= to);

  if (!jobs.length && !expenses.length) {
    out.innerHTML = `<div class="empty-state">No jobs or expenses logged for ${escapeHTML(label)}.</div>`;
    return;
  }

  let totalRev = 0, totalChem = 0, totalPetrol = 0, totalLabour = 0, totalChemL = 0, totalPetrolL = 0, totalHours = 0;
  let recurringCount = 0, oneTimeCount = 0;
  const byEmployee = {}, bySource = {}, byService = {};
  jobs.forEach(j => {
    const rev = j.revenue || 0;
    const cChem = chemPrice(j), cPet = petrolPrice(j), cLab = labourPrice(j);
    totalRev += rev; totalChem += cChem; totalPetrol += cPet; totalLabour += cLab;
    totalChemL += j.chemical || 0; totalPetrolL += j.petrol || 0; totalHours += j.hours || 0;
    if (j.recurring) recurringCount++; else oneTimeCount++;

    const emp = j.employee || '(Unassigned)';
    (byEmployee[emp] ||= { jobs: 0, revenue: 0, profit: 0 });
    byEmployee[emp].jobs++; byEmployee[emp].revenue += rev; byEmployee[emp].profit += rev - (cChem + cPet + cLab);

    const src = j.source || '(Not set)';
    (bySource[src] ||= { jobs: 0, revenue: 0 });
    bySource[src].jobs++; bySource[src].revenue += rev;

    const svc = j.serviceType || '(Not set)';
    (byService[svc] ||= { jobs: 0, revenue: 0 });
    byService[svc].jobs++; byService[svc].revenue += rev;
  });
  const otherExpenses = expenses.reduce((a, e) => a + e.amount, 0);
  const totalJobDeductions = totalChem + totalPetrol + totalLabour;
  const totalDeductions = totalJobDeductions + otherExpenses;
  const profit = totalRev - totalDeductions;
  const margin = totalRev > 0 ? (profit / totalRev * 100) : 0;
  const avgRev = jobs.length ? totalRev / jobs.length : 0;
  const avgProfit = jobs.length ? profit / jobs.length : 0;

  let html = `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--brand-blue);padding-bottom:12px;margin-bottom:18px;">
    <h3 style="margin:0;font-size:19px;">${escapeHTML(label)}</h3>
    <div class="small">${jobs.length} jobs · ${expenses.length} expenses logged</div>
  </div>`;

  html += reportSection('Summary', `<div class="stat-grid">
    ${statTile('Gross Revenue', fmt(totalRev), '', true)}
    ${statTile('Total Deductions', fmt(totalDeductions))}
    ${statTile('Net Profit', fmt(profit), fmtPct(margin) + ' margin', false, profit < 0)}
    ${statTile('Avg Revenue / Job', fmt(avgRev), '', true)}
    ${statTile('Avg Profit / Job', fmt(avgProfit), '', false, avgProfit < 0)}
    ${statTile('Jobs Logged', String(jobs.length))}
  </div>`);

  html += reportSection('Deductions Breakdown', `<div class="stat-grid">
    ${statTile('Chemical', fmt(totalChem), totalChemL.toFixed(1) + ' L used')}
    ${statTile('Petrol', fmt(totalPetrol), totalPetrolL.toFixed(1) + ' L used')}
    ${statTile('Labour', fmt(totalLabour), totalHours.toFixed(2) + ' hours')}
    ${statTile('Other Business Expenses', fmt(otherExpenses), expenses.length + ' logged')}
  </div>`);

  html += reportSection('Customer Type', `<div class="stat-grid">
    ${statTile('Recurring Jobs', String(recurringCount), jobs.length ? Math.round(recurringCount / jobs.length * 100) + '% of jobs' : '')}
    ${statTile('One-time Jobs', String(oneTimeCount), jobs.length ? Math.round(oneTimeCount / jobs.length * 100) + '% of jobs' : '')}
  </div>`);

  html += reportSection('By Employee', reportTable(
    ['Employee', 'Jobs', 'Revenue', 'Profit'],
    Object.entries(byEmployee).sort((a, b) => b[1].revenue - a[1].revenue).map(([emp, d]) => [emp, d.jobs, fmt(d.revenue), fmt(d.profit)]),
    ['Total', jobs.length, fmt(totalRev), fmt(profit)]
  ));

  html += reportSection('By Lead Source', reportTable(
    ['Source', 'Jobs', 'Revenue', '% of Revenue'],
    Object.entries(bySource).sort((a, b) => b[1].revenue - a[1].revenue).map(([src, d]) => [src, d.jobs, fmt(d.revenue), totalRev > 0 ? fmtPct(pct(d.revenue, totalRev)) : '—'])
  ));

  html += reportSection('By Service', reportTable(
    ['Service', 'Jobs', 'Revenue', '% of Revenue'],
    Object.entries(byService).sort((a, b) => b[1].revenue - a[1].revenue).map(([svc, d]) => [svc, d.jobs, fmt(d.revenue), totalRev > 0 ? fmtPct(pct(d.revenue, totalRev)) : '—'])
  ));

  html += reportSection(`Jobs Included (${jobs.length})`, reportTable(
    ['Date', 'Customer', 'Employee', 'Revenue', 'Profit', 'Status'],
    jobs.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(j => [j.date, j.customer, j.employee || '—', fmt(j.revenue), fmt(jobProfit(j)), j.status || 'Pending'])
  ));

  if (expenses.length) {
    html += reportSection(`Expenses Included (${expenses.length})`, reportTable(
      ['Date', 'Category', 'Amount', 'Description'],
      expenses.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(e => [e.date, e.category, fmt(e.amount), e.description || ''])
    ));
  }

  out.innerHTML = html;
}

function reportSection(title, body) {
  return `<div style="margin-bottom:24px;"><h4 style="margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-secondary);border-bottom:1px solid var(--border);padding-bottom:6px;">${escapeHTML(title)}</h4>${body}</div>`;
}

function reportTable(headers, rows, footer) {
  if (!rows.length) return '<p class="small">No data for this range.</p>';
  return `<div class="table-wrap"><table>
    <thead><tr>${headers.map((h, i) => `<th ${i > 0 ? 'class="num"' : ''}>${escapeHTML(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td ${i > 0 ? 'class="num"' : ''}>${escapeHTML(String(c))}</td>`).join('')}</tr>`).join('')}</tbody>
    ${footer ? `<tfoot><tr style="font-weight:700;background:var(--muted);">${footer.map((c, i) => `<td ${i > 0 ? 'class="num"' : ''}>${escapeHTML(String(c))}</td>`).join('')}</tr></tfoot>` : ''}
  </table></div>`;
}
