import React, { useState, useEffect, useMemo } from 'react';
import { 
  Search, Star, Clock, ChefHat, 
  Sparkles, X, ArrowRight, Bookmark, Edit2, Trash2, LogIn, LogOut, User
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

  // Authentication State
  const [currentUser, setCurrentUser] = useState(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Pantry Matcher state
  const [pantryIngredients, setPantryIngredients] = useState([
    'Bananas', 'Greek Yogurt', 'Flour', 'Butter', 'Eggs', 'Avocado', 'Shrimp'
  ]);
  const [newIngredientInput, setNewIngredientInput] = useState('');

  // Fetch all recipes from MySQL backend
  const fetchAllRecipes = () => {
    setLoading(true);
    fetch('http://localhost:5000/api/recipes')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const mapped = data.map(r => ({
            id: r.recipe_id || r.id,
            title: r.title || r.recipe_name || 'Untitled Recipe',
            subtitle: r.description || '',
            category: r.category || 'Main Course',
            difficulty: r.difficulty || 'Medium',
            prepTime: `${r.prep_time || 15} mins`,
            cookTime: `${r.cook_time || 30} mins`,
            servings: r.servings || 4,
            calories: r.calories || 320,
            rating: parseFloat(r.average_rating || r.rating) || 5.0,
            reviewsCount: r.rating_count || r.reviews_count || 0,
            author: r.author || 'Chef',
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
        ingredients: detailed.ingredients && detailed.ingredients.length > 0
          ? detailed.ingredients.map(i => `${i.quantity || i.amount || ''} ${i.unit || ''} ${i.name || ''}`.trim())
          : ['No ingredient details available.'],
        steps: detailed.instructions && detailed.instructions.length > 0
          ? detailed.instructions.map(s => s.instruction_text || s)
          : (detailed.steps && detailed.steps.length > 0
              ? detailed.steps.map(s => s.instruction_text || s)
              : ['No instruction steps available.'])
      });
    } catch (err) {
      console.error("Error fetching recipe details:", err);
      setSelectedRecipe(recipe);
    }
  };

  const toggleSaveRecipe = (id, e) => {
    if (e) e.stopPropagation();
    setSavedRecipeIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
    showToast(savedRecipeIds.includes(id) ? "Removed from Recipe Box" : "Saved to Recipe Box");
  };

  // Authentication Handlers
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      const res = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword
        })
      });

      const data = await res.json();

      if (data.success) {
        setCurrentUser(data.user);
        setShowLoginModal(false);
        setLoginUsername('');
        setLoginPassword('');
        showToast(`Welcome back, ${data.user.username}!`);
      } else {
        setLoginError(data.message || 'Invalid username or password');
      }
    } catch (err) {
      console.error('Login error:', err);
      setLoginError('Cannot reach backend server. Make sure port 5000 is active.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    showToast('Signed out successfully.');
  };

  // Update existing recipe in database
  const handleSaveEdit = async (updated) => {
    try {
      await fetch(`http://localhost:5000/api/recipes/${updated.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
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
      await fetch(`http://localhost:5000/api/recipes/${id}`, { method: 'DELETE' });
      setRecipes(prev => prev.filter(r => r.id !== id));
      if (selectedRecipe && selectedRecipe.id === id) setSelectedRecipe(null);
      if (editingRecipe && editingRecipe.id === id) setEditingRecipe(null);
      showToast("Recipe tuple removed from relation.");
    } catch (err) {
      console.error("Delete failed:", err);
      showToast("Failed to delete recipe.");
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
      {/* Toast Notification */}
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
            {/* Recipe Box Button */}
            <button 
              onClick={() => showToast(`Recipe Box: ${savedRecipeIds.length} saved dishes`)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-blue-200 text-blue-900 bg-blue-50/50 hover:bg-blue-100/60 font-semibold text-xs sm:text-sm transition"
            >
              <Bookmark className="w-4 h-4 text-[#18529D]" />
              <span>Recipe Box ({savedRecipeIds.length})</span>
            </button>

            {/* Authentication Header Section */}
            {currentUser ? (
              <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-slate-200">
                <div className="w-9 h-9 rounded-xl bg-[#18529D] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                  {currentUser.username ? currentUser.username[0].toUpperCase() : 'U'}
                </div>
                <div className="hidden md:block text-left">
                  <p className="font-bold text-slate-800 text-xs leading-none">@{currentUser.username}</p>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">Signed In</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors border border-red-100"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setLoginError('');
                  setShowLoginModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#18529D] hover:bg-[#144280] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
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
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 uppercase tracking-wider">
                        {r.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={(e) => { e.stopPropagation(); setEditingRecipe(r); }}
                          className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                          title="Edit Recipe"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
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

      {/* Sign In Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-blue-100 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2 text-[#18529D] font-bold text-base">
                <ChefHat className="w-5 h-5" />
                <h3>Sign In to TasteBook</h3>
              </div>
              <button 
                onClick={() => setShowLoginModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loginError && (
              <div className="mb-4 p-2.5 rounded-lg bg-red-50 text-red-600 text-xs border border-red-100">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Username or Email
                </label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. chef_kasandra"
                  value={loginUsername}
                  onChange={e => setLoginUsername(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <input 
                  type="password" 
                  required
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 text-xs"
                />
              </div>

              <div className="pt-2">
                <button 
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-2.5 bg-[#18529D] text-white rounded-xl font-semibold text-xs hover:bg-[#144280] transition disabled:opacity-50"
                >
                  {loginLoading ? 'Authenticating...' : 'Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recipe Details Modal */}
      {selectedRecipe && !editingRecipe && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-blue-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 uppercase">
                {selectedRecipe.category} • {selectedRecipe.difficulty}
              </span>
              <div className="flex items-center gap-2">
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
    </div>
  );
}