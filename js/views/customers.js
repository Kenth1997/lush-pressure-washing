/* =========================================================
   Customers — directory with job history rolled up by name
   match (or customerId, for records already linked).
   ========================================================= */

let customerEditingId = null;
let customerExpandedId = null;

function customerStats(c) {
  const jobs = customerJobs(c.id, c.name);
  const revenue = jobs.reduce((a, j) => a + (j.revenue || 0), 0);
  const dates = jobs.map(j => j.date).filter(Boolean).sort();
  return {
    jobs,
    totalJobs: jobs.length,
    totalRevenue: revenue,
    firstService: dates[0] || c.firstService || '',
    lastService: dates[dates.length - 1] || c.lastService || ''
  };
}

Views.customers = {
  label: 'Customers',
  render() {
    return `
    <div class="view-header">
      <div><h1>Customers</h1><p class="view-sub">Every customer, their contact details, and their job history.</p></div>
      <div class="view-header-actions"><button class="ghost" onclick="exportCustomersCSV()">Export CSV</button></div>
    </div>

    <div class="panel">
      <h2>${customerEditingId ? 'Edit Customer' : 'Add a Customer'}</h2>
      <div class="row">
        <div><label>Full name</label><input id="cust-name" type="text" placeholder="e.g. Sarah Nguyen" /></div>
        <div><label>Phone</label><input id="cust-phone" type="text" placeholder="04xx xxx xxx" /></div>
        <div><label>Email</label><input id="cust-email" type="email" placeholder="name@email.com" /></div>
        <div><label>Address</label><input id="cust-address" type="text" placeholder="Street address" /></div>
        <div><label>Suburb</label><input id="cust-suburb" type="text" placeholder="Suburb" /></div>
        <div><label>Customer type</label><select id="cust-type"><option>Residential</option><option>Commercial</option></select></div>
        <div>
          <label>Recurring customer?</label>
          <button type="button" id="cust-recurring-btn" class="ghost" style="width:100%;border:1px solid var(--border);" onclick="toggleCustRecurring()">Not recurring</button>
        </div>
        <div style="grid-column:1/-1;"><label>Notes</label><input id="cust-notes" type="text" placeholder="Anything to remember" /></div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveCustomer()">${customerEditingId ? 'Update Customer' : 'Add Customer'}</button>
        <button class="ghost" onclick="resetCustomerForm()">Clear</button>
      </div>
    </div>

    <div class="panel">
      <h2>Directory</h2>
      <div class="filters"><input type="text" class="search" id="cf-search" placeholder="Search name/phone/suburb" oninput="renderCustomersTable()" /></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Suburb</th><th>Type</th><th class="num">Jobs</th><th class="num">Revenue</th><th>Last Service</th><th></th></tr></thead>
          <tbody id="customers-tbody"></tbody>
        </table>
      </div>
      <div id="customers-empty" class="empty-state" style="display:none;"></div>
      <div id="customer-detail"></div>
    </div>`;
  },
  afterRender() { resetCustomerForm(); renderCustomersTable(); }
};

function toggleCustRecurring() {
  const btn = document.getElementById('cust-recurring-btn');
  const active = btn.classList.toggle('primary');
  btn.textContent = active ? '🔁 Recurring' : 'Not recurring';
}
function setCustRecurringUI(v) {
  const btn = document.getElementById('cust-recurring-btn');
  btn.classList.toggle('primary', !!v);
  btn.textContent = v ? '🔁 Recurring' : 'Not recurring';
}

function saveCustomer() {
  const name = document.getElementById('cust-name').value.trim();
  if (!name) return alert('Please enter a customer name.');
  const customer = {
    id: customerEditingId || uid(),
    name,
    phone: document.getElementById('cust-phone').value.trim(),
    email: document.getElementById('cust-email').value.trim(),
    address: document.getElementById('cust-address').value.trim(),
    suburb: document.getElementById('cust-suburb').value.trim(),
    type: document.getElementById('cust-type').value,
    recurring: document.getElementById('cust-recurring-btn').classList.contains('primary'),
    notes: document.getElementById('cust-notes').value.trim()
  };
  const customers = DB.getCustomers();
  if (customerEditingId) {
    const idx = customers.findIndex(c => c.id === customerEditingId);
    if (idx >= 0) customers[idx] = { ...customers[idx], ...customer };
  } else {
    customers.push(customer);
  }
  DB.setCustomers(customers);
  resetCustomerForm();
  renderCustomersTable();
  flash(customerEditingId ? 'Customer updated.' : 'Customer added.');
  customerEditingId = null;
}

// Used by Leads/Quotes to promote a contact into the customer directory
// without retyping details.
function upsertCustomerFromContact(contact) {
  const customers = DB.getCustomers();
  const existing = customers.find(c => c.name.toLowerCase() === (contact.name || '').toLowerCase());
  if (existing) return existing.id;
  const c = { id: uid(), name: contact.name, phone: contact.phone || '', email: contact.email || '', address: contact.address || '', suburb: '', type: 'Residential', recurring: false, notes: '' };
  customers.push(c);
  DB.setCustomers(customers);
  return c.id;
}

function editCustomer(id) {
  const c = DB.getCustomers().find(x => x.id === id);
  if (!c) return;
  customerEditingId = id;
  document.getElementById('cust-name').value = c.name || '';
  document.getElementById('cust-phone').value = c.phone || '';
  document.getElementById('cust-email').value = c.email || '';
  document.getElementById('cust-address').value = c.address || '';
  document.getElementById('cust-suburb').value = c.suburb || '';
  document.getElementById('cust-type').value = c.type || 'Residential';
  setCustRecurringUI(c.recurring);
  document.getElementById('cust-notes').value = c.notes || '';
  document.querySelector('.panel h2').textContent = 'Edit Customer';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteCustomer(id) {
  if (!confirm('Delete this customer? Their past jobs stay on record.')) return;
  DB.setCustomers(DB.getCustomers().filter(c => c.id !== id));
  renderCustomersTable();
}

function resetCustomerForm() {
  customerEditingId = null;
  if (!document.getElementById('cust-name')) return;
  ['cust-name','cust-phone','cust-email','cust-address','cust-suburb','cust-notes'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('cust-type').value = 'Residential';
  setCustRecurringUI(false);
  const h2 = document.querySelector('#view-root .panel h2');
  if (h2) h2.textContent = 'Add a Customer';
}

function toggleCustomerDetail(id) {
  customerExpandedId = customerExpandedId === id ? null : id;
  renderCustomersTable();
}

function renderCustomersTable() {
  const tbody = document.getElementById('customers-tbody');
  const empty = document.getElementById('customers-empty');
  const detailEl = document.getElementById('customer-detail');
  if (!tbody) return;
  const q = (document.getElementById('cf-search')?.value || '').toLowerCase().trim();
  const list = DB.getCustomers().filter(c => !q || (c.name || '').toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.suburb || '').toLowerCase().includes(q));
  if (!list.length) {
    tbody.innerHTML = '';
    detailEl.innerHTML = '';
    empty.style.display = 'block';
    empty.textContent = DB.getCustomers().length === 0 ? 'No customers yet. Add your first customer above, or convert a lead.' : 'No customers match your search.';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(c => {
    const s = customerStats(c);
    return `<tr style="cursor:pointer;" onclick="toggleCustomerDetail('${c.id}')">
      <td><strong>${escapeHTML(c.name)}</strong>${c.recurring ? '<span class="badge blue" style="margin-left:6px;">Recurring</span>' : ''}</td>
      <td>${escapeHTML(c.phone || '—')}</td>
      <td>${escapeHTML(c.suburb || '—')}</td>
      <td>${escapeHTML(c.type || '—')}</td>
      <td class="num">${s.totalJobs}</td>
      <td class="num">${fmt(s.totalRevenue)}</td>
      <td>${s.lastService ? dateLabel(s.lastService) : '—'}</td>
      <td style="text-align:right;white-space:nowrap;">
        <button class="sm ghost" onclick="event.stopPropagation();editCustomer('${c.id}')">Edit</button>
        <button class="sm ghost" style="color:var(--danger);" onclick="event.stopPropagation();deleteCustomer('${c.id}')">Del</button>
      </td>
    </tr>`;
  }).join('');

  if (customerExpandedId) {
    const c = list.find(x => x.id === customerExpandedId) || DB.getCustomers().find(x => x.id === customerExpandedId);
    if (c) {
      const s = customerStats(c);
      detailEl.innerHTML = `<div class="panel" style="margin-top:14px;background:var(--muted);">
        <h3>${escapeHTML(c.name)}'s history</h3>
        ${s.jobs.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Service</th><th class="num">Revenue</th><th class="num">Profit</th><th>Status</th></tr></thead><tbody>
          ${s.jobs.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(j => `<tr><td>${escapeHTML(j.date||'')}</td><td>${escapeHTML(j.serviceType||'—')}</td><td class="num">${fmt(j.revenue)}</td><td class="num ${jobProfit(j)>=0?'pos':'neg'}">${fmt(jobProfit(j))}</td><td>${escapeHTML(j.status||'')}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="small">No jobs on record for this customer yet.</p>'}
      </div>`;
    }
  } else {
    detailEl.innerHTML = '';
  }
}

function exportCustomersCSV() {
  const list = DB.getCustomers();
  if (!list.length) return alert('No customers to export.');
  const header = ['Name','Phone','Email','Address','Suburb','Type','Recurring','Total Jobs','Total Revenue','First Service','Last Service','Notes'];
  const rows = list.map(c => {
    const s = customerStats(c);
    return [c.name, c.phone || '', c.email || '', c.address || '', c.suburb || '', c.type || '', c.recurring ? 'Yes' : 'No', s.totalJobs, s.totalRevenue.toFixed(2), s.firstService || '', s.lastService || '', c.notes || ''];
  });
  downloadCSV('lush-customers-' + todayISO() + '.csv', header, rows);
}
