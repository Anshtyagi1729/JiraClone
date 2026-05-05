import { Router, Request, Response } from 'express';
import db from '../database';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', (req: Request, res: Response): void => {
  try {
    let projects;
    if (req.user!.role === 'admin') {
      projects = db.prepare(`
        SELECT p.*, u.name as creator_name,
          (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
          (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
        FROM projects p
        JOIN users u ON p.created_by = u.id
        ORDER BY p.created_at DESC
      `).all();
    } else {
      projects = db.prepare(`
        SELECT p.*, u.name as creator_name,
          (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
          (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
        FROM projects p
        JOIN users u ON p.created_by = u.id
        JOIN project_members pm ON p.id = pm.project_id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC
      `).all(req.user!.id);
    }
    res.json(projects);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', (req: Request, res: Response): void => {
  try {
    if (!['admin', 'project_manager'].includes(req.user!.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    const { name, description, status } = req.body;
    if (!name) {
      res.status(400).json({ error: 'Project name is required' });
      return;
    }

    const result = db.prepare(
      'INSERT INTO projects (name, description, status, created_by) VALUES (?, ?, ?, ?)'
    ).run(name, description || null, status || 'active', req.user!.id);

    db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(
      result.lastInsertRowid,
      req.user!.id
    );

    const project = db.prepare(`
      SELECT p.*, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
      FROM projects p JOIN users u ON p.created_by = u.id WHERE p.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(project);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const project = db.prepare(`
      SELECT p.*, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
      FROM projects p JOIN users u ON p.created_by = u.id WHERE p.id = ?
    `).get(projectId) as { id: number; created_by: number } | undefined;

    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    if (req.user!.role !== 'admin') {
      const membership = db.prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, req.user!.id);
      if (!membership) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
    }

    res.json(project);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as { id: number; created_by: number } | undefined;

    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    if (req.user!.role !== 'admin' && project.created_by !== req.user!.id) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    const { name, description, status } = req.body;
    db.prepare(
      'UPDATE projects SET name = COALESCE(?, name), description = COALESCE(?, description), status = COALESCE(?, status) WHERE id = ?'
    ).run(name || null, description !== undefined ? description : null, status || null, projectId);

    const updated = db.prepare(`
      SELECT p.*, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
      FROM projects p JOIN users u ON p.created_by = u.id WHERE p.id = ?
    `).get(projectId);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }

    const projectId = parseInt(req.params.id);
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/members', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const members = db.prepare(`
      SELECT u.id, u.name, u.email, u.role, u.created_at
      FROM users u
      JOIN project_members pm ON u.id = pm.user_id
      WHERE pm.project_id = ?
      ORDER BY u.name
    `).all(projectId);
    res.json(members);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/members', (req: Request, res: Response): void => {
  try {
    if (!['admin', 'project_manager'].includes(req.user!.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    const projectId = parseInt(req.params.id);
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const existing = db.prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, userId);
    if (existing) {
      res.status(409).json({ error: 'User is already a member' });
      return;
    }

    db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(projectId, userId);
    res.status(201).json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/members/:userId', (req: Request, res: Response): void => {
  try {
    if (!['admin', 'project_manager'].includes(req.user!.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    const projectId = parseInt(req.params.id);
    const userId = parseInt(req.params.userId);

    db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(projectId, userId);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
