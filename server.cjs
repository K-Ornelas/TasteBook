const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();
// Needed for login and owner-only editing
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// MySQL connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'TasteBook',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// From main: check the database connection when the server starts
(async () => {
  try {
    const connection = await db.getConnection();
    console.log('[+] Connected successfully to the TasteBook MySQL database');
    connection.release();
  } catch (err) {
    console.error('[-] MySQL connection failure:', err.message);
  }
})();

// From main: picture used when a recipe has no photo
const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80';
const withImage = (recipe) => ({ ...recipe, image_url: recipe.image_url || DEFAULT_IMAGE });

// Helper that turns the login token into req.user, or stops the request
const JWT_SECRET = process.env.JWT_SECRET;
const requireLogin = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please sign in first' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ error: 'Your login expired, please sign in again' });
  }
};

// True if the user wrote the recipe, or is an admin
const canEditRecipe = async (user, recipeId) => {
  if (user.is_admin) return true;
  const [rows] = await db.query('SELECT author_id FROM recipes WHERE recipe_id = ?', [recipeId]);
  return rows.length > 0 && rows[0].author_id === user.user_id;
};

// From main: home message and health check
app.get('/', (req, res) => {
  res.send('TasteBook backend running.');
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'TasteBook server operational',
    engine: 'MySQL',
    timestamp: new Date().toISOString()
  });
});

// Sign up. Creates a normal (non-admin) account and signs the person in
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  try {
    if (!username || !username.trim() || !email || !email.trim() || !password) {
      return res.status(400).json({ error: 'Username, email and password are all required' });
    }
    if (username.trim().length > 50 || email.trim().length > 100) {
      return res.status(400).json({ error: 'Username or email is too long' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim();

    // NEW: check the username and the email separately, so the message says which one is taken
    const [taken] = await db.query(
      'SELECT username, email FROM users WHERE username = ? OR email = ?',
      [cleanUsername, cleanEmail]
    );
    if (taken.some(u => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      return res.status(409).json({ error: 'That username is already taken' });
    }
    if (taken.some(u => u.email.toLowerCase() === cleanEmail.toLowerCase())) {
      return res.status(409).json({ error: 'That email is already registered' });
    }

    // The password is scrambled with bcrypt, so the real password is never stored
    const passwordHash = await bcrypt.hash(password, 10);
    // is_admin is never taken from the client, so everyone who signs up is a normal user
    const [result] = await db.query(
      'INSERT INTO users (username, email, password_hash, is_admin) VALUES (?, ?, ?, 0)',
      [cleanUsername, cleanEmail, passwordHash]
    );
    const user = { user_id: result.insertId, username: cleanUsername, is_admin: false };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '2h' });
    res.status(201).json({ token, user });
  } catch (err) {
    // Backup: if two people sign up at the exact same moment, the database still blocks the duplicate
    if (err.code === 'ER_DUP_ENTRY') {
      const emailClash = String(err.message).toLowerCase().includes('email');
      return res.status(409).json({
        error: emailClash ? 'That email is already registered' : 'That username is already taken'
      });
    }
    res.status(500).json({ error: err.message });
  }
});

// Login. Checks the password and sends back a token
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await db.query(
      'SELECT user_id, username, password_hash, is_admin FROM users WHERE username = ?',
      [username]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Wrong username or password' });
    const u = rows[0];
    // The sample users in the database have fake plain-text "hashes", so allow
    // them for testing. Real accounts should always be stored with bcrypt.
    const ok = u.password_hash.startsWith('$2')
      ? await bcrypt.compare(password, u.password_hash)
      : password === u.password_hash;
    if (!ok) return res.status(401).json({ error: 'Wrong username or password' });
    const user = { user_id: u.user_id, username: u.username, is_admin: !!u.is_admin };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '2h' });
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Recipes with real ratings & review counts (shared by the list and trending routes)
const recipeListQuery = (orderBy) => `
  SELECT r.recipe_id, r.title, r.description, r.prep_time, r.cook_time,
         r.servings, r.calories, r.difficulty, r.category, r.image_url, r.author_id,
         u.username AS author,
         ROUND(COALESCE(AVG(rev.rating), 0), 1) AS rating,
         COUNT(rev.review_id) AS reviews_count
  FROM recipes r
  JOIN users u ON r.author_id = u.user_id
  LEFT JOIN reviews rev ON r.recipe_id = rev.recipe_id
  GROUP BY r.recipe_id, u.username
  ORDER BY ${orderBy};
`;

// A.6 Retrieval 1: Get all recipes with ratings & counts
app.get('/api/recipes', async (req, res) => {
  try {
    const [rows] = await db.query(recipeListQuery('r.created_at DESC'));
    res.json(rows.map(withImage));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// From main: Trending recipes (best rated first, using real ratings)
// This must stay above /api/recipes/:id so "trending" is not read as an id
app.get('/api/recipes/trending', async (req, res) => {
  try {
    const [rows] = await db.query(recipeListQuery('rating DESC, reviews_count DESC'));
    res.json(rows.map(withImage));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A.6 Retrieval 2: Get single recipe with ingredients & steps
app.get('/api/recipes/:id', async (req, res) => {
  try {
    const [recipe] = await db.query(
      `SELECT r.*, u.username AS author
       FROM recipes r
       JOIN users u ON r.author_id = u.user_id
       WHERE r.recipe_id = ?`,
      [req.params.id]
    );

    if (recipe.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }

    const [ingredients] = await db.query(
      `SELECT i.name, ri.amount, ri.unit
       FROM recipe_ingredients ri
       JOIN ingredients i ON ri.ingredient_id = i.ingredient_id
       WHERE ri.recipe_id = ?`,
      [req.params.id]
    );

    const [steps] = await db.query(
      `SELECT step_number, instruction_text
       FROM instruction_steps
       WHERE recipe_id = ?
       ORDER BY step_number ASC`,
      [req.params.id]
    );

    // "instructions" is the same list as "steps", kept for the main-branch website
    res.json({ ...withImage(recipe[0]), ingredients, steps, instructions: steps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A.6 Update Task 1: Add a new recipe, with optional ingredients and steps (must be signed in)
app.post('/api/recipes', requireLogin, async (req, res) => {
  const { title, description, prep_time, cook_time, servings, calories, difficulty, category, image_url } = req.body;
  const ingredients = req.body.ingredients || [];
  const steps = req.body.steps || [];

  // Check everything first, before touching the database
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'A recipe needs a title' });
  }
  if (!Array.isArray(ingredients) || !Array.isArray(steps)) {
    return res.status(400).json({ error: 'Ingredients and steps must be lists' });
  }
  const seenNames = new Set();
  for (const ing of ingredients) {
    const name = ing && typeof ing.name === 'string' ? ing.name.trim() : '';
    const unit = ing && typeof ing.unit === 'string' ? ing.unit.trim() : '';
    const amount = Number(ing && ing.amount);
    if (!name || !unit || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Each ingredient needs a name, a unit, and an amount above 0' });
    }
    if (seenNames.has(name.toLowerCase())) {
      return res.status(400).json({ error: `The ingredient "${name}" is listed twice` });
    }
    seenNames.add(name.toLowerCase());
  }
  for (const step of steps) {
    if (typeof step !== 'string' || !step.trim()) {
      return res.status(400).json({ error: 'Each step must be some text' });
    }
  }

  // All-or-nothing: if anything fails, the whole new recipe is cancelled
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // The author is the signed-in user, never something the client sends
    const [result] = await conn.query(
      `INSERT INTO recipes
         (title, description, prep_time, cook_time, servings, calories, difficulty, category, image_url, author_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description || null,
        prep_time ?? null,
        cook_time ?? null,
        servings ?? null,
        calories ?? null,
        difficulty || null,
        category || null,
        image_url || null,
        req.user.user_id
      ]
    );
    const recipeId = result.insertId;

    for (const ing of ingredients) {
      // Reuse the ingredient if its name already exists, otherwise add it
      const [ingResult] = await conn.query(
        `INSERT INTO ingredients (name) VALUES (?)
         ON DUPLICATE KEY UPDATE ingredient_id = LAST_INSERT_ID(ingredient_id)`,
        [ing.name.trim()]
      );
      await conn.query(
        'INSERT INTO recipe_ingredients (recipe_id, ingredient_id, amount, unit) VALUES (?, ?, ?, ?)',
        [recipeId, ingResult.insertId, Number(ing.amount), ing.unit.trim()]
      );
    }

    // Steps are numbered 1, 2, 3... in the order they were sent
    for (let i = 0; i < steps.length; i++) {
      await conn.query(
        'INSERT INTO instruction_steps (recipe_id, step_number, instruction_text) VALUES (?, ?, ?)',
        [recipeId, i + 1, steps[i].trim()]
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Recipe added successfully', recipe_id: recipeId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// A.6 Update Task 2: Edit / Update existing recipe tuple
app.put('/api/recipes/:id', requireLogin, async (req, res) => {
  const { title, description, prep_time, cook_time, servings, calories, difficulty, category } = req.body;
  try {
    // Only the author or an admin can edit
    if (!(await canEditRecipe(req.user, req.params.id))) {
      return res.status(403).json({ error: 'You can only edit your own recipes' });
    }
    const [result] = await db.query(
      `UPDATE recipes
       SET title = ?, description = ?, prep_time = ?, cook_time = ?,
           servings = ?, calories = ?, difficulty = ?, category = ?
       WHERE recipe_id = ?`,
      [title, description, prep_time, cook_time, servings, calories, difficulty, category, req.params.id]
    );
    res.json({ message: 'Recipe updated successfully', affectedRows: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A.6 Update Task 3: Delete recipe tuple
app.delete('/api/recipes/:id', requireLogin, async (req, res) => {
  try {
    // Only the author or an admin can delete
    if (!(await canEditRecipe(req.user, req.params.id))) {
      return res.status(403).json({ error: 'You can only delete your own recipes' });
    }
    const [result] = await db.query('DELETE FROM recipes WHERE recipe_id = ?', [req.params.id]);
    res.json({ message: 'Recipe deleted successfully', affectedRows: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TasteBook server listening on http://localhost:${PORT}`);
});