/* =========================================================
   Employees — roster + performance, ported/extended from the
   original tracker's simple name-list employees.
   ========================================================= */

function employeeStats(name) {
  const jobs = DB.getJobs().filter(j => j.employee === name);
  const revenue = jobs.reduce((a, j) => a + (j.revenue || 0), 0);
  const labourCost = jobs.reduce((a, j) => a + labourPrice(j), 0);
  const profit = jobs.reduce((a, j) => a + jobProfit(j), 0);
  const hours = jobs.reduce((a, j) => a + (j.hours || 0), 0);
  return { jobs: jobs.length, revenue, labourCost, profit, hours, avgJob: jobs.length ? revenue / jobs.length : 0 };
}

Views.employees = {
  label: 'Employees',
  render() {
    const employees = DB.getEmployees();
    const details = DB.getEmployeeDetails();
    return `
    <div class="view-header">
      <div><h1>Employees</h1><p class="view-sub">Your crew, and how each of them is performing.</p></div>
    </div>

    <div class="panel">
      <h2>Add Employee</h2>
      <div class="row">
        <div><label>Name</label><input id="emp-name" type="text" placeholder="Full name" /></div>
        <div><label>Phone</label><input id="emp-phone" type="text" placeholder="04xx xxx xxx" /></div>
        <div><label>Email</label><input id="emp-email" type="email" placeholder="name@email.com" /></div>
      </div>
      <div class="btn-row"><button class="primary" onclick="addEmployee()">Add Employee</button></div>
    </div>

    <div class="panel">
      <h2>Roster & Performance</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th class="num">Jobs</th><th class="num">Hours</th><th class="num">Revenue</th><th class="num">Labour Cost</th><th class="num">Profit Generated</th><th class="num">Avg Job Value</th><th></th></tr></thead>
          <tbody id="employees-tbody"></tbody>
        </table>
      </div>
      <div id="employees-empty" class="empty-state" style="display:none;">No employees yet. Add your first team member above.</div>
    </div>`;
  },
  afterRender() { renderEmployeesTable(); }
};

function addEmployee() {
  const nameInput = document.getElementById('emp-name');
  const name = nameInput.value.trim();
  if (!name) return;
  const employees = DB.getEmployees();
  if (employees.some(e => e.toLowerCase() === name.toLowerCase())) { alert('That employee already exists.'); return; }
  employees.push(name);
  DB.setEmployees(employees);
  const details = DB.getEmployeeDetails();
  details[name] = { phone: document.getElementById('emp-phone').value.trim(), email: document.getElementById('emp-email').value.trim() };
  DB.setEmployeeDetails(details);
  nameInput.value = '';
  document.getElementById('emp-phone').value = '';
  document.getElementById('emp-email').value = '';
  renderEmployeesTable();
  flash('Employee added.');
}

function removeEmployee(name) {
  if (!confirm('Remove ' + name + '? Their existing jobs will remain on record.')) return;
  DB.setEmployees(DB.getEmployees().filter(e => e !== name));
  const details = DB.getEmployeeDetails();
  delete details[name];
  DB.setEmployeeDetails(details);
  renderEmployeesTable();
}

function renderEmployeesTable() {
  const tbody = document.getElementById('employees-tbody');
  const empty = document.getElementById('employees-empty');
  if (!tbody) return;
  const employees = DB.getEmployees();
  const details = DB.getEmployeeDetails();
  if (!employees.length) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  tbody.innerHTML = employees.map(name => {
    const d = details[name] || {};
    const s = employeeStats(name);
    return `<tr>
      <td><strong>${escapeHTML(name)}</strong></td>
      <td>${escapeHTML(d.phone || '—')}</td>
      <td>${escapeHTML(d.email || '—')}</td>
      <td class="num">${s.jobs}</td>
      <td class="num">${s.hours.toFixed(2)}</td>
      <td class="num">${fmt(s.revenue)}</td>
      <td class="num">${fmt(s.labourCost)}</td>
      <td class="num ${s.profit >= 0 ? 'pos' : 'neg'}">${fmt(s.profit)}</td>
      <td class="num">${fmt(s.avgJob)}</td>
      <td style="text-align:right;"><button class="sm ghost" style="color:var(--danger);" onclick="removeEmployee('${escapeAttr(name)}')">Remove</button></td>
    </tr>`;
  }).join('');
}
