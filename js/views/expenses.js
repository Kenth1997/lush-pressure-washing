/* =========================================================
   Expenses — categorized ledger, folded into Reports' net profit.
   ========================================================= */

let expenseEditingId = null;

function expenseFilteredList() {
  const cat = document.getElementById('ef-category')?.value || '';
  const month = document.getElementById('ef-month')?.value || '';
  return DB.getExpenses()
    .filter(e => !cat || e.category === cat)
    .filter(e => !month || (e.date || '').startsWith(month))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

Views.expenses = {
  label: 'Expenses',
  render() {
    const cats = DB.getSettings().expenseCategories;
    return `
    <div class="view-header">
      <div><h1>Expenses</h1><p class="view-sub">Everything spent running the business, outside of per-job chemical/petrol/labour.</p></div>
      <div class="view-header-actions"><button class="ghost" onclick="exportExpensesCSV()">Export CSV</button></div>
    </div>

    <div class="panel">
      <h2>${expenseEditingId ? 'Edit Expense' : 'Log an Expense'}</h2>
      <div class="row">
        <div><label>Date</label><input id="exp-date" type="date" /></div>
        <div><label>Category</label><select id="exp-category">${jobOptionsHTML(cats, '')}</select></div>
        <div><label>Amount ($)</label><input id="exp-amount" type="number" step="0.01" min="0" placeholder="0.00" /></div>
        <div><label>Description</label><input id="exp-description" type="text" placeholder="e.g. New surface cleaner attachment" /></div>
        <div style="grid-column:1/-1;"><label>Notes</label><input id="exp-notes" type="text" placeholder="Anything to remember" /></div>
      </div>
      <div class="btn-row">
        <button class="primary" onclick="saveExpense()">${expenseEditingId ? 'Update' : 'Save Expense'}</button>
        <button class="ghost" onclick="resetExpenseForm()">Clear</button>
      </div>
    </div>

    <div class="panel">
      <h2>Ledger</h2>
      <div class="filters">
        <select id="ef-category" onchange="renderExpensesTable()"><option value="">All categories</option>${cats.map(c => `<option>${escapeHTML(c)}</option>`).join('')}</select>
        <input type="month" id="ef-month" onchange="renderExpensesTable()" />
        <button class="ghost" onclick="clearExpenseFilters()">Clear filters</button>
        <span style="flex:1;"></span>
        <span class="small" id="exp-total"></span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Category</th><th class="num">Amount</th><th>Description</th><th>Notes</th><th></th></tr></thead>
          <tbody id="expenses-tbody"></tbody>
        </table>
      </div>
      <div id="expenses-empty" class="empty-state" style="display:none;"></div>
    </div>`;
  },
  afterRender() { resetExpenseForm(); renderExpensesTable(); }
};

function saveExpense() {
  const amount = parseFloat(document.getElementById('exp-amount').value) || 0;
  const category = document.getElementById('exp-category').value;
  if (!category) return alert('Please choose a category.');
  if (amount <= 0) return alert('Please enter an amount greater than zero.');
  const expense = {
    id: expenseEditingId || uid(),
    date: document.getElementById('exp-date').value || todayISO(),
    category,
    amount,
    description: document.getElementById('exp-description').value.trim(),
    notes: document.getElementById('exp-notes').value.trim()
  };
  const list = DB.getExpenses();
  if (expenseEditingId) {
    const idx = list.findIndex(e => e.id === expenseEditingId);
    if (idx >= 0) list[idx] = expense;
  } else {
    list.push(expense);
  }
  DB.setExpenses(list);
  resetExpenseForm();
  renderExpensesTable();
  flash(expenseEditingId ? 'Expense updated.' : 'Expense logged.');
  expenseEditingId = null;
}

function editExpense(id) {
  const e = DB.getExpenses().find(x => x.id === id);
  if (!e) return;
  expenseEditingId = id;
  document.getElementById('exp-date').value = e.date || '';
  document.getElementById('exp-category').value = e.category || '';
  document.getElementById('exp-amount').value = e.amount || '';
  document.getElementById('exp-description').value = e.description || '';
  document.getElementById('exp-notes').value = e.notes || '';
  document.querySelector('.panel h2').textContent = 'Edit Expense';
  document.getElementById('view-root').scrollIntoView({ behavior: 'smooth' });
}

function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  DB.setExpenses(DB.getExpenses().filter(e => e.id !== id));
  renderExpensesTable();
}

function clearExpenseFilters() {
  document.getElementById('ef-category').value = '';
  document.getElementById('ef-month').value = '';
  renderExpensesTable();
}

function resetExpenseForm() {
  expenseEditingId = null;
  if (!document.getElementById('exp-date')) return;
  document.getElementById('exp-date').value = todayISO();
  document.getElementById('exp-category').value = '';
  document.getElementById('exp-amount').value = '';
  document.getElementById('exp-description').value = '';
  document.getElementById('exp-notes').value = '';
  const h2 = document.querySelector('#view-root .panel h2');
  if (h2) h2.textContent = 'Log an Expense';
}

function renderExpensesTable() {
  const tbody = document.getElementById('expenses-tbody');
  const empty = document.getElementById('expenses-empty');
  if (!tbody) return;
  const list = expenseFilteredList();
  document.getElementById('exp-total').textContent = list.length ? `Total: ${fmt(list.reduce((a, e) => a + e.amount, 0))}` : '';
  if (!list.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    empty.textContent = DB.getExpenses().length === 0 ? 'No expenses logged yet.' : 'No expenses match the current filters.';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(e => `<tr>
    <td>${escapeHTML(e.date || '')}</td>
    <td><span class="badge gray">${escapeHTML(e.category)}</span></td>
    <td class="num">${fmt(e.amount)}</td>
    <td>${escapeHTML(e.description || '—')}</td>
    <td class="notes-cell">${e.notes ? escapeHTML(e.notes) : ''}</td>
    <td style="text-align:right;white-space:nowrap;">
      <button class="sm ghost" onclick="editExpense('${e.id}')">Edit</button>
      <button class="sm ghost" style="color:var(--danger);" onclick="deleteExpense('${e.id}')">Del</button>
    </td>
  </tr>`).join('');
}

function exportExpensesCSV() {
  const list = expenseFilteredList();
  if (!list.length) return alert('No expenses to export.');
  const header = ['Date', 'Category', 'Amount', 'Description', 'Notes'];
  const rows = list.map(e => [e.date, e.category, e.amount.toFixed(2), e.description || '', e.notes || '']);
  downloadCSV('lush-expenses-' + todayISO() + '.csv', header, rows);
}
