/* =========================================================
   Dashboard — the daily-use business snapshot.
   ========================================================= */

function dashboardRangeStats(jobs, fromISO, toISO) {
  const inRange = jobs.filter(j => j.date && j.date >= fromISO && j.date <= toISO);
  return { jobs: inRange.length, revenue: inRange.reduce((a, j) => a + (j.revenue || 0), 0) };
}

Views.dashboard = {
  label: 'Dashboard',
  render() {
    const jobs = DB.getJobs();
    const expenses = DB.getExpenses();
    const leads = DB.getLeads();
    const quotes = DB.getQuotes();
    const recurring = DB.getRecurring();
    const today = todayISO();
    const weekStart = startOfWeekISO(today);
    const monthStart = today.slice(0, 7) + '-01';

    const todayS = dashboardRangeStats(jobs, today, today);
    const weekS = dashboardRangeStats(jobs, weekStart, today);
    const monthS = dashboardRangeStats(jobs, monthStart, today);

    const monthJobs = jobs.filter(j => (j.date || '').startsWith(today.slice(0, 7)));
    const monthJobCost = monthJobs.reduce((a, j) => a + jobCost(j), 0);
    const monthExpenses = expenses.filter(e => (e.date || '').startsWith(today.slice(0, 7))).reduce((a, e) => a + e.amount, 0);
    const netProfit = monthS.revenue - monthJobCost - monthExpenses;
    const margin = pct(netProfit, monthS.revenue);

    const pendingJobs = jobs.filter(j => j.status === 'Pending' || j.status === 'Scheduled' || j.status === 'In Progress').length;
    const completedJobs = jobs.filter(j => j.status === 'Completed').length;
    const openLeads = leads.filter(l => !['Booked', 'Completed', 'Lost'].includes(l.status)).length;
    const awaitingQuotes = quotes.filter(q => q.status === 'Sent' || q.status === 'Follow-up').length;
    const dueRecurring = recurring.filter(r => r.nextService && daysBetween(today, r.nextService) <= 14).sort((a, b) => (a.nextService || '').localeCompare(b.nextService || ''));

    const avgJobValue = jobs.length ? jobs.reduce((a, j) => a + (j.revenue || 0), 0) / jobs.length : 0;
    const avgProfit = jobs.length ? jobs.reduce((a, j) => a + jobProfit(j), 0) / jobs.length : 0;

    return `
    <div class="view-header">
      <div><h1>Dashboard</h1><p class="view-sub">${dateLabel(today)} · your business at a glance.</p></div>
    </div>

    <div class="stat-grid" style="margin-bottom:18px;">
      ${statTile("Today's revenue", fmt(todayS.revenue), todayS.jobs + ' jobs today', true)}
      ${statTile('This week', fmt(weekS.revenue), weekS.jobs + ' jobs this week')}
      ${statTile('This month', fmt(monthS.revenue), monthS.jobs + ' jobs this month')}
      ${statTile('Net profit (month)', fmt(netProfit), fmtPct(margin) + ' margin', false, netProfit < 0)}
      ${statTile('Expenses (month)', fmt(monthExpenses + monthJobCost), 'incl. chemical/petrol/labour')}
      ${statTile('Avg job value', fmt(avgJobValue), 'all-time')}
      ${statTile('Avg profit / job', fmt(avgProfit), 'all-time', false, avgProfit < 0)}
      ${statTile('Pending jobs', String(pendingJobs), completedJobs + ' completed')}
      ${statTile('Open leads', String(openLeads), 'in the pipeline')}
      ${statTile('Quotes awaiting reply', String(awaitingQuotes), 'sent or following up')}
    </div>

    <div class="panel">
      <h2>Upcoming Recurring Jobs</h2>
      ${dueRecurring.length ? `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Service</th><th>Due</th><th class="num">Price</th></tr></thead><tbody>
        ${dueRecurring.slice(0, 8).map(r => { const b = recurringDueBadge(r.nextService); return `<tr><td>${escapeHTML(r.customer)}</td><td>${escapeHTML(r.service || '—')}</td><td><span class="badge ${b.cls}">${b.text}</span></td><td class="num">${fmt(r.price)}</td></tr>`; }).join('')}
      </tbody></table></div>` : '<p class="small">Nothing due in the next 14 days.</p>'}
    </div>

    <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));">
      ${dashboardRevenueChart(jobs)}
      ${dashboardEmployeeChart(jobs)}
      ${dashboardSourceChart(jobs)}
      ${dashboardServiceChart(jobs)}
      ${dashboardRecurringDonut(jobs)}
    </div>`;
  }
};

function statTile(label, value, sub, accent, negative) {
  return `<div class="stat-tile ${accent ? 'accent' : ''}">
    <div class="label">${escapeHTML(label)}</div>
    <div class="value" style="${negative ? 'color:var(--danger);' : ''}">${value}</div>
    ${sub ? `<div class="sub">${escapeHTML(sub)}</div>` : ''}
  </div>`;
}

function dashboardRevenueChart(jobs) {
  const months = [];
  const today = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push(localMonthStr(d));
  }
  const revPoints = [], profitPoints = [];
  months.forEach(m => {
    const inMonth = jobs.filter(j => (j.date || '').startsWith(m));
    const rev = inMonth.reduce((a, j) => a + (j.revenue || 0), 0);
    const profit = inMonth.reduce((a, j) => a + jobProfit(j), 0);
    const label = m.slice(5, 7) + '/' + m.slice(2, 4);
    revPoints.push({ x: m, y: rev, label });
    profitPoints.push({ x: m, y: profit, label });
  });
  return lineChart('Revenue & Profit — last 6 months', [
    { name: 'Revenue', color: VIZ.cat[0], points: revPoints },
    { name: 'Profit', color: VIZ.cat[2], points: profitPoints }
  ]);
}

function dashboardEmployeeChart(jobs) {
  const byEmp = {};
  jobs.forEach(j => { if (!j.employee) return; byEmp[j.employee] = (byEmp[j.employee] || 0) + (j.revenue || 0); });
  const data = Object.entries(byEmp).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
  return barChart('Revenue by Employee', data);
}

function dashboardSourceChart(jobs) {
  const bySrc = {};
  jobs.forEach(j => { const s = j.source || 'Not set'; bySrc[s] = (bySrc[s] || 0) + (j.revenue || 0); });
  const data = Object.entries(bySrc).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
  return barChart('Revenue by Lead Source', data);
}

function dashboardServiceChart(jobs) {
  const byService = {};
  jobs.forEach(j => { const s = j.serviceType || 'Not set'; byService[s] = (byService[s] || 0) + 1; });
  const data = Object.entries(byService).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
  return barChart('Jobs by Service', data, { fmt: v => String(v) });
}

function dashboardRecurringDonut(jobs) {
  const recurringCount = jobs.filter(j => j.recurring).length;
  const oneTimeCount = jobs.length - recurringCount;
  return donutChart('Recurring vs One-time Jobs', [
    { label: 'Recurring', value: recurringCount },
    { label: 'One-time', value: oneTimeCount }
  ], { fmt: v => String(v) });
}
