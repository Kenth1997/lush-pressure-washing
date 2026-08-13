/* =========================================================
   Data layer — localStorage-backed collections, one-time
   migration from the original tracker's keys, seed defaults.

   NOTE on storage: everything here lives in this browser's
   localStorage only (same as the original tracker). That means
   it's per-device/per-browser — if Lukas or an employee opens
   this app on a different computer or phone, they won't see the
   same data. See Settings → Data & Backup for the recommended
   path to real multi-device sync (a small hosted backend), and
   use Export/Import JSON there as a manual way to move data
   between devices until that exists.
   ========================================================= */

const LS = {
  JOBS: 'lush_jobs',
  EMPLOYEES: 'lush_employees',
  EMPLOYEE_DETAILS: 'lush_employee_details',
  LEADS: 'lush_leads',
  CUSTOMERS: 'lush_customers',
  QUOTES: 'lush_quotes',
  RECURRING: 'lush_recurring',
  EXPENSES: 'lush_expenses',
  SETTINGS: 'lush_settings',
  MIGRATED: 'lush_migrated_v1'
};

const DEFAULT_SETTINGS = {
  business: { name: 'Lush Pressure Washing', phone: '', email: '', address: '' },
  rates: { chemical: 4.50, petrol: 2.20, labour: 25.00 },
  serviceTypes: [
    'House Washing', 'Roof Cleaning', 'Driveway Cleaning', 'Concrete Cleaning',
    'Pressure Washing', 'Window Cleaning', 'Gutter Cleaning', 'Commercial Cleaning',
    'Strata Cleaning', 'Car Park Cleaning', 'Other'
  ],
  leadSources: [
    'Facebook ads', 'Google ads', 'Website', 'Mailbox drops', 'Yard signs',
    'Door knock', 'Word-of-mouth'
  ],
  expenseCategories: [
    'Chemicals', 'Petrol', 'Labour', 'Equipment', 'Repairs', 'Vehicle',
    'Advertising', 'Software', 'Insurance', 'Other'
  ]
};

const LEAD_STAGES = ['New Lead', 'Contacted', 'Quote Required', 'Rough Quote Sent', 'Follow-up', 'Booked', 'Completed', 'Lost'];
const QUOTE_STATUSES = ['Draft', 'Sent', 'Follow-up', 'Accepted', 'Declined', 'Expired'];
const JOB_STATUSES = ['Pending', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('Failed to read', key, e);
    return fallback;
  }
}
function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- One-time migration from the original single-file tracker ----------
function migrateLegacyData() {
  if (localStorage.getItem(LS.MIGRATED)) return;
  try {
    const oldJobs = readJSON('pwb_jobs', []);
    const oldEmployees = readJSON('pwb_employees', []);
    const oldRates = readJSON('pwb_rates', null);

    if (oldJobs.length && !localStorage.getItem(LS.JOBS)) {
      const migrated = oldJobs.map(j => ({
        ...j,
        status: j.status === 'finished' ? 'Completed' : (j.status === 'pending' ? 'Pending' : (j.status || 'Pending')),
        serviceType: j.serviceType || '',
        photosBefore: j.photosBefore || [],
        photosAfter: j.photosAfter || []
      }));
      writeJSON(LS.JOBS, migrated);
    }
    if (oldEmployees.length && !localStorage.getItem(LS.EMPLOYEES)) {
      writeJSON(LS.EMPLOYEES, oldEmployees);
    }
    if (oldRates && !localStorage.getItem(LS.SETTINGS)) {
      const s = { ...DEFAULT_SETTINGS, rates: { ...DEFAULT_SETTINGS.rates, ...oldRates } };
      writeJSON(LS.SETTINGS, s);
    }
    localStorage.setItem(LS.MIGRATED, '1');
  } catch (e) {
    console.error('Migration from legacy tracker failed (old data left untouched):', e);
  }
}

// ---------- DB accessor ----------
const DB = {
  getJobs() { return readJSON(LS.JOBS, []); },
  setJobs(v) { writeJSON(LS.JOBS, v); },

  getEmployees() { return readJSON(LS.EMPLOYEES, []); },
  setEmployees(v) { writeJSON(LS.EMPLOYEES, v); },

  getEmployeeDetails() { return readJSON(LS.EMPLOYEE_DETAILS, {}); },
  setEmployeeDetails(v) { writeJSON(LS.EMPLOYEE_DETAILS, v); },

  getLeads() { return readJSON(LS.LEADS, []); },
  setLeads(v) { writeJSON(LS.LEADS, v); },

  getCustomers() { return readJSON(LS.CUSTOMERS, []); },
  setCustomers(v) { writeJSON(LS.CUSTOMERS, v); },

  getQuotes() { return readJSON(LS.QUOTES, []); },
  setQuotes(v) { writeJSON(LS.QUOTES, v); },

  getRecurring() { return readJSON(LS.RECURRING, []); },
  setRecurring(v) { writeJSON(LS.RECURRING, v); },

  getExpenses() { return readJSON(LS.EXPENSES, []); },
  setExpenses(v) { writeJSON(LS.EXPENSES, v); },

  getSettings() {
    const s = readJSON(LS.SETTINGS, null);
    if (!s) return { ...DEFAULT_SETTINGS };
    // Backfill any new default fields for settings saved by an older version.
    return {
      business: { ...DEFAULT_SETTINGS.business, ...(s.business || {}) },
      rates: { ...DEFAULT_SETTINGS.rates, ...(s.rates || {}) },
      serviceTypes: s.serviceTypes && s.serviceTypes.length ? s.serviceTypes : DEFAULT_SETTINGS.serviceTypes,
      leadSources: s.leadSources && s.leadSources.length ? s.leadSources : DEFAULT_SETTINGS.leadSources,
      expenseCategories: s.expenseCategories && s.expenseCategories.length ? s.expenseCategories : DEFAULT_SETTINGS.expenseCategories
    };
  },
  setSettings(v) { writeJSON(LS.SETTINGS, v); },

  exportAll() {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      jobs: DB.getJobs(),
      employees: DB.getEmployees(),
      employeeDetails: DB.getEmployeeDetails(),
      leads: DB.getLeads(),
      customers: DB.getCustomers(),
      quotes: DB.getQuotes(),
      recurring: DB.getRecurring(),
      expenses: DB.getExpenses(),
      settings: DB.getSettings()
    }, null, 2);
  },
  importAll(jsonText) {
    const data = JSON.parse(jsonText);
    if (data.jobs) DB.setJobs(data.jobs);
    if (data.employees) DB.setEmployees(data.employees);
    if (data.employeeDetails) DB.setEmployeeDetails(data.employeeDetails);
    if (data.leads) DB.setLeads(data.leads);
    if (data.customers) DB.setCustomers(data.customers);
    if (data.quotes) DB.setQuotes(data.quotes);
    if (data.recurring) DB.setRecurring(data.recurring);
    if (data.expenses) DB.setExpenses(data.expenses);
    if (data.settings) DB.setSettings(data.settings);
  }
};

// ---------- Job cost helpers (ported 1:1 from the original tracker) ----------
function chemPrice(job) {
  if (job.chemicalPrice != null) return job.chemicalPrice;
  const r = job.rates || DB.getSettings().rates;
  return (job.chemical || 0) * r.chemical;
}
function petrolPrice(job) {
  if (job.petrolPrice != null) return job.petrolPrice;
  const r = job.rates || DB.getSettings().rates;
  return (job.petrol || 0) * r.petrol;
}
function labourPrice(job) {
  if (job.labourPrice != null) return job.labourPrice;
  const r = job.rates || DB.getSettings().rates;
  return (job.hours || 0) * r.labour;
}
function jobCost(job) {
  return chemPrice(job) + petrolPrice(job) + labourPrice(job);
}
function jobProfit(job) {
  return (job.revenue || 0) - jobCost(job);
}

// ---------- Cross-entity lookups ----------
function customerJobs(customerId, customerName) {
  return DB.getJobs().filter(j => (customerId && j.customerId === customerId) || (!j.customerId && customerName && j.customer === customerName));
}

migrateLegacyData();
