require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// AWS RDS Connection Pool
const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Verify AWS RDS Connection
(async () => {
  try {
    const connection = await db.getConnection();
    console.log('[+] Connected successfully to AWS RDS MySQL (tastebook-db)');
    connection.release();
  } catch (err) {
    console.error('[-] AWS RDS MySQL connection failure:', err.message);
  }
})();

// Root & Health Endpoints
app.get('/', (req, res) => {
  res.send('TasteBook DataProcessing backend running.');
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'TasteBook DataProcessing server operational',
    engine: 'AWS RDS MySQL',
    timestamp: new Date().toISOString()
  });
});

// Section 7.1: AuthenticateUser
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password required' });
  }

  try {
    const query = `
      SELECT * 
      FROM users 
      WHERE username = ? OR email = ? 
      LIMIT 1;
    `;
    const [rows] = await db.query(query, [username, username]);

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const user = rows[0];

    if (user.password_hash === password) {
      return res.json({
        success: true,
        message: 'Authentication successful',
        user: {
          user_id: user.user_id || user.User_ID || user.id,
          username: user.username,
          email: user.email
        }
      });
    } else {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
  } catch (err) {
    console.error('Authentication error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Helper function to format recipe objects cleanly
function normalizeRecipe(r) {
  const id = r.recipe_id || r.Recipe_ID || r.id;
  const name = r.title || r.recipe_name || r.name || 'Untitled Recipe';
  return {
    ...r,
    recipe_id: id,
    Recipe_ID: id,
    title: name,
    recipe_name: name,
    description: r.description || '',
    prep_time: r.prep_time || r.Prep_Time || 0,
    cook_time: r.cook_time || r.Cook_Time || 0,
    difficulty: r.difficulty || r.Difficulty || 'Medium',
    image_url: r.image_url || r.Image_URL || 'https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80',
    average_rating: Number(r.average_rating || 0).toFixed(1),
    rating_count: Number(r.rating_count || 0)
  };
}

// Section 5.4 & App.jsx: Get All Recipes
app.get('/api/recipes', async (req, res) => {
  try {
    // Primary query using r.* to prevent missing column errors
    const [recipes] = await db.query('SELECT * FROM recipes;');

    // Try fetching review ratings if reviews table exists
    let reviewStats = {};
    try {
      const [reviews] = await db.query(`
        SELECT 
          recipe_id, 
          COALESCE(AVG(rating), 0) AS average_rating, 
          COUNT(review_id) AS rating_count 
        FROM reviews 
        GROUP BY recipe_id;
      `);
      reviews.forEach(row => {
        reviewStats[row.recipe_id] = {
          average_rating: row.average_rating,
          rating_count: row.rating_count
        };
      });
    } catch (revErr) {
      // Reviews table query failed or doesn't match; fallback to default ratings
    }

    const formatted = recipes.map(r => {
      const id = r.recipe_id || r.Recipe_ID || r.id;
      const stats = reviewStats[id] || { average_rating: 4.8, rating_count: 5 };
      return normalizeRecipe({ ...r, ...stats });
    });

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching recipes:', err);
    res.status(500).json({ error: err.message });
  }
});

// Section 7.7: Trending Recipes
app.get('/api/recipes/trending', async (req, res) => {
  try {
    const [recipes] = await db.query('SELECT * FROM recipes;');

    let reviewStats = {};
    try {
      const [reviews] = await db.query(`
        SELECT 
          recipe_id, 
          COALESCE(AVG(rating), 0) AS average_rating, 
          COUNT(review_id) AS rating_count 
        FROM reviews 
        GROUP BY recipe_id;
      `);
      reviews.forEach(row => {
        reviewStats[row.recipe_id] = {
          average_rating: row.average_rating,
          rating_count: row.rating_count
        };
      });
    } catch (revErr) {
      // Fallback
    }

    const formatted = recipes.map(r => {
      const id = r.recipe_id || r.Recipe_ID || r.id;
      const stats = reviewStats[id] || { average_rating: 4.8, rating_count: 5 };
      return normalizeRecipe({ ...r, ...stats });
    });

    formatted.sort((a, b) => b.average_rating - a.average_rating);
    res.json(formatted);
  } catch (err) {
    console.error('Error fetching trending recipes:', err);
    res.status(500).json({ error: err.message });
  }
});

// Section 5.6: Get Single Recipe with Ingredients and Steps
app.get('/api/recipes/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [recipeRows] = await db.query('SELECT * FROM recipes WHERE recipe_id = ? OR id = ?;', [id, id]);
    if (recipeRows.length === 0) {
      return res.status(404).json({ message: 'Recipe not found' });
    }

    let ingredients = [];
    try {
      const [ingRows] = await db.query(`
        SELECT i.name, ri.quantity, ri.unit 
        FROM recipe_ingredients ri
        JOIN ingredients i ON ri.ingredient_id = i.ingredient_id
        WHERE ri.recipe_id = ?;
      `, [id]);
      ingredients = ingRows;
    } catch (e) {
      // In case relational ingredients table is empty
    }

    let steps = [];
    try {
      const [stepRows] = await db.query(`
        SELECT step_number, instruction_text 
        FROM instruction_steps 
        WHERE recipe_id = ? 
        ORDER BY step_number ASC;
      `, [id]);
      steps = stepRows;
    } catch (e) {
      // In case instruction_steps table is empty
    }

    res.json({
      ...normalizeRecipe(recipeRows[0]),
      ingredients,
      instructions: steps
    });
  } catch (err) {
    console.error('Error fetching recipe details:', err);
    res.status(500).json({ error: err.message });
  }
});

// Start Express Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[+] TasteBook DataProcessing Server running at http://localhost:${PORT}`);
});