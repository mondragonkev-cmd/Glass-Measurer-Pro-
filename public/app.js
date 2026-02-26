/* ── State ──────────────────────────────────────────────── */
let selectedConfig = 'single-panel';
let selectedThickness = '3/8"';
let pricingConfig = null;

const CONFIG_LABELS = {
  'single-panel': 'Single Panel',
  'hinged-door': 'Hinged Door',
  'sliding-door': 'Sliding Door',
  'corner-enclosure': 'Corner Enclosure',
  'neo-angle': 'Neo-Angle',
};

/* ── DOM Refs ───────────────────────────────────────────── */
const widthFt = document.getElementById('width-ft');
const widthIn = document.getElementById('width-in');
const heightFt = document.getElementById('height-ft');
const heightIn = document.getElementById('height-in');
const customerName = document.getElementById('customer-name');
const notesField = document.getElementById('notes');
const previewArea = document.getElementById('preview-area');
const previewWeight = document.getElementById('preview-weight');
const previewPrice = document.getElementById('preview-price');
const formError = document.getElementById('form-error');
const saveBtn = document.getElementById('save-btn');
const quotesList = document.getElementById('quotes-list');
const quoteCount = document.getElementById('quote-count');

/* ── Config Selection ───────────────────────────────────── */
document.getElementById('config-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.config-btn');
  if (!btn) return;
  document.querySelectorAll('.config-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedConfig = btn.dataset.value;
  updatePreview();
});

document.getElementById('thickness-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.thickness-btn');
  if (!btn) return;
  document.querySelectorAll('.thickness-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedThickness = btn.dataset.value;
  updatePreview();
});

/* ── Live Preview ───────────────────────────────────────── */
[widthFt, widthIn, heightFt, heightIn].forEach(el => {
  el.addEventListener('input', updatePreview);
});

function getDimensions() {
  const wFt = parseFloat(widthFt.value) || 0;
  const wIn = parseFloat(widthIn.value) || 0;
  const hFt = parseFloat(heightFt.value) || 0;
  const hIn = parseFloat(heightIn.value) || 0;
  const totalWidthIn = wFt * 12 + wIn;
  const totalHeightIn = hFt * 12 + hIn;
  return { totalWidthIn, totalHeightIn };
}

function updatePreview() {
  if (!pricingConfig) return;

  const { totalWidthIn, totalHeightIn } = getDimensions();

  if (totalWidthIn <= 0 || totalHeightIn <= 0) {
    previewArea.textContent = '—';
    previewWeight.textContent = '—';
    previewPrice.textContent = '—';
    return;
  }

  const area = (totalWidthIn * totalHeightIn) / 144;
  const weight = area * pricingConfig.WEIGHT_PER_SQFT[selectedThickness];
  const price = area * pricingConfig.PRICE_PER_SQFT[selectedThickness] * pricingConfig.CONFIG_MULTIPLIER[selectedConfig];

  previewArea.textContent = area.toFixed(2) + ' sq ft';
  previewWeight.textContent = weight.toFixed(1) + ' lbs';
  previewPrice.textContent = '$' + price.toFixed(2);
}

/* ── Save Quote ─────────────────────────────────────────── */
saveBtn.addEventListener('click', async () => {
  formError.textContent = '';
  const { totalWidthIn, totalHeightIn } = getDimensions();

  if (totalWidthIn <= 0 || totalHeightIn <= 0) {
    formError.textContent = 'Please enter valid width and height measurements.';
    return;
  }

  const payload = {
    customer_name: customerName.value.trim() || null,
    configuration: selectedConfig,
    width_inches: totalWidthIn,
    height_inches: totalHeightIn,
    thickness: selectedThickness,
    notes: notesField.value.trim() || null,
  };

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    const res = await fetch('/api/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to save quote');
    }

    // Reset form
    customerName.value = '';
    widthFt.value = '';
    widthIn.value = '';
    heightFt.value = '';
    heightIn.value = '';
    notesField.value = '';
    previewArea.textContent = '—';
    previewWeight.textContent = '—';
    previewPrice.textContent = '—';

    await loadQuotes();
  } catch (err) {
    formError.textContent = err.message;
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Quote';
  }
});

/* ── Load Quotes ────────────────────────────────────────── */
async function loadQuotes() {
  try {
    const res = await fetch('/api/quotes');
    const quotes = await res.json();

    quoteCount.textContent = quotes.length;

    if (quotes.length === 0) {
      quotesList.innerHTML = '<p class="empty-state">No quotes saved yet. Create your first measurement above.</p>';
      return;
    }

    quotesList.innerHTML = quotes.map(q => renderQuoteCard(q)).join('');

    quotesList.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', () => deleteQuote(btn.dataset.id));
    });
  } catch (err) {
    quotesList.innerHTML = '<p class="empty-state">Error loading quotes.</p>';
  }
}

function renderQuoteCard(q) {
  const date = new Date(q.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });

  const [wFt, wInches] = inchesToFtIn(q.width_inches);
  const [hFt, hInches] = inchesToFtIn(q.height_inches);

  return `
    <div class="quote-card">
      <div class="quote-card-header">
        <span class="quote-customer">${q.customer_name ? escHtml(q.customer_name) : 'No Customer'}</span>
        <span class="quote-date">${date}</span>
      </div>
      <span class="quote-config-badge">${CONFIG_LABELS[q.configuration] || q.configuration}</span>
      <div class="quote-details">
        <div class="quote-detail">
          <div class="quote-detail-label">Width</div>
          <div class="quote-detail-value">${wFt}' ${wInches}"</div>
        </div>
        <div class="quote-detail">
          <div class="quote-detail-label">Height</div>
          <div class="quote-detail-value">${hFt}' ${hInches}"</div>
        </div>
        <div class="quote-detail">
          <div class="quote-detail-label">Thickness</div>
          <div class="quote-detail-value">${escHtml(q.thickness)}</div>
        </div>
        <div class="quote-detail">
          <div class="quote-detail-label">Area</div>
          <div class="quote-detail-value">${q.area_sqft} ft²</div>
        </div>
        <div class="quote-detail">
          <div class="quote-detail-label">Weight</div>
          <div class="quote-detail-value">${q.weight_lbs} lbs</div>
        </div>
      </div>
      ${q.notes ? `<p class="quote-notes">${escHtml(q.notes)}</p>` : ''}
      <div class="quote-footer">
        <span class="quote-price">$${Number(q.price).toFixed(2)}</span>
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
    alert('Could not delete quote: ' + err.message);
  }
}

/* ── Helpers ────────────────────────────────────────────── */
function inchesToFtIn(inches) {
  const ft = Math.floor(inches / 12);
  const inch = Math.round(inches % 12);
  return [ft, inch];
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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
