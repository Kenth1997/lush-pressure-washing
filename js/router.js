/* =========================================================
   Router — hash-based view switching + sidebar nav.
   Each view module registers itself on window.Views[key] as
   { label, icon, render() -> HTML string, afterRender?() }.
   ========================================================= */

const NAV_SECTIONS = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊' },
  { key: 'leads', label: 'Leads', icon: '🧲' },
  { key: 'customers', label: 'Customers', icon: '🧑‍🤝‍🧑' },
  { key: 'quotes', label: 'Quotes', icon: '📝' },
  { key: 'jobs', label: 'Jobs', icon: '🧽' },
  { key: 'recurring', label: 'Recurring Jobs', icon: '🔁' },
  { key: 'employees', label: 'Employees', icon: '👷' },
  { key: 'expenses', label: 'Expenses', icon: '💳' },
  { key: 'reports', label: 'Reports', icon: '📈' },
  { key: 'settings', label: 'Settings', icon: '⚙️' }
];

const Views = {};

function navBadge(key) {
  try {
    if (key === 'leads') return DB.getLeads().filter(l => !['Booked', 'Completed', 'Lost'].includes(l.status)).length || '';
    if (key === 'quotes') return DB.getQuotes().filter(q => q.status === 'Sent' || q.status === 'Follow-up').length || '';
    if (key === 'jobs') return DB.getJobs().filter(j => j.status === 'Pending' || j.status === 'Scheduled').length || '';
  } catch (e) { /* noop */ }
  return '';
}

function renderSidebar(active) {
  const links = NAV_SECTIONS.map(s => {
    const badge = navBadge(s.key);
    return `<button class="nav-link ${s.key === active ? 'active' : ''}" onclick="navigateTo('${s.key}')">
      <span class="nav-icon">${s.icon}</span>${escapeHTML(s.label)}
      ${badge ? `<span class="nav-badge">${badge}</span>` : ''}
    </button>`;
  }).join('');
  return `
    <div class="sidebar-brand">${renderLogo()}</div>
    <nav class="sidebar-nav">${links}</nav>
    <div class="sidebar-footer">Lush Pressure Washing<br/>Business OS · v1.0</div>
  `;
}

function navigateTo(key) {
  if (!Views[key]) key = 'dashboard';
  location.hash = key;
  renderApp();
  closeMobileNav();
  document.getElementById('view-root').scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function currentSection() {
  const h = (location.hash || '').replace('#', '');
  return Views[h] ? h : 'dashboard';
}

function renderApp() {
  const key = currentSection();
  document.getElementById('sidebar').innerHTML = renderSidebar(key);
  const view = Views[key];
  document.getElementById('view-root').innerHTML = view.render();
  document.getElementById('topbar-title').textContent = view.label || NAV_SECTIONS.find(s => s.key === key)?.label || '';
  if (typeof view.afterRender === 'function') view.afterRender();
}

function toggleMobileNav() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-backdrop').classList.toggle('open');
}
function closeMobileNav() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
}

window.addEventListener('hashchange', renderApp);
