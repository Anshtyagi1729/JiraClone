import { Router, Request, Response } from 'express';
import db from '../database';
import { authenticate } from '../middleware/auth';

const projectRouter = Router({ mergeParams: true });
const sprintRouter = Router();

projectRouter.use(authenticate);
sprintRouter.use(authenticate);

projectRouter.get('/', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const sprints = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM tasks WHERE sprint_id = s.id) as task_count
      FROM sprints s
      WHERE s.project_id = ?
      ORDER BY s.created_at DESC
    `).all(projectId);
    res.json(sprints);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

projectRouter.post('/', (req: Request, res: Response): void => {
  try {
    const projectId = parseInt(req.params.id);
    const { name, goal, startDate, endDate } = req.body;

    if (!name) {
      res.status(400).json({ error: 'Sprint name is required' });
      return;
    }

    const result = db.prepare(
      'INSERT INTO sprints (project_id, name, goal, start_date, end_date) VALUES (?, ?, ?, ?, ?)'
    ).run(projectId, name, goal || null, startDate || null, endDate || null);

    const sprint = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM tasks WHERE sprint_id = s.id) as task_count
      FROM sprints s WHERE s.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(sprint);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

sprintRouter.put('/:id', (req: Request, res: Response): void => {
  try {
    const sprintId = parseInt(req.params.id);
    const sprint = db.prepare('SELECT id FROM sprints WHERE id = ?').get(sprintId);
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }

    const { name, goal, startDate, endDate, status } = req.body;
    db.prepare(`
      UPDATE sprints SET
        name = COALESCE(?, name),
        goal = COALESCE(?, goal),
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date),
        status = COALESCE(?, status)
      WHERE id = ?
    `).run(name || null, goal || null, startDate || null, endDate || null, status || null, sprintId);

    const updated = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM tasks WHERE sprint_id = s.id) as task_count
      FROM sprints s WHERE s.id = ?
    `).get(sprintId);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

sprintRouter.delete('/:id', (req: Request, res: Response): void => {
  try {
    const sprintId = parseInt(req.params.id);
    const sprint = db.prepare('SELECT id FROM sprints WHERE id = ?').get(sprintId);
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }

    db.prepare('DELETE FROM sprints WHERE id = ?').run(sprintId);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export { projectRouter as sprintProjectRouter, sprintRouter };
