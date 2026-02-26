/* ── State ──────────────────────────────────────────────── */
let selectedConfig = 'single-panel';
let selectedThickness = '3/8"';
let pricingConfig = null;
let activeTab = 'estimates';

const CONFIG_LABELS = {
  'single-panel':     'Single Panel',
  'hinged-door':      'Hinged Door',
  'sliding-door':     'Sliding Door',
  'corner-enclosure': 'Corner Enclosure',
  'neo-angle':        'Neo-Angle',
};

/* ── DOM Refs ───────────────────────────────────────────── */
const widthFt      = document.getElementById('width-ft');
const widthIn      = document.getElementById('width-in');
const heightFt     = document.getElementById('height-ft');
const heightIn     = document.getElementById('height-in');
const customerName = document.getElementById('customer-name');
const notesField   = document.getElementById('notes');
const previewArea  = document.getElementById('preview-area');
const previewWeight= document.getElementById('preview-weight');
const previewPrice = document.getElementById('preview-price');
const formError    = document.getElementById('form-error');
const saveBtn      = document.getElementById('save-btn');
const quotesList   = document.getElementById('quotes-list');
const quoteCount   = document.getElementById('quote-count');
const navTitle     = document.getElementById('nav-title');

/* ── Tab Switching ──────────────────────────────────────── */
document.querySelector('.tab-bar').addEventListener('click', (e) => {
  const item = e.target.closest('.tab-item');
  if (!item || item.dataset.tab === activeTab) return;

  activeTab = item.dataset.tab;

  document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
  item.classList.add('active');

  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(`tab-${activeTab}`).classList.add('active');

  navTitle.textContent = item.dataset.title;

  if (activeTab === 'customers') loadCustomers();
});

/* ── Door Config Selection ──────────────────────────────── */
document.getElementById('config-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.config-chip');
  if (!btn) return;
  document.querySelectorAll('.config-chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedConfig = btn.dataset.value;
  updatePreview();
});

/* ── Thickness Segmented Control ────────────────────────── */
document.getElementById('thickness-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedThickness = btn.dataset.value;
  updatePreview();
});

/* ── Live Preview ───────────────────────────────────────── */
[widthFt, widthIn, heightFt, heightIn].forEach(el =>
  el.addEventListener('input', updatePreview)
);

function getDimensions() {
  const wFt = parseFloat(widthFt.value)  || 0;
  const wI  = parseFloat(widthIn.value)  || 0;
  const hFt = parseFloat(heightFt.value) || 0;
  const hI  = parseFloat(heightIn.value) || 0;
  return {
    totalWidthIn:  wFt * 12 + wI,
    totalHeightIn: hFt * 12 + hI,
  };
}

function updatePreview() {
  if (!pricingConfig) return;
  const { totalWidthIn, totalHeightIn } = getDimensions();

  if (totalWidthIn <= 0 || totalHeightIn <= 0) {
    previewArea.textContent   = '—';
    previewWeight.textContent = '—';
    previewPrice.textContent  = '—';
    return;
  }

  const area   = (totalWidthIn * totalHeightIn) / 144;
  const weight = area * pricingConfig.WEIGHT_PER_SQFT[selectedThickness];
  const price  = area
    * pricingConfig.PRICE_PER_SQFT[selectedThickness]
    * pricingConfig.CONFIG_MULTIPLIER[selectedConfig];

  previewArea.textContent   = area.toFixed(2) + ' sq ft';
  previewWeight.textContent = weight.toFixed(1) + ' lbs';
  previewPrice.textContent  = '$' + price.toFixed(2);
}

/* ── Save Estimate ──────────────────────────────────────── */
saveBtn.addEventListener('click', async () => {
  formError.textContent = '';
  const { totalWidthIn, totalHeightIn } = getDimensions();

  if (totalWidthIn <= 0 || totalHeightIn <= 0) {
    formError.textContent = 'Please enter a valid width and height.';
    return;
  }

  const payload = {
    customer_name: customerName.value.trim() || null,
    configuration: selectedConfig,
    width_inches:  totalWidthIn,
    height_inches: totalHeightIn,
    thickness:     selectedThickness,
    notes:         notesField.value.trim() || null,
  };

  saveBtn.disabled    = true;
  saveBtn.textContent = 'Saving…';

  try {
    const res = await fetch('/api/quotes', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to save estimate');
    }

    // Reset form fields
    customerName.value = '';
    widthFt.value  = '';
    widthIn.value  = '';
    heightFt.value = '';
    heightIn.value = '';
    notesField.value = '';
    previewArea.textContent   = '—';
    previewWeight.textContent = '—';
    previewPrice.textContent  = '—';

    await loadQuotes();
  } catch (err) {
    formError.textContent = err.message;
  } finally {
    saveBtn.disabled    = false;
    saveBtn.textContent = 'Save Estimate';
  }
});

/* ── Load Estimates ─────────────────────────────────────── */
async function loadQuotes() {
  try {
    const res    = await fetch('/api/quotes');
    const quotes = await res.json();

    quoteCount.textContent = quotes.length;

    if (quotes.length === 0) {
      quotesList.innerHTML =
        '<div class="ios-group"><p class="empty-state">No estimates saved yet.</p></div>';
      return;
    }

    quotesList.innerHTML = quotes.map(renderEstCard).join('');

    quotesList.querySelectorAll('.btn-delete').forEach(btn =>
      btn.addEventListener('click', () => deleteQuote(btn.dataset.id))
    );
  } catch {
    quotesList.innerHTML =
      '<div class="ios-group"><p class="empty-state">Error loading estimates.</p></div>';
  }
}

function renderEstCard(q) {
  const date = new Date(q.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
  const [wFt, wI] = inchesToFtIn(q.width_inches);
  const [hFt, hI] = inchesToFtIn(q.height_inches);

  return `
    <div class="est-card">
      <div class="est-card-top">
        <span class="est-customer">${q.customer_name ? esc(q.customer_name) : 'No Customer'}</span>
        <span class="est-date">${date}</span>
      </div>
      <span class="est-badge">${CONFIG_LABELS[q.configuration] || q.configuration}</span>
      <div class="est-stats">
        <div class="est-stat">
          <div class="est-stat-label">Width</div>
          <div class="est-stat-value">${wFt}' ${wI}"</div>
        </div>
        <div class="est-stat">
          <div class="est-stat-label">Height</div>
          <div class="est-stat-value">${hFt}' ${hI}"</div>
        </div>
        <div class="est-stat">
          <div class="est-stat-label">Thickness</div>
          <div class="est-stat-value">${esc(q.thickness)}</div>
        </div>
        <div class="est-stat">
          <div class="est-stat-label">Area</div>
          <div class="est-stat-value">${q.area_sqft} ft²</div>
        </div>
        <div class="est-stat">
          <div class="est-stat-label">Weight</div>
          <div class="est-stat-value">${q.weight_lbs} lbs</div>
        </div>
      </div>
      ${q.notes ? `<p class="est-notes">${esc(q.notes)}</p>` : ''}
      <div class="est-footer">
        <span class="est-price">$${Number(q.price).toFixed(2)}</span>
        <button class="btn-delete" data-id="${q.id}">Delete</button>
      </div>
    </div>
  `;
}

async function deleteQuote(id) {
  try {
    const res = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete');
    await loadQuotes();
  } catch (err) {
    alert('Could not delete: ' + err.message);
  }
}

/* ── Load Customers ─────────────────────────────────────── */
async function loadCustomers() {
  const list = document.getElementById('customers-list');
  try {
    const res    = await fetch('/api/quotes');
    const quotes = await res.json();

    if (quotes.length === 0) {
      list.innerHTML =
        '<div class="ios-group"><p class="empty-state">No customers yet.</p></div>';
      return;
    }

    // Group by customer name
    const map = new Map();
    for (const q of quotes) {
      const key = q.customer_name || '(No Name)';
      if (!map.has(key)) map.set(key, { count: 0, total: 0, latest: q.created_at });
      const entry = map.get(key);
      entry.count++;
      entry.total += Number(q.price);
      if (q.created_at > entry.latest) entry.latest = q.created_at;
    }

    const cards = [...map.entries()]
      .sort((a, b) => b[1].latest.localeCompare(a[1].latest))
      .map(([name, data]) => {
        const initial = name.trim()[0]?.toUpperCase() || '?';
        const date = new Date(data.latest).toLocaleDateString('en-US', {
          month: 'short', day: 'numeric',
        });
        return `
          <div class="cust-card">
            <div class="cust-avatar">${esc(initial)}</div>
            <div class="cust-info">
              <div class="cust-name">${esc(name)}</div>
              <div class="cust-meta">${data.count} estimate${data.count !== 1 ? 's' : ''} · ${date}</div>
            </div>
            <span class="cust-total">$${data.total.toFixed(2)}</span>
          </div>
        `;
      }).join('');

    list.innerHTML = cards;
  } catch {
    list.innerHTML =
      '<div class="ios-group"><p class="empty-state">Error loading customers.</p></div>';
  }
}

/* ── Helpers ────────────────────────────────────────────── */
function inchesToFtIn(inches) {
  return [Math.floor(inches / 12), Math.round(inches % 12)];
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ── Init ───────────────────────────────────────────────── */
(async function init() {
  try {
    const res = await fetch('/api/config');
    pricingConfig = await res.json();
  } catch (e) {
    console.error('Failed to load pricing config', e);
  }
  await loadQuotes();
})();
