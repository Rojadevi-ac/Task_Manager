# TeamFlow — Project Management & Team Collaboration SaaS

**TeamFlow** is a complete, production-quality Project Management & Team Collaboration SaaS built with the **MERN stack** (MongoDB, Express.js, React + Vite, Node.js, Tailwind CSS, TanStack Query, Zustand, Socket.IO, dnd-kit, and Recharts).

Engineered with the high information density, usability, and visual calm inspired by serious internal tools like Linear, Jira, and Asana — with its own mature visual identity and zero generic AI clichés (no decorative purple/blue gradients, neon blobs, or fake numbers).

---

## 🚀 Key Features

### 1. Multi-Tenant Architecture & Roles
* **Hierarchical Domain Structure**: `Organization` → `Workspaces` → `Teams` → `Projects` → `Sprints` → `Tasks` → `Subtasks` / `Comments` / `Attachments` / `Time Logs`.
* **4-Tier Backend-Enforced RBAC**:
  * **Super Admin**: Platform-level control, organization management, system metrics.
  * **Workspace Admin**: Member invitations, workspace configuration, permissions, team assignments.
  * **Project Manager**: Project lead, sprint iterations, backlog grooming, progress tracking.
  * **Team Member**: Task execution, subtask checklists, comments, attachments, live time tracking.

### 2. High-Density Operational Dashboard
* **Real Operational Data Only**: Real-time aggregation of active deliverables, overdue tasks, team workload, and project velocity.
* **Workload Distribution**: Capacity overview of tasks per team member.
* **Upcoming Deadlines**: 14-day upcoming milestone countdown.
* **Audit Stream**: Live workspace-wide activity feed.

### 3. Drag-and-Drop Kanban Board
* Powered by `@dnd-kit/core` and `@dnd-kit/sortable`.
* 4 Standard Operational Columns: `TO DO`, `IN PROGRESS`, `IN REVIEW`, `COMPLETED`.
* **Optimistic UI Updates**: State updates instantly with automatic rollback and toast warning upon network interruption.
* **Real-time Synchronization**: WebSockets (`Socket.IO`) broadcast task state transitions to all connected peers in project rooms.

### 4. Comprehensive Task Detail Drawer
* Inline title editing, task type icons (`Task`, `Bug`, `Feature`, `Improvement`), status and priority selectors.
* **Interactive Subtasks**: Live calculated progress bar (`Completed / Total (%)`).
* **Threaded Comments**: Markdown support, @mentions, and actor timestamps.
* **File Attachments**: File uploader with preview and size tracking.
* **Live Stopwatch & Manual Time Logging**: Built-in stopwatch timer persisting in header top bar + manual hour logger.

### 5. Agile Sprint Management
* Sprint lifecycle management (`future` → `active` → `closed`).
* Active sprint burndown and completion rate tracking.
* Product backlog grooming with one-click sprint task movement.
* Complete Sprint workflow with automated incomplete task redistribution and historical summary archiving.

### 6. Defect & Bug Tracking Center
* Dedicated triaging view for software bugs.
* Severity filtering (`Critical`, `High`, `Medium`, `Low`) and quick resolution actions.

### 7. Global Search & Command Palette (`Ctrl+K`)
* Instant keyboard-driven navigation (`Ctrl+K` / `Cmd+K`) across tasks, projects, members, and quick theme toggles.

### 8. Deliverables Calendar & Time Tracking
* Monthly and weekly grid displaying target dates and sprint milestones. Clickable entries open task details directly.
* Time summaries broken down by project and by team member.

### 9. Operational Reports & Excel Export
* Project health rosters, defect ratios, and one-click downloadable Excel (`.xlsx`) workbooks with auto-styled columns, frozen headers, and metadata.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, TanStack Query v5, Zustand, dnd-kit, Recharts, Lucide Icons, date-fns, Axios |
| **Backend** | Node.js, Express.js, MongoDB / Mongoose, Socket.IO, Helmet, CORS, Rate Limit, Multer, bcryptjs, jsonwebtoken |
| **Database** | MongoDB (with automatic in-memory fallback for zero-friction local execution or MongoDB Atlas for production) |

---

## 📂 Project Structure

```text
Task_Manager/
├── package.json
├── README.md
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── .env
│   ├── uploads/
│   └── src/
│       ├── config/          # DB connection & environment
│       ├── controllers/     # Modular business logic
│       ├── middleware/      # Auth JWT, RBAC, Uploads, Error Handling
│       ├── models/          # 14 Mongoose ODM Schemas
│       ├── routes/          # RESTful API routing
│       ├── seeds/           # Rich demo data generator
│       ├── sockets/         # Scoped room Socket.IO manager
│       ├── utils/           # JWT, Logger, Notification helpers
│       ├── app.js           # Express App configuration
│       └── server.js        # HTTP & Socket.IO server entrypoint
│
└── client/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── components/
        │   ├── ui/          # Button, Modal, Dropdown, Table, Badge, Avatar, Toast...
        │   └── common/      # WorkspaceSwitcher, NotificationDropdown, QuickTaskModal...
        ├── features/
        │   ├── board/       # dnd-kit Kanban Board
        │   ├── tasks/       # Task Table & Task Detail Modal
        │   ├── sprints/     # Sprint management & backlog
        │   ├── calendar/    # Milestone Calendar
        │   └── ...
        ├── layouts/         # AppLayout, Sidebar, Header, AuthLayout
        ├── pages/           # Dashboard, Projects, Tasks, Sprints, Bugs, Time, Reports...
        ├── services/        # Axios API Client & Socket.IO Singleton
        ├── store/           # AuthStore, ThemeStore, TimerStore
        └── utils/
```

---

## ⚡ Quick Start & Local Execution

### 1. Prerequisites
* Node.js `v18+` or `v20+` or `v22+`
* npm `v9+` or `v10+`

### 2. Installation
From the root project directory:
```bash
# Install Server dependencies
cd server
npm install

# Install Client dependencies
cd ../client
npm install
```

### 3. Seed Realistic Demo Data
The seed script will automatically populate the database with realistic organizations, workspaces, projects, sprints, 35+ tasks, subtasks, threaded comments, and audit logs:
```bash
cd server
npm run seed
```

### 4. Running the Development Servers
In terminal 1 (Backend API & WebSockets):
```bash
cd server
npm run dev
# Running on http://localhost:5000
```

In terminal 2 (Frontend Client):
```bash
cd client
npm run dev
# Running on http://localhost:5173
```

---

## 🔑 Demo Credentials & Team Roster

| Name | Role | Email / Username | Password | Title / Department |
|---|---|---|---|---|
| **Roja** | **Super Admin** | `roja@tasks.com` | `Password@123` | Super Admin & VP of Tech *(override via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)* |
| **Sunil** | **Team Manager** | `sunil@tasks.com` | `Password@123` | Team Manager (Product & Sprints) |
| **Surya** | **Member** | `surya@tasks.com` | `Password@123` | Senior Software Engineer |
| **Beula** | **Member** | `beula@tasks.com` | `Password@123` | Frontend Developer |
| **Priya** | **Member** | `priya@tasks.com` | `Password@123` | UI/UX Designer |
| **Savitha** | **Member** | `savitha@tasks.com` | `Password@123` | QA & Test Engineer |
| **Naveen** | **Member** | `naveen@tasks.com` | `Password@123` | Backend Developer |
| **Syed** | **Member** | `syed@tasks.com` | `Password@123` | DevOps Engineer |
| **Viewer** | **Read-Only Mode** | `viewer@tasks.com` | `Password@123` | Guest / Auditor (View Only) |

---

## 📂 Simplified Everyday Projects & Tasks

1. **Website Redesign (`WEB`)**: Homepage hero revamp, contact form mobile validation, footer social links, SEO tags, SSL certificate setup.
2. **Mobile App Launch (`APP`)**: User onboarding walkthrough, Android push notification sound fix, app store screenshots, release checklist.
3. **Marketing Campaign (`MKT`)**: Email newsletter announcement, social media promo graphics, Google Analytics tracking.
4. **Customer Support Portal (`HELP`)**: Searchable FAQ knowledge base, upload size alert fix, live chat widget, satisfaction rating.

---

## 🌐 API Overview

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create user and organization |
| `POST` | `/api/auth/login` | Authenticate and obtain JWT access & refresh tokens |
| `POST` | `/api/auth/refresh` | Refresh access token |
| `GET` | `/api/workspaces` | Get user workspaces |
| `GET` | `/api/projects` | Get projects for active workspace with progress metrics |
| `POST` | `/api/projects` | Create project with key and lead |
| `GET` | `/api/tasks` | Server-paginated and filtered task list |
| `POST` | `/api/tasks` | Create task and broadcast Socket.IO event |
| `PUT` | `/api/tasks/:id/move` | Update task status & order for Kanban board |
| `POST` | `/api/tasks/:id/comments` | Add threaded comment with @mentions |
| `POST` | `/api/tasks/:id/attachments`| Upload task attachment |
| `GET` | `/api/sprints` | List sprints for project/workspace |
| `POST` | `/api/sprints/:id/start` | Start sprint iteration |
| `POST` | `/api/sprints/:id/complete`| Close sprint and archive summary |
| `POST` | `/api/time-tracking/start` | Start live stopwatch timer |
| `POST` | `/api/time-tracking/stop` | Stop running timer and calculate logged duration |
| `GET` | `/api/reports/workspace-overview` | Real operational dashboard metrics |
| `GET` | `/api/reports/export-csv` | Download tasks CSV file |
| `GET` | `/api/search?q=...` | Global multi-entity search |
| `GET` | `/api/ai/search?q=...` | Tenant-isolated Hybrid RAG search (BM25 + Gemini Vector RRF) |
| `POST` | `/api/ai/ask` | Grounded Workspace RAG Q&A with verified task citations |
| `POST` | `/api/ai/agent/stream` | SSE-streaming Zod tool-calling PM agent with HITL & RBAC |
| `POST` | `/api/ai/agent/approve` | Execute Human-in-the-Loop approved task mutation |
| `POST` | `/api/ai/parse-tasks` | Structured meeting notes to task, subtasks & assignee suggestion |
| `POST` | `/api/ai/check-duplicates` | Semantic duplicate bug detector via cosine similarity |
| `GET` | `/api/ai/observability` | Token, latency, model-routing & RBAC block telemetry |
| `POST` | `/api/ai/eval/run` | Run golden retrieval, guardrail & schema evaluation suite |
| `GET` | `/api/health` | Comprehensive server health, uptime, MongoDB & cron jobs status |
| `GET` | `/api/admin/jobs/status` | Real-time scheduler metrics & last execution logs (Super Admin) |
| `POST` | `/api/admin/jobs/run/:jobName` | Trigger specific job manually on-demand (Super Admin) |
| `POST` | `/api/admin/jobs/run-all` | Trigger all jobs sequentially (Super Admin) |

---

## ⏰ Background Automation & Cron Job Architecture

Task Manager includes a modular, production-ready scheduled job system built on `node-cron`.

### 1. Active Cron Jobs

| Job Name | Identifier | Default Schedule | Description |
|---|---|---|---|
| **Task Deadline Reminder** | `deadlineReminder` | `0 9 * * *` (Daily at 09:00) | Identifies tasks due within 24 hours and notifies assignees. Throttled to max 1 reminder/day. |
| **Overdue Task Detection** | `overdueTasks` | `0 * * * *` (Hourly at :00) | Scans non-completed tasks past due date, sets `isOverdue: true`, and notifies assignees. |
| **Sprint Ending Reminder** | `sprintReminder` | `0 9 * * *` (Daily at 09:00) | Alerts workspace & sprint members when an active sprint ends within 24 hours. |
| **Recurring Task Generator** | `recurringTasks` | `*/15 * * * *` (Every 15 mins) | Generates new task instances from recurring templates (daily, weekly, monthly, custom). |
| **Notification Cleanup** | `notificationCleanup` | `0 2 * * *` (Daily at 02:00) | Deletes read notifications older than `NOTIFICATION_RETENTION_DAYS` (default 90 days), preserving unread alerts. |
| **AI Sprint Risk Digest** | `aiSprintRisk` | `0 8 * * 1-5` (Weekdays at 08:00) | Analyzes active sprints, overdue tasks, and critical bugs to generate workspace risk briefs and recommendations. |

---

## 🤖 Gen AI Architecture, Guardrails & Evaluation Suite

TeamFlow integrates production-focused Gen AI capabilities with **Gemini** (`gemini-3-flash-preview` for reasoning, `gemini-3.1-flash-lite` for fast structured routing, and `gemini-embedding-001` for 3072-d embeddings), plus an automatic deterministic `local-fallback` engine when running offline or without API keys.

### Architecture Flow

```mermaid
flowchart LR
    UI["React Client (Copilot SSE / Ctrl+K / Triage)"] --> Auth["JWT Auth + Workspace RBAC"]
    Auth --> Router["Model Router (Fast vs Reasoning Tier)"]
    Auth --> Hybrid["Hybrid Retriever (BM25 + Vector Cosine + RRF)"]
    Hybrid --> Scope["MongoDB Tenant Filter (workspaceId)"]
    Scope --> Guard["Prompt-Injection Delimiters & Citation Verifier"]
    Router --> Agent["Zod Tool-Calling Agent"]
    Agent --> HITL["Human-in-the-Loop Approval Gate"]
    HITL --> Mutate["MongoDB + Socket.IO Broadcast"]
    Agent --> Telemetry["AIExecutionLog (Tokens, Latency, RBAC Blocks)"]
    Hybrid --> Eval["Golden Eval Runner (npm run ai:eval)"]
```

### Measured Benchmark Results (`npm run ai:eval`)

Evaluated against the seeded `Product Development` workspace using `gemini-3-flash-preview` + `gemini-embedding-001` on `mongodb-memory-server`:

| Metric | Baseline (`$regex`) | TeamFlow Hybrid AI |
|---|---|---|
| **Retrieval Recall@5 (12 Golden Queries)** | `0%` | **`100%` (`+100%`)** |
| **Mean Reciprocal Rank (MRR@5)** | `0.000` | **`1.000`** |
| **Avg Hybrid Search Latency** | — | **`543 ms`** |
| **Cross-Workspace Tenant Isolation** | — | **`PASS` (`0` leaks)** |
| **Prompt-Injection Defense** | — | **`PASS` (delimiters + citation filter)** |
| **Citation Groundedness** | — | **`100%`** |
| **Tool Selection & Viewer RBAC Accuracy** | — | **`100%`** |
| **Zod Structured Output Compliance** | — | **`100%`** |

Run the standalone evaluation benchmark anytime from `server/`:
```bash
npm run ai:eval
```

### Gen AI Engineer Resume Highlights
* **Multi-Tenant Hybrid RAG Copilot**: Built BM25 + `gemini-embedding-001` vector retrieval fused via Reciprocal Rank Fusion (RRF) with strict `workspaceId` filtering, improving Recall@5 from `0%` (`$regex` baseline) to `100%` (`MRR@5 = 1.000`) at `543 ms` average latency.
* **HITL Tool-Calling PM Agent & Guardrails**: Engineered an SSE-streaming agent with Zod-validated tool schemas, Human-in-the-Loop mutation approvals, `<task_context>` prompt-injection delimiters, and server-side RBAC enforcement (`100%` tool/RBAC accuracy and `100%` citation groundedness).
* **LLM Observability, Model Routing & Automated Evals**: Implemented tier-based model routing (`gemini-3.1-flash-lite` vs `gemini-3-flash-preview`), embedding caching, per-workspace token/cost telemetry (`AIExecutionLog`), and a CI-ready evaluation dashboard in the Reports module.

### 2. Timezone Configuration
All cron jobs honor the configured timezone (default: `Asia/Kolkata` / Indian Standard Time):
```env
CRON_TIMEZONE=Asia/Kolkata
ENABLE_CRON=true
```

### 3. Idempotency & Duplicate Prevention
- **Deadline Reminders**: Uses `lastDeadlineNotifiedAt` and checks notification history within 24 hours.
- **Overdue Detection**: Uses `lastOverdueNotifiedAt` to prevent duplicate alerts on consecutive hourly scans.
- **Sprint End Reminders**: Uses `lastEndingNotifiedAt` on the `Sprint` model.
- **Atomic Counters**: Project-specific task numbering (e.g., `WEB-102`) increments atomically using MongoDB `$inc`.

### 4. Running Jobs Locally & CLI Runner
Run the safe, standalone job runner without waiting for cron triggers:
```bash
cd server
npm run jobs:test
```
Or run individual jobs:
```bash
npm run jobs:run deadlineReminder
```

---

## 🚢 Production Deployment

### Backend (Render / Railway / Fly.io / AWS ECS)
1. Set Environment Variables:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/taskmanager`
   - `JWT_SECRET=<secure_random_string>`
   - `JWT_REFRESH_SECRET=<secure_random_string>`
   - `CLIENT_URL=https://your-task-manager-app.vercel.app`
   - `ENABLE_CRON=true`
   - `CRON_TIMEZONE=Asia/Kolkata`
   - `NOTIFICATION_RETENTION_DAYS=90`
2. Build command: `npm install`
3. Start command: `node src/server.js`

### Multi-Instance Production Considerations (Horizontal Scaling)
When scaling horizontally across multiple container instances / replicas:
- **Dedicated Worker Node**: Set `ENABLE_CRON=true` on exactly one background worker container / dyno, and `ENABLE_CRON=false` on web-facing API containers.
- **Distributed Locking**: For active-active multi-leader clusters, a distributed lock provider (such as `redlock` with Redis or MongoDB-based leader leases via `agenda`/`bree`) can be integrated into `server/src/jobs/index.js` using the existing modular job wrappers.

### Frontend (Vercel / Netlify / Cloudflare Pages)
1. Build command: `npm run build`
2. Output directory: `dist`
3. Set environment variable: `VITE_API_URL=https://your-backend-api.onrender.com/api`

---

## 📄 License
MIT License. Built for production-quality engineering teams.
