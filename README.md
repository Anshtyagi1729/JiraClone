# MiniJira — Project & Task Tracker

A lightweight Jira-like project management tool built for the JIIT Software Engineering Lab (15B17CI573).

---

## Features

- **Role-based access** — Admin, Project Manager, Developer
- **Projects** — Create, edit, and archive projects; manage team members
- **Tickets (Tasks)** — Create tickets from anywhere using the sidebar button; set status, priority, assignee, sprint, and due date
- **Kanban Board** — Visual To Do / In Progress / Done columns per project
- **Sprints** — Plan sprints, assign tickets to them, start and complete sprints
- **All Tickets view** — Browse and filter every ticket across all your projects
- **Dashboard** — Personal task summary, overdue alerts, recent activity
- **Notifications** — In-app alerts when you are assigned a ticket

---

## Tech Stack

| Layer    | Technology                                    |
|----------|-----------------------------------------------|
| Frontend | Vanilla HTML, CSS, JavaScript (no frameworks) |
| Backend  | Node.js + Express + TypeScript                |
| Database | SQLite (via better-sqlite3)                   |
| Auth     | JWT (jsonwebtoken) + bcryptjs                 |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install and run

```bash
cd backend
npm install
npm run dev
```

Open **http://localhost:3001** in your browser.

The database is created automatically on first run and seeded with demo data.

---

## Demo Credentials

| Role            | Email                  | Password   |
|-----------------|------------------------|------------|
| Admin           | admin@minijira.com     | admin123   |
| Project Manager | pm@minijira.com        | pm123      |
| Developer       | dev@minijira.com       | dev123     |

---

## Project Structure

```
TaskMana/
├── backend/
│   ├── data/                   SQLite database (auto-created)
│   ├── public/                 Static frontend served by Express
│   │   ├── css/style.css
│   │   ├── js/
│   │   │   ├── api.js          Shared fetch wrapper, sidebar, global ticket modal
│   │   │   ├── auth.js
│   │   │   ├── dashboard.js
│   │   │   ├── tickets.js
│   │   │   ├── projects.js
│   │   │   ├── project.js
│   │   │   └── users.js
│   │   ├── index.html          Login
│   │   ├── dashboard.html
│   │   ├── tickets.html        All tickets with filters
│   │   ├── projects.html
│   │   ├── project.html        Board, Backlog, Sprints, Members tabs
│   │   └── users.html
│   └── src/
│       ├── index.ts            Express app entry point
│       ├── database.ts         Schema + seed data
│       ├── middleware/auth.ts  JWT verification
│       └── routes/
│           ├── auth.ts
│           ├── projects.ts
│           ├── tasks.ts
│           ├── sprints.ts
│           ├── users.ts
│           ├── dashboard.ts
│           └── notifications.ts
```

---

## API Reference

All routes are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

| Method | Path                              | Description                        |
|--------|-----------------------------------|------------------------------------|
| POST   | /auth/login                       | Sign in                            |
| GET    | /auth/me                          | Current user                       |
| GET    | /users                            | List users (admin/PM)              |
| POST   | /users                            | Create user (admin)                |
| PUT    | /users/:id                        | Update user (admin)                |
| DELETE | /users/:id                        | Delete user (admin)                |
| GET    | /projects                         | List accessible projects           |
| POST   | /projects                         | Create project (admin/PM)          |
| GET    | /projects/:id                     | Project detail                     |
| PUT    | /projects/:id                     | Update project                     |
| DELETE | /projects/:id                     | Delete project (admin)             |
| GET    | /projects/:id/members             | List members                       |
| POST   | /projects/:id/members             | Add member                         |
| DELETE | /projects/:id/members/:userId     | Remove member                      |
| GET    | /projects/:id/tasks               | Tasks for a project                |
| POST   | /projects/:id/tasks               | Create ticket                      |
| GET    | /tasks                            | All accessible tickets (filtered)  |
| GET    | /tasks/:id                        | Single ticket                      |
| PUT    | /tasks/:id                        | Update ticket                      |
| DELETE | /tasks/:id                        | Delete ticket (admin/PM)           |
| GET    | /projects/:id/sprints             | List sprints                       |
| POST   | /projects/:id/sprints             | Create sprint                      |
| PUT    | /sprints/:id                      | Update sprint                      |
| DELETE | /sprints/:id                      | Delete sprint                      |
| GET    | /dashboard                        | Dashboard stats                    |
| GET    | /notifications                    | My notifications                   |
| PUT    | /notifications/read-all           | Mark all read                      |

---

## Team

- Sneha Sharma — 9923103110
- Prachi Yadav — 9923103092
- Ansh Tyagi — 9923103104
- Advitiya Prakash — 9923103087

Submitted to: Dr. Twinkle Tyagi  
Course: Software Engineering Lab (15B17CI573) — JIIT Noida
