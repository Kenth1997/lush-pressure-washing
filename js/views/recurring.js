/* =========================================================
   Recurring Jobs — customers on a repeat schedule.
   ========================================================= */

let recurringEditingId = null;
const FREQUENCY_PRESETS = [
  { label: 'Weekly', days: 7 }, { label: 'Fortnightly', days: 14 }, { label: 'Monthly', days: 30 },
  { label: 'Quarterly', days: 90 }, { label: 'Every 6 months', days: 182 }, { label: 'Annually', days: 365 }
];

function recurringDueBadge(nextService) {
  if (!nextService) return { cls: 'gray', text: 'No date set' };
  const days = daysBetween(todayISO(), nextService);
  if (days < 0) return { cls: 'red', text: `Overdue ${Math.abs(days)}d` };
  if (days <= 7) return { cls: 'yellow', text: days === 0 ? 'Due today' : `Due in ${days}d` };
  return { cls: 'gray', text: dateLabel(nextService) };
}

Views.recurring = {
  label: 'Recurring Jobs',
  render() {
    const employees = DB.getEmployees();
    return `
    <div class="view-header">
      <div><h1>Recurring Jobs</h1><p class="view-sub">Customers on a repeat schedule — see who's due next.</p></div>
    </div>

    <div class="panel">
      <h2>${recurringEditingId ? 'Edit Recurring Job' : 'Add a Recurring Job'}</h2>
      <div class="row">
        <div><label>Customer</label><input id="rec-customer" type="text" placeholder="Customer name" /></div>
        <div><label>Service</label><select id="rec-service">${jobOptionsHTML(DB.getSettings().serviceTypes, '')}</select></div>
        <div><label>Frequency</label><select id="rec-frequency">${FREQUENCY_PRESETS.map(f => `<option value="${f.days}">${f.label}</option>`).join('')}</select></div>
        <div><label>Last completed</label><input id="rec-last" type="date" /></div>
        <div><label>Next service</label><input id="rec-next" type="date" /></div>
        <div><label>Price ($)</label><input id="rec-price" type="number" step="0.01" min="0" placeholder="0.00" /></div>
        <div><label>Assigned employee</label><select id="rec-employee">${jobOptionsHTML(employees, '')}</select></div>
        <div style="grid-column:1/-1;"><label>Notes</label><input id="rec-notes" type="text" placeholder="Anything to remember" /></div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveRecurring()">${recurringEditingId ? 'Update' : 'Add'}</button>
        <button class="ghost" onclick="resetRecurringForm()">Clear</button>
      </div>
    </div>

    <div class="panel">
      <h2>Schedule</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Customer</th><th>Service</th><th>Frequency</th><th>Last done</th><th>Next due</th><th class="num">Price</th><th>Employee</th><th></th></tr></thead>
          <tbody id="recurring-tbody"></tbody>
        </table>
      </div>
      <div id="recurring-empty" class="empty-state" style="display:none;"></div>
    </div>`;
  },
  afterRender() { resetRecurringForm(); renderRecurringTable(); }
};

function saveRecurring() {
  const customer = document.getElementById('rec-customer').value.trim();
  if (!customer) return alert('Please enter a customer name.');
  const freqDays = parseInt(document.getElementById('rec-frequency').value, 10) || 30;
  const rec = {
    id: recurringEditingId || uid(),
    customer,
    service: document.getElementById('rec-service').value,
    frequencyDays: freqDays,
    lastCompleted: document.getElementById('rec-last').value || '',
    nextService: document.getElementById('rec-next').value || '',
    price: parseFloat(document.getElementById('rec-price').value) || 0,
    employee: document.getElementById('rec-employee').value,
    notes: document.getElementById('rec-notes').value.trim()
  };
  const list = DB.getRecurring();
  if (recurringEditingId) {
    const idx = list.findIndex(r => r.id === recurringEditingId);
    if (idx >= 0) list[idx] = rec;
  } else {
    list.push(rec);
  }
  DB.setRecurring(list);
  resetRecurringForm();
  renderRecurringTable();
  flash(recurringEditingId ? 'Recurring job updated.' : 'Recurring job added.');
  recurringEditingId = null;
}

function editRecurring(id) {
  const r = DB.getRecurring().find(x => x.id === id);
  if (!r) return;
  recurringEditingId = id;
  document.getElementById('rec-customer').value = r.customer || '';
  document.getElementById('rec-service').value = r.service || '';
  document.getElementById('rec-frequency').value = r.frequencyDays || 30;
  document.getElementById('rec-last').value = r.lastCompleted || '';
  document.getElementById('rec-next').value = r.nextService || '';
  document.getElementById('rec-price').value = r.price || '';
  document.getElementById('rec-employee').value = r.employee || '';
  document.getElementById('rec-notes').value = r.notes || '';
  document.querySelector('.panel h2').textContent = 'Edit Recurring Job';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteRecurring(id) {
  if (!confirm('Remove this recurring job?')) return;
  DB.setRecurring(DB.getRecurring().filter(r => r.id !== id));
  renderRecurringTable();
}

function markRecurringServiced(id) {
  const list = DB.getRecurring();
  const idx = list.findIndex(r => r.id === id);
  if (idx < 0) return;
  const r = list[idx];
  r.lastCompleted = todayISO();
  r.nextService = addDays(todayISO(), r.frequencyDays || 30);
  list[idx] = r;
  DB.setRecurring(list);

  const jobs = DB.getJobs();
  jobs.push({
    id: uid(), date: todayISO(), customer: r.customer, address: '', employee: r.employee || '',
    serviceType: r.service || '', revenue: r.price || 0, chemical: 0, petrol: 0, hours: 0,
    chemicalPrice: null, petrolPrice: null, labourPrice: null, source: '', recurring: true,
    status: 'Completed', notes: 'Auto-logged from recurring schedule', photosBefore: [], photosAfter: [],
    rates: DB.getSettings().rates
  });
  DB.setJobs(jobs);
  renderRecurringTable();
  flash('Marked serviced — job logged and next date scheduled.');
}

function resetRecurringForm() {
  recurringEditingId = null;
  if (!document.getElementById('rec-customer')) return;
  ['rec-customer','rec-last','rec-next','rec-price','rec-notes'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('rec-service').value = '';
  document.getElementById('rec-frequency').value = 30;
  document.getElementById('rec-employee').value = '';
  const h2 = document.querySelector('#view-root .panel h2');
  if (h2) h2.textContent = 'Add a Recurring Job';
}

function renderRecurringTable() {
  const tbody = document.getElementById('recurring-tbody');
  const empty = document.getElementById('recurring-empty');
  if (!tbody) return;
  const list = DB.getRecurring().slice().sort((a, b) => (a.nextService || '9999').localeCompare(b.nextService || '9999'));
  if (!list.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    empty.textContent = 'No recurring jobs set up yet.';
    return;
  }
  empty.style.display = 'none';
  const freqLabel = d => (FREQUENCY_PRESETS.find(f => f.days === d) || {}).label || (d + ' days');
  tbody.innerHTML = list.map(r => {
    const badge = recurringDueBadge(r.nextService);
    return `<tr>
      <td><strong>${escapeHTML(r.customer)}</strong></td>
      <td>${escapeHTML(r.service || '—')}</td>
      <td>${freqLabel(r.frequencyDays)}</td>
      <td>${r.lastCompleted ? dateLabel(r.lastCompleted) : '—'}</td>
      <td><span class="badge ${badge.cls}">${badge.text}</span></td>
      <td class="num">${fmt(r.price)}</td>
      <td>${escapeHTML(r.employee || '—')}</td>
      <td style="text-align:right;white-space:nowrap;">
        <button class="sm primary" onclick="markRecurringServiced('${r.id}')">Mark serviced</button>
        <button class="sm ghost" onclick="editRecurring('${r.id}')">Edit</button>
        <button class="sm ghost" style="color:var(--danger);" onclick="deleteRecurring('${r.id}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}
