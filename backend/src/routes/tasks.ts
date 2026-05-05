import { Router, Request, Response } from 'express';
import db from '../database';
import { authenticate } from '../middleware/auth';

const TASK_SELECT = `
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
`;

function createNotification(userId: number, message: string): void {
  db.prepare('INSERT INTO notifications (user_id, message) VALUES (?, ?)').run(userId, message);
}

// Mounted at /api/projects/:id/tasks — mergeParams gives access to :id
const projectTaskRouter = Router({ mergeParams: true });
projectTaskRouter.use(authenticate);

projectTaskRouter.get('/', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const { sprintId, status, assignedTo } = req.query;

    let query = TASK_SELECT + ' WHERE t.project_id = ?';
    const params: (number | string)[] = [projectId];

    if (sprintId) {
      if (sprintId === 'null') {
        query += ' AND t.sprint_id IS NULL';
      } else {
        query += ' AND t.sprint_id = ?';
        params.push(sprintId as string);
      }
    }
    if (status) {
      query += ' AND t.status = ?';
      params.push(status as string);
    }
    if (assignedTo) {
      query += ' AND t.assigned_to = ?';
      params.push(assignedTo as string);
    }
    query += ' ORDER BY t.created_at DESC';

    res.json(db.prepare(query).all(...params));
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

projectTaskRouter.post('/', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const { title, description, priority, assignedTo, sprintId, dueDate, status } = req.body;

    if (!title) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }

    const result = db.prepare(`
      INSERT INTO tasks (project_id, sprint_id, title, description, status, priority, assigned_to, created_by, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      projectId,
      sprintId || null,
      title,
      description || null,
      status || 'todo',
      priority || 'medium',
      assignedTo || null,
      req.user!.id,
      dueDate || null
    );

    if (assignedTo && Number(assignedTo) !== req.user!.id) {
      createNotification(Number(assignedTo), `You have been assigned to task: "${title}"`);
    }

    res.status(201).json(db.prepare(TASK_SELECT + ' WHERE t.id = ?').get(result.lastInsertRowid));
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mounted at /api/tasks for individual task operations
const taskRouter = Router();
taskRouter.use(authenticate);

// GET /api/tasks — all tasks the current user can see, with optional filters
taskRouter.get('/', (req: Request, res: Response): void => {
  try {
    const userId  = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const { status, priority, projectId, assignedTo } = req.query;

    let query = TASK_SELECT + (isAdmin
      ? ' WHERE 1=1'
      : ' JOIN project_members pm ON t.project_id = pm.project_id WHERE pm.user_id = ' + userId);

    const params: (string | number)[] = [];

    if (projectId)  { query += ' AND t.project_id = ?';  params.push(projectId as string); }
    if (status)     { query += ' AND t.status = ?';      params.push(status as string); }
    if (priority)   { query += ' AND t.priority = ?';    params.push(priority as string); }
    if (assignedTo) { query += ' AND t.assigned_to = ?'; params.push(assignedTo as string); }

    query += ' ORDER BY t.created_at DESC';

    res.json(db.prepare(query).all(...params));
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

taskRouter.get('/:id', (req: Request, res: Response): void => {
  try {
    const task = db.prepare(TASK_SELECT + ' WHERE t.id = ?').get(parseInt(req.params.id));
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    res.json(task);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

taskRouter.put('/:id', (req: Request, res: Response): void => {
  try {
    const taskId = parseInt(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as {
      id: number; assigned_to: number | null; sprint_id: number | null;
      due_date: string | null; title: string;
    } | undefined;
    if (!existing) { res.status(404).json({ error: 'Task not found' }); return; }

    const { title, description, status, priority, assignedTo, sprintId, dueDate } = req.body;

    const newAssignee = assignedTo !== undefined ? (assignedTo || null) : existing.assigned_to;
    const newSprint   = sprintId  !== undefined ? (sprintId  || null) : existing.sprint_id;
    const newDue      = dueDate   !== undefined ? (dueDate   || null) : existing.due_date;

    db.prepare(`
      UPDATE tasks SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        assigned_to = ?,
        sprint_id = ?,
        due_date = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(title || null, description !== undefined ? description : null,
           status || null, priority || null,
           newAssignee, newSprint, newDue, taskId);

    if (newAssignee && newAssignee !== existing.assigned_to && newAssignee !== req.user!.id) {
      createNotification(Number(newAssignee), `You have been assigned to task: "${existing.title}"`);
    }

    res.json(db.prepare(TASK_SELECT + ' WHERE t.id = ?').get(taskId));
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

taskRouter.delete('/:id', (req: Request, res: Response): void => {
  try {
    if (!['admin', 'project_manager'].includes(req.user!.role)) {
      res.status(403).json({ error: 'Insufficient permissions' }); return;
    }
    const taskId = parseInt(req.params.id);
    if (!db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId)) {
      res.status(404).json({ error: 'Task not found' }); return;
    }
    db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export { projectTaskRouter, taskRouter };
