const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'quotes.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT,
    configuration TEXT NOT NULL,
    width_inches REAL NOT NULL,
    height_inches REAL NOT NULL,
    thickness TEXT NOT NULL,
    area_sqft REAL NOT NULL,
    weight_lbs REAL NOT NULL,
    price REAL NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

module.exports = db;
