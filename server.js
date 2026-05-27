import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createDb } from './src/db.js';
import { renderIndexPage } from './src/views.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.urlencoded({ extended: false }));

const dbPath = process.env.SQLITE_PATH || path.join(__dirname, 'expense.sqlite');
const { db, expenses } = createDb(dbPath);

app.get('/', async (req, res) => {
  try {
    const all = await expenses.all();
    const total = all.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    res.status(200).send(renderIndexPage({ expenses: all, total }));
  } catch (err) {
    console.error(err);
    res.status(500).send(renderIndexPage({ expenses: [], total: 0, error: 'Server error' }));
  }
});

app.post('/expenses', async (req, res) => {
  const type = String(req.body.type || '').trim();
  const amount = Number(req.body.amount);

  if (!type) {
    return res.status(400).send(renderIndexPage({ expenses: [], total: 0, error: 'Expense type is required.' }));
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).send(renderIndexPage({ expenses: [], total: 0, error: 'Amount must be a number greater than 0.' }));
  }

  try {
    await expenses.add({ type, amount });
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    return res.status(500).send(renderIndexPage({ expenses: [], total: 0, error: 'Failed to save expense.' }));
  }
});

app.post('/expenses/:id/update', async (req, res) => {
  const id = Number(req.params.id);
  const type = String(req.body.type || '').trim();
  const amount = Number(req.body.amount);

  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).send(renderIndexPage({ expenses: [], total: 0, error: 'Invalid id.' }));
  }
  if (!type) {
    const all = await expenses.all();
    const total = all.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return res.status(400).send(renderIndexPage({ expenses: all, total, error: 'Expense type is required.' }));
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    const all = await expenses.all();
    const total = all.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return res.status(400).send(renderIndexPage({ expenses: all, total, error: 'Amount must be a number greater than 0.' }));
  }

  try {
    await expenses.update(id, { type, amount });
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    return res.status(500).send(renderIndexPage({ expenses: [], total: 0, error: 'Failed to update expense.' }));
  }
});

app.post('/expenses/:id/delete', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).redirect('/');
  }

  try {
    await expenses.remove(id);
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    return res.status(500).redirect('/');
  }
});

app.get('/api/expenses', async (req, res) => {
  try {
    const all = await expenses.all();
    const total = all.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    res.json({ expenses: all, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Expense Tracker running at http://localhost:${port}`);
});

process.on('SIGINT', () => {
  try {
    db.close();
  } catch {}
  process.exit(0);
});

