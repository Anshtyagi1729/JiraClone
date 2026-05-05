import { Router, Request, Response } from 'express';
import db from '../database';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', (req: Request, res: Response): void => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    let totalProjects: number;
    if (isAdmin) {
      const row = db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number };
      totalProjects = row.count;
    } else {
      const row = db.prepare('SELECT COUNT(*) as count FROM project_members WHERE user_id = ?').get(userId) as { count: number };
      totalProjects = row.count;
    }

    let totalTasksRow: { count: number };
    if (isAdmin) {
      totalTasksRow = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as { count: number };
    } else {
      totalTasksRow = db.prepare(
        'SELECT COUNT(*) as count FROM tasks t JOIN project_members pm ON t.project_id = pm.project_id WHERE pm.user_id = ?'
      ).get(userId) as { count: number };
    }

    const todoRow = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status = ?').get(userId, 'todo') as { count: number };
    const inProgressRow = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status = ?').get(userId, 'in_progress') as { count: number };
    const doneRow = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status = ?').get(userId, 'done') as { count: number };

    const recentTasks = db.prepare(`
      SELECT t.*,
        u1.name as assignee_name,
        u2.name as creator_name,
        s.name as sprint_name,
        p.name as project_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assigned_to = u1.id
      LEFT JOIN users u2 ON t.created_by = u2.id
      LEFT JOIN sprints s ON t.sprint_id = s.id
      LEFT JOIN projects p ON t.project_id = p.id
      ${isAdmin ? '' : 'JOIN project_members pm ON t.project_id = pm.project_id WHERE pm.user_id = ?'}
      ORDER BY t.created_at DESC
      LIMIT 5
    `).all(...(isAdmin ? [] : [userId]));

    const today = new Date().toISOString().split('T')[0];
    const overdueTasks = db.prepare(`
      SELECT t.*,
        u1.name as assignee_name,
        u2.name as creator_name,
        s.name as sprint_name,
        p.name as project_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assigned_to = u1.id
      LEFT JOIN users u2 ON t.created_by = u2.id
      LEFT JOIN sprints s ON t.sprint_id = s.id
      LEFT JOIN projects p ON t.project_id = p.id
      ${isAdmin ? '' : 'JOIN project_members pm ON t.project_id = pm.project_id'}
      WHERE t.due_date < ? AND t.status != 'done'
      ${isAdmin ? '' : 'AND pm.user_id = ?'}
      ORDER BY t.due_date ASC
    `).all(...(isAdmin ? [today] : [today, userId]));

    // Tasks personally assigned to me that aren't done yet, ordered by priority weight
    const myOpenTasks = db.prepare(`
      SELECT t.*,
        p.name as project_name,
        s.name as sprint_name
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      LEFT JOIN sprints s ON t.sprint_id = s.id
      WHERE t.assigned_to = ? AND t.status != 'done'
      ORDER BY
        CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        t.due_date ASC
      LIMIT 10
    `).all(userId);

    res.json({
      totalProjects,
      totalTasks: totalTasksRow.count,
      myTasks: {
        todo: todoRow.count,
        inProgress: inProgressRow.count,
        done: doneRow.count,
      },
      myOpenTasks,
      recentTasks,
      overdueTasks,
    });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
