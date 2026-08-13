/* =========================================================
   Quotes — quote list + convert-to-job flow.
   ========================================================= */

let quoteEditingId = null;

Views.quotes = {
  label: 'Quotes',
  render() {
    const settings = DB.getSettings();
    return `
    <div class="view-header">
      <div><h1>Quotes</h1><p class="view-sub">Price it, send it, and convert accepted quotes straight into a job.</p></div>
      <div class="view-header-actions"><button class="ghost" onclick="exportQuotesCSV()">Export CSV</button></div>
    </div>

    <div class="panel">
      <h2>${quoteEditingId ? 'Edit Quote' : 'New Quote'}</h2>
      <div class="row">
        <div><label>Customer</label><input id="quote-customer" type="text" placeholder="Customer name" /></div>
        <div><label>Address</label><input id="quote-address" type="text" placeholder="Job address" /></div>
        <div><label>Service</label><select id="quote-service">${jobOptionsHTML(settings.serviceTypes, '')}</select></div>
        <div><label>Price ($)</label><input id="quote-price" type="number" step="0.01" min="0" placeholder="0.00" /></div>
        <div><label>Date</label><input id="quote-date" type="date" /></div>
        <div><label>Status</label><select id="quote-status">${QUOTE_STATUSES.map(s => `<option>${s}</option>`).join('')}</select></div>
        <div><label>Follow-up date</label><input id="quote-followup" type="date" /></div>
        <div style="grid-column:1/-1;"><label>Description</label><textarea id="quote-description" placeholder="What's included in this quote"></textarea></div>
        <div style="grid-column:1/-1;"><label>Notes</label><input id="quote-notes" type="text" placeholder="Anything to remember" /></div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveQuote()">${quoteEditingId ? 'Update Quote' : 'Save Quote'}</button>
        <button class="ghost" onclick="resetQuoteForm()">Clear</button>
      </div>
    </div>

    <div class="panel">
      <h2>All Quotes</h2>
      <div class="filters">
        <select id="qf-status" onchange="renderQuotesTable()"><option value="">All statuses</option>${QUOTE_STATUSES.map(s => `<option>${s}</option>`).join('')}</select>
        <input type="text" class="search" id="qf-search" placeholder="Search customer/address" oninput="renderQuotesTable()" />
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Customer</th><th>Address</th><th>Service</th><th class="num">Price</th><th>Status</th><th>Follow-up</th><th></th></tr></thead>
          <tbody id="quotes-tbody"></tbody>
        </table>
      </div>
      <div id="quotes-empty" class="empty-state" style="display:none;"></div>
    </div>`;
  },
  afterRender() { resetQuoteForm(); renderQuotesTable(); }
};

function quoteBadgeClass(status) {
  if (status === 'Accepted') return 'green';
  if (status === 'Declined' || status === 'Expired') return 'red';
  if (status === 'Sent' || status === 'Follow-up') return 'blue';
  return 'gray';
}

function saveQuote() {
  const customer = document.getElementById('quote-customer').value.trim();
  if (!customer) return alert('Please enter a customer name.');
  const quote = {
    id: quoteEditingId || uid(),
    customer,
    address: document.getElementById('quote-address').value.trim(),
    service: document.getElementById('quote-service').value,
    price: parseFloat(document.getElementById('quote-price').value) || 0,
    date: document.getElementById('quote-date').value || todayISO(),
    status: document.getElementById('quote-status').value || 'Draft',
    followUpDate: document.getElementById('quote-followup').value || '',
    description: document.getElementById('quote-description').value.trim(),
    notes: document.getElementById('quote-notes').value.trim()
  };
  const quotes = DB.getQuotes();
  if (quoteEditingId) {
    const idx = quotes.findIndex(q => q.id === quoteEditingId);
    if (idx >= 0) {
      quote.leadId = quotes[idx].leadId;
      quotes[idx] = { ...quotes[idx], ...quote };
    }
  } else {
    quotes.push(quote);
  }
  DB.setQuotes(quotes);
  resetQuoteForm();
  renderQuotesTable();
  flash(quoteEditingId ? 'Quote updated.' : 'Quote saved.');
  quoteEditingId = null;
}

function editQuote(id) {
  const q = DB.getQuotes().find(x => x.id === id);
  if (!q) return;
  quoteEditingId = id;
  document.getElementById('quote-customer').value = q.customer || '';
  document.getElementById('quote-address').value = q.address || '';
  document.getElementById('quote-service').value = q.service || '';
  document.getElementById('quote-price').value = q.price || '';
  document.getElementById('quote-date').value = q.date || '';
  document.getElementById('quote-status').value = q.status || 'Draft';
  document.getElementById('quote-followup').value = q.followUpDate || '';
  document.getElementById('quote-description').value = q.description || '';
  document.getElementById('quote-notes').value = q.notes || '';
  document.querySelector('.panel h2').textContent = 'Edit Quote';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteQuote(id) {
  if (!confirm('Delete this quote?')) return;
  DB.setQuotes(DB.getQuotes().filter(q => q.id !== id));
  renderQuotesTable();
}

function convertQuoteToJob(id) {
  const q = DB.getQuotes().find(x => x.id === id);
  if (!q) return;
  const jobs = DB.getJobs();
  jobs.push({
    id: uid(),
    date: todayISO(),
    customer: q.customer,
    address: q.address || '',
    employee: '',
    serviceType: q.service || '',
    revenue: q.price || 0,
    chemical: 0, petrol: 0, hours: 0,
    chemicalPrice: null, petrolPrice: null, labourPrice: null,
    source: '',
    recurring: false,
    status: 'Scheduled',
    notes: q.description || q.notes || '',
    photosBefore: [], photosAfter: [],
    rates: DB.getSettings().rates
  });
  DB.setJobs(jobs);
  const quotes = DB.getQuotes();
  const idx = quotes.findIndex(x => x.id === id);
  if (idx >= 0) quotes[idx].status = 'Accepted';
  DB.setQuotes(quotes);
  flash('Quote converted to a job — finish the details in Jobs.');
  navigateTo('jobs');
}

function resetQuoteForm() {
  quoteEditingId = null;
  if (!document.getElementById('quote-customer')) return;
  ['quote-customer','quote-address','quote-price','quote-followup','quote-description','quote-notes'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('quote-service').value = '';
  document.getElementById('quote-date').value = todayISO();
  document.getElementById('quote-status').value = 'Draft';
  const h2 = document.querySelector('#view-root .panel h2');
  if (h2) h2.textContent = 'New Quote';
}

function renderQuotesTable() {
  const tbody = document.getElementById('quotes-tbody');
  const empty = document.getElementById('quotes-empty');
  if (!tbody) return;
  const status = document.getElementById('qf-status')?.value || '';
  const q = (document.getElementById('qf-search')?.value || '').toLowerCase().trim();
  const list = DB.getQuotes()
    .filter(x => !status || x.status === status)
    .filter(x => !q || (x.customer || '').toLowerCase().includes(q) || (x.address || '').toLowerCase().includes(q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!list.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    empty.textContent = DB.getQuotes().length === 0 ? 'No quotes yet.' : 'No quotes match the current filters.';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(q => `<tr>
    <td>${escapeHTML(q.date || '')}</td>
    <td><strong>${escapeHTML(q.customer)}</strong></td>
    <td>${escapeHTML(q.address || '—')}</td>
    <td>${escapeHTML(q.service || '—')}</td>
    <td class="num">${fmt(q.price)}</td>
    <td><span class="badge ${quoteBadgeClass(q.status)}">${escapeHTML(q.status)}</span></td>
    <td>${q.followUpDate ? dateLabel(q.followUpDate) : '—'}</td>
    <td style="text-align:right;white-space:nowrap;">
      ${q.status === 'Accepted' ? '' : `<button class="sm ghost" onclick="convertQuoteToJob('${q.id}')">→ Job</button>`}
      <button class="sm ghost" onclick="editQuote('${q.id}')">Edit</button>
      <button class="sm ghost" style="color:var(--danger);" onclick="deleteQuote('${q.id}')">Del</button>
    </td>
  </tr>`).join('');
}

function exportQuotesCSV() {
  const list = DB.getQuotes();
  if (!list.length) return alert('No quotes to export.');
  const header = ['Date','Customer','Address','Service','Price','Status','Follow-up','Description','Notes'];
  const rows = list.map(q => [q.date, q.customer, q.address || '', q.service || '', Number(q.price || 0).toFixed(2), q.status, q.followUpDate || '', q.description || '', q.notes || '']);
  downloadCSV('lush-quotes-' + todayISO() + '.csv', header, rows);
}
