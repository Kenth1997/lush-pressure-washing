/* =========================================================
   Leads — sales pipeline board.
   ========================================================= */

let leadEditingId = null;

function leadFilteredList() {
  const q = (document.getElementById('lf-search')?.value || '').toLowerCase().trim();
  const source = document.getElementById('lf-source')?.value || '';
  const assigned = document.getElementById('lf-assigned')?.value || '';
  return DB.getLeads()
    .filter(l => !q || (l.name || '').toLowerCase().includes(q) || (l.phone || '').includes(q) || (l.address || '').toLowerCase().includes(q))
    .filter(l => !source || l.source === source)
    .filter(l => !assigned || l.assignedTo === assigned);
}

Views.leads = {
  label: 'Leads',
  render() {
    const settings = DB.getSettings();
    const employees = DB.getEmployees();
    return `
    <div class="view-header">
      <div><h1>Leads</h1><p class="view-sub">Track every enquiry from first contact through to a booked job.</p></div>
    </div>

    <div class="panel">
      <h2>${leadEditingId ? 'Edit Lead' : 'Add a Lead'}</h2>
      <div class="row">
        <div><label>Customer name</label><input id="lead-name" type="text" placeholder="e.g. Sarah Nguyen" /></div>
        <div><label>Phone</label><input id="lead-phone" type="text" placeholder="04xx xxx xxx" /></div>
        <div><label>Email</label><input id="lead-email" type="email" placeholder="name@email.com" /></div>
        <div><label>Address</label><input id="lead-address" type="text" placeholder="Job address" /></div>
        <div><label>Service requested</label><select id="lead-service">${jobOptionsHTML(settings.serviceTypes, '')}</select></div>
        <div><label>Lead source</label><select id="lead-source">${jobOptionsHTML(settings.leadSources, '')}</select></div>
        <div><label>Date received</label><input id="lead-date" type="date" /></div>
        <div><label>Stage</label><select id="lead-status">${LEAD_STAGES.map(s => `<option>${s}</option>`).join('')}</select></div>
        <div><label>Estimated value ($)</label><input id="lead-value" type="number" step="0.01" min="0" placeholder="0.00" /></div>
        <div><label>Follow-up date</label><input id="lead-followup" type="date" /></div>
        <div><label>Assigned to</label><select id="lead-assigned">${jobOptionsHTML(employees, '')}</select></div>
        <div style="grid-column:1/-1;"><label>Notes</label><input id="lead-notes" type="text" placeholder="Anything to remember" /></div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveLead()">${leadEditingId ? 'Update Lead' : 'Add Lead'}</button>
        <button class="ghost" onclick="resetLeadForm()">Clear</button>
      </div>
    </div>

    <div class="panel">
      <h2>Pipeline</h2>
      <div class="filters">
        <input type="text" class="search" id="lf-search" placeholder="Search name/phone/address" oninput="renderLeadPipeline()" />
        <select id="lf-source" onchange="renderLeadPipeline()"><option value="">All sources</option>${settings.leadSources.map(s => `<option>${escapeHTML(s)}</option>`).join('')}</select>
        <select id="lf-assigned" onchange="renderLeadPipeline()"><option value="">Everyone</option>${employees.map(e => `<option>${escapeHTML(e)}</option>`).join('')}</select>
      </div>
      <div class="pipeline" id="lead-pipeline"></div>
    </div>`;
  },
  afterRender() {
    resetLeadForm();
    renderLeadPipeline();
  }
};

function saveLead() {
  const name = document.getElementById('lead-name').value.trim();
  if (!name) return alert('Please enter a customer name.');
  const lead = {
    id: leadEditingId || uid(),
    name,
    phone: document.getElementById('lead-phone').value.trim(),
    email: document.getElementById('lead-email').value.trim(),
    address: document.getElementById('lead-address').value.trim(),
    service: document.getElementById('lead-service').value,
    source: document.getElementById('lead-source').value,
    dateReceived: document.getElementById('lead-date').value || todayISO(),
    status: document.getElementById('lead-status').value || 'New Lead',
    estValue: parseFloat(document.getElementById('lead-value').value) || 0,
    followUpDate: document.getElementById('lead-followup').value || '',
    assignedTo: document.getElementById('lead-assigned').value,
    notes: document.getElementById('lead-notes').value.trim()
  };
  const leads = DB.getLeads();
  if (leadEditingId) {
    const idx = leads.findIndex(l => l.id === leadEditingId);
    if (idx >= 0) leads[idx] = lead;
  } else {
    leads.push(lead);
  }
  DB.setLeads(leads);
  resetLeadForm();
  renderLeadPipeline();
  flash(leadEditingId ? 'Lead updated.' : 'Lead added.');
  leadEditingId = null;
}

function editLead(id) {
  const l = DB.getLeads().find(x => x.id === id);
  if (!l) return;
  leadEditingId = id;
  document.getElementById('lead-name').value = l.name || '';
  document.getElementById('lead-phone').value = l.phone || '';
  document.getElementById('lead-email').value = l.email || '';
  document.getElementById('lead-address').value = l.address || '';
  document.getElementById('lead-service').value = l.service || '';
  document.getElementById('lead-source').value = l.source || '';
  document.getElementById('lead-date').value = l.dateReceived || '';
  document.getElementById('lead-status').value = l.status || 'New Lead';
  document.getElementById('lead-value').value = l.estValue || '';
  document.getElementById('lead-followup').value = l.followUpDate || '';
  document.getElementById('lead-assigned').value = l.assignedTo || '';
  document.getElementById('lead-notes').value = l.notes || '';
  document.querySelector('.panel h2').textContent = 'Edit Lead';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteLead(id) {
  if (!confirm('Delete this lead?')) return;
  DB.setLeads(DB.getLeads().filter(l => l.id !== id));
  renderLeadPipeline();
}

function moveLeadStage(id, status) {
  const leads = DB.getLeads();
  const idx = leads.findIndex(l => l.id === id);
  if (idx < 0) return;
  leads[idx].status = status;
  DB.setLeads(leads);
  renderLeadPipeline();
}

function convertLeadToQuote(id) {
  const l = DB.getLeads().find(x => x.id === id);
  if (!l) return;
  const quotes = DB.getQuotes();
  quotes.push({
    id: uid(),
    leadId: l.id,
    customer: l.name,
    address: l.address || '',
    service: l.service || '',
    description: '',
    price: l.estValue || 0,
    date: todayISO(),
    status: 'Draft',
    notes: l.notes || '',
    followUpDate: ''
  });
  DB.setQuotes(quotes);
  moveLeadStage(id, 'Quote Required');
  flash('Quote created from lead.');
  navigateTo('quotes');
}

function resetLeadForm() {
  leadEditingId = null;
  if (!document.getElementById('lead-name')) return;
  ['lead-name','lead-phone','lead-email','lead-address','lead-value','lead-followup','lead-notes'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('lead-service').value = '';
  document.getElementById('lead-source').value = '';
  document.getElementById('lead-date').value = todayISO();
  document.getElementById('lead-status').value = 'New Lead';
  document.getElementById('lead-assigned').value = '';
  const h2 = document.querySelector('#view-root .panel h2');
  if (h2) h2.textContent = 'Add a Lead';
}

function renderLeadPipeline() {
  const el = document.getElementById('lead-pipeline');
  if (!el) return;
  const leads = leadFilteredList();
  if (!DB.getLeads().length) {
    el.innerHTML = '<div class="empty-state">No leads yet. Add your first lead above.</div>';
    return;
  }
  el.innerHTML = LEAD_STAGES.map(stage => {
    const inStage = leads.filter(l => l.status === stage);
    return `<div class="pipeline-col">
      <h4>${stage}<span>${inStage.length}</span></h4>
      ${inStage.map(l => `
        <div class="pipeline-card" onclick="editLead('${l.id}')">
          <div class="name">${escapeHTML(l.name)}</div>
          <div class="meta">${escapeHTML(l.service || 'Service TBD')} ${l.estValue ? '· ' + fmt(l.estValue) : ''}</div>
          <div class="meta">${escapeHTML(l.source || 'Source unknown')}</div>
          ${l.followUpDate ? `<div class="meta">Follow up: ${dateLabel(l.followUpDate)}</div>` : ''}
          <select onclick="event.stopPropagation()" onchange="moveLeadStage('${l.id}', this.value)">
            ${LEAD_STAGES.map(s => `<option value="${s}" ${s === l.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <div style="margin-top:6px;display:flex;gap:6px;">
            <button class="sm ghost" onclick="event.stopPropagation();convertLeadToQuote('${l.id}')">→ Quote</button>
            <button class="sm ghost" style="color:var(--danger);" onclick="event.stopPropagation();deleteLead('${l.id}')">Del</button>
          </div>
        </div>`).join('') || '<div class="small" style="padding:8px;">Empty</div>'}
    </div>`;
  }).join('');
}
