const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// MySQL connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'TasteBook',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// A.6 Retrieval 1: Get all recipes with ratings & counts
app.get('/api/recipes', async (req, res) => {
  try {
    const query = `
      SELECT r.recipe_id, r.title, r.description, r.prep_time, r.cook_time, 
             r.servings, r.calories, r.difficulty, r.category, r.image_url,
             u.username AS author,
             ROUND(COALESCE(AVG(rev.rating), 0), 1) AS rating,
             COUNT(rev.review_id) AS reviews_count
      FROM Recipes r
      JOIN Users u ON r.author_id = u.user_id
      LEFT JOIN Reviews rev ON r.recipe_id = rev.recipe_id
      GROUP BY r.recipe_id, u.username
      ORDER BY r.created_at DESC;
    `;
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A.6 Retrieval 2: Get single recipe with ingredients & steps
app.get('/api/recipes/:id', async (req, res) => {
  try {
    const [recipe] = await db.query(
      `SELECT r.*, u.username AS author 
       FROM Recipes r 
       JOIN Users u ON r.author_id = u.user_id 
       WHERE r.recipe_id = ?`,
      [req.params.id]
    );

    if (recipe.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }

    const [ingredients] = await db.query(
      `SELECT i.name, ri.amount, ri.unit 
       FROM Recipe_Ingredients ri
       JOIN Ingredients i ON ri.ingredient_id = i.ingredient_id
       WHERE ri.recipe_id = ?`,
      [req.params.id]
    );

    const [steps] = await db.query(
      `SELECT step_number, instruction_text 
       FROM Instruction_Steps 
       WHERE recipe_id = ? 
       ORDER BY step_number ASC`,
      [req.params.id]
    );

    res.json({ ...recipe[0], ingredients, steps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// A.6 Update Task 2: Edit / Update existing recipe tuple
app.put('/api/recipes/:id', async (req, res) => {
  const { title, description, prep_time, cook_time, servings, calories, difficulty, category } = req.body;
  try {
    const [result] = await db.query(
      `UPDATE Recipes 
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
app.delete('/api/recipes/:id', async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Recipes WHERE recipe_id = ?', [req.params.id]);
    res.json({ message: 'Recipe deleted successfully', affectedRows: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TasteBook server listening on http://localhost:${PORT}`);
});