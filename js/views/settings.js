/* =========================================================
   Settings — business details, service types, lead sources,
   expense categories, default rates, logo note, data backup.
   ========================================================= */

Views.settings = {
  label: 'Settings',
  render() {
    const s = DB.getSettings();
    return `
    <div class="view-header"><div><h1>Settings</h1><p class="view-sub">Business details, pricing defaults, and system lists.</p></div></div>

    <div class="panel">
      <h2>Business Details</h2>
      <div class="row">
        <div><label>Business name</label><input id="set-biz-name" type="text" value="${escapeAttr(s.business.name)}" /></div>
        <div><label>Phone</label><input id="set-biz-phone" type="text" value="${escapeAttr(s.business.phone)}" /></div>
        <div><label>Email</label><input id="set-biz-email" type="email" value="${escapeAttr(s.business.email)}" /></div>
        <div><label>Address</label><input id="set-biz-address" type="text" value="${escapeAttr(s.business.address)}" /></div>
      </div>
      <div class="btn-row"><button class="primary" onclick="saveBusinessDetails()">Save Business Details</button></div>
    </div>

    <div class="panel">
      <h2>Branding</h2>
      <p class="small">The sidebar logo is currently a placeholder reproduction (an inline drawing of the "X" mark + wordmark), built because the real logo file wasn't available on disk — only visible in chat, which can't be extracted losslessly. Once you save the real logo file into <code>lush-pressure-washing/assets/logo.png</code>, swap it in at <code>js/logo.js</code> (one line, documented in that file) and it'll appear everywhere the logo is used.</p>
    </div>

    <div class="panel">
      <h2>Default Cost Rates</h2>
      <p class="small">These auto-fill the price fields when you enter a quantity on a new job. You can always override the price directly when logging a job.</p>
      <div class="row">
        <div><label>Chemical ($ per litre)</label><input id="set-rate-chemical" type="number" step="0.01" min="0" value="${s.rates.chemical}" /></div>
        <div><label>Petrol ($ per litre)</label><input id="set-rate-petrol" type="number" step="0.01" min="0" value="${s.rates.petrol}" /></div>
        <div><label>Labour ($ per hour)</label><input id="set-rate-labour" type="number" step="0.01" min="0" value="${s.rates.labour}" /></div>
      </div>
      <div class="btn-row"><button class="primary" onclick="saveRateDefaults()">Save Rates</button></div>
    </div>

    <div class="panel">
      <h2>Service Types</h2>
      <div id="set-service-list"></div>
      <div style="display:flex;gap:8px;margin-top:10px;"><input id="set-service-new" type="text" placeholder="Add a service type" /><button class="primary" onclick="settingsAddListItem('serviceTypes','set-service-new')">Add</button></div>
    </div>

    <div class="panel">
      <h2>Lead Sources</h2>
      <div id="set-source-list"></div>
      <div style="display:flex;gap:8px;margin-top:10px;"><input id="set-source-new" type="text" placeholder="Add a lead source" /><button class="primary" onclick="settingsAddListItem('leadSources','set-source-new')">Add</button></div>
    </div>

    <div class="panel">
      <h2>Expense Categories</h2>
      <div id="set-expcat-list"></div>
      <div style="display:flex;gap:8px;margin-top:10px;"><input id="set-expcat-new" type="text" placeholder="Add a category" /><button class="primary" onclick="settingsAddListItem('expenseCategories','set-expcat-new')">Add</button></div>
    </div>

    <div class="panel">
      <h2>Data & Backup</h2>
      <p class="small">
        Everything in this app is stored in this browser's local storage — nothing is sent to a server. That's simple and free, but it means data is <strong>per-device</strong>: a phone and a laptop won't see the same jobs, and clearing browser data would erase everything.
        For real multi-device / multi-employee access, the recommended path is a small hosted backend (e.g. Supabase, or Cloudflare Workers + D1) behind simple email/password login — enough for a small business without over-engineering it.
        Until then, use Export/Import below to move data between devices or keep a backup.
      </p>
      <div class="btn-row">
        <button class="primary" onclick="settingsExportBackup()">Export Full Backup (JSON)</button>
        <button class="ghost" onclick="document.getElementById('set-import-file').click()">Import Backup</button>
        <input type="file" id="set-import-file" accept="application/json" style="display:none;" onchange="settingsImportBackup(this.files[0])" />
      </div>
    </div>`;
  },
  afterRender() { settingsRenderLists(); }
};

function saveBusinessDetails() {
  const s = DB.getSettings();
  s.business = {
    name: document.getElementById('set-biz-name').value.trim(),
    phone: document.getElementById('set-biz-phone').value.trim(),
    email: document.getElementById('set-biz-email').value.trim(),
    address: document.getElementById('set-biz-address').value.trim()
  };
  DB.setSettings(s);
  flash('Business details saved.');
}

function saveRateDefaults() {
  const s = DB.getSettings();
  s.rates = {
    chemical: parseFloat(document.getElementById('set-rate-chemical').value) || 0,
    petrol: parseFloat(document.getElementById('set-rate-petrol').value) || 0,
    labour: parseFloat(document.getElementById('set-rate-labour').value) || 0
  };
  DB.setSettings(s);
  flash('Rates saved.');
}

function settingsAddListItem(field, inputId) {
  const input = document.getElementById(inputId);
  const val = input.value.trim();
  if (!val) return;
  const s = DB.getSettings();
  if (s[field].some(v => v.toLowerCase() === val.toLowerCase())) { alert('That already exists.'); return; }
  s[field].push(val);
  DB.setSettings(s);
  input.value = '';
  settingsRenderLists();
}
function settingsRemoveListItem(field, val) {
  const s = DB.getSettings();
  s[field] = s[field].filter(v => v !== val);
  DB.setSettings(s);
  settingsRenderLists();
}
function settingsRenderLists() {
  const s = DB.getSettings();
  const chips = (field, elId) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = s[field].map(v => `<span class="chip">${escapeHTML(v)}<button onclick="settingsRemoveListItem('${field}','${escapeAttr(v)}')" title="Remove">&times;</button></span>`).join('') || '<span class="small">None yet.</span>';
  };
  chips('serviceTypes', 'set-service-list');
  chips('leadSources', 'set-source-list');
  chips('expenseCategories', 'set-expcat-list');
}

function settingsExportBackup() {
  downloadFile('lush-pressure-washing-backup-' + todayISO() + '.json', DB.exportAll(), 'application/json');
  flash('Backup exported.');
}
function settingsImportBackup(file) {
  if (!file) return;
  if (!confirm('Importing will overwrite the data currently in this browser. Continue?')) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      DB.importAll(reader.result);
      flash('Backup imported. Reloading…');
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      alert('That file could not be read as a valid backup.');
    }
  };
  reader.readAsText(file);
}
