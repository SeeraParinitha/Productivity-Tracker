const express = require("express");
const mysql = require("mysql2");
const dotenv = require("dotenv");
const cors = require("cors");
const bcrypt = require("bcrypt");
const path = require("path");
//yes
// Load environment variables
const envPath = path.resolve(__dirname, '.env');
const result = dotenv.config({ path: envPath });

if (result.error) {
  console.error("❌ Error loading .env file:", result.error);
  console.log("Looking for .env at:", envPath);
} else {
  console.log("✅ .env file loaded successfully");
  console.log("DB_HOST:", process.env.DB_HOST || 'not set');
  console.log("DB_USER:", process.env.DB_USER || 'not set');
  console.log("DB_PASSWORD:", process.env.DB_PASSWORD ? '***set***' : 'not set');
  console.log("DB_NAME:", process.env.DB_NAME || 'not set');
}

const app = express();

// Enhanced CORS configuration
app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    
   const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'https://blue-water-028fcfe00.1.azurestaticapps.net'
];
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  optionsSuccessStatus: 200
}));

app.options(/.*/, cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Create MySQL connection
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'trackly',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

console.log("\n🔧 Attempting database connection with config:");
console.log("Host:", dbConfig.host);
console.log("User:", dbConfig.user);
console.log("Password:", dbConfig.password ? "***set***" : "EMPTY/NOT SET");
console.log("Database:", dbConfig.database);

// Use createPool instead of createConnection (better for Azure)
const db = mysql.createPool({
  ...dbConfig,
  ssl: {
    rejectUnauthorized: false  // IMPORTANT for Azure MySQL!
  }
});

// Test the pool connection
db.getConnection((err, connection) => {
  if (err) {
    console.error("\n❌ Database connection failed!");
    console.error("Error code:", err.code);
    console.error("Error message:", err.message);
    console.error("\n📋 Troubleshooting steps:");
    console.error("1. Check if MySQL is running");
    console.error("2. Verify your .env file exists in:", path.dirname(envPath));
    console.error("3. Ensure .env has these variables:");
    console.error("   DB_HOST=productivitytracker4677.mysql.database.azure.com");
    console.error("   DB_USER=adminuser");
    console.error("   DB_PASSWORD=your_password_here");
    console.error("   DB_NAME=trackly");
    console.error("4. Make sure there are no spaces around = in .env");
    console.error("5. Restart the server after editing .env\n");
    return;
  }
  console.log("✅ Connected to MySQL database!");
  connection.release();
});

// Handle database connection errors
db.on('error', (err) => {
  console.error('Database error:', err);
  if (err.code === 'PROTOCOL_CONNECTION_LOST') {
    console.log('Database connection lost. Please restart the server.');
  }
});

// Database query wrapper
function queryDB(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results) => {
      if (err) {
        console.error('Database query error:', err);
        reject(err);
      } else {
        resolve(results);
      }
    });
  });
}

// ================= AUTH ENDPOINTS =================

// Register a new user
app.post("/register", async (req, res) => {
  const { full_name, email, password } = req.body;

  console.log('Registration attempt:', { full_name, email, passwordLength: password?.length });

  if (!full_name || !email || !password) {
    return res.status(400).json({ error: "All fields are required" });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters long" });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address" });
  }

  try {
    const existingUser = await queryDB("SELECT * FROM users WHERE email = ?", [email]);

    if (existingUser.length > 0) {
      return res.status(400).json({ 
        error: "User already exists with this email",
        redirectToLogin: true 
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await queryDB(
      "INSERT INTO users (full_name, email, password) VALUES (?, ?, ?)",
      [full_name, email, hashedPassword]
    );

    const userId = result.insertId;

    try {
      await queryDB("INSERT INTO settings (user_id) VALUES (?)", [userId]);
    } catch (err) {
      console.error("Error creating default settings:", err);
    }

    try {
      const streakSql = `
        INSERT INTO streaks (user_id, streak_type, current_streak, longest_streak) VALUES
        (?, 'daily_goal', 0, 0),
        (?, 'login', 0, 0),
        (?, 'task_completion', 0, 0)
      `;
      await queryDB(streakSql, [userId, userId, userId]);
    } catch (err) {
      console.error("Error creating streak records:", err);
    }

    try {
      const welcomeAchievementSql = `
        INSERT INTO user_achievements (user_id, achievement_id)
        SELECT ?, id FROM achievements WHERE name = 'Welcome Aboard'
      `;
      await queryDB(welcomeAchievementSql, [userId]);
    } catch (err) {
      console.error("Error awarding welcome achievement:", err);
    }

    console.log('User registered successfully:', { userId, email });
    res.status(201).json({ 
      message: "User registered successfully",
      userId: userId 
    });

  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// User login
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  console.log('Login attempt for email:', email);

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const users = await queryDB("SELECT * FROM users WHERE email = ?", [email]);

    if (users.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    try {
      await queryDB("UPDATE users SET last_login = NOW() WHERE id = ?", [user.id]);
    } catch (err) {
      console.error("Error updating last login:", err);
    }

    console.log('Login successful for user:', user.id);
    res.json({ 
      message: "Login successful", 
      userId: user.id,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        theme_preference: user.theme_preference || 'light',
        total_points: user.total_points || 0
      }
    });

  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed. Please try again." });
  }
});

// ================= USER ENDPOINTS =================

app.get("/user/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  try {
    const results = await queryDB(
      "SELECT id, full_name, email, profile_image, theme_preference, timezone, total_points, last_login, created_at FROM users WHERE id = ?",
      [userId]
    );
    
    if (results.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    
    res.json({ user: results[0] });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

app.put("/user/:userId", async (req, res) => {
  const userId = req.params.userId;
  const updates = req.body;
  
  const allowedFields = ['full_name', 'email', 'profile_image', 'theme_preference', 'timezone'];
  const setClause = [];
  const params = [];
  
  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });
  
  if (setClause.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }
  
  params.push(userId);
  const sql = `UPDATE users SET ${setClause.join(', ')} WHERE id = ?`;
  
  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    
    res.json({ message: "User updated successfully" });
  } catch (err) {
    console.error("Error updating user:", err);
    res.status(500).json({ error: "Failed to update user" });
  }
});

// ================= SESSION ENDPOINTS =================

app.post("/session", async (req, res) => {
  const { user_id, date, timestamp, duration, session_type, task_id, focus_rating, notes } = req.body;

  if (!user_id || !date || !timestamp || !duration) {
    return res.status(400).json({ error: "Required session fields missing" });
  }

  try {
    const result = await queryDB(`
      INSERT INTO sessions (user_id, session_type, date, timestamp, duration, task_id, focus_rating, notes) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      user_id, 
      session_type || 'work', 
      date, 
      timestamp, 
      duration,
      task_id || null,
      focus_rating || null,
      notes || null
    ]);

    await checkSessionAchievements(user_id);
    await updateDailyStats(user_id, date);
    
    res.json({ message: "Session saved successfully", sessionId: result.insertId });

  } catch (err) {
    console.error("Error saving session:", err);
    res.status(500).json({ error: "Failed to save session" });
  }
});

app.get("/sessions/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { limit = 50, type, date_from, date_to } = req.query;
  
  let sql = "SELECT * FROM sessions WHERE user_id = ?";
  let params = [userId];
  
  if (type) {
    sql += " AND session_type = ?";
    params.push(type);
  }
  
  if (date_from) {
    sql += " AND date >= ?";
    params.push(date_from);
  }
  
  if (date_to) {
    sql += " AND date <= ?";
    params.push(date_to);
  }
  
  sql += " ORDER BY timestamp DESC LIMIT ?";
  params.push(parseInt(limit));
  
  try {
    const results = await queryDB(sql, params);
    res.json({ sessions: results });
  } catch (err) {
    console.error("Error fetching sessions:", err);
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
});

// ================= TASK ENDPOINTS =================

app.get("/tasks/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { completed, category, priority, quadrant } = req.query;
  
  let sql = "SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon FROM tasks t LEFT JOIN categories c ON t.category = c.name AND c.user_id = t.user_id WHERE t.user_id = ?";
  let params = [userId];
  
  if (completed !== undefined) {
    sql += " AND t.completed = ?";
    params.push(completed === 'true');
  }
  
  if (category) {
    sql += " AND t.category = ?";
    params.push(category);
  }
  
  if (priority) {
    sql += " AND t.priority = ?";
    params.push(priority);
  }
  
  if (quadrant) {
    sql += " AND t.eisenhower_quadrant = ?";
    params.push(quadrant);
  }
  
  sql += " ORDER BY FIELD(t.priority, 'urgent', 'high', 'medium', 'low'), t.created_at DESC";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ tasks: results });
  } catch (err) {
    console.error("Error fetching tasks:", err);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

app.post("/task", async (req, res) => {
  const { user_id, text, description, priority, category, estimated_sessions, due_date, is_urgent, is_important, goal_id } = req.body;

  if (!user_id || !text) {
    return res.status(400).json({ error: "User ID and task text are required" });
  }

  try {
    const result = await queryDB(`
      INSERT INTO tasks (user_id, text, description, priority, category, estimated_sessions, due_date, is_urgent, is_important, goal_id) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      user_id, 
      text, 
      description || null,
      priority || 'medium',
      category || null,
      estimated_sessions || 1,
      due_date || null,
      is_urgent || false,
      is_important || false,
      goal_id || null
    ]);
    
    const newTask = {
      id: result.insertId,
      user_id,
      text,
      description: description || null,
      completed: false,
      priority: priority || 'medium',
      category: category || null,
      estimated_sessions: estimated_sessions || 1,
      actual_sessions: 0,
      due_date: due_date || null,
      is_urgent: is_urgent || false,
      is_important: is_important || false,
      created_at: new Date().toISOString()
    };
    
    res.json({ 
      message: "Task added successfully", 
      taskId: result.insertId,
      task: newTask
    });

  } catch (err) {
    console.error("Error adding task:", err);
    res.status(500).json({ error: "Failed to add task" });
  }
});

app.put("/task/:taskId", async (req, res) => {
  const taskId = req.params.taskId;
  const updates = req.body;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No update data provided" });
  }

  const allowedFields = ['text', 'description', 'completed', 'priority', 'category', 'estimated_sessions', 'actual_sessions', 'due_date', 'is_urgent', 'is_important', 'eisenhower_quadrant'];
  const setClause = [];
  const params = [];

  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });

  if (setClause.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }

  if (updates.completed === true) {
    setClause.push('completed_at = NOW()');
  } else if (updates.completed === false) {
    setClause.push('completed_at = NULL');
  }

  params.push(taskId);
  const sql = `UPDATE tasks SET ${setClause.join(', ')} WHERE id = ?`;

  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    if (updates.completed === true && updates.user_id) {
      await checkTaskAchievements(updates.user_id);
    }
    
    res.json({ message: "Task updated successfully" });

  } catch (err) {
    console.error("Error updating task:", err);
    res.status(500).json({ error: "Failed to update task" });
  }
});

app.delete("/task/:taskId", async (req, res) => {
  const taskId = req.params.taskId;

  try {
    const result = await queryDB("DELETE FROM tasks WHERE id = ?", [taskId]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    res.json({ message: "Task deleted successfully" });

  } catch (err) {
    console.error("Error deleting task:", err);
    res.status(500).json({ error: "Failed to delete task" });
  }
});

// ================= EISENHOWER MATRIX ENDPOINTS =================

// Get tasks organized by Eisenhower quadrant
app.get("/eisenhower/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  try {
    const results = await queryDB(`
      SELECT 
        t.*,
        c.name as category_name,
        c.color as category_color,
        c.icon as category_icon
      FROM tasks t
      LEFT JOIN categories c ON t.category = c.name AND c.user_id = t.user_id
      WHERE t.user_id = ? AND t.completed = FALSE
      ORDER BY FIELD(t.priority, 'urgent', 'high', 'medium', 'low'), t.created_at DESC
    `, [userId]);
    
    // Organize tasks by quadrant
    const organized = {
      do_first: results.filter(t => t.eisenhower_quadrant === 'do_first'),
      schedule: results.filter(t => t.eisenhower_quadrant === 'schedule'),
      delegate: results.filter(t => t.eisenhower_quadrant === 'delegate'),
      eliminate: results.filter(t => t.eisenhower_quadrant === 'eliminate'),
      unassigned: results.filter(t => !t.eisenhower_quadrant)
    };
    
    res.json({ eisenhower: organized });
  } catch (err) {
    console.error("Error fetching Eisenhower matrix:", err);
    res.status(500).json({ error: "Failed to fetch Eisenhower matrix" });
  }
});

// Update task's Eisenhower quadrant
app.put("/eisenhower/task/:taskId", async (req, res) => {
  const taskId = req.params.taskId;
  const { user_id, eisenhower_quadrant, is_urgent, is_important } = req.body;

  if (!user_id || !eisenhower_quadrant) {
    return res.status(400).json({ error: "User ID and quadrant are required" });
  }

  // Validate quadrant value
  const validQuadrants = ['do_first', 'schedule', 'delegate', 'eliminate'];
  if (!validQuadrants.includes(eisenhower_quadrant)) {
    return res.status(400).json({ error: "Invalid quadrant value" });
  }

  try {
    const result = await queryDB(`
      UPDATE tasks 
      SET eisenhower_quadrant = ?, is_urgent = ?, is_important = ?
      WHERE id = ? AND user_id = ?
    `, [
      eisenhower_quadrant,
      is_urgent !== undefined ? is_urgent : null,
      is_important !== undefined ? is_important : null,
      taskId,
      user_id
    ]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Task not found or unauthorized" });
    }
    
    res.json({ 
      message: "Task quadrant updated successfully",
      quadrant: eisenhower_quadrant
    });

  } catch (err) {
    console.error("Error updating task quadrant:", err);
    res.status(500).json({ error: "Failed to update task quadrant" });
  }
});

// Bulk update multiple tasks to a quadrant
app.put("/eisenhower/bulk-update", async (req, res) => {
  const { user_id, task_ids, eisenhower_quadrant, is_urgent, is_important } = req.body;

  if (!user_id || !task_ids || !Array.isArray(task_ids) || !eisenhower_quadrant) {
    return res.status(400).json({ error: "User ID, task IDs array, and quadrant are required" });
  }

  const validQuadrants = ['do_first', 'schedule', 'delegate', 'eliminate'];
  if (!validQuadrants.includes(eisenhower_quadrant)) {
    return res.status(400).json({ error: "Invalid quadrant value" });
  }

  try {
    const placeholders = task_ids.map(() => '?').join(',');
    const result = await queryDB(`
      UPDATE tasks 
      SET eisenhower_quadrant = ?, is_urgent = ?, is_important = ?
      WHERE id IN (${placeholders}) AND user_id = ?
    `, [
      eisenhower_quadrant,
      is_urgent !== undefined ? is_urgent : null,
      is_important !== undefined ? is_important : null,
      ...task_ids,
      user_id
    ]);
    
    res.json({ 
      message: "Tasks updated successfully",
      updated_count: result.affectedRows
    });

  } catch (err) {
    console.error("Error bulk updating tasks:", err);
    res.status(500).json({ error: "Failed to bulk update tasks" });
  }
});
// ================= GOALS ENDPOINTS =================

app.get("/goals/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { status } = req.query;
  
  let sql = "SELECT * FROM goals WHERE user_id = ?";
  let params = [userId];
  
  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }
  
  sql += " ORDER BY created_at DESC";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ goals: results });
  } catch (err) {
    console.error("Error fetching goals:", err);
    res.status(500).json({ error: "Failed to fetch goals" });
  }
});

app.post("/goal", async (req, res) => {
  const { user_id, title, description, target_value, goal_type, deadline } = req.body;

  if (!user_id || !title || !target_value) {
    return res.status(400).json({ error: "User ID, title, and target value are required" });
  }

  try {
    const result = await queryDB(`
      INSERT INTO goals (user_id, title, description, target_value, goal_type, deadline) 
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      user_id, 
      title, 
      description || null,
      target_value,
      goal_type || 'tasks',
      deadline || null
    ]);
    
    res.json({ 
      message: "Goal added successfully", 
      goalId: result.insertId
    });

  } catch (err) {
    console.error("Error adding goal:", err);
    res.status(500).json({ error: "Failed to add goal" });
  }
});

app.put("/goal/:goalId", async (req, res) => {
  const goalId = req.params.goalId;
  const updates = req.body;

  const allowedFields = ['title', 'description', 'target_value', 'current_progress', 'deadline', 'status'];
  const setClause = [];
  const params = [];

  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });

  if (setClause.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }

  params.push(goalId);
  const sql = `UPDATE goals SET ${setClause.join(', ')} WHERE id = ?`;

  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Goal not found" });
    }
    
    res.json({ message: "Goal updated successfully" });

  } catch (err) {
    console.error("Error updating goal:", err);
    res.status(500).json({ error: "Failed to update goal" });
  }
});

// ================= CATEGORY ENDPOINTS =================

app.get("/categories/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  try {
    const results = await queryDB("SELECT * FROM categories WHERE user_id = ? ORDER BY name", [userId]);
    res.json({ categories: results });
  } catch (err) {
    console.error("Error fetching categories:", err);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

app.post("/category", async (req, res) => {
  const { user_id, name, color, icon } = req.body;

  if (!user_id || !name) {
    return res.status(400).json({ error: "User ID and category name are required" });
  }

  try {
    const result = await queryDB(
      "INSERT INTO categories (user_id, name, color, icon) VALUES (?, ?, ?, ?)",
      [user_id, name, color || '#007bff', icon || null]
    );
    
    res.json({ 
      message: "Category added successfully", 
      categoryId: result.insertId 
    });

  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: "Category name already exists" });
    }
    console.error("Error adding category:", err);
    res.status(500).json({ error: "Failed to add category" });
  }
});

app.delete("/category/:categoryId", async (req, res) => {
  const categoryId = req.params.categoryId;

  try {
    const result = await queryDB("DELETE FROM categories WHERE id = ?", [categoryId]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Category not found" });
    }
    
    res.json({ message: "Category deleted successfully" });

  } catch (err) {
    console.error("Error deleting category:", err);
    res.status(500).json({ error: "Failed to delete category" });
  }
});

// ================= CALENDAR EVENT ENDPOINTS =================

app.get("/events/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { from_date, to_date, priority } = req.query;
  
  let sql = "SELECT * FROM calendar_events WHERE user_id = ?";
  let params = [userId];
  
  if (from_date) {
    sql += " AND event_date >= ?";
    params.push(from_date);
  }
  
  if (to_date) {
    sql += " AND event_date <= ?";
    params.push(to_date);
  }
  
  if (priority) {
    sql += " AND priority = ?";
    params.push(priority);
  }
  
  sql += " ORDER BY event_date, start_time";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ events: results });
  } catch (err) {
    console.error("Error fetching events:", err);
    res.status(500).json({ error: "Failed to fetch events" });
  }
});

app.get("/event/:eventId", async (req, res) => {
  const eventId = req.params.eventId;
  
  try {
    const results = await queryDB("SELECT * FROM calendar_events WHERE id = ?", [eventId]);
    
    if (results.length === 0) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    res.json({ event: results[0] });
  } catch (err) {
    console.error("Error fetching event:", err);
    res.status(500).json({ error: "Failed to fetch event" });
  }
});

app.post("/event", async (req, res) => {
  const { 
    user_id, 
    title, 
    description, 
    event_date, 
    start_time, 
    end_time,
    location, 
    color, 
    priority,
    is_recurring,
    recurrence_pattern,
    recurrence_end_date,
    reminder_enabled,
    reminder_minutes_before,
    is_all_day
  } = req.body;

  console.log('Adding event:', { user_id, title, event_date });

  if (!user_id || !title || !event_date) {
    return res.status(400).json({ error: "User ID, title, and date are required" });
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(event_date)) {
    return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD" });
  }

  if (color && !/^#[0-9A-Fa-f]{6}$/.test(color)) {
    return res.status(400).json({ error: "Invalid color format. Use #RRGGBB" });
  }

  try {
    const result = await queryDB(`
      INSERT INTO calendar_events 
      (user_id, title, description, event_date, start_time, end_time, location, color, priority, 
       is_recurring, recurrence_pattern, recurrence_end_date, reminder_enabled, reminder_minutes_before, is_all_day) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      user_id,
      title,
      description || null,
      event_date,
      start_time || null,
      end_time || null,
      location || null,
      color || '#1e90ff',
      priority || 'medium',
      is_recurring || false,
      recurrence_pattern || null,
      recurrence_end_date || null,
      reminder_enabled || false,
      reminder_minutes_before || 15,
      is_all_day || false
    ]);
    
    console.log('Event added successfully:', result.insertId);
    
    res.json({ 
      message: "Event added successfully", 
      eventId: result.insertId
    });

  } catch (err) {
    console.error("Error adding event:", err);
    res.status(500).json({ error: "Failed to add event" });
  }
});

app.put("/event/:eventId", async (req, res) => {
  const eventId = req.params.eventId;
  const updates = req.body;

  console.log('Updating event:', eventId, updates);

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No update data provided" });
  }

  const allowedFields = [
    'title', 'description', 'event_date', 'start_time', 'end_time', 'location', 'color', 
    'priority', 'is_recurring', 'recurrence_pattern', 'recurrence_end_date', 
    'reminder_enabled', 'reminder_minutes_before', 'is_all_day'
  ];
  
  const setClause = [];
  const params = [];

  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });

  if (setClause.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }

  if (updates.event_date) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(updates.event_date)) {
      return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD" });
    }
  }

  if (updates.color && !/^#[0-9A-Fa-f]{6}$/.test(updates.color)) {
    return res.status(400).json({ error: "Invalid color format. Use #RRGGBB" });
  }

  params.push(eventId);
  const sql = `UPDATE calendar_events SET ${setClause.join(', ')} WHERE id = ?`;

  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    console.log('Event updated successfully:', eventId);
    res.json({ message: "Event updated successfully" });

  } catch (err) {
    console.error("Error updating event:", err);
    res.status(500).json({ error: "Failed to update event" });
  }
});

app.delete("/event/:eventId", async (req, res) => {
  const eventId = req.params.eventId;

  console.log('Deleting event:', eventId);

  try {
    const result = await queryDB("DELETE FROM calendar_events WHERE id = ?", [eventId]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    console.log('Event deleted successfully:', eventId);
    res.json({ message: "Event deleted successfully" });

  } catch (err) {
    console.error("Error deleting event:", err);
    res.status(500).json({ error: "Failed to delete event" });
  }
});

app.get("/events/:userId/upcoming", async (req, res) => {
  const userId = req.params.userId;
  const { days = 7 } = req.query;
  
  try {
    const results = await queryDB(`
      SELECT * FROM calendar_events 
      WHERE user_id = ? 
        AND event_date >= CURDATE() 
        AND event_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)
      ORDER BY event_date, start_time
    `, [userId, parseInt(days)]);
    
    res.json({ upcomingEvents: results });
  } catch (err) {
    console.error("Error fetching upcoming events:", err);
    res.status(500).json({ error: "Failed to fetch upcoming events" });
  }
});

// ================= JOURNAL ENDPOINTS (UPDATED) =================
// Replace the existing journal endpoints in your server.js with these

// GET all journal entries for a user
app.get("/journal/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { date_from, date_to, reflection_type } = req.query;
  
  let sql = "SELECT * FROM journal_entries WHERE user_id = ?";
  let params = [userId];
  
  if (date_from) {
    sql += " AND date >= ?";
    params.push(date_from);
  }
  
  if (date_to) {
    sql += " AND date <= ?";
    params.push(date_to);
  }
  
  if (reflection_type) {
    sql += " AND reflection_type = ?";
    params.push(reflection_type);
  }
  
  sql += " ORDER BY date DESC, created_at DESC";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Error fetching journals:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to fetch journals" } 
    });
  }
});

// GET a specific journal entry by ID
app.get("/journal/entry/:journalId", async (req, res) => {
  const journalId = req.params.journalId;
  
  try {
    const results = await queryDB(
      "SELECT * FROM journal_entries WHERE id = ?", 
      [journalId]
    );
    
    if (results.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: { message: "Journal entry not found" } 
      });
    }
    
    res.json({ success: true, data: results[0] });
  } catch (err) {
    console.error("Error fetching journal entry:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to fetch journal entry" } 
    });
  }
});

// POST - Create a new journal entry
app.post("/journal", async (req, res) => {
  const { 
    user_id, 
    date, 
    title, 
    content, 
    mood,              // Changed: now accepts text like 'happy', 'sad', etc.
    stress_level,      // Changed: now accepts 'low', 'medium', 'high'
    energy_level,      // Still INT (1-10) if you want to keep it
    reflection_type
  } = req.body;

  console.log('Creating journal entry:', { 
    user_id, 
    date, 
    title, 
    mood, 
    stress_level,
    contentLength: content?.length 
  });

  // Validation
  if (!user_id || !content) {
    return res.status(400).json({ 
      success: false, 
      error: { message: "User ID and content are required" } 
    });
  }

  // Use current date if not provided
  const entryDate = date || new Date().toISOString().split('T')[0];

  // Validate mood value
  const validMoods = ['happy', 'excited', 'content', 'neutral', 'sad', 'anxious', 'angry', 'tired'];
  if (mood && !validMoods.includes(mood)) {
    return res.status(400).json({
      success: false,
      error: { message: "Invalid mood value" }
    });
  }

  // Validate stress level
  const validStress = ['low', 'medium', 'high'];
  if (stress_level && !validStress.includes(stress_level)) {
    return res.status(400).json({
      success: false,
      error: { message: "Invalid stress level. Use: low, medium, or high" }
    });
  }

  try {
    const result = await queryDB(`
      INSERT INTO journal_entries 
      (user_id, date, title, content, mood, stress_level, energy_level, reflection_type, created_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      user_id,
      entryDate,
      title || 'Journal Entry',
      content,
      mood || null,
      stress_level || null,
      energy_level || null,
      reflection_type || 'daily'
    ]);
    
    console.log('✅ Journal entry created successfully:', result.insertId);
    
    res.json({ 
      success: true,
      data: { 
        id: result.insertId,
        message: "Journal entry saved successfully"
      }
    });

  } catch (err) {
    console.error("❌ Error adding journal:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to save journal entry: " + err.message } 
    });
  }
});

// PUT - Update a journal entry
app.put("/journal/:journalId", async (req, res) => {
  const journalId = req.params.journalId;
  const updates = req.body;

  console.log('Updating journal entry:', journalId, updates);

  const allowedFields = [
    'title', 
    'content', 
    'mood',          // Now VARCHAR
    'stress_level',  // Now VARCHAR
    'energy_level'   // Still INT
  ];
  
  const setClause = [];
  const params = [];

  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });

  if (setClause.length === 0) {
    return res.status(400).json({ 
      success: false, 
      error: { message: "No valid fields to update" } 
    });
  }

  // Validate mood if provided
  if (updates.mood) {
    const validMoods = ['happy', 'excited', 'content', 'neutral', 'sad', 'anxious', 'angry', 'tired'];
    if (!validMoods.includes(updates.mood)) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid mood value" }
      });
    }
  }

  // Validate stress level if provided
  if (updates.stress_level) {
    const validStress = ['low', 'medium', 'high'];
    if (!validStress.includes(updates.stress_level)) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid stress level" }
      });
    }
  }

  params.push(journalId);
  const sql = `UPDATE journal_entries SET ${setClause.join(', ')}, updated_at = NOW() WHERE id = ?`;

  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ 
        success: false, 
        error: { message: "Journal entry not found" } 
      });
    }
    
    console.log('✅ Journal entry updated successfully:', journalId);
    res.json({ 
      success: true, 
      data: { message: "Journal entry updated successfully" } 
    });

  } catch (err) {
    console.error("❌ Error updating journal:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to update journal entry" } 
    });
  }
});

// DELETE - Delete a journal entry
app.delete("/journal/:journalId", async (req, res) => {
  const journalId = req.params.journalId;

  console.log('Deleting journal entry:', journalId);

  try {
    const result = await queryDB(
      "DELETE FROM journal_entries WHERE id = ?", 
      [journalId]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ 
        success: false, 
        error: { message: "Journal entry not found" } 
      });
    }
    
    console.log('✅ Journal entry deleted successfully:', journalId);
    res.json({ 
      success: true, 
      data: { message: "Journal entry deleted successfully" } 
    });

  } catch (err) {
    console.error("❌ Error deleting journal:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to delete journal entry" } 
    });
  }
});

// GET journal entries for a specific date
app.get("/journal/:userId/date/:date", async (req, res) => {
  const { userId, date } = req.params;
  
  try {
    const results = await queryDB(
      "SELECT * FROM journal_entries WHERE user_id = ? AND date = ? ORDER BY created_at DESC",
      [userId, date]
    );
    
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Error fetching journal entries for date:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to fetch journal entries" } 
    });
  }
});

// GET journal statistics
app.get("/journal/:userId/stats", async (req, res) => {
  const userId = req.params.userId;
  const { days = 30 } = req.query;
  
  try {
    const stats = await queryDB(`
      SELECT 
        COUNT(*) as total_entries,
        COUNT(DISTINCT date) as days_journaled,
        mood,
        COUNT(*) as mood_count
      FROM journal_entries 
      WHERE user_id = ? 
        AND date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        AND mood IS NOT NULL
      GROUP BY mood
    `, [userId, parseInt(days)]);
    
    const stressStats = await queryDB(`
      SELECT 
        stress_level,
        COUNT(*) as count
      FROM journal_entries 
      WHERE user_id = ? 
        AND date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        AND stress_level IS NOT NULL
      GROUP BY stress_level
    `, [userId, parseInt(days)]);
    
    res.json({ 
      success: true, 
      data: {
        mood_distribution: stats,
        stress_distribution: stressStats
      }
    });
  } catch (err) {
    console.error("Error fetching journal stats:", err);
    res.status(500).json({ 
      success: false, 
      error: { message: "Failed to fetch journal statistics" } 
    });
  }
});
// =====================================================
// HABIT ENDPOINTS - REPLACE IN YOUR SERVER.JS
// Find the habit section and replace with these
// =====================================================

// Get all habits for a user
app.get('/habits/:userId', async (req, res) => {
    const userId = req.params.userId;
    
    console.log('📋 Fetching habits for user:', userId);
    
    try {
        const results = await queryDB(
            'SELECT * FROM habits WHERE user_id = ? AND is_active = TRUE ORDER BY created_at DESC',
            [userId]
        );
        
        console.log('✅ Habits fetched:', results.length);
        res.json({ habits: results });
    } catch (err) {
        console.error('❌ Error fetching habits:', err);
        res.status(500).json({ error: 'Failed to fetch habits' });
    }
});

// Get habit logs for a specific habit (with optional month/year filter)
app.get('/habit-logs/:habitId', async (req, res) => {
    const habitId = req.params.habitId;
    const { month, year } = req.query;
    
    console.log('📋 Fetching habit logs:', { habitId, month, year });
    
    try {
        let query = 'SELECT * FROM habit_logs WHERE habit_id = ?';
        let params = [habitId];
        
        // If month and year provided, filter by that month
        if (month && year) {
            query += ' AND MONTH(log_date) = ? AND YEAR(log_date) = ?';
            params.push(parseInt(month), parseInt(year));
        }
        
        query += ' ORDER BY log_date ASC';
        
        const results = await queryDB(query, params);
        
        console.log('✅ Habit logs fetched:', results.length);
        res.json({ logs: results });
    } catch (err) {
        console.error('❌ Error fetching habit logs:', err);
        res.status(500).json({ error: 'Failed to fetch habit logs' });
    }
});

app.post('/habit', async (req, res) => {
    console.log('🔥 HABIT ENDPOINT REACHED!');
    console.log('Request body:', req.body);
    
    const { user_id, habit_name } = req.body;
    
    // Validation
    if (!user_id || !habit_name) {
        console.log('❌ Validation failed - missing fields');
        return res.status(400).json({ error: 'User ID and habit name required' });
    }
    
    console.log('✅ Validation passed');
    console.log('Inserting into database...');
    
    try {
        // Always use 'monthly' frequency
        const sql = 'INSERT INTO habits (user_id, habit_name, frequency) VALUES (?, ?, ?)';
        const params = [user_id, habit_name, 'monthly'];
        
        console.log('SQL:', sql);
        console.log('Params:', params);
        
        const result = await queryDB(sql, params);
        
        console.log('✅ Insert successful! ID:', result.insertId);
        
        res.status(201).json({ 
            message: 'Habit added successfully', 
            habitId: result.insertId 
        });
    } catch (err) {
        console.error('💥💥💥 DATABASE ERROR:');
        console.error('Error code:', err.code);
        console.error('Error message:', err.message);
        console.error('Full error:', err);
        
        res.status(500).json({ 
            error: 'Failed to add habit',
            details: err.message 
        });
    }
});
// Log a habit completion
app.post('/habit-log', async (req, res) => {
    const { habit_id, user_id, log_date, completed } = req.body;
    
    console.log('📝 Logging habit:', { habit_id, user_id, log_date, completed });
    
    if (!habit_id || !user_id || !log_date) {
        console.error('❌ Missing required fields');
        return res.status(400).json({ error: 'Habit ID, user ID, and log date are required' });
    }
    
    try {
        // Check if log already exists
        const existing = await queryDB(
            'SELECT id FROM habit_logs WHERE habit_id = ? AND log_date = ?',
            [habit_id, log_date]
        );
        
        if (existing.length > 0) {
            console.log('⚠️ Habit already logged for this date');
            return res.status(400).json({ error: 'Habit already logged for this date' });
        }
        
        // Insert new log
        const result = await queryDB(
            'INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, ?)',
            [habit_id, user_id, log_date, completed !== false]
        );
        
        console.log('✅ Habit logged successfully:', result.insertId);
        res.status(201).json({ 
            message: 'Habit logged successfully', 
            logId: result.insertId 
        });
    } catch (err) {
        console.error('❌ Error logging habit:', err);
        console.error('Error details:', err.message);
        res.status(500).json({ error: 'Failed to log habit: ' + err.message });
    }
});

// Delete a habit log (unmark a day)
app.delete('/habit-log/:habitId/:logDate', async (req, res) => {
    const { habitId, logDate } = req.params;
    
    console.log('🗑️ Deleting habit log:', { habitId, logDate });
    
    try {
        const result = await queryDB(
            'DELETE FROM habit_logs WHERE habit_id = ? AND log_date = ?',
            [habitId, logDate]
        );
        
        if (result.affectedRows === 0) {
            console.log('⚠️ Habit log not found');
            return res.status(404).json({ error: 'Habit log not found' });
        }
        
        console.log('✅ Habit log deleted successfully');
        res.json({ message: 'Habit log deleted successfully' });
    } catch (err) {
        console.error('❌ Error deleting habit log:', err);
        res.status(500).json({ error: 'Failed to delete habit log' });
    }
});

// Delete a habit
app.delete('/habit/:habitId', async (req, res) => {
    const habitId = req.params.habitId;
    
    console.log('🗑️ Deleting habit:', habitId);
    
    try {
        // First delete all logs for this habit
        await queryDB('DELETE FROM habit_logs WHERE habit_id = ?', [habitId]);
        
        // Then delete the habit itself
        const result = await queryDB('DELETE FROM habits WHERE id = ?', [habitId]);
        
        if (result.affectedRows === 0) {
            console.log('⚠️ Habit not found');
            return res.status(404).json({ error: 'Habit not found' });
        }
        
        console.log('✅ Habit deleted successfully');
        res.json({ message: 'Habit deleted successfully' });
    } catch (err) {
        console.error('❌ Error deleting habit:', err);
        res.status(500).json({ error: 'Failed to delete habit' });
    }
});

// Update habit streak
app.put('/habit/:habitId/streak', async (req, res) => {
    const habitId = req.params.habitId;
    
    console.log('🔥 Updating habit streak:', habitId);
    
    try {
        // Calculate current streak
        const query = `
            SELECT 
                habit_id,
                COUNT(*) as streak_count
            FROM (
                SELECT 
                    habit_id,
                    log_date,
                    @prev_date as prev_date,
                    @prev_date := log_date as curr_date,
                    DATEDIFF(log_date, @prev_date) as day_diff
                FROM habit_logs
                CROSS JOIN (SELECT @prev_date := NULL) r
                WHERE habit_id = ? AND completed = TRUE
                ORDER BY log_date DESC
            ) streaks
            WHERE day_diff = 1 OR prev_date IS NULL
        `;
        
        const results = await queryDB(query, [habitId]);
        const currentStreak = results[0]?.streak_count || 0;
        
        // Update the habit with the new streak
        await queryDB(
            'UPDATE habits SET current_streak = ?, longest_streak = GREATEST(longest_streak, ?) WHERE id = ?',
            [currentStreak, currentStreak, habitId]
        );
        
        console.log('✅ Streak updated:', currentStreak);
        res.json({ message: 'Streak updated', currentStreak });
    } catch (err) {
        console.error('❌ Error updating streak:', err);
        res.status(500).json({ error: 'Failed to update streak' });
    }
});

// Get habit statistics for a user
app.get('/habits/:userId/stats', async (req, res) => {
    const userId = req.params.userId;
    const { month, year } = req.query;
    
    console.log('📊 Fetching habit stats:', { userId, month, year });
    
    try {
        let query = `
            SELECT 
                h.id,
                h.habit_name,
                h.current_streak,
                h.longest_streak,
                COUNT(hl.id) as total_completions,
                COUNT(CASE WHEN hl.completed = TRUE THEN 1 END) as successful_completions
            FROM habits h
            LEFT JOIN habit_logs hl ON h.id = hl.habit_id
            WHERE h.user_id = ? AND h.is_active = TRUE
        `;
        
        let params = [userId];
        
        if (month && year) {
            query += ' AND MONTH(hl.log_date) = ? AND YEAR(hl.log_date) = ?';
            params.push(parseInt(month), parseInt(year));
        }
        
        query += ' GROUP BY h.id, h.habit_name, h.current_streak, h.longest_streak';
        
        const results = await queryDB(query, params);
        
        console.log('✅ Habit stats fetched:', results.length);
        res.json({ stats: results });
    } catch (err) {
        console.error('❌ Error fetching habit stats:', err);
        res.status(500).json({ error: 'Failed to fetch habit statistics' });
    }
});

// =====================================================
// END OF HABIT ENDPOINTS
// =====================================================
// ================= STREAKS ENDPOINTS =================

app.get("/streaks/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { streak_type } = req.query;
  
  let sql = "SELECT * FROM streaks WHERE user_id = ?";
  let params = [userId];
  
  if (streak_type) {
    sql += " AND streak_type = ?";
    params.push(streak_type);
  }
  
  try {
    const results = await queryDB(sql, params);
    res.json({ streaks: results });
  } catch (err) {
    console.error("Error fetching streaks:", err);
    res.status(500).json({ error: "Failed to fetch streaks" });
  }
});

// ================= REMINDERS ENDPOINTS =================

app.get("/reminders/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { is_sent, upcoming } = req.query;
  
  let sql = "SELECT * FROM reminders WHERE user_id = ?";
  let params = [userId];
  
  if (is_sent !== undefined) {
    sql += " AND is_sent = ?";
    params.push(is_sent === 'true');
  }
  
  if (upcoming === 'true') {
    sql += " AND reminder_datetime >= NOW() AND is_sent = FALSE";
  }
  
  sql += " ORDER BY reminder_datetime";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ reminders: results });
  } catch (err) {
    console.error("Error fetching reminders:", err);
    res.status(500).json({ error: "Failed to fetch reminders" });
  }
});

app.post("/reminder", async (req, res) => {
  const { user_id, reminder_type, reference_id, reminder_datetime, message } = req.body;

  if (!user_id || !reminder_type || !reminder_datetime || !message) {
    return res.status(400).json({ error: "User ID, type, datetime, and message are required" });
  }

  try {
    const result = await queryDB(`
      INSERT INTO reminders (user_id, reminder_type, reference_id, reminder_datetime, message) 
      VALUES (?, ?, ?, ?, ?)
    `, [
      user_id,
      reminder_type,
      reference_id || null,
      reminder_datetime,
      message
    ]);
    
    res.json({ 
      message: "Reminder added successfully", 
      reminderId: result.insertId
    });

  } catch (err) {
    console.error("Error adding reminder:", err);
    res.status(500).json({ error: "Failed to add reminder" });
  }
});

// ================= ACHIEVEMENTS ENDPOINTS =================

app.get("/achievements", async (req, res) => {
  const { badge_type } = req.query;
  
  let sql = "SELECT * FROM achievements";
  let params = [];
  
  if (badge_type) {
    sql += " WHERE badge_type = ?";
    params.push(badge_type);
  }
  
  sql += " ORDER BY requirement_value";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ achievements: results });
  } catch (err) {
    console.error("Error fetching achievements:", err);
    res.status(500).json({ error: "Failed to fetch achievements" });
  }
});

app.get("/user-achievements/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  try {
    const results = await queryDB(`
      SELECT a.*, ua.earned_at 
      FROM achievements a 
      JOIN user_achievements ua ON a.id = ua.achievement_id 
      WHERE ua.user_id = ? 
      ORDER BY ua.earned_at DESC
    `, [userId]);
    
    res.json({ userAchievements: results });
  } catch (err) {
    console.error("Error fetching user achievements:", err);
    res.status(500).json({ error: "Failed to fetch user achievements" });
  }
});

// ================= SETTINGS ENDPOINTS =================

app.get("/settings/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  console.log('📋 Fetching settings for user:', userId);
  
  try {
    const results = await queryDB("SELECT * FROM settings WHERE user_id = ?", [userId]);
    
    if (results.length === 0) {
      console.log('⚠️ No settings found, creating defaults for user:', userId);
      
      // Create default settings
      await queryDB("INSERT INTO settings (user_id) VALUES (?)", [userId]);
      
      const defaultSettings = { 
        pomodoroLength: 25, 
        breakLength: 5, 
        longBreakLength: 15,
        dailyGoal: 8,
        weeklyGoal: 40,
        sound_enabled: true,
        notifications_enabled: true,
        auto_start_breaks: false,
        auto_start_sessions: false,
        session_intervals_before_long_break: 4
      };
      
      console.log('✅ Default settings created');
      res.json({ 
        success: true,
        settings: defaultSettings
      });
    } else {
      console.log('✅ Settings found:', results[0]);
      res.json({ 
        success: true,
        settings: results[0] 
      });
    }

  } catch (err) {
    console.error("❌ Error fetching settings:", err);
    res.status(500).json({ 
      success: false,
      error: { message: "Failed to fetch settings" }
    });
  }
});

app.put("/settings/:userId", async (req, res) => {
  const userId = req.params.userId;
  const updates = req.body;
  
  console.log('📝 Updating settings for user:', userId);
  console.log('Updates:', updates);
  
  const allowedFields = [
    'pomodoroLength', 'breakLength', 'longBreakLength', 'dailyGoal', 'weeklyGoal',
    'sound_enabled', 'notifications_enabled', 'auto_start_breaks', 'auto_start_sessions',
    'session_intervals_before_long_break'
  ];
  
  const setClause = [];
  const params = [];
  
  Object.keys(updates).forEach(key => {
    if (allowedFields.includes(key)) {
      setClause.push(`${key} = ?`);
      params.push(updates[key]);
    }
  });
  
  if (setClause.length === 0) {
    console.log('❌ No valid settings to update');
    return res.status(400).json({ 
      success: false,
      error: { message: "No valid settings to update" }
    });
  }
  
  params.push(userId);
  const sql = `UPDATE settings SET ${setClause.join(', ')} WHERE user_id = ?`;
  
  console.log('SQL:', sql);
  console.log('Params:', params);
  
  try {
    const result = await queryDB(sql, params);
    
    if (result.affectedRows === 0) {
      console.log('⚠️ No settings found, creating new record');
      
      // Create settings if they don't exist
      const fields = Object.keys(updates).filter(k => allowedFields.includes(k));
      const createSql = `INSERT INTO settings (user_id, ${fields.join(', ')}) VALUES (?, ${fields.map(() => '?').join(', ')})`;
      const createParams = [userId, ...fields.map(f => updates[f])];
      
      await queryDB(createSql, createParams);
      
      console.log('✅ Settings created successfully');
      res.json({ 
        success: true,
        message: "Settings created successfully" 
      });
    } else {
      console.log('✅ Settings updated successfully');
      res.json({ 
        success: true,
        message: "Settings updated successfully" 
      });
    }

  } catch (err) {
    console.error("❌ Error updating settings:", err);
    res.status(500).json({ 
      success: false,
      error: { message: "Failed to update settings: " + err.message }
    });
  }
});
// ================= ANALYTICS ENDPOINTS =================

app.get("/dashboard/:userId", async (req, res) => {
  const userId = req.params.userId;
  
  try {
    const [user, tasks, sessions, settings, dailyStats, streaks, achievements, goals] = await Promise.all([
      queryDB("SELECT id, full_name, email, theme_preference, total_points FROM users WHERE id = ?", [userId]),
      queryDB("SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", [userId]),
      queryDB("SELECT * FROM sessions WHERE user_id = ? ORDER BY timestamp DESC LIMIT 50", [userId]),
      queryDB("SELECT * FROM settings WHERE user_id = ?", [userId]),
      queryDB("SELECT * FROM daily_stats WHERE user_id = ? AND date >= DATE_SUB(NOW(), INTERVAL 30 DAY) ORDER BY date DESC", [userId]),
      queryDB("SELECT * FROM streaks WHERE user_id = ?", [userId]),
      queryDB(`
        SELECT a.*, ua.earned_at 
        FROM achievements a 
        JOIN user_achievements ua ON a.id = ua.achievement_id 
        WHERE ua.user_id = ? 
        ORDER BY ua.earned_at DESC
      `, [userId]),
      queryDB("SELECT * FROM goals WHERE user_id = ? AND status = 'active' ORDER BY deadline", [userId])
    ]);
    
    const dashboardData = {
      user: user[0] || null,
      tasks: tasks || [],
      sessions: sessions || [],
      settings: settings[0] || { pomodoroLength: 25, breakLength: 5, dailyGoal: 8 },
      dailyStats: dailyStats || [],
      streaks: streaks || [],
      achievements: achievements || [],
      goals: goals || []
    };
    
    res.json(dashboardData);

  } catch (err) {
    console.error("Error fetching dashboard data:", err);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

app.get("/analytics/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { period = '30' } = req.query;
  
  const analyticsQuery = `
    SELECT 
      DATE(s.date) as date,
      COUNT(CASE WHEN s.session_type = 'work' THEN 1 END) as work_sessions,
      SUM(CASE WHEN s.session_type = 'work' THEN s.duration ELSE 0 END) as focus_time,
      COUNT(CASE WHEN t.completed_at IS NOT NULL AND DATE(t.completed_at) = DATE(s.date) THEN 1 END) as tasks_completed,
      AVG(s.focus_rating) as avg_focus_rating
    FROM sessions s
    LEFT JOIN tasks t ON t.user_id = s.user_id AND DATE(t.completed_at) = DATE(s.date)
    WHERE s.user_id = ? 
      AND s.date >= DATE_SUB(NOW(), INTERVAL ? DAY)
    GROUP BY DATE(s.date)
    ORDER BY date DESC
  `;
  
  try {
    const results = await queryDB(analyticsQuery, [userId, parseInt(period)]);
    res.json({ analytics: results });
  } catch (err) {
    console.error("Error fetching analytics:", err);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});

app.get("/daily-stats/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { date_from, date_to } = req.query;
  
  let sql = "SELECT * FROM daily_stats WHERE user_id = ?";
  let params = [userId];
  
  if (date_from) {
    sql += " AND date >= ?";
    params.push(date_from);
  }
  
  if (date_to) {
    sql += " AND date <= ?";
    params.push(date_to);
  }
  
  sql += " ORDER BY date DESC";
  
  try {
    const results = await queryDB(sql, params);
    res.json({ dailyStats: results });
  } catch (err) {
    console.error("Error fetching daily stats:", err);
    res.status(500).json({ error: "Failed to fetch daily stats" });
  }
});

app.get("/weekly-reports/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { limit = 12 } = req.query;
  
  try {
    const results = await queryDB(
      "SELECT * FROM weekly_reports WHERE user_id = ? ORDER BY week_start_date DESC LIMIT ?",
      [userId, parseInt(limit)]
    );
    res.json({ weeklyReports: results });
  } catch (err) {
    console.error("Error fetching weekly reports:", err);
    res.status(500).json({ error: "Failed to fetch weekly reports" });
  }
});

app.post("/generate-weekly-report/:userId", async (req, res) => {
  const userId = req.params.userId;
  const { week_start } = req.body;
  
  if (!week_start) {
    return res.status(400).json({ error: "Week start date is required" });
  }
  
  try {
    await queryDB("CALL sp_generate_weekly_report(?, ?)", [userId, week_start]);
    res.json({ message: "Weekly report generated successfully" });
  } catch (err) {
    console.error("Error generating weekly report:", err);
    res.status(500).json({ error: "Failed to generate weekly report" });
  }
});

// ================= HELPER FUNCTIONS =================

async function checkSessionAchievements(userId) {
  try {
    const results = await queryDB(
      "SELECT COUNT(*) as count FROM sessions WHERE user_id = ? AND session_type = 'work'",
      [userId]
    );
    
    if (!results.length) return;
    
    const sessionCount = results[0].count;
    const milestones = [1, 10, 50, 100, 500];
    
    for (const milestone of milestones) {
      if (sessionCount === milestone) {
        try {
          await queryDB(`
            INSERT IGNORE INTO user_achievements (user_id, achievement_id)
            SELECT ?, id FROM achievements 
            WHERE badge_type = 'sessions' AND requirement_value = ?
          `, [userId, milestone]);
        } catch (err) {
          console.error("Error awarding session achievement:", err);
        }
      }
    }
  } catch (err) {
    console.error("Error checking session achievements:", err);
  }
}

async function checkTaskAchievements(userId) {
  if (!userId) return;
  
  try {
    const results = await queryDB(
      "SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND completed = TRUE",
      [userId]
    );
    
    if (!results.length) return;
    
    const taskCount = results[0].count;
    const milestones = [10, 50, 100];
    
    for (const milestone of milestones) {
      if (taskCount === milestone) {
        try {
          await queryDB(`
            INSERT IGNORE INTO user_achievements (user_id, achievement_id)
            SELECT ?, id FROM achievements 
            WHERE badge_type = 'tasks' AND requirement_value = ?
          `, [userId, milestone]);
        } catch (err) {
          console.error("Error awarding task achievement:", err);
        }
      }
    }
  } catch (err) {
    console.error("Error checking task achievements:", err);
  }
}

async function updateDailyStats(userId, date) {
  try {
    const [sessions, tasks] = await Promise.all([
      queryDB(`
        SELECT 
          COUNT(*) as total_sessions,
          SUM(CASE WHEN session_type = 'work' THEN duration ELSE 0 END) as focus_time,
          SUM(CASE WHEN session_type IN ('break', 'long_break') THEN duration ELSE 0 END) as break_time,
          AVG(focus_rating) as avg_focus_rating
        FROM sessions 
        WHERE user_id = ? AND date = ?
      `, [userId, date]),
      queryDB(`
        SELECT COUNT(*) as completed
        FROM tasks 
        WHERE user_id = ? AND DATE(completed_at) = ? AND completed = TRUE
      `, [userId, date])
    ]);
    
    const sessionData = sessions[0];
    const taskData = tasks[0];
    
    await queryDB(`
      INSERT INTO daily_stats (user_id, date, total_sessions, total_focus_time, total_break_time, tasks_completed, avg_focus_rating)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        total_sessions = VALUES(total_sessions),
        total_focus_time = VALUES(total_focus_time),
        total_break_time = VALUES(total_break_time),
        tasks_completed = VALUES(tasks_completed),
        avg_focus_rating = VALUES(avg_focus_rating)
    `, [
      userId,
      date,
      sessionData.total_sessions || 0,
      sessionData.focus_time || 0,
      sessionData.break_time || 0,
      taskData.completed || 0,
      sessionData.avg_focus_rating || null
    ]);
  } catch (err) {
    console.error("Error updating daily stats:", err);
  }
}

// ================= UTILITY ENDPOINTS =================

app.get("/health", (req, res) => {
  res.json({ 
    message: "Server is running", 
    timestamp: new Date().toISOString(),
    port: PORT,
    database: "Connected"
  });
});

app.get("/test-db", async (req, res) => {
  try {
    const results = await queryDB("SELECT 1 as test");
    res.json({ message: "Database connection successful", results });
  } catch (err) {
    res.status(500).json({ error: "Database connection failed", details: err.message });
  }
});



// ================= ERROR HANDLERS (MUST BE LAST) =================

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.use((req, res) => {
  console.log('404 Not Found:', req.method, req.path);
  res.status(404).json({ error: 'Endpoint not found' });
});

// ================= START SERVER =================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`\nServer running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Database test: http://localhost:${PORT}/test-db`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('CORS enabled for frontend connections\n');
});

