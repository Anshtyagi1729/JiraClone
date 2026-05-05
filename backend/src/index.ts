import express from 'express';
import path from 'path';
import authRouter from './routes/auth';
import projectRouter from './routes/projects';
import { projectTaskRouter, taskRouter } from './routes/tasks';
import { sprintProjectRouter, sprintRouter } from './routes/sprints';
import userRouter from './routes/users';
import dashboardRouter from './routes/dashboard';
import notificationRouter from './routes/notifications';

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/projects', projectRouter);
app.use('/api/projects/:id/tasks', projectTaskRouter);
app.use('/api/projects/:id/sprints', sprintProjectRouter);
app.use('/api/tasks', taskRouter);
app.use('/api/sprints', sprintRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/notifications', notificationRouter);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
