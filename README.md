

# TeamFlow

**A Workspace-Based Project and Task Management Application**

TeamFlow is a full-stack project management application built with Next.js. It helps teams organize projects, manage tasks, collaborate within workspaces, and control team access through role-based permissions.

## Features

### 1. Authentication
- User registration and login.
- Secure password hashing with bcrypt.
- Session management using NextAuth.js.
- Protected dashboard routes.

### 2. Workspace Management
- Create a personal workspace during registration.
- Join an existing workspace through an invitation.
- Manage the active workspace.
- Workspace member management.
- Role-based access control:
  - OWNER
  - ADMIN
  - MEMBER

### 3. Project Management
- Create and manage projects.
- Rename projects.
- Delete projects when they contain no tasks.
- Organize projects within workspaces.
- View project progress.

### 4. Task Management
- Create, update, and delete tasks.
- Assign task priorities:
  - Low
  - Medium
  - High
- Manage task statuses:
  - To Do
  - In Progress
  - Done
- Set task due dates.
- Track completed and pending tasks.

### 5. Workspace Invitations
- Invite users by email.
- Assign ADMIN or MEMBER roles.
- Generate invitation links.
- Accept workspace invitations.
- View invitation history.
- Revoke pending invitations.
- Automatically expire invitations after seven days.

### 6. Team Member Management
- View workspace members.
- Change member roles.
- Remove members from a workspace.
- Enforce OWNER and ADMIN permissions.

### 7. Backup and Restore
- Download project and task backups.
- Restore previously exported data.
- Prevent duplicate backup imports.

### 8. Workspace Activity Feed
Backend implementation includes:
- Project activity tracking.
- Task activity tracking.
- Member activity tracking.
- Invitation activity tracking.
- Workspace-specific activity records.
- Paginated activity API.
- Actor information preserved in activity records.

**Current status:** Backend implemented. Frontend activity feed display is pending.

### 9. Dashboard
- Total project count.
- Total task count.
- Completed task count.
- In-progress task count.
- Pending task count.
- Project progress overview.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack framework |
| React 19 | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| PostgreSQL | Database |
| Prisma ORM 7 | Database access |
| NextAuth.js 5 | Authentication |
| bcryptjs | Password hashing |
| Node.js | Runtime |
| Git & GitHub | Version control |

## Project Structure

```text
teamflow/
│
├── app/
│   ├── api/
│   │   ├── projects/
│   │   └── workspace/
│   │       ├── activities/
│   │       ├── invitations/
│   │       └── members/
│   │
│   ├── lesson2/
│   │   ├── workspace/
│   │   └── DashboardClient.tsx
│   │
│   ├── login/
│   ├── register/
│   └── page.tsx
│
├── lib/
│   ├── prisma.ts
│   ├── workspace.ts
│   └── activity.ts
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma
│
├── app/generated/prisma/
│
├── auth.ts
├── prisma7.config.ts
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

Install the following:

- Node.js
- npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate into the project

```bash
cd teamflow
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the project root.

Configure the PostgreSQL connection string and authentication secrets required by your local environment.

Example:

```env
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/teamflow"
AUTH_SECRET="YOUR_AUTH_SECRET"
```

Replace the placeholders with your actual credentials.

### 5. Set up the database

Apply existing Prisma migrations:

```bash
npx prisma migrate dev
```

Generate the Prisma Client:

```bash
npx prisma generate
```

### 6. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

---

## Development Commands

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build production application |
| `npm run start` | Start production server |
| `npx tsc --noEmit` | Check TypeScript errors |
| `npx prisma validate` | Validate Prisma schema |
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma migrate dev` | Apply development migrations |
| `npx prisma migrate status` | Check migration status |

## Database

TeamFlow uses PostgreSQL with Prisma ORM.

Main database models include:

- User
- Workspace
- WorkspaceMember
- WorkspaceInvitation
- Project
- Task
- DataMigration
- WorkspaceActivity

Database schema:

`prisma/schema.prisma`

Migration history:

`prisma/migrations/`

## Security

TeamFlow includes:

- Authenticated API routes.
- Workspace-level data isolation.
- Role-based authorization.
- Password hashing.
- Invitation token hashing.
- Invitation expiration.
- Protected project and task operations.

## Current Development Status

| Feature | Status |
|---|---|
| Authentication | Implemented |
| Dashboard | Implemented |
| Project management | Implemented |
| Task management | Implemented |
| Workspace management | Implemented |
| Active workspace selection | Implemented |
| Member management | Implemented |
| Workspace invitations | Implemented |
| Backup and restore | Implemented |
| Workspace activity logging | Implemented |
| Activity Feed API | Implemented |
| Activity Feed UI | Pending |
| In-App Notifications | Planned |

## Future Improvements

- In-App Notifications.
- Workspace Activity Feed interface.
- Improved collaboration features.
- Additional dashboard analytics.
- UI and accessibility improvements.
- Automated testing.

## Learning Objectives

This project is also part of a practical full-stack development learning journey, focusing on:

- TypeScript and React.
- Next.js App Router.
- REST API development.
- PostgreSQL database design.
- Prisma ORM.
- Authentication and authorization.
- Multi-tenant workspace architecture.
- Git and GitHub workflows.

---

**TeamFlow — Organize Projects. Manage Tasks. Work Together.**

