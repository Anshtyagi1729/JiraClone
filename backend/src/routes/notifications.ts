import { Router, Request, Response } from 'express';
import db from '../database';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', (req: Request, res: Response): void => {
  try {
    const notifications = db.prepare(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY read ASC, created_at DESC
    `).all(req.user!.id);
    res.json(notifications);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/read-all', (req: Request, res: Response): void => {
  try {
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/read', (req: Request, res: Response): void => {
  try {
    const notifId = parseInt(req.params.id);
    db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(notifId, req.user!.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
