const express = require('express');
const path = require('path');
const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Pricing config (per sq ft)
const PRICE_PER_SQFT = {
  '1/4"': 28,
  '3/8"': 42,
  '1/2"': 65,
};

// Weight per sq ft (lbs)
const WEIGHT_PER_SQFT = {
  '1/4"': 3.27,
  '3/8"': 4.91,
  '1/2"': 6.54,
};

// Configuration multipliers
const CONFIG_MULTIPLIER = {
  'single-panel': 1.0,
  'hinged-door': 1.3,
  'sliding-door': 1.5,
  'corner-enclosure': 1.8,
  'neo-angle': 2.0,
};

// GET all quotes
app.get('/api/quotes', (req, res) => {
  try {
    const quotes = db.prepare('SELECT * FROM quotes ORDER BY created_at DESC').all();
    res.json(quotes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create a new quote
app.post('/api/quotes', (req, res) => {
  try {
    const { customer_name, configuration, width_inches, height_inches, thickness, notes } = req.body;

    if (!configuration || !width_inches || !height_inches || !thickness) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (!PRICE_PER_SQFT[thickness]) {
      return res.status(400).json({ error: 'Invalid thickness value' });
    }
    if (!CONFIG_MULTIPLIER[configuration]) {
      return res.status(400).json({ error: 'Invalid configuration value' });
    }
    if (width_inches <= 0 || height_inches <= 0) {
      return res.status(400).json({ error: 'Width and height must be positive' });
    }

    const area_sqft = (width_inches * height_inches) / 144;
    const weight_lbs = area_sqft * WEIGHT_PER_SQFT[thickness];
    const price = area_sqft * PRICE_PER_SQFT[thickness] * CONFIG_MULTIPLIER[configuration];

    const stmt = db.prepare(`
      INSERT INTO quotes (customer_name, configuration, width_inches, height_inches, thickness, area_sqft, weight_lbs, price, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      customer_name || null,
      configuration,
      width_inches,
      height_inches,
      thickness,
      Math.round(area_sqft * 100) / 100,
      Math.round(weight_lbs * 100) / 100,
      Math.round(price * 100) / 100,
      notes || null
    );

    const quote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(quote);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE a quote
app.delete('/api/quotes/:id', (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare('DELETE FROM quotes WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET pricing config (for frontend)
app.get('/api/config', (req, res) => {
  res.json({ PRICE_PER_SQFT, WEIGHT_PER_SQFT, CONFIG_MULTIPLIER });
});

app.listen(PORT, () => {
  console.log(`Glass Measurer Pro running on http://localhost:${PORT}`);
});
