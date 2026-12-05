import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Star, Clock, ChefHat,
  Sparkles, X, ArrowRight, Bookmark, Edit2, Trash2, Plus
} from 'lucide-react';

export default function App() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [savedRecipeIds, setSavedRecipeIds] = useState([1]);
  const [toastMessage, setToastMessage] = useState('');

  // NEW: login state (the token is sent with edit and delete requests)
  const [currentUser, setCurrentUser] = useState(() => JSON.parse(localStorage.getItem('tb_user') || 'null'));
  const [token, setToken] = useState(() => localStorage.getItem('tb_token') || '');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });

  // NEW: sign-up state
  const [showSignup, setShowSignup] = useState(false);
  const [signupForm, setSignupForm] = useState({ username: '', email: '', password: '' });

  // Pantry Matcher state
  const [pantryIngredients, setPantryIngredients] = useState([
    'Bananas', 'Greek Yogurt', 'Flour', 'Butter', 'Eggs', 'Avocado', 'Shrimp'
  ]);
  const [newIngredientInput, setNewIngredientInput] = useState('');

  const recipeImages = {
  "Rustic Honey Banana Bread":"/recipe_photos/Banana-bread-recipe-rustic-honey-5-of-7.webp",
  "Beef Noodle Stir Fry": "/recipe_photos/beef_noodle_stir_fry.jpg",
  "Crispy Chili-Oil Avocado Toast": "/recipe_photos/crispy_chili_oil_avocado_toast.jpg",
  "Mexican-Style Shrimp Cocktail": "/recipe_photos/Mexican_shrimp_cocktail.jpg",
  "Classic Vanilla Bean Cheesecake": "/recipe_photos/vanilla_bean_cheesecake.jpg",
  "Shrimp Pasta":"/recipe_photos/Shrimp_pasta.jpg"
};

  // Fetch all recipes from MySQL backend
  const fetchAllRecipes = () => {
    fetch('http://localhost:5000/api/recipes')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const mapped = data.map(r => ({
            id: r.recipe_id,
            title: r.title,
            subtitle: r.description,
            category: r.category,
            difficulty: r.difficulty,
            prepTime: `${r.prep_time} mins`,
            cookTime: `${r.cook_time} mins`,
            servings: r.servings,
            calories: r.calories || 320,
            rating: parseFloat(r.rating) || 5.0,
            reviewsCount: r.reviews_count || 0,
            author: r.author || 'Chef',
            authorId: r.author_id,
            image: r.image_url,
            ingredients: [],
            steps: []
          }));
          setRecipes(mapped);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching recipes:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchAllRecipes();
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Detailed Fetch: ingredients & steps
  const handleOpenRecipe = async (recipe) => {
    try {
      const res = await fetch(`http://localhost:5000/api/recipes/${recipe.id}`);
      const detailed = await res.json();
      setSelectedRecipe({
        ...recipe,
        ingredients: detailed.ingredients
          ? detailed.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`)
          : ['No ingredient details available.'],
        steps: detailed.steps
          ? detailed.steps.map(s => s.instruction_text)
          : ['No instruction steps available.']
      });
    } catch (err) {
      console.error("Error fetching recipe details:", err);
      setSelectedRecipe(recipe);
    }
  };

  // NEW: sign in / sign out
  const handleLogin = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Login failed');
      setCurrentUser(data.user);
      setToken(data.token);
      localStorage.setItem('tb_user', JSON.stringify(data.user));
      localStorage.setItem('tb_token', data.token);
      setLoginForm({ username: '', password: '' });
      showToast(`Signed in as ${data.user.username}`);
    } catch (err) {
      showToast('Could not reach the server');
    }
  };

  // NEW: sign up (creates the account, then signs the person in)
  const handleRegister = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signupForm)
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Sign up failed');
      setCurrentUser(data.user);
      setToken(data.token);
      localStorage.setItem('tb_user', JSON.stringify(data.user));
      localStorage.setItem('tb_token', data.token);
      setSignupForm({ username: '', email: '', password: '' });
      setShowSignup(false);
      showToast(`Welcome to TasteBook, ${data.user.username}!`);
    } catch (err) {
      showToast('Could not reach the server');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setToken('');
    localStorage.removeItem('tb_user');
    localStorage.removeItem('tb_token');
    showToast('Signed out');
  };

  // NEW: only the author or an admin sees Edit and Delete
  const canEdit = (r) => currentUser && (currentUser.is_admin || currentUser.user_id === r.authorId);

  const toggleSaveRecipe = (id, e) => {
    if (e) e.stopPropagation();
    setSavedRecipeIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
    showToast(savedRecipeIds.includes(id) ? "Removed from Recipe Box" : "Saved to Recipe Box");
  };

  // Update existing recipe in database
  const handleSaveEdit = async (updated) => {
    try {
      const putRes = await fetch(`http://localhost:5000/api/recipes/${updated.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          title: updated.title,
          description: updated.subtitle,
          prep_time: parseInt(updated.prepTime) || 15,
          cook_time: parseInt(updated.cookTime) || 30,
          servings: parseInt(updated.servings) || 4,
          calories: parseInt(updated.calories) || 350,
          difficulty: updated.difficulty,
          category: updated.category
        })
      });

      // NEW: stop if the server said no (not signed in, or not the author)
      if (!putRes.ok) {
        const err = await putRes.json();
        showToast(err.error || 'Failed to update recipe.');
        return;
      }
      setRecipes(prev => prev.map(r => r.id === updated.id ? { ...r, ...updated } : r));
      if (selectedRecipe && selectedRecipe.id === updated.id) {
        setSelectedRecipe(prev => ({ ...prev, ...updated }));
      }
      setEditingRecipe(null);
      showToast("Recipe updated successfully in MySQL!");
    } catch (e) {
      console.error("Update failed:", e);
      showToast("Failed to update recipe.");
    }
  };

  // Delete recipe from database
  const handleDeleteRecipe = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this recipe tuple?")) return;

    try {
      const delRes = await fetch(`http://localhost:5000/api/recipes/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      // NEW: stop if the server said no
      if (!delRes.ok) {
        const err = await delRes.json();
        showToast(err.error || 'Failed to delete recipe.');
        return;
      }
      setRecipes(prev => prev.filter(r => r.id !== id));
      if (selectedRecipe && selectedRecipe.id === id) setSelectedRecipe(null);
      if (editingRecipe && editingRecipe.id === id) setEditingRecipe(null);
      showToast("Recipe tuple removed from relation.");
    } catch (err) {
      console.error("Delete failed:", err);
      showToast("Failed to delete recipe.");
    }
  };

  // NEW: add a new recipe
  const emptyNewRecipe = {
    title: '', description: '', prep_time: '', cook_time: '', servings: '', calories: '',
    difficulty: 'Easy', category: 'Main Course', image_url: '',
    ingredients: [{ name: '', amount: '', unit: '' }],
    steps: ['']
  };
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [newRecipe, setNewRecipe] = useState(emptyNewRecipe);

  // Small helpers that change one ingredient row or one step in the form
  const updateIngredient = (idx, field, value) =>
    setNewRecipe(prev => ({
      ...prev,
      ingredients: prev.ingredients.map((ing, i) => i === idx ? { ...ing, [field]: value } : ing)
    }));
  const addIngredientRow = () =>
    setNewRecipe(prev => ({ ...prev, ingredients: [...prev.ingredients, { name: '', amount: '', unit: '' }] }));
  const removeIngredientRow = (idx) =>
    setNewRecipe(prev => ({ ...prev, ingredients: prev.ingredients.filter((_, i) => i !== idx) }));
  const updateStep = (idx, value) =>
    setNewRecipe(prev => ({ ...prev, steps: prev.steps.map((s, i) => i === idx ? value : s) }));
  const addStepRow = () =>
    setNewRecipe(prev => ({ ...prev, steps: [...prev.steps, ''] }));
  const removeStepRow = (idx) =>
    setNewRecipe(prev => ({ ...prev, steps: prev.steps.filter((_, i) => i !== idx) }));

  const handleAddRecipe = async () => {
    if (!newRecipe.title.trim()) {
      showToast('A recipe needs a title.');
      return;
    }
    const num = (v) => (v === '' ? null : Number(v));
    // Skip ingredient rows and steps the person left empty
    const ingredients = newRecipe.ingredients
      .filter(i => i.name.trim() || i.unit.trim() || i.amount !== '')
      .map(i => ({ name: i.name.trim(), amount: Number(i.amount), unit: i.unit.trim() }));
    const steps = newRecipe.steps.map(s => s.trim()).filter(Boolean);

    try {
      const res = await fetch('http://localhost:5000/api/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          title: newRecipe.title,
          description: newRecipe.description,
          prep_time: num(newRecipe.prep_time),
          cook_time: num(newRecipe.cook_time),
          servings: num(newRecipe.servings),
          calories: num(newRecipe.calories),
          difficulty: newRecipe.difficulty,
          category: newRecipe.category,
          image_url: newRecipe.image_url,
          ingredients,
          steps
        })
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || 'Failed to add recipe.');
        return;
      }
      setShowAddRecipe(false);
      setNewRecipe(emptyNewRecipe);
      fetchAllRecipes();
      showToast('Recipe added successfully!');
    } catch (e) {
      console.error('Add failed:', e);
      showToast('Failed to add recipe.');
    }
  };

  const filteredRecipes = useMemo(() => {
    return recipes.filter(r => {
      const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            r.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || r.category === selectedCategory;
      const matchesDifficulty = selectedDifficulty === 'All' || r.difficulty === selectedDifficulty;
      return matchesSearch && matchesCategory && matchesDifficulty;
    });
  }, [recipes, searchQuery, selectedCategory, selectedDifficulty]);

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-slate-800 font-sans">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#18529D] text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-blue-400">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-blue-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-[#18529D] to-[#1D63B8] rounded-2xl flex items-center justify-center shadow-md text-white">
              <ChefHat className="w-7 h-7" />
            </div>
            <div>
              <span className="text-2xl font-black tracking-tight text-[#18529D]">TasteBook</span>
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-blue-500">Community Recipe Network</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* NEW: sign in / sign up / sign out */}
            {currentUser ? (
              <>
                {/* NEW: Add recipe button (only when signed in) */}
                <button
                  onClick={() => setShowAddRecipe(true)}
                  className="flex items-center gap-1 px-3 py-2 bg-[#18529D] text-white rounded-xl text-sm font-semibold hover:bg-blue-800 transition"
                >
                  <Plus className="w-4 h-4" /> Add recipe
                </button>
                <span className="text-sm font-semibold text-slate-700">Hi, {currentUser.username}</span>
                <button onClick={handleLogout} className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50">Sign out</button>
              </>
            ) : (
              <>
                <input type="text" placeholder="Username" value={loginForm.username}
                  onChange={e => setLoginForm({ ...loginForm, username: e.target.value })}
                  className="w-28 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500" />
                <input type="password" placeholder="Password" value={loginForm.password}
                  onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter') handleLogin(); }}
                  className="w-28 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500" />
                <button onClick={handleLogin} className="px-3 py-2 bg-[#18529D] text-white rounded-lg text-xs font-semibold hover:bg-blue-800">Sign in</button>
                <button onClick={() => setShowSignup(true)} className="px-3 py-2 border border-blue-200 text-blue-800 bg-blue-50/50 rounded-lg text-xs font-semibold hover:bg-blue-100/60">Sign up</button>
              </>
            )}
            <button
              onClick={() => showToast(`Recipe Box: ${savedRecipeIds.length} saved dishes`)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-blue-200 text-blue-900 bg-blue-50/50 hover:bg-blue-100/60 font-semibold text-sm transition"
            >
              <Bookmark className="w-4 h-4 text-[#18529D]" />
              <span>Recipe Box ({savedRecipeIds.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <div className="bg-gradient-to-b from-[#18529D] to-[#1D63B8] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
            Cook with What You Have. Share What You Love.
          </h1>
          <p className="text-blue-100 text-sm sm:text-base max-w-2xl mx-auto mb-8">
            Explore verified culinary creations, match fridge staples with relational intelligence, and track your cook progress.
          </p>

          <div className="relative max-w-2xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400" />
            <input
              type="text"
              placeholder="Search recipes, categories, or keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-800 placeholder-slate-400 text-sm shadow-lg focus:outline-none focus:ring-4 focus:ring-blue-300 transition"
            />
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Pantry Matcher */}
        <aside className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-blue-100 shadow-sm">
            <div className="flex items-center gap-2 text-[#18529D] font-bold text-base mb-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h3>Pantry Matcher</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Select items in your kitchen to plan meals:
            </p>

            <div className="flex flex-wrap gap-1.5 mb-4">
              {pantryIngredients.map((ing, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold border border-blue-200">
                  {ing}
                  <button
                    onClick={() => setPantryIngredients(pantryIngredients.filter((_, idx) => idx !== i))}
                    className="hover:text-red-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add ingredient..."
                value={newIngredientInput}
                onChange={e => setNewIngredientInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && newIngredientInput.trim()) {
                    setPantryIngredients([...pantryIngredients, newIngredientInput.trim()]);
                    setNewIngredientInput('');
                  }
                }}
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <button
                onClick={() => {
                  if (newIngredientInput.trim()) {
                    setPantryIngredients([...pantryIngredients, newIngredientInput.trim()]);
                    setNewIngredientInput('');
                  }
                }}
                className="px-3 py-2 bg-[#18529D] text-white rounded-lg text-xs font-semibold hover:bg-blue-800 transition"
              >
                Add
              </button>
            </div>
          </div>
        </aside>

        {/* Recipe Cards Feed */}
        <section className="lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              {['All', 'Baking', 'Breakfast', 'Main Course', 'Snack', 'Dessert'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    selectedCategory === cat
                      ? 'bg-[#18529D] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredRecipes.length} recipes
            </span>
          </div>

          {loading ? (
            <div className="text-center py-12 text-slate-500 text-sm">Loading database records...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredRecipes.map((r) => (
                <div
                  key={r.id}
                  onClick={() => handleOpenRecipe(r)}
                  className="bg-white rounded-2xl border border-blue-100 p-5 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    {/* NEW: recipe image (comes from the image_url column) */}
                    {r.image && (
                      <img src={r.image} alt={r.title} className="w-full h-40 object-cover rounded-xl mb-3" />
                    )}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 uppercase tracking-wider">
                        {r.category}
                      </span>
                      <div className="flex items-center gap-2">
                        {canEdit(r) && (
                        <button
                          onClick={(e) => { e.stopPropagation(); setEditingRecipe(r); }}
                          className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                          title="Edit Recipe"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        )}
                        <button
                          onClick={(e) => toggleSaveRecipe(r.id, e)}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#18529D] hover:bg-blue-50 transition"
                        >
                          <Bookmark className={`w-4 h-4 ${savedRecipeIds.includes(r.id) ? 'fill-[#18529D] text-[#18529D]' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 mb-1 leading-snug">{r.title}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-4">{r.subtitle}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {r.rating} ({r.reviewsCount})
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {r.cookTime}
                      </span>
                    </div>
                    <span className="font-medium text-blue-600 hover:underline inline-flex items-center gap-1">
                      View <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Recipe Details Modal */}
      {selectedRecipe && !editingRecipe && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-blue-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 uppercase">
                {selectedRecipe.category} • {selectedRecipe.difficulty}
              </span>
              <div className="flex items-center gap-2">
                {canEdit(selectedRecipe) && (
                  <>
                <button
                  onClick={() => setEditingRecipe(selectedRecipe)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 text-xs font-semibold"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={(e) => handleDeleteRecipe(selectedRecipe.id, e)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
                  </>
                )}
                <button
                  onClick={() => setSelectedRecipe(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <h2 className="text-2xl font-black text-slate-900 mb-2">{selectedRecipe.title}</h2>
            <p className="text-sm text-slate-600 mb-6">{selectedRecipe.subtitle}</p>

            <div className="grid grid-cols-3 gap-3 mb-6 bg-[#F5F8FC] p-3 rounded-xl text-center">
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Prep</span>
                <span className="text-sm font-bold text-slate-800">{selectedRecipe.prepTime}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Cook</span>
                <span className="text-sm font-bold text-slate-800">{selectedRecipe.cookTime}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Servings</span>
                <span className="text-sm font-bold text-slate-800">{selectedRecipe.servings} ppl</span>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="font-bold text-slate-900 text-sm mb-2">Ingredients:</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                {selectedRecipe.ingredients.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mb-6">
              <h3 className="font-bold text-slate-900 text-sm mb-2">Instructions:</h3>
              <ol className="space-y-2 text-xs text-slate-700">
                {selectedRecipe.steps.map((st, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="font-bold text-blue-600">{idx + 1}.</span>
                    <span>{st}</span>
                  </li>
                ))}
              </ol>
            </div>

            <button
              onClick={() => setSelectedRecipe(null)}
              className="w-full py-2.5 bg-[#18529D] text-white rounded-xl font-semibold text-sm hover:bg-blue-800 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Edit Recipe Modal */}
      {editingRecipe && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-blue-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base">Edit Recipe (SQL UPDATE)</h3>
              <button onClick={() => setEditingRecipe(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  value={editingRecipe.title}
                  onChange={e => setEditingRecipe({ ...editingRecipe, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={editingRecipe.subtitle}
                  onChange={e => setEditingRecipe({ ...editingRecipe, subtitle: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cook Time</label>
                  <input
                    type="text"
                    value={editingRecipe.cookTime}
                    onChange={e => setEditingRecipe({ ...editingRecipe, cookTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Servings</label>
                  <input
                    type="number"
                    value={editingRecipe.servings}
                    onChange={e => setEditingRecipe({ ...editingRecipe, servings: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setEditingRecipe(null)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSaveEdit(editingRecipe)}
                className="px-4 py-2 bg-[#18529D] text-white rounded-lg text-xs font-semibold hover:bg-[#144280] transition"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEW: Add Recipe Modal */}
      {showAddRecipe && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-blue-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base">Add a recipe</h3>
              <button onClick={() => setShowAddRecipe(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  value={newRecipe.title}
                  onChange={e => setNewRecipe({ ...newRecipe, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={newRecipe.description}
                  onChange={e => setNewRecipe({ ...newRecipe, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prep (mins)</label>
                  <input
                    type="number" min="0"
                    value={newRecipe.prep_time}
                    onChange={e => setNewRecipe({ ...newRecipe, prep_time: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cook (mins)</label>
                  <input
                    type="number" min="0"
                    value={newRecipe.cook_time}
                    onChange={e => setNewRecipe({ ...newRecipe, cook_time: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Servings</label>
                  <input
                    type="number" min="1"
                    value={newRecipe.servings}
                    onChange={e => setNewRecipe({ ...newRecipe, servings: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Calories</label>
                  <input
                    type="number" min="0"
                    value={newRecipe.calories}
                    onChange={e => setNewRecipe({ ...newRecipe, calories: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={newRecipe.difficulty}
                    onChange={e => setNewRecipe({ ...newRecipe, difficulty: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg bg-white focus:outline-none focus:border-blue-500"
                  >
                    <option>Easy</option>
                    <option>Medium</option>
                    <option>Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={newRecipe.category}
                    onChange={e => setNewRecipe({ ...newRecipe, category: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg bg-white focus:outline-none focus:border-blue-500"
                  >
                    <option>Baking</option>
                    <option>Breakfast</option>
                    <option>Main Course</option>
                    <option>Snack</option>
                    <option>Dessert</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Image link (optional)</label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={newRecipe.image_url}
                  onChange={e => setNewRecipe({ ...newRecipe, image_url: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ingredients</label>
                <div className="space-y-2">
                  {newRecipe.ingredients.map((ing, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="number" min="0" step="any"
                        placeholder="Amount"
                        value={ing.amount}
                        onChange={e => updateIngredient(idx, 'amount', e.target.value)}
                        className="w-20 px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="text"
                        placeholder="Unit (cup, g...)"
                        value={ing.unit}
                        onChange={e => updateIngredient(idx, 'unit', e.target.value)}
                        className="w-28 px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="text"
                        placeholder="Ingredient"
                        value={ing.name}
                        onChange={e => updateIngredient(idx, 'name', e.target.value)}
                        className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={() => removeIngredientRow(idx)}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
                        title="Remove ingredient"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={addIngredientRow}
                  className="mt-2 flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add ingredient
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Steps</label>
                <div className="space-y-2">
                  {newRecipe.steps.map((st, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="pt-2 font-bold text-blue-600">{idx + 1}.</span>
                      <textarea
                        rows="2"
                        value={st}
                        onChange={e => updateStep(idx, e.target.value)}
                        className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={() => removeStepRow(idx)}
                        className="mt-1 p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
                        title="Remove step"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={addStepRow}
                  className="mt-2 flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add step
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setShowAddRecipe(false)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddRecipe}
                className="px-4 py-2 bg-[#18529D] text-white rounded-lg text-xs font-semibold hover:bg-[#144280] transition"
              >
                Add recipe
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEW: Sign Up Modal */}
      {showSignup && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-blue-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base">Create your account</h3>
              <button onClick={() => setShowSignup(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  value={signupForm.username}
                  onChange={e => setSignupForm({ ...signupForm, username: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={signupForm.email}
                  onChange={e => setSignupForm({ ...signupForm, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password (at least 8 characters)</label>
                <input
                  type="password"
                  value={signupForm.password}
                  onChange={e => setSignupForm({ ...signupForm, password: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter') handleRegister(); }}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setShowSignup(false)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleRegister}
                className="px-4 py-2 bg-[#18529D] text-white rounded-lg text-xs font-semibold hover:bg-[#144280] transition"
              >
                Create account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}