/* =========================================================
   Jobs — upgraded from the original tracker. Core calculation
   logic (chemPrice/petrolPrice/labourPrice/jobCost) lives in
   data.js, ported unchanged from pressure-washing-tracker.html.
   ========================================================= */

let jobEditingId = null;
let jobFormPhotosBefore = [];
let jobFormPhotosAfter = [];

function jobsSettings() { return DB.getSettings(); }

function jobFilteredList() {
  const emp = document.getElementById('jf-employee')?.value || '';
  const month = document.getElementById('jf-month')?.value || '';
  const status = document.getElementById('jf-status')?.value || '';
  const service = document.getElementById('jf-service')?.value || '';
  const q = (document.getElementById('jf-search')?.value || '').toLowerCase().trim();
  return DB.getJobs()
    .filter(j => !emp || j.employee === emp)
    .filter(j => !month || (j.date || '').startsWith(month))
    .filter(j => !status || j.status === status)
    .filter(j => !service || j.serviceType === service)
    .filter(j => !q || (j.customer || '').toLowerCase().includes(q) || (j.address || '').toLowerCase().includes(q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function jobOptionsHTML(list, selected) {
  return '<option value="">Select...</option>' + list.map(v => `<option value="${escapeAttr(v)}" ${v === selected ? 'selected' : ''}>${escapeHTML(v)}</option>`).join('');
}

Views.jobs = {
  label: 'Jobs',
  render() {
    const settings = jobsSettings();
    const employees = DB.getEmployees();
    return `
    <div class="view-header">
      <div><h1>Jobs</h1><p class="view-sub">Every job, its costs, and its profit.</p></div>
      <div class="view-header-actions">
        <button class="ghost" onclick="exportJobsCSV()">Export CSV</button>
      </div>
    </div>

    <div class="panel">
      <h2 id="job-form-title">${jobEditingId ? 'Edit Job' : 'Log a Job'}</h2>
      <div class="row">
        <div><label>Date</label><input type="date" id="job-date" /></div>
        <div><label>Customer</label><input type="text" id="job-customer" placeholder="e.g. Mr. Smith" /></div>
        <div><label>Address</label><input type="text" id="job-address" placeholder="e.g. 12 Oak Street" /></div>
        <div><label>Employee</label><select id="job-employee">${jobOptionsHTML(employees, '')}</select></div>
        <div><label>Service type</label><select id="job-service">${jobOptionsHTML(settings.serviceTypes, '')}</select></div>
        <div><label>Job source</label><select id="job-source">${jobOptionsHTML(settings.leadSources, '')}</select></div>
        <div><label>Status</label><select id="job-status">${JOB_STATUSES.map(s => `<option value="${s}">${s}</option>`).join('')}</select></div>
        <div>
          <label>Recurring customer?</label>
          <button type="button" id="job-recurring-btn" class="ghost" style="width:100%;border:1px solid var(--border);" onclick="toggleJobRecurring()">Not recurring</button>
        </div>
        <div><label>Gross Revenue ($)</label><input type="number" id="job-revenue" step="0.01" min="0" placeholder="0.00" oninput="updateJobCalcPreview()" /></div>
        <div><label>Chemical (litres)</label><input type="number" id="job-chemical" step="0.1" min="0" placeholder="0" oninput="jobAutoPrice('chemical')" /></div>
        <div><label>Chemical cost ($)</label><input type="number" id="job-chemical-price" step="0.01" min="0" placeholder="0.00" oninput="updateJobCalcPreview()" /></div>
        <div><label>Petrol (litres)</label><input type="number" id="job-petrol" step="0.1" min="0" placeholder="0" oninput="jobAutoPrice('petrol')" /></div>
        <div><label>Petrol cost ($)</label><input type="number" id="job-petrol-price" step="0.01" min="0" placeholder="0.00" oninput="updateJobCalcPreview()" /></div>
        <div><label>Hours worked</label><input type="number" id="job-hours" step="0.25" min="0" placeholder="0" oninput="jobAutoPrice('labour')" /></div>
        <div><label>Labour cost ($)</label><input type="number" id="job-labour-price" step="0.01" min="0" placeholder="0.00" oninput="updateJobCalcPreview()" /></div>
        <div style="grid-column: 1 / -1;"><label>Notes (optional)</label><input type="text" id="job-notes" placeholder="Anything to remember" /></div>
      </div>
      <div class="calc-preview" id="job-calc-preview"></div>
      <div class="row" style="margin-top:12px;">
        <div>
          <label>Before photos</label>
          <input type="file" accept="image/*" multiple onchange="jobAddPhotos('before', this.files)" />
          <div class="photo-row" id="job-photos-before"></div>
        </div>
        <div>
          <label>After photos</label>
          <input type="file" accept="image/*" multiple onchange="jobAddPhotos('after', this.files)" />
          <div class="photo-row" id="job-photos-after"></div>
        </div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveJob()">${jobEditingId ? 'Update Job' : 'Save Job'}</button>
        <button class="ghost" onclick="resetJobForm(true)">Clear</button>
        <span id="job-edit-indicator" class="small" style="display:${jobEditingId ? 'inline' : 'none'}; align-self:center;">Editing existing job</span>
      </div>
    </div>

    <div class="panel">
      <h2>All Jobs</h2>
      <div class="filters">
        <select id="jf-employee" onchange="renderJobsTable()"><option value="">All employees</option>${employees.map(e => `<option>${escapeHTML(e)}</option>`).join('')}</select>
        <select id="jf-status" onchange="renderJobsTable()"><option value="">All statuses</option>${JOB_STATUSES.map(s => `<option>${s}</option>`).join('')}</select>
        <select id="jf-service" onchange="renderJobsTable()"><option value="">All services</option>${settings.serviceTypes.map(s => `<option>${escapeHTML(s)}</option>`).join('')}</select>
        <input type="month" id="jf-month" onchange="renderJobsTable()" />
        <input type="text" class="search" id="jf-search" placeholder="Search customer/address" oninput="renderJobsTable()" />
        <button class="ghost" onclick="clearJobFilters()">Clear filters</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Date</th><th>Status</th><th>Customer</th><th>Address</th><th>Employee</th><th>Service</th>
            <th class="num">Revenue</th><th class="num">Chemical (L)</th><th class="num">Chemical $</th><th class="num">Petrol (L)</th><th class="num">Petrol $</th><th class="num">Labour (H)</th><th class="num">Labour $</th>
            <th class="num">Total Deductions</th><th class="num">Profit</th><th class="num">Profit %</th><th>Source</th><th>Photos</th><th>Notes</th><th></th>
          </tr></thead>
          <tbody id="jobs-tbody"></tbody>
        </table>
      </div>
      <div id="jobs-empty" class="empty-state" style="display:none;"></div>
    </div>`;
  },
  afterRender() {
    resetJobForm(false);
    renderJobsTable();
  }
};

function jobAutoPrice(kind) {
  const rates = jobsSettings().rates;
  if (kind === 'chemical') {
    const qty = parseFloat(document.getElementById('job-chemical').value) || 0;
    document.getElementById('job-chemical-price').value = (qty * rates.chemical).toFixed(2);
  } else if (kind === 'petrol') {
    const qty = parseFloat(document.getElementById('job-petrol').value) || 0;
    document.getElementById('job-petrol-price').value = (qty * rates.petrol).toFixed(2);
  } else if (kind === 'labour') {
    const qty = parseFloat(document.getElementById('job-hours').value) || 0;
    document.getElementById('job-labour-price').value = (qty * rates.labour).toFixed(2);
  }
  updateJobCalcPreview();
}

function toggleJobRecurring() {
  const btn = document.getElementById('job-recurring-btn');
  const active = btn.classList.toggle('primary');
  btn.textContent = active ? '🔁 Recurring' : 'Not recurring';
}
function setJobRecurringUI(v) {
  const btn = document.getElementById('job-recurring-btn');
  btn.classList.toggle('primary', !!v);
  btn.textContent = v ? '🔁 Recurring' : 'Not recurring';
}

function jobAddPhotos(kind, files) {
  const arr = kind === 'before' ? jobFormPhotosBefore : jobFormPhotosAfter;
  Array.from(files).forEach(f => {
    readImageCompressed(f).then(dataUrl => {
      arr.push(dataUrl);
      renderJobPhotoPreview(kind);
    }).catch(() => flash('Could not read that image.'));
  });
}
function jobRemovePhoto(kind, idx) {
  const arr = kind === 'before' ? jobFormPhotosBefore : jobFormPhotosAfter;
  arr.splice(idx, 1);
  renderJobPhotoPreview(kind);
}
function renderJobPhotoPreview(kind) {
  const arr = kind === 'before' ? jobFormPhotosBefore : jobFormPhotosAfter;
  const el = document.getElementById('job-photos-' + kind);
  if (!el) return;
  el.innerHTML = arr.map((src, i) => `<div class="photo-thumb"><img src="${src}" /><button onclick="jobRemovePhoto('${kind}',${i})" title="Remove">&times;</button></div>`).join('');
}

function saveJob() {
  const date = document.getElementById('job-date').value;
  const customer = document.getElementById('job-customer').value.trim();
  if (!date) return alert('Please pick a date.');
  if (!customer) return alert('Please enter a customer/job name.');

  const chemicalPriceVal = document.getElementById('job-chemical-price').value;
  const petrolPriceVal = document.getElementById('job-petrol-price').value;
  const labourPriceVal = document.getElementById('job-labour-price').value;

  const job = {
    id: jobEditingId || uid(),
    date,
    customer,
    address: document.getElementById('job-address').value.trim(),
    employee: document.getElementById('job-employee').value,
    serviceType: document.getElementById('job-service').value,
    revenue: parseFloat(document.getElementById('job-revenue').value) || 0,
    chemical: parseFloat(document.getElementById('job-chemical').value) || 0,
    petrol: parseFloat(document.getElementById('job-petrol').value) || 0,
    hours: parseFloat(document.getElementById('job-hours').value) || 0,
    chemicalPrice: chemicalPriceVal === '' ? null : (parseFloat(chemicalPriceVal) || 0),
    petrolPrice: petrolPriceVal === '' ? null : (parseFloat(petrolPriceVal) || 0),
    labourPrice: labourPriceVal === '' ? null : (parseFloat(labourPriceVal) || 0),
    source: document.getElementById('job-source').value,
    recurring: document.getElementById('job-recurring-btn').classList.contains('primary'),
    status: document.getElementById('job-status').value || 'Pending',
    notes: document.getElementById('job-notes').value.trim(),
    photosBefore: jobFormPhotosBefore.slice(),
    photosAfter: jobFormPhotosAfter.slice(),
    rates: jobsSettings().rates
  };

  const jobs = DB.getJobs();
  if (jobEditingId) {
    const idx = jobs.findIndex(j => j.id === jobEditingId);
    if (idx >= 0) {
      job.rates = jobs[idx].rates || job.rates; // preserve original rate snapshot
      jobs[idx] = job;
    }
  } else {
    jobs.push(job);
  }
  DB.setJobs(jobs);
  const wasEditing = !!jobEditingId;
  jobEditingId = null;
  resetJobForm(true);
  renderJobsTable();
  flash(wasEditing ? 'Job updated.' : 'Job saved.');
}

function editJob(id) {
  const job = DB.getJobs().find(j => j.id === id);
  if (!job) return;
  jobEditingId = id;
  document.getElementById('job-date').value = job.date;
  document.getElementById('job-customer').value = job.customer;
  document.getElementById('job-address').value = job.address || '';
  document.getElementById('job-employee').value = job.employee || '';
  document.getElementById('job-service').value = job.serviceType || '';
  document.getElementById('job-source').value = job.source || '';
  document.getElementById('job-status').value = job.status || 'Pending';
  document.getElementById('job-revenue').value = job.revenue;
  document.getElementById('job-chemical').value = job.chemical;
  document.getElementById('job-petrol').value = job.petrol;
  document.getElementById('job-hours').value = job.hours;
  document.getElementById('job-chemical-price').value = job.chemicalPrice != null ? job.chemicalPrice : chemPrice(job).toFixed(2);
  document.getElementById('job-petrol-price').value = job.petrolPrice != null ? job.petrolPrice : petrolPrice(job).toFixed(2);
  document.getElementById('job-labour-price').value = job.labourPrice != null ? job.labourPrice : labourPrice(job).toFixed(2);
  document.getElementById('job-notes').value = job.notes || '';
  setJobRecurringUI(job.recurring);
  jobFormPhotosBefore = (job.photosBefore || []).slice();
  jobFormPhotosAfter = (job.photosAfter || []).slice();
  renderJobPhotoPreview('before');
  renderJobPhotoPreview('after');
  updateJobCalcPreview();
  document.getElementById('job-form-title').textContent = 'Edit Job';
  document.querySelector('.panel .btn-row .primary').textContent = 'Update Job';
  document.getElementById('job-edit-indicator').style.display = 'inline';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteJob(id) {
  if (!confirm('Delete this job?')) return;
  DB.setJobs(DB.getJobs().filter(j => j.id !== id));
  renderJobsTable();
}

function quickToggleJobStatus(id) {
  const jobs = DB.getJobs();
  const idx = jobs.findIndex(j => j.id === id);
  if (idx < 0) return;
  jobs[idx].status = jobs[idx].status === 'Completed' ? 'Pending' : 'Completed';
  DB.setJobs(jobs);
  renderJobsTable();
}

function resetJobForm(rerender) {
  jobEditingId = null;
  jobFormPhotosBefore = [];
  jobFormPhotosAfter = [];
  if (!document.getElementById('job-date')) return;
  document.getElementById('job-date').value = todayISO();
  document.getElementById('job-customer').value = '';
  document.getElementById('job-address').value = '';
  document.getElementById('job-employee').value = '';
  document.getElementById('job-service').value = '';
  document.getElementById('job-source').value = '';
  document.getElementById('job-status').value = 'Pending';
  document.getElementById('job-revenue').value = '';
  document.getElementById('job-chemical').value = '';
  document.getElementById('job-petrol').value = '';
  document.getElementById('job-hours').value = '';
  document.getElementById('job-chemical-price').value = '';
  document.getElementById('job-petrol-price').value = '';
  document.getElementById('job-labour-price').value = '';
  document.getElementById('job-notes').value = '';
  setJobRecurringUI(false);
  renderJobPhotoPreview('before');
  renderJobPhotoPreview('after');
  updateJobCalcPreview();
  document.getElementById('job-form-title').textContent = 'Log a Job';
  const saveBtn = document.querySelector('.panel .btn-row .primary');
  if (saveBtn) saveBtn.textContent = 'Save Job';
  document.getElementById('job-edit-indicator').style.display = 'none';
}

function clearJobFilters() {
  ['jf-employee', 'jf-status', 'jf-service', 'jf-month', 'jf-search'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  renderJobsTable();
}

function statusBadgeClass(status) {
  if (status === 'Completed') return 'green';
  if (status === 'Cancelled') return 'red';
  if (status === 'In Progress') return 'blue';
  if (status === 'Scheduled') return 'gray';
  return 'yellow';
}

function renderJobsTable() {
  const tbody = document.getElementById('jobs-tbody');
  const empty = document.getElementById('jobs-empty');
  if (!tbody) return;
  const filtered = jobFilteredList();
  if (!filtered.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    empty.textContent = DB.getJobs().length === 0 ? 'No jobs logged yet. Add your first job above.' : 'No jobs match the current filters.';
    return;
  }
  empty.style.display = 'none';

  const JOBS_TABLE_COLS = 20;

  // Monthly aggregates so the divider row can show each month's totals.
  const monthAgg = {};
  filtered.forEach(j => {
    const m = (j.date || '').slice(0, 7);
    if (!monthAgg[m]) monthAgg[m] = { jobs: 0, revenue: 0, deductions: 0, profit: 0 };
    const c = jobCost(j);
    monthAgg[m].jobs++;
    monthAgg[m].revenue += j.revenue || 0;
    monthAgg[m].deductions += c;
    monthAgg[m].profit += (j.revenue || 0) - c;
  });

  let lastMonth = null;
  tbody.innerHTML = filtered.map(job => {
    const cost = jobCost(job);
    const profit = jobProfit(job);
    const profitClass = profit >= 0 ? 'pos' : 'neg';
    const profitPct = job.revenue > 0 ? fmtPct(pct(profit, job.revenue)) : '—';
    let divider = '';
    const m = (job.date || '').slice(0, 7);
    if (m && m !== lastMonth) {
      const agg = monthAgg[m];
      divider = `<tr><td colspan="${JOBS_TABLE_COLS}" style="background:var(--muted);font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-secondary);">
        ${m ? monthLabel(m) : 'Undated'}
        <span style="float:right;font-weight:600;text-transform:none;letter-spacing:0.2px;font-size:12px;">
          ${agg.jobs} job${agg.jobs === 1 ? '' : 's'} · Gross Revenue ${fmt(agg.revenue)} · Deductions ${fmt(agg.deductions)} · Profit <span class="${agg.profit >= 0 ? 'pos' : 'neg'}">${fmt(agg.profit)}</span>
        </span>
      </td></tr>`;
      lastMonth = m;
    }
    const photoCount = (job.photosBefore?.length || 0) + (job.photosAfter?.length || 0);
    return divider + `<tr>
      <td>${escapeHTML(job.date || '')}</td>
      <td><span class="badge ${statusBadgeClass(job.status)} clickable" onclick="quickToggleJobStatus('${job.id}')" title="Click to toggle Pending/Completed">${escapeHTML(job.status || 'Pending')}</span></td>
      <td><strong>${escapeHTML(job.customer || '')}</strong>${job.recurring ? '<span class="badge blue" style="margin-left:6px;">Recurring</span>' : ''}</td>
      <td>${escapeHTML(job.address || '—')}</td>
      <td>${escapeHTML(job.employee || '—')}</td>
      <td>${escapeHTML(job.serviceType || '—')}</td>
      <td class="num">${fmt(job.revenue)}</td>
      <td class="num">${Number(job.chemical || 0).toFixed(1)}</td>
      <td class="num">${fmt(chemPrice(job))}</td>
      <td class="num">${Number(job.petrol || 0).toFixed(1)}</td>
      <td class="num">${fmt(petrolPrice(job))}</td>
      <td class="num">${Number(job.hours || 0).toFixed(2)}</td>
      <td class="num">${fmt(labourPrice(job))}</td>
      <td class="num">${fmt(cost)}</td>
      <td class="num ${profitClass}">${fmt(profit)}</td>
      <td class="num ${profitClass}">${profitPct}</td>
      <td>${escapeHTML(job.source || '—')}</td>
      <td>${photoCount ? photoCount + ' 📷' : '—'}</td>
      <td class="notes-cell">${job.notes ? escapeHTML(job.notes) : ''}</td>
      <td style="white-space:nowrap;text-align:right;">
        <button class="sm ghost" onclick="editJob('${job.id}')">Edit</button>
        <button class="sm ghost" style="color:var(--danger);" onclick="deleteJob('${job.id}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}

// Live-updating Total Deductions / Net Profit / Profit % preview while
// logging or editing a job — recalculates on every relevant keystroke.
function updateJobCalcPreview() {
  const el = document.getElementById('job-calc-preview');
  if (!el) return;
  const revenue = parseFloat(document.getElementById('job-revenue').value) || 0;
  const chem = parseFloat(document.getElementById('job-chemical-price').value) || 0;
  const pet = parseFloat(document.getElementById('job-petrol-price').value) || 0;
  const lab = parseFloat(document.getElementById('job-labour-price').value) || 0;
  const deductions = chem + pet + lab;
  const profit = revenue - deductions;
  const profitClass = profit >= 0 ? 'pos' : 'neg';
  const marginText = revenue > 0 ? fmtPct(pct(profit, revenue)) : '—';
  el.innerHTML = `
    <span><strong>Total Deductions:</strong> ${fmt(deductions)}</span>
    <span><strong>Net Profit:</strong> <span class="${profitClass}">${fmt(profit)}</span></span>
    <span><strong>Profit %:</strong> <span class="${profitClass}">${marginText}</span></span>
  `;
}

function exportJobsCSV() {
  const filtered = jobFilteredList();
  if (!filtered.length) return alert('No jobs to export.');
  const header = ['Date','Status','Customer','Address','Employee','Service','Gross Revenue','Chemical (L)','Chemical $','Petrol (L)','Petrol $','Labour (H)','Labour $','Total Deductions','Net Profit','Profit %','Source','Recurring','Notes'];
  const rows = filtered.map(j => {
    const cost = jobCost(j);
    const profit = jobProfit(j);
    return [
      j.date, j.status || 'Pending', j.customer, j.address || '', j.employee || '', j.serviceType || '',
      Number(j.revenue || 0).toFixed(2), Number(j.chemical || 0).toFixed(1), chemPrice(j).toFixed(2),
      Number(j.petrol || 0).toFixed(1), petrolPrice(j).toFixed(2), Number(j.hours || 0).toFixed(2), labourPrice(j).toFixed(2),
      cost.toFixed(2), profit.toFixed(2), j.revenue > 0 ? fmtPct(pct(profit, j.revenue)) : '',
      j.source || '', j.recurring ? 'Yes' : 'No', j.notes || ''
    ];
  });
  downloadCSV('lush-jobs-' + todayISO() + '.csv', header, rows);
}
