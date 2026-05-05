import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'minijira.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'project_manager', 'developer')),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived')),
    created_by INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS sprints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    goal TEXT,
    start_date TEXT,
    end_date TEXT,
    status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned', 'active', 'completed')),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sprint_id INTEGER REFERENCES sprints(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in_progress', 'done')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'critical')),
    assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    due_date TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

function seedDatabase(): void {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@minijira.com');
  if (existingAdmin) return;

  const adminHash = bcrypt.hashSync('admin123', 10);
  const pmHash = bcrypt.hashSync('pm123', 10);
  const devHash = bcrypt.hashSync('dev123', 10);

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  );

  const adminResult = insertUser.run('Admin User', 'admin@minijira.com', adminHash, 'admin');
  const pmResult = insertUser.run('Project Manager', 'pm@minijira.com', pmHash, 'project_manager');
  const devResult = insertUser.run('Developer One', 'dev@minijira.com', devHash, 'developer');

  const adminId = adminResult.lastInsertRowid as number;
  const pmId = pmResult.lastInsertRowid as number;
  const devId = devResult.lastInsertRowid as number;

  const projectResult = db.prepare(
    'INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)'
  ).run('Sample Project', 'A demo project to get you started with MiniJira', adminId);

  const projectId = projectResult.lastInsertRowid as number;

  db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(projectId, adminId);
  db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(projectId, pmId);
  db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(projectId, devId);

  const sprintResult = db.prepare(
    'INSERT INTO sprints (project_id, name, goal, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(projectId, 'Sprint 1', 'Initial setup and core features', '2025-01-01', '2025-01-14', 'active');

  const sprintId = sprintResult.lastInsertRowid as number;

  const insertTask = db.prepare(
    `INSERT INTO tasks (project_id, sprint_id, title, description, status, priority, assigned_to, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  insertTask.run(projectId, sprintId, 'Set up project repository', 'Initialize git repo and CI/CD pipeline', 'done', 'high', devId, adminId);
  insertTask.run(projectId, sprintId, 'Design database schema', 'Define all tables and relationships', 'in_progress', 'high', pmId, adminId);
  insertTask.run(projectId, sprintId, 'Implement authentication', 'JWT-based login and registration', 'todo', 'medium', devId, adminId);
}

seedDatabase();

export default db;
