
"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import Link from "next/link";

// ==========================================
// 1. TYPESCRIPT DATA STRUCTURES
// ==========================================

export type TaskPriority = "Low" | "Medium" | "High";
export type TaskStatus = "To Do" | "In Progress" | "Done";

export type Task = {
  id: number;
  title: string;
  completed: boolean;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
};

export type Project = {
  id: number;
  name: string;
  tasks: Task[];
};

type WorkspaceMember = {
  id: number;
  userId: number;
  name: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string;
};

type WorkspaceOption = {
  id: number;
  name: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string;
  isActive: boolean;
};

type ProjectStatus = "Pending" | "In Progress" | "Completed";
type TaskSortOption = "Default" | "Priority" | "Due Date" | "Status";

export type ProjectCardProps = {
  project: Project;
  onCompleteTask: (id: number) => void;
  onAddTask: (
    projectId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) => void;
  onChangeTaskStatus: (projectId: number, taskId: number, status: TaskStatus) => void;
  onEditTask: (
    projectId: number,
    taskId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) => void;
  onDeleteTask: (projectId: number, taskId: number) => void;
  onEditProject: (projectId: number, name: string) => void;
  onDeleteProject: (projectId: number) => void;
};

// ==========================================
// 2. INITIAL PROJECT DATA
// ==========================================

const initialProjects: Project[] = [
  {
    id: 1,
    name: "TeamFlow",
    tasks: Array.from({ length: 20 }, (_, index) => ({
      id: index + 1,
      title: `Task ${index + 1}`,
      completed: index < 12,
      status: index < 12 ? "Done" : "To Do",
      priority: "Medium",
      dueDate: "",
    })),
  },
  {
    id: 2,
    name: "Website Redesign",
    tasks: Array.from({ length: 15 }, (_, index) => ({
      id: index + 1,
      title: `Task ${index + 1}`,
      completed: true,
      status: "Done",
      priority: "Medium",
      dueDate: "",
    })),
  },
  {
    id: 3,
    name: "Mobile Application",
    tasks: Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      title: `Task ${index + 1}`,
      completed: false,
      status: "To Do",
      priority: "Medium",
      dueDate: "",
    })),
  },
];

// ==========================================
// 3. DATA VALIDATION AND MIGRATION
// ==========================================

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function migrateProjects(value: unknown): Project[] | null {
  if (!Array.isArray(value)) return null;

  const migratedProjects: Project[] = [];

  for (const project of value) {
    if (
      !isRecord(project) ||
      typeof project.id !== "number" ||
      !Number.isInteger(project.id) ||
      typeof project.name !== "string" ||
      !project.name.trim()
    ) {
      return null;
    }

    if (Array.isArray(project.tasks)) {
      const validTasks: Task[] = [];

      for (const task of project.tasks) {
        if (
          !isRecord(task) ||
          typeof task.id !== "number" ||
          !Number.isInteger(task.id) ||
          typeof task.title !== "string" ||
          !task.title.trim() ||
          typeof task.completed !== "boolean"
        ) {
          return null;
        }

        validTasks.push({
          id: task.id,
          title: task.title,
          completed: task.status === "To Do" || task.status === "In Progress" || task.status === "Done"
            ? task.status === "Done"
            : task.completed,
          status:
            task.status === "To Do" || task.status === "In Progress" || task.status === "Done"
              ? task.status
              : task.completed ? "Done" : "To Do",
          priority:
            task.priority === "Low" ||
            task.priority === "Medium" ||
            task.priority === "High"
              ? task.priority
              : "Medium",
          dueDate:
            typeof task.dueDate === "string"
              ? task.dueDate
              : "",
        });
      }

      migratedProjects.push({
        id: project.id,
        name: project.name.trim(),
        tasks: validTasks,
      });

      continue;
    }

    const totalTasks = project.tasks;
    const completedTasks = project.completedTasks;

    if (
      typeof totalTasks !== "number" ||
      typeof completedTasks !== "number" ||
      !Number.isInteger(totalTasks) ||
      !Number.isInteger(completedTasks) ||
      totalTasks < 0 ||
      completedTasks < 0 ||
      completedTasks > totalTasks
    ) {
      return null;
    }

    migratedProjects.push({
      id: project.id,
      name: project.name.trim(),
      tasks: Array.from({ length: totalTasks }, (_, index) => ({
        id: index + 1,
        title: `Task ${index + 1}`,
        completed: index < completedTasks,
        status: index < completedTasks ? "Done" : "To Do",
        priority: "Medium",
        dueDate: "",
      })),
    });
  }

  return migratedProjects;
}

// ==========================================
// 4. PROJECT NAME VALIDATION
// ==========================================

function validateProjectName(name: string): string | null {
  const trimmedName = name.trim();

  if (!trimmedName) return "Project name is required.";

  if (trimmedName.length < 3) {
    return "Project name must contain at least 3 characters.";
  }

  if (trimmedName.length > 50) {
    return "Project name cannot exceed 50 characters.";
  }

  return null;
}

// ==========================================
// 5. TASK TITLE VALIDATION
// ==========================================

function validateTaskTitle(title: string): string | null {
  const trimmedTitle = title.trim();

  if (!trimmedTitle) {
    return "Task title is required.";
  }

  if (trimmedTitle.length > 100) {
    return "Task title cannot exceed 100 characters.";
  }

  return null;
}

// ==========================================
// 5A. API HELPERS
// ==========================================

async function apiRequest(
  url: string,
  options: RequestInit = {}
): Promise<unknown> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
    },
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.error === "string"
        ? data.error
        : `Request failed (${response.status}).`;

    throw new Error(message);
  }

  return data;
}

// ==========================================
// 5A. TASK DATE AND PRIORITY HELPERS
// ==========================================

function isTaskOverdue(task: Task): boolean {
  if (!task.dueDate || task.completed) return false;

  const now = new Date();
  const today =
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  // ISO date strings can be compared safely in YYYY-MM-DD format.
  return task.dueDate < today;
}

function formatDueDate(date: string): string {
  if (!date) return "";

  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function getPriorityClasses(priority: TaskPriority): string {
  if (priority === "High") {
    return "bg-red-100 text-red-700";
  }

  if (priority === "Low") {
    return "bg-green-100 text-green-700";
  }

  return "bg-amber-100 text-amber-700";
}

function getTaskStatusClasses(status: TaskStatus): string {
  if (status === "Done") return "bg-green-100 text-green-700";
  if (status === "In Progress") return "bg-blue-100 text-blue-700";
  return "bg-slate-200 text-slate-700";
}

// ==========================================
// 6. PROJECT STATUS HELPER
// ==========================================

function getProjectStatus(project: Project): ProjectStatus {
  const totalTasks = project.tasks.length;

  const completedTasks = project.tasks.filter(
    (task) => task.status === "Done"
  ).length;

  if (totalTasks > 0 && completedTasks === totalTasks) {
    return "Completed";
  }

  if (completedTasks === 0) {
    return "Pending";
  }

  return "In Progress";
}

// ==========================================
// 7. PROJECT CARD COMPONENT
// ==========================================

export function ProjectCard({
  project,
  onCompleteTask,
  onAddTask,
  onChangeTaskStatus,
  onEditTask,
  onDeleteTask,
  onEditProject,
  onDeleteProject,
}: ProjectCardProps) {
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] =
    useState<TaskPriority>("Medium");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [taskPriorityFilter, setTaskPriorityFilter] =
    useState<"All" | TaskPriority>("All");
  const [taskSort, setTaskSort] = useState<TaskSortOption>("Default");
  const [taskError, setTaskError] = useState("");

  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState("");
  const [editingTaskPriority, setEditingTaskPriority] =
    useState<TaskPriority>("Medium");
  const [editingTaskDueDate, setEditingTaskDueDate] = useState("");

  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editingProjectName, setEditingProjectName] = useState(project.name);
  const [projectError, setProjectError] = useState("");

  const totalTasks = project.tasks.length;

  const completedTasks = project.tasks.filter(
    (task) => task.status === "Done"
  ).length;

  const progress =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks / totalTasks) * 100);

  const status = getProjectStatus(project);

  function handleAddTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateTaskTitle(newTaskTitle);

    if (validationError) {
      setTaskError(validationError);
      return;
    }

    onAddTask(
      project.id,
      newTaskTitle.trim(),
      newTaskPriority,
      newTaskDueDate
    );

    setNewTaskTitle("");
    setNewTaskPriority("Medium");
    setNewTaskDueDate("");
    setTaskError("");
  }

  function handleEditTask(
    event: React.FormEvent<HTMLFormElement>,
    taskId: number
  ) {
    event.preventDefault();

    const validationError = validateTaskTitle(editingTaskTitle);

    if (validationError) {
      setTaskError(validationError);
      return;
    }

    onEditTask(
      project.id,
      taskId,
      editingTaskTitle.trim(),
      editingTaskPriority,
      editingTaskDueDate
    );

    setEditingTaskId(null);
    setEditingTaskTitle("");
    setEditingTaskPriority("Medium");
    setEditingTaskDueDate("");
    setTaskError("");
  }

  function handleEditProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateProjectName(editingProjectName);

    if (validationError) {
      setProjectError(validationError);
      return;
    }

    onEditProject(project.id, editingProjectName.trim());

    setIsEditingProject(false);
    setProjectError("");
  }

  function handleDeleteProject() {
    if (project.tasks.length > 0) {
      window.alert("Delete all tasks in this project before deleting the project.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete the empty project "${project.name}"? This action cannot be undone.`
    );

    if (confirmed) {
      onDeleteProject(project.id);
    }
  }

  return (
    <>
      {/* PROJECT CARD */}

      <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition-all duration-200 hover:shadow-md sm:p-5">

        {/* PROJECT HEADER */}

        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">

          <div className="min-w-0 flex-1">

            {isEditingProject ? (
              <form onSubmit={handleEditProject} className="space-y-3">

                <input
                  type="text"
                  value={editingProjectName}
                  onChange={(event) => {
                    setEditingProjectName(event.target.value);
                    setProjectError("");
                  }}
                  maxLength={50}
                  autoFocus
                  aria-label="New project name"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                />

                {projectError && (
                  <p className="text-xs text-red-600">
                    {projectError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">

                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                  >
                    Save Name
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingProject(false);
                      setEditingProjectName(project.name);
                      setProjectError("");
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition hover:bg-[var(--muted-background)]"
                  >
                    Cancel
                  </button>

                </div>
              </form>
            ) : (
              <>
                <div className="mb-2 flex flex-wrap items-center gap-2">

                  <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-bold text-[var(--primary)]">
                    PROJECT
                  </span>

                  <span className="text-xs text-[var(--muted)]">
                    ID #{project.id}
                  </span>

                </div>

                <h3 className="break-words text-lg font-bold tracking-tight text-[var(--foreground)] sm:text-xl">
                  {project.name}
                </h3>

                <p className="mt-1 text-sm text-[var(--muted)]">
                  Project workspace and task management
                </p>
              </>
            )}

          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">

<span className="rounded-full bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)]">
  {status}
</span>
            {!isEditingProject && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProjectName(project.name);
                    setIsEditingProject(true);
                    setProjectError("");
                  }}
                  className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={handleDeleteProject}
                  disabled={project.tasks.length > 0}
                  title={project.tasks.length > 0 ? "Delete all tasks before deleting this project" : "Delete project"}
                  className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  Delete
                </button>
              </>
            )}

          </div>

        </div>

        {/* PROJECT PROGRESS */}

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4">

          <div className="mb-3 flex items-center justify-between gap-3">

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Project Progress
              </p>

              <p className="mt-1 text-sm text-[var(--foreground)]">
                {completedTasks} of {totalTasks} tasks completed
              </p>
            </div>

            <span className="text-2xl font-bold tracking-tight text-[var(--primary)]">
              {progress}%
            </span>

          </div>

          <div
            className="h-2.5 overflow-hidden rounded-full bg-[var(--muted-background)]"
            role="progressbar"
            aria-label={`${project.name} completion`}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="mt-2 text-right text-xs text-[var(--muted)]">
            {totalTasks - completedTasks} tasks remaining
          </p>

        </div>

     
      <div className="mt-5">

        <h4 className="mb-3 text-sm font-semibold text-[var(--foreground)]">
          Project Tasks
        </h4>

        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">

          <div>
            <label
              htmlFor={`priority-filter-${project.id}`}
              className="mb-1 block text-xs font-medium text-[var(--muted)]"
            >
              Filter tasks by priority
            </label>

            <select
              id={`priority-filter-${project.id}`}
              value={taskPriorityFilter}
              onChange={(event) =>
                setTaskPriorityFilter(event.target.value as "All" | TaskPriority)
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20"
            >
              <option value="All">All priorities</option>
              <option value="High">High priority</option>
              <option value="Medium">Medium priority</option>
              <option value="Low">Low priority</option>
            </select>
          </div>

          <div>
            <label
              htmlFor={`task-sort-${project.id}`}
              className="mb-1 block text-xs font-medium text-[var(--muted)]"
            >
              Sort tasks
            </label>

            <select
              id={`task-sort-${project.id}`}
              value={taskSort}
              onChange={(event) => setTaskSort(event.target.value as TaskSortOption)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20"
            >
              <option value="Default">Default order</option>
              <option value="Priority">Priority</option>
              <option value="Due Date">Due date</option>
              <option value="Status">Status</option>
            </select>
          </div>

        </div>

        {(() => {
          const visibleTasks = project.tasks
            .filter((task) => taskPriorityFilter === "All" || task.priority === taskPriorityFilter)
            .slice();

          if (taskSort === "Priority") {
            const rank: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };
            visibleTasks.sort((a, b) => rank[a.priority] - rank[b.priority]);
          } else if (taskSort === "Due Date") {
            visibleTasks.sort((a, b) => {
              if (!a.dueDate && !b.dueDate) return 0;
              if (!a.dueDate) return 1;
              if (!b.dueDate) return -1;
              return a.dueDate.localeCompare(b.dueDate);
            });
          } else if (taskSort === "Status") {
            const rank: Record<TaskStatus, number> = { "To Do": 0, "In Progress": 1, Done: 2 };
            visibleTasks.sort((a, b) => rank[a.status] - rank[b.status]);
          }

          return (
            
            <div className="space-y-3">
              {visibleTasks.length === 0 && (
                <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] p-4 text-sm text-[var(--muted)]">
                  No tasks match this priority filter.
                </p>
              )}

              {visibleTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 transition-all duration-200 hover:border-[var(--primary-muted)] hover:shadow-sm"
                >
                  {editingTaskId === task.id ? (
                    <form
                      onSubmit={(event) => handleEditTask(event, task.id)}
                      className="space-y-3"
                    >
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--foreground)]">
                          Task title
                        </label>
                        <input
                          type="text"
                          value={editingTaskTitle}
                          onChange={(event) => {
                            setEditingTaskTitle(event.target.value);
                            setTaskError("");
                          }}
                          maxLength={100}
                          autoFocus
                          aria-label="Edit task title"
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                            Priority
                          </label>
                          <select
                            value={editingTaskPriority}
                            onChange={(event) =>
                              setEditingTaskPriority(event.target.value as TaskPriority)
                            }
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)]"
                          >
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                            Due date
                          </label>
                          <input
                            type="date"
                            value={editingTaskDueDate}
                            onChange={(event) =>
                              setEditingTaskDueDate(event.target.value)
                            }
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="submit"
                          className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                        >
                          Save Changes
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingTaskId(null);
                            setEditingTaskTitle("");
                            setEditingTaskPriority("Medium");
                            setEditingTaskDueDate("");
                            setTaskError("");
                          }}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--muted-background)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-[var(--foreground)]">
                            {task.title}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={task.status}
                            onChange={(event) =>
                              onChangeTaskStatus(
                                project.id,
                                task.id,
                                event.target.value as TaskStatus
                              )
                            }
                            aria-label={`Change status for ${task.title}`}
                            className="max-w-36 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                          >
                            <option value="To Do">To Do</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Done">Done</option>
                          </select>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${getTaskStatusClasses(task.status)}`}
                          >
                            {task.status}
                          </span>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${getPriorityClasses(task.priority)}`}
                          >
                            {task.priority}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                        <div className="text-xs">
                          {task.dueDate ? (
                            <span
                              className={
                                isTaskOverdue(task)
                                  ? "font-semibold text-red-600"
                                  : "text-[var(--muted)]"
                              }
                            >
                              {isTaskOverdue(task) ? "Overdue - " : "Due - "}
                              {formatDueDate(task.dueDate)}
                            </span>
                          ) : (
                            <span className="text-[var(--muted)]">
                              No due date
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTaskId(task.id);
                              setEditingTaskTitle(task.title);
                              setEditingTaskPriority(task.priority);
                              setEditingTaskDueDate(task.dueDate);
                              setTaskError("");
                            }}
                            aria-label={`Edit ${task.title}`}
                            title="Edit task"
                            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Are you sure you want to delete "${task.title}"?`
                                )
                              ) {
                                onDeleteTask(project.id, task.id);
                              }
                            }}
                            aria-label={`Delete ${task.title}`}
                            title="Delete task"
                            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

          );
        })()}

        {/* TASK ERROR */}

        {taskError && (
          <p className="mt-2 text-sm text-red-600">
            {taskError}
          </p>
        )}

        
        {/* ADD TASK FORM */}

        <form
          onSubmit={handleAddTask}
          className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4"
        >
          <div className="mb-3">
            <h4 className="text-sm font-bold text-[var(--foreground)]">
              Add a New Task
            </h4>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Create a task and set its priority and due date.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Task title
              </label>
              <input
                type="text"
                value={newTaskTitle}
                onChange={(event) => {
                  setNewTaskTitle(event.target.value);
                  setTaskError("");
                }}
                placeholder="Enter a new task"
                maxLength={100}
                aria-label="New task title"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Priority
              </label>
              <select
                value={newTaskPriority}
                onChange={(event) =>
                  setNewTaskPriority(event.target.value as TaskPriority)
                }
                aria-label="New task priority"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
              >
                <option value="Low">Low priority</option>
                <option value="Medium">Medium priority</option>
                <option value="High">High priority</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Due date
              </label>
              <input
                type="date"
                value={newTaskDueDate}
                onChange={(event) => setNewTaskDueDate(event.target.value)}
                aria-label="New task due date"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
              >
                + Add Task
              </button>
            </div>
          </div>
        </form>

      </div>

{/* COMPLETE ONE TASK */}

<button
  type="button"
  onClick={() => onCompleteTask(project.id)}
  disabled={completedTasks >= totalTasks}
  className="mt-4 w-full rounded-lg border border-[var(--primary)] bg-[var(--primary-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-white disabled:cursor-not-allowed disabled:border-[var(--border)] disabled:bg-[var(--muted-background)] disabled:text-[var(--muted)] sm:w-auto"
>
  Complete One Task
</button>

       </div>
    </>
  );
}

// ==========================================
// 8. MAIN DASHBOARD
// ==========================================

export default function LessonTwoPage() {

  // THEME PREFERENCE
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const savedTheme = localStorage.getItem("teamflow-theme");

    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle(
        "dark",
        savedTheme === "dark"
      );
    }
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";

    setTheme(nextTheme);

    document.documentElement.classList.toggle(
      "dark",
      nextTheme === "dark"
    );

    localStorage.setItem("teamflow-theme", nextTheme);
  }

  const [projects, setProjects] =
    useState<Project[]>(initialProjects);

    // ACTIVE WORKSPACE STATE
const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
const [activeWorkspaceId, setActiveWorkspaceId] = useState<number | null>(null);
const [workspaceLoading, setWorkspaceLoading] = useState(true);
const [workspaceSwitching, setWorkspaceSwitching] = useState(false);
const [workspaceError, setWorkspaceError] = useState("");

    // WORKSPACE MEMBERS STATE
const [members, setMembers] = useState<WorkspaceMember[]>([]);
const [currentUserRole, setCurrentUserRole] = useState<
  "OWNER" | "ADMIN" | "MEMBER" | null
>(null);
const [membersLoading, setMembersLoading] = useState(true);
const [membersError, setMembersError] = useState("");
const [memberActionLoading, setMemberActionLoading] = useState<number | null>(null);
const [memberActionError, setMemberActionError] = useState("");

// WORKSPACE INVITATION STATE
const [invitationEmail, setInvitationEmail] = useState("");
const [invitationRole, setInvitationRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
const [invitationLoading, setInvitationLoading] = useState(false);
const [invitationError, setInvitationError] = useState("");
const [invitationLink, setInvitationLink] = useState("");
const [invitationCopied, setInvitationCopied] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notification, setNotification] = useState("");

  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notification]);

  // ========================================
  // BACKUP AND RESTORE STATE
  // ========================================

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [backupPreview, setBackupPreview] = useState<{
    projects: Project[];
    totalProjects: number;
    totalTasks: number;
  } | null>(null);
  const [backupMessage, setBackupMessage] = useState("");
  const [backupError, setBackupError] = useState("");

  const [isLoaded, setIsLoaded] = useState(false);
  const [apiError, setApiError] = useState("");

  // ========================================
  // 9. LOAD PROJECTS FROM POSTGRESQL
  // ========================================

  async function loadProjectsFromApi() {
    const data = await apiRequest("/api/projects", {
      method: "GET",
      cache: "no-store",
    });

    // GET /api/projects returns a direct array, not an object wrapper.
    const migrated = migrateProjects(data);

    if (migrated === null) {
      throw new Error("The server returned project data in an unexpected format.");
    }

    setProjects(migrated);
  }

  // ========================================
// LOAD USER WORKSPACES
// ========================================

async function loadWorkspacesFromApi() {
  try {
    setWorkspaceLoading(true);
    setWorkspaceError("");

    const data = await apiRequest("/api/workspace", {
      method: "GET",
      cache: "no-store",
    });

    if (
      !isRecord(data) ||
      !Array.isArray(data.workspaces) ||
      !(
        data.activeWorkspaceId === null ||
        typeof data.activeWorkspaceId === "number"
      )
    ) {
      throw new Error("Unexpected workspace response.");
    }

    const validWorkspaces: WorkspaceOption[] = [];

    for (const workspace of data.workspaces) {
      if (
        !isRecord(workspace) ||
        typeof workspace.id !== "number" ||
        typeof workspace.name !== "string" ||
        !["OWNER", "ADMIN", "MEMBER"].includes(
          String(workspace.role)
        ) ||
        typeof workspace.joinedAt !== "string" ||
        typeof workspace.isActive !== "boolean"
      ) {
        throw new Error("Invalid workspace data received from the server.");
      }

      validWorkspaces.push({
        id: workspace.id,
        name: workspace.name,
        role: workspace.role as "OWNER" | "ADMIN" | "MEMBER",
        joinedAt: workspace.joinedAt,
        isActive: workspace.isActive,
      });
    }

    setWorkspaces(validWorkspaces);
    setActiveWorkspaceId(data.activeWorkspaceId);
  } catch (requestError) {
    setWorkspaceError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to load your workspaces."
    );

    throw requestError;
  } finally {
    setWorkspaceLoading(false);
  }
}

// ========================================
// SWITCH ACTIVE WORKSPACE
// ========================================

async function switchWorkspace(workspaceId: number) {
  if (
    workspaceSwitching ||
    workspaceId === activeWorkspaceId
  ) {
    return;
  }

  try {
    setWorkspaceSwitching(true);
    setWorkspaceError("");

    // Ask the backend to change the active workspace.
    const data = await apiRequest("/api/workspace", {
      method: "POST",
      body: JSON.stringify({ workspaceId }),
    });

    if (
      !isRecord(data) ||
      typeof data.activeWorkspaceId !== "number" ||
      data.activeWorkspaceId !== workspaceId ||
      typeof data.activeWorkspaceName !== "string"
    ) {
      throw new Error("The server returned an unexpected workspace response.");
    }

    // Clear the previous workspace's data immediately.
    setProjects([]);
    setMembers([]);
    setCurrentUserRole(null);

    // Update the selected workspace.
    setActiveWorkspaceId(data.activeWorkspaceId);

    // Refresh all workspace-specific information.
    await Promise.all([
      loadProjectsFromApi(),
      loadMembersFromApi(),
      loadWorkspacesFromApi(),
    ]);

    setNotification(
      `Switched to ${data.activeWorkspaceName}.`
    );
  } catch (requestError) {
    console.error("Unable to switch workspace:", requestError);

    setWorkspaceError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to switch workspace."
    );

    // Try to restore the current workspace's data.
    try {
      await Promise.all([
        loadProjectsFromApi(),
        loadMembersFromApi(),
        loadWorkspacesFromApi(),
      ]);
    } catch (reloadError) {
      console.error(
        "Unable to reload workspace data:",
        reloadError
      );
    }
  } finally {
    setWorkspaceSwitching(false);
  }
}

// ========================================
// LOAD WORKSPACE MEMBERS
// ========================================

async function loadMembersFromApi() {
  try {
    setMembersLoading(true);
    setMembersError("");

    const data = await apiRequest("/api/workspace/members", {
      method: "GET",
      cache: "no-store",
    });

  if (
  !isRecord(data) ||
  !Array.isArray(data.members) ||
  !isRecord(data.currentUser) ||
  typeof data.currentUser.userId !== "number" ||
  !["OWNER", "ADMIN", "MEMBER"].includes(
    String(data.currentUser.role)
  )
) {
  throw new Error("Unexpected workspace members response.");
}

// Store the logged-in user's workspace role.
setCurrentUserRole(
  data.currentUser.role as "OWNER" | "ADMIN" | "MEMBER"
);

    const validMembers: WorkspaceMember[] = [];

    for (const member of data.members) {
      if (
        !isRecord(member) ||
        typeof member.id !== "number" ||
        typeof member.userId !== "number" ||
        typeof member.name !== "string" ||
        typeof member.email !== "string" ||
        !["OWNER", "ADMIN", "MEMBER"].includes(
          String(member.role)
        ) ||
        typeof member.joinedAt !== "string"
      ) {
        throw new Error("Invalid workspace member data.");
      }

      validMembers.push({
        id: member.id,
        userId: member.userId,
        name: member.name,
        email: member.email,
        role: member.role as WorkspaceMember["role"],
        joinedAt: member.joinedAt,
      });
    }

    setMembers(validMembers);
  } catch (requestError) {
    console.error("Unable to load workspace members:", requestError);

    setMembersError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to load workspace members."
    );
  } finally {
    setMembersLoading(false);
  }
}


// ==========================================
// UPDATE WORKSPACE MEMBER ROLE
// ==========================================

async function updateWorkspaceMemberRole(
  memberId: number,
  newRole: "ADMIN" | "MEMBER"
) {
  try {
    setMemberActionLoading(memberId);
    setMemberActionError("");

    await apiRequest(`/api/workspace/members/${memberId}`, {
      method: "PATCH",
      body: JSON.stringify({
        role: newRole,
      }),
    });

    await loadMembersFromApi();
  } catch (requestError) {
    console.error("Unable to update member role:", requestError);

    setMemberActionError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to update member role."
    );
  } finally {
    setMemberActionLoading(null);
  }
}


// ==========================================
// REMOVE WORKSPACE MEMBER
// ==========================================

async function removeWorkspaceMember(
  memberId: number,
  memberName: string
) {
  const confirmed = window.confirm(
    `Are you sure you want to remove ${memberName} from this workspace?`
  );

  if (!confirmed) {
    return;
  }

  try {
    setMemberActionLoading(memberId);
    setMemberActionError("");

    await apiRequest(`/api/workspace/members/${memberId}`, {
      method: "DELETE",
    });

    await loadMembersFromApi();
  } catch (requestError) {
    console.error("Unable to remove workspace member:", requestError);

    setMemberActionError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to remove workspace member."
    );
  } finally {
    setMemberActionLoading(null);
  }
}



// ==========================================
// CREATE WORKSPACE INVITATION
// ==========================================

async function createWorkspaceInvitation() {
  try {
    setInvitationLoading(true);
    setInvitationError("");
    setInvitationLink("");
    setInvitationCopied(false);

    const data = await apiRequest("/api/workspace/invitations", {
      method: "POST",
      body: JSON.stringify({
        email: invitationEmail.trim(),
        role: invitationRole,
      }),
    });

    if (
      !isRecord(data) ||
      typeof data.invitationPath !== "string" ||
      !data.invitationPath.startsWith("/invite/")
    ) {
      throw new Error("Unexpected invitation response.");
    }

    const fullInvitationLink =
      `${window.location.origin}${data.invitationPath}`;

    setInvitationLink(fullInvitationLink);
    setInvitationEmail("");
  } catch (requestError) {
    console.error("Unable to create invitation:", requestError);

    setInvitationError(
      requestError instanceof Error
        ? requestError.message
        : "Unable to create invitation."
    );
  } finally {
    setInvitationLoading(false);
  }
}

// ==========================================
// COPY INVITATION LINK
// ==========================================

async function copyInvitationLink() {
  try {
    await navigator.clipboard.writeText(invitationLink);
    setInvitationCopied(true);
  } catch {
    setInvitationError(
      "Unable to copy automatically. Please select and copy the link manually."
    );
  }
}



  useEffect(() => {
    let cancelled = false;

    async function initializeDashboard() {
      try {
        // Load the user's workspaces first.
        await loadWorkspacesFromApi();

        if (cancelled) return;

        // Load projects and members after workspace resolution.
await Promise.all([
  loadProjectsFromApi(),
  loadMembersFromApi(),
]);

if (!cancelled) {
  setApiError("");
}
      } catch (requestError) {
        console.error(
          "Unable to initialize the dashboard:",
          requestError
        );

        if (!cancelled) {
          // Never show another workspace's local project data.
          setProjects([]);

          setApiError(
            requestError instanceof Error
              ? `Unable to load workspace data: ${requestError.message}`
              : "Unable to load workspace data."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoaded(true);
        }
      }
    }

    initializeDashboard();

    return () => {
      cancelled = true;
    };
  }, []);  



  // ========================================
  // 11. DASHBOARD STATISTICS
  // ========================================

  const totalProjects = projects.length;

  const totalTasks = projects.reduce(
    (total, project) => total + project.tasks.length,
    0
  );

  const completedTasks = projects.reduce(
    (total, project) =>
      total +
      project.tasks.filter((task) => task.status === "Done").length,
    0
  );


const inProgressTasks = projects.reduce(
  (total, project) =>
    total +
    project.tasks.filter((task) => task.status === "In Progress").length,
  0
);

const todoTasks = projects.reduce(
  (total, project) =>
    total +
    project.tasks.filter((task) => task.status === "To Do").length,
  0
);

const highPriorityTasks = projects.reduce(
  (total, project) =>
    total +
    project.tasks.filter((task) => task.priority === "High").length,
  0
);

const mediumPriorityTasks = projects.reduce(
  (total, project) =>
    total +
    project.tasks.filter((task) => task.priority === "Medium").length,
  0
);

const lowPriorityTasks = projects.reduce(
  (total, project) =>
    total +
    project.tasks.filter((task) => task.priority === "Low").length,
  0
);

const completionRate =
  totalTasks === 0
    ? 0
    : Math.round((completedTasks / totalTasks) * 100);


const completedStop =
  totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

const inProgressStop =
  totalTasks > 0
    ? ((completedTasks + inProgressTasks) / totalTasks) * 100
    : 0;

const priorityTotal =
  highPriorityTasks + mediumPriorityTasks + lowPriorityTasks;

const highPriorityStop =
  priorityTotal > 0
    ? (highPriorityTasks / priorityTotal) * 100
    : 0;

const mediumPriorityStop =
  priorityTotal > 0
    ? ((highPriorityTasks + mediumPriorityTasks) / priorityTotal) * 100
    : 0;


  // ========================================
  // 12. SEARCH AND FILTER PROJECTS
  // ========================================

  const filteredProjects = projects.filter((project) => {
    const matchesSearch = project.name
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase());

    const matchesStatus =
      statusFilter === "All" ||
      getProjectStatus(project) === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // ========================================
  // 13. SHARED DATABASE MUTATION HANDLER
  // ========================================

  async function runDatabaseMutation(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    successMessage: string,
    body?: Record<string, unknown>
  ) {
    try {
      setApiError("");

      await apiRequest(url, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      // Reload the authoritative database state after every successful change.
      await loadProjectsFromApi();
      setNotification(successMessage);
    } catch (requestError) {
      console.error("Database operation failed:", requestError);
      setApiError(
        requestError instanceof Error
          ? requestError.message
          : "The database operation failed. Please try again."
      );
    }
  }

  // ========================================
  // BACKUP: EXPORT PROJECTS AND TASKS
  // ========================================

  async function exportBackup() {
    setIsExporting(true);
    setBackupError("");
    setBackupMessage("");

    try {
      // Fetch the latest data directly from PostgreSQL.
      const data = await apiRequest("/api/projects", {
        method: "GET",
        cache: "no-store",
      });

      // Validate the server response.
      const validatedProjects = migrateProjects(data);

      if (validatedProjects === null) {
        throw new Error("The server returned invalid project data.");
      }

      // Create a backup document.
      const backup = {
        application: "TeamFlow",
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        projects: validatedProjects,
      };

      // Convert the backup into a downloadable JSON file.
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], {
        type: "application/json",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `teamflow-backup-${date}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setBackupMessage(
        `Backup downloaded successfully: ${validatedProjects.length} projects and ${validatedProjects.reduce(
          (total, project) => total + project.tasks.length,
          0
        )} tasks.`
      );
    } catch (requestError) {
      console.error("Backup export failed:", requestError);

      setBackupError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to export the backup."
      );
    } finally {
      setIsExporting(false);
    }
  }

  // ========================================
  // BACKUP: VALIDATE AND PREVIEW FILE
  // ========================================

  async function previewBackup(file: File) {
    setBackupFile(file);
    setBackupPreview(null);
    setBackupError("");
    setBackupMessage("");

    try {
      if (!file.name.toLowerCase().endsWith(".json")) {
        throw new Error("Please select a JSON backup file.");
      }

      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        throw new Error("The backup file must be between 1 byte and 10 MB.");
      }

      const fileText = await file.text();
      const parsed: unknown = JSON.parse(fileText);

      let projectData: unknown = parsed;

      if (isRecord(parsed)) {
        if (
          parsed.application !== "TeamFlow" ||
          parsed.backupVersion !== 1 ||
          !("projects" in parsed)
        ) {
          throw new Error("This is not a supported TeamFlow backup.");
        }

        projectData = parsed.projects;
      }

      const validatedProjects = migrateProjects(projectData);

      if (
        validatedProjects === null ||
        validatedProjects.length === 0 ||
        validatedProjects.length > 100
      ) {
        throw new Error("The backup contains invalid or unsupported project data.");
      }

      const totalTasks = validatedProjects.reduce(
        (total, project) => total + project.tasks.length,
        0
      );

      setBackupPreview({
        projects: validatedProjects,
        totalProjects: validatedProjects.length,
        totalTasks,
      });

      setBackupMessage("Backup validated successfully. Review the preview before restoring.");
    } catch (requestError) {
      console.error("Backup validation failed:", requestError);

      setBackupFile(null);

      setBackupError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to read this backup file."
      );
    }
  }

  
  // ========================================
  // BACKUP: RESTORE PROJECTS AND TASKS
  // ========================================

  async function restoreBackup() {
    if (!backupPreview) {
      setBackupError("Please select and validate a backup first.");
      return;
    }

    const confirmed = window.confirm(
      `Restore ${backupPreview.totalProjects} projects and ${backupPreview.totalTasks} tasks?\n\nThis will ADD them to your current workspace. Existing projects will not be deleted.`
    );

    if (!confirmed) return;

    setIsImporting(true);
    setBackupError("");
    setBackupMessage("");

    try {
      const importProjects = backupPreview.projects.map((project) => ({
        name: project.name,
        tasks: project.tasks.map((task) => ({
          title: task.title,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate,
        })),
      }));

      // Generate a consistent fingerprint for this backup.
      const backupContent = JSON.stringify(importProjects);

      const hashBuffer = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(backupContent)
      );

      const migrationId = Array.from(new Uint8Array(hashBuffer))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");

      const result = await apiRequest("/api/projects/import", {
        method: "POST",
        body: JSON.stringify({
          migrationId,
          projects: importProjects,
        }),
      });

      if (!isRecord(result)) {
        throw new Error("The server returned an unexpected import response.");
      }

      if (result.alreadyImported === true) {
        throw new Error("This backup has already been imported.");
      }

      await loadProjectsFromApi();

      setBackupMessage(
        `Restore completed successfully: ${backupPreview.totalProjects} projects and ${backupPreview.totalTasks} tasks imported.`
      );

      setBackupFile(null);
      setBackupPreview(null);
    } catch (requestError) {
      console.error("Backup restoration failed:", requestError);

      setBackupError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to restore this backup."
      );
    } finally {
      setIsImporting(false);
    }
  }



  // ========================================
  // 14. ADD PROJECT
  // ========================================

  function addProject() {
    const validationError = validateProjectName(projectName);

    if (validationError) {
      setError(validationError);
      return;
    }

    void runDatabaseMutation("/api/projects", "POST", "Project created successfully.", {
      name: projectName.trim(),
    });

    setProjectName("");
    setError("");
  }

  // ========================================
  // 15. EDIT PROJECT NAME
  // ========================================

  function editProject(projectId: number, name: string) {
    void runDatabaseMutation(`/api/projects/${projectId}`, "PATCH", "Project name updated successfully.", { name });
  }

  // ========================================
  // 16. DELETE PROJECT (EMPTY PROJECTS ONLY)
  // ========================================

  function deleteProject(projectId: number) {
    const project = projects.find((item) => item.id === projectId);

    if (!project) return;

    if (project.tasks.length > 0) {
      setApiError("Delete all tasks before deleting this project.");
      return;
    }

    void runDatabaseMutation(`/api/projects/${projectId}`, "DELETE", "Project deleted successfully.");
  }

  // ========================================
  // 17. ADD INDIVIDUAL TASK
  // ========================================

  function addTask(
    projectId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) {
    void runDatabaseMutation(`/api/projects/${projectId}/tasks`, "POST", "Task added successfully.", {
      title,
      priority,
      dueDate: dueDate || null,
    });
  }

  // ========================================
  // 18. CHANGE TASK STATUS
  // ========================================

  function changeTaskStatus(
    projectId: number,
    taskId: number,
    status: TaskStatus
  ) {
    void runDatabaseMutation(
      `/api/projects/${projectId}/tasks/${taskId}`,
      "PATCH",
      `Task status changed to ${status}.`,
      { status }
    );
  }

  // ========================================
  // 19. EDIT INDIVIDUAL TASK
  // ========================================

  function editTask(
    projectId: number,
    taskId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) {
    void runDatabaseMutation(
      `/api/projects/${projectId}/tasks/${taskId}`,
      "PATCH",
      "Task updated successfully.",
      { title, priority, dueDate: dueDate || null }
    );
  }

  // ========================================
  // 20. DELETE INDIVIDUAL TASK
  // ========================================

  function deleteTask(projectId: number, taskId: number) {
    void runDatabaseMutation(
      `/api/projects/${projectId}/tasks/${taskId}`,
      "DELETE",
      "Task deleted successfully."
    );
  }

  // ========================================
  // 21. COMPLETE ONE TASK
  // ========================================

  function completeTask(projectId: number) {
    const project = projects.find((item) => item.id === projectId);
    const nextTask = project?.tasks.find((task) => task.status !== "Done");

    if (!nextTask) return;

    void runDatabaseMutation(
      `/api/projects/${projectId}/tasks/${nextTask.id}`,
      "PATCH",
      "Task marked as done.",
      { status: "Done" }
    );
  }

  // ========================================
  // 21. DASHBOARD UI
  // ========================================

  return (
    <main className="teamflow-dashboard min-h-screen overflow-x-hidden bg-slate-100 p-3 sm:p-6 md:p-8">

      <div className="mx-auto w-full max-w-6xl min-w-0">

      
{/* DASHBOARD HEADER */}

<div className="mb-8 flex flex-col gap-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-7 lg:flex-row lg:items-start lg:justify-between">

  {/* BRANDING AND WORKSPACE */}

  <div className="min-w-0 flex-1">

    <div className="mb-3 flex items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)] text-xl font-bold text-white shadow-sm">
        T
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--primary-muted)]">
          TeamFlow Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
          Dashboard
        </h1>
      </div>
    </div>

    <p className="mt-2 text-sm text-[var(--muted)] sm:text-base">
      Manage your projects and monitor your team's progress.
    </p>

    {/* ACTIVE WORKSPACE SELECTOR */}

    <div className="mt-6 max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4">

      <label
        htmlFor="activeWorkspace"
        className="mb-2 block text-sm font-semibold text-[var(--foreground)]"
      >
        Active Workspace
      </label>

      <select
        id="activeWorkspace"
        value={activeWorkspaceId ?? ""}
        onChange={(event) => {
          const selectedWorkspaceId = Number(event.target.value);

          if (
            Number.isSafeInteger(selectedWorkspaceId) &&
            selectedWorkspaceId > 0
          ) {
            void switchWorkspace(selectedWorkspaceId);
          }
        }}
        disabled={
          workspaceLoading ||
          workspaceSwitching ||
          workspaces.length === 0
        }
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-sm font-medium text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {workspaceLoading ? (
          <option value="">Loading workspaces...</option>
        ) : workspaces.length === 0 ? (
          <option value="">No workspaces available</option>
        ) : (
          workspaces.map((workspace) => (
            <option key={workspace.id} value={workspace.id}>
              {workspace.name} ({workspace.role})
            </option>
          ))
        )}
      </select>

      <div className="mt-4">
  <Link
    href="/lesson2/workspace"
    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
  >
    <span>⚙</span>
    Workspace Management
    <span>→</span>
  </Link>
</div>

      <div className="mt-3 flex items-center justify-between gap-2">

        <p className="text-xs font-medium text-[var(--muted)]">
          Role: {
            workspaces.find(
              (workspace) => workspace.id === activeWorkspaceId
            )?.role ?? "Workspace member"
          }
        </p>

        {workspaceSwitching && (
          <span className="text-xs font-semibold text-[var(--primary-muted)]">
            Switching workspace...
          </span>
        )}

      </div>

      {workspaceError && (
        <p className="mt-2 text-sm text-red-600">
          {workspaceError}
        </p>
      )}

    </div>
  </div>

  {/* ACTION BUTTONS */}

  <div className="flex flex-wrap items-center gap-3 lg:justify-end">

    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] shadow-sm transition hover:border-[var(--primary-muted)] hover:bg-[var(--primary-soft)]"
    >
      <span aria-hidden="true">
        {theme === "light" ? "Moon" : "Sun"}
      </span>

      {theme === "light" ? "Dark Mode" : "Light Mode"}
    </button>

    <button
      type="button"
      onClick={() => signOut({ redirectTo: "/login" })}
      className="rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)]"
    >
      Logout
    </button>

  </div>

</div>


        {!isLoaded ? (

          <p className="text-slate-500">
            Loading projects...
          </p>

        ) : (

          <>

                       {notification && (
              <div
                role="status"
                aria-live="polite"
                className="mb-5 rounded-xl border border-green-200 bg-[var(--success-soft)] p-4 text-sm font-medium text-[var(--success)] shadow-sm"
              >
                {notification}
              </div>
            )}

            {apiError && (
              <div
                className="mb-5 rounded-xl border border-red-200 bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)] shadow-sm"
                role="alert"
              >
                {apiError}
              </div>
            )}

            {/* DASHBOARD STATISTICS */}


{/* DASHBOARD STATISTICS */}

<div className="mb-8">

  <div className="mb-5">
    <h2 className="text-lg font-bold text-[var(--foreground)]">
      Overview
    </h2>
    <p className="mt-1 text-sm text-[var(--muted)]">
      A quick summary of your workspace activity.
    </p>
  </div>

  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">

    {/* TOTAL PROJECTS */}

    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="absolute left-0 top-0 h-full w-1 bg-[var(--primary)]" />

      <p className="text-sm font-medium text-[var(--muted)]">
        Total Projects
      </p>

      <h3 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">
        {totalProjects}
      </h3>

      <p className="mt-2 text-xs font-semibold text-[var(--primary-muted)]">
        Workspace projects
      </p>
    </div>

    {/* TOTAL TASKS */}

    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="absolute left-0 top-0 h-full w-1 bg-slate-400" />

      <p className="text-sm font-medium text-[var(--muted)]">
        Total Tasks
      </p>

      <h3 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">
        {totalTasks}
      </h3>

      <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
        Across all projects
      </p>
    </div>

    {/* COMPLETED TASKS */}

    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="absolute left-0 top-0 h-full w-1 bg-green-500" />

      <p className="text-sm font-medium text-[var(--muted)]">
        Completed Tasks
      </p>

      <h3 className="mt-3 text-3xl font-bold tracking-tight text-[var(--success)]">
        {completedTasks}
      </h3>

      <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
        Successfully completed
      </p>
    </div>

    {/* IN PROGRESS */}

    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="absolute left-0 top-0 h-full w-1 bg-amber-500" />

      <p className="text-sm font-medium text-[var(--muted)]">
        In Progress
      </p>

     <h3 className="mt-3 text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
  {inProgressTasks}
</h3>

      <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
        Currently being worked on
      </p>
    </div>

    {/* TO DO */}

    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="absolute left-0 top-0 h-full w-1 bg-[var(--primary-muted)]" />

      <p className="text-sm font-medium text-[var(--muted)]">
        To Do
      </p>

     <h3 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">
  {todoTasks}
</h3>

      <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
        Waiting to be started
      </p>
    </div>

  </div>
</div>



{/* ANALYTICS SECTION */}

<section className="mb-8 space-y-5">

  {/* SECTION HEADER */}

  <div>
    <h2 className="text-xl font-bold text-[var(--foreground)]">
      Workspace Analytics
    </h2>
    <p className="mt-1 text-sm text-[var(--muted)]">
      Visual insights into task completion, priorities and project progress.
    </p>
  </div>

  {/* DONUT CHARTS */}

  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

    {/* TASK STATUS */}

    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">

      <h3 className="text-base font-semibold text-[var(--foreground)]">
        Task Status
      </h3>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:justify-around">

        <div
          role="img"
          aria-label={`Task completion: ${completionRate}%`}
          className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              totalTasks > 0
                ? `conic-gradient(#16a34a 0% ${completedStop}%, #d97706 ${completedStop}% ${inProgressStop}%, var(--primary) ${inProgressStop}% 100%)`
                : "conic-gradient(var(--border) 0% 100%)",
          }}
        >
          <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-[var(--surface)]">
            <span className="text-3xl font-bold text-[var(--foreground)]">
              {completionRate}%
            </span>
            <span className="text-xs text-[var(--muted)]">
              Completed
            </span>
          </div>
        </div>

        <div className="w-full space-y-4 sm:w-auto">

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-green-600" />
              <span className="text-sm text-[var(--muted)]">Completed</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {completedTasks}
            </span>
          </div>

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-500" />
              <span className="text-sm text-[var(--muted)]">In Progress</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {inProgressTasks}
            </span>
          </div>

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[var(--primary)]" />
              <span className="text-sm text-[var(--muted)]">To Do</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {todoTasks}
            </span>
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <p className="text-xs text-[var(--muted)]">
              Total tasks: <strong>{totalTasks}</strong>
            </p>
          </div>

        </div>
      </div>
    </div>

    {/* PRIORITY DISTRIBUTION */}

    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">

      <h3 className="text-base font-semibold text-[var(--foreground)]">
        Priority Distribution
      </h3>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:justify-around">

        <div
          role="img"
          aria-label="Task priority distribution"
          className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              priorityTotal > 0
                ? `conic-gradient(#dc2626 0% ${highPriorityStop}%, #d97706 ${highPriorityStop}% ${mediumPriorityStop}%, #64748b ${mediumPriorityStop}% 100%)`
                : "conic-gradient(var(--border) 0% 100%)",
          }}
        >
          <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-[var(--surface)]">
            <span className="text-3xl font-bold text-[var(--foreground)]">
              {priorityTotal}
            </span>
            <span className="text-xs text-[var(--muted)]">
              Priorities
            </span>
          </div>
        </div>

        <div className="w-full space-y-4 sm:w-auto">

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-600" />
              <span className="text-sm text-[var(--muted)]">High</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {highPriorityTasks}
            </span>
          </div>

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-500" />
              <span className="text-sm text-[var(--muted)]">Medium</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {mediumPriorityTasks}
            </span>
          </div>

          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-slate-500" />
              <span className="text-sm text-[var(--muted)]">Low</span>
            </div>
            <span className="font-semibold text-[var(--foreground)]">
              {lowPriorityTasks}
            </span>
          </div>

        </div>
      </div>
    </div>

  </div>

  {/* PROJECT PROGRESS */}

  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">

    <h3 className="text-base font-semibold text-[var(--foreground)]">
      Project Progress
    </h3>

    <p className="mt-1 text-sm text-[var(--muted)]">
      Compare completion across your projects.
    </p>

    <div className="mt-6 space-y-5">

      {projects.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No projects available yet.
        </p>
      ) : (
        projects.map((project) => {
          const projectTotalTasks = project.tasks.length;

          const projectCompletedTasks = project.tasks.filter(
            (task) => task.status === "Done"
          ).length;

          const projectProgress =
            projectTotalTasks > 0
              ? Math.round(
                  (projectCompletedTasks / projectTotalTasks) * 100
                )
              : 0;

          return (
            <div key={project.id}>

              <div className="mb-2 flex items-center justify-between gap-3">

                <span className="truncate text-sm font-medium text-[var(--foreground)]">
                  {project.name}
                </span>

                <span className="shrink-0 text-sm font-semibold text-[var(--muted)]">
                  {projectProgress}%
                </span>

              </div>

              <div className="h-2.5 overflow-hidden rounded-full bg-[var(--border)]">

                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                  style={{ width: `${projectProgress}%` }}
                />

              </div>

              <p className="mt-1 text-xs text-[var(--muted)]">
                {projectCompletedTasks} of {projectTotalTasks} tasks completed
              </p>

            </div>
          );
        })
      )}

    </div>
  </div>

</section>

{/* END ANALYTICS SECTION */}


{/* BACKUP AND RESTORE */}

<section className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-7">

  {/* SECTION HEADER */}

  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] font-bold text-[var(--primary-muted)]">
          B
        </div>

        <h2 className="text-xl font-bold text-[var(--foreground)]">
          Backup & Restore
        </h2>
      </div>

      <p className="mt-2 text-sm text-[var(--muted)]">
        Protect your workspace data and restore projects when needed.
      </p>
    </div>

    <span className="w-fit rounded-full bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-muted)]">
      JSON Backup
    </span>

  </div>

  <div className="grid gap-5 md:grid-cols-2">

    {/* EXPORT BACKUP */}

    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-5">

      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-lg font-bold text-[var(--primary-muted)]">
        ↓
      </div>

      <h3 className="text-base font-bold text-[var(--foreground)]">
        Download Backup
      </h3>

      <p className="mt-2 min-h-12 text-sm leading-6 text-[var(--muted)]">
        Download all current projects and tasks from PostgreSQL as a JSON file.
      </p>

      <button
        type="button"
        onClick={() => void exportBackup()}
        disabled={isExporting || isImporting}
        className="mt-5 w-full rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {isExporting ? "Preparing Backup..." : "Download Backup"}
      </button>

    </div>

    {/* IMPORT BACKUP */}

    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-5">

      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-lg font-bold text-[var(--primary-muted)]">
        ↑
      </div>

      <h3 className="text-base font-bold text-[var(--foreground)]">
        Restore Backup
      </h3>

      <p className="mt-2 min-h-12 text-sm leading-6 text-[var(--muted)]">
        Select a previously downloaded TeamFlow JSON backup and review its contents.
      </p>

      <input
        type="file"
        accept=".json,application/json"
        disabled={isImporting || isExporting}
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            void previewBackup(file);
          } else {
            setBackupFile(null);
            setBackupPreview(null);
          }
        }}
        aria-label="Select TeamFlow backup file"
        className="mt-5 block w-full text-sm text-[var(--muted)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--primary-soft)] file:px-4 file:py-2.5 file:font-semibold file:text-[var(--primary-muted)] hover:file:opacity-80 disabled:opacity-50"
      />

      {backupFile && (
        <p className="mt-3 break-all text-xs text-[var(--muted)]">
          Selected file: {backupFile.name}
        </p>
      )}

    </div>

  </div>

  {/* BACKUP PREVIEW */}

  {backupPreview && (
    <div className="mt-6 rounded-xl border border-[var(--primary-muted)]/40 bg-[var(--primary-soft)] p-5">

      <h3 className="font-bold text-[var(--foreground)]">
        Backup Preview
      </h3>

      <p className="mt-1 text-sm text-[var(--muted)]">
        Review the backup contents before restoring.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-4">

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-sm text-[var(--muted)]">
            Projects
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">
            {backupPreview.totalProjects}
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-sm text-[var(--muted)]">
            Tasks
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">
            {backupPreview.totalTasks}
          </p>
        </div>

      </div>

      <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
        Restoring will add these records to your existing workspace.
        Existing projects will not be deleted.
      </p>

      <button
        type="button"
        onClick={() => void restoreBackup()}
        disabled={isImporting || isExporting}
        className="mt-5 rounded-lg bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isImporting ? "Restoring Backup..." : "Restore Backup"}
      </button>

    </div>
  )}

  {/* SUCCESS MESSAGE */}

  {backupMessage && (
    <div
      className="mt-5 rounded-lg border border-green-300 bg-green-50 p-4 text-sm font-medium text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-300"
      role="status"
    >
      {backupMessage}
    </div>
  )}

  {/* ERROR MESSAGE */}

  {backupError && (
    <div
      className="mt-5 rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {backupError}
    </div>
  )}

</section>


            {/* CREATE NEW PROJECT */}

{/* CREATE NEW PROJECT */}

<section className="mb-8 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">

  <div className="border-b border-[var(--border)] px-5 py-5 sm:px-7">

    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-xl font-bold text-white">
        +
      </div>

      <div>
        <h2 className="text-lg font-bold text-[var(--foreground)]">
          Create New Project
        </h2>

        <p className="mt-1 text-sm text-[var(--muted)]">
          Start a new project and organize your team's work.
        </p>
      </div>
    </div>

  </div>

  <div className="p-5 sm:p-7">

    <form
      onSubmit={(event) => {
        event.preventDefault();
        addProject();
      }}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >

      <div className="min-w-0 flex-1">

        <label
          htmlFor="new-project-name"
          className="mb-2 block text-sm font-semibold text-[var(--foreground)]"
        >
          Project Name
        </label>

        <input
          id="new-project-name"
          type="text"
          value={projectName}
          onChange={(event) => {
            setProjectName(event.target.value);
            setError("");
          }}
          placeholder="e.g. Website Redesign"
          maxLength={50}
          aria-label="New project name"
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20"
        />

      </div>

      <button
        type="submit"
        className="mt-0 rounded-xl bg-[var(--primary)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)] sm:mt-7"
      >
        + Add Project
      </button>

    </form>

    {error && (
      <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
        {error}
      </p>
    )}

    <p className="mt-3 text-xs text-[var(--muted)]">
      Each new project starts with 5 tasks.
    </p>

  </div>

</section>



{/* PROJECT LIST */}

<section
  id="projects"
  className="scroll-mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-7"
>

  {/* SECTION HEADER */}

  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-lg font-bold text-white">
          P
        </div>

        <h2 className="text-xl font-bold text-[var(--foreground)]">
          My Projects
        </h2>
      </div>

      <p className="mt-2 text-sm text-[var(--muted)]">
        Organize your projects and keep track of your team's work.
      </p>
    </div>

    <span className="w-fit rounded-full bg-[var(--primary-soft)] px-4 py-2 text-sm font-semibold text-[var(--primary-muted)]">
      {totalProjects} {totalProjects === 1 ? "Project" : "Projects"}
    </span>

  </div>

  {/* SEARCH AND FILTER CONTROLS */}

  <div className="mb-6 grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:grid-cols-2">

    <div>
      <label
        htmlFor="project-search"
        className="mb-2 block text-sm font-semibold text-[var(--foreground)]"
      >
        Search Projects
      </label>

      <input
        id="project-search"
        type="search"
        value={searchTerm}
        onChange={(event) => setSearchTerm(event.target.value)}
        placeholder="Search by project name..."
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20"
      />
    </div>

    <div>
      <label
        htmlFor="project-status"
        className="mb-2 block text-sm font-semibold text-[var(--foreground)]"
      >
        Filter by Status
      </label>

      <select
        id="project-status"
        value={statusFilter}
        onChange={(event) => setStatusFilter(event.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]/20"
      >
        <option value="All">All Projects</option>
        <option value="Pending">Pending</option>
        <option value="In Progress">In Progress</option>
        <option value="Completed">Completed</option>
      </select>
    </div>

  </div>

  {/* FILTERED PROJECT RESULTS */}

  {projects.length === 0 ? (

    <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] px-5 py-10 text-center">

      <h3 className="font-semibold text-[var(--foreground)]">
        No projects yet
      </h3>

      <p className="mt-2 text-sm text-[var(--muted)]">
        Create your first project using the form above.
      </p>

    </div>

  ) : filteredProjects.length === 0 ? (

    <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] p-6 text-center">

      <p className="font-semibold text-[var(--foreground)]">
        No matching projects found.
      </p>

      <p className="mt-2 text-sm text-[var(--muted)]">
        Try another search term or change the status filter.
      </p>

      <button
        type="button"
        onClick={() => {
          setSearchTerm("");
          setStatusFilter("All");
        }}
        className="mt-4 rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
      >
        Clear Search and Filter
      </button>

    </div>

  ) : (

    <>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">

        <p className="text-sm text-[var(--muted)]">
          Showing <span className="font-bold text-[var(--foreground)]">{filteredProjects.length}</span> of {totalProjects} projects
        </p>

        {(searchTerm || statusFilter !== "All") && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("All");
            }}
            className="text-sm font-semibold text-[var(--primary-muted)] transition hover:underline"
          >
            Reset filters
          </button>
        )}

      </div>

      
<div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
  {filteredProjects.map((project) => {
    const totalTasks = project.tasks.length;

    const completedTasks = project.tasks.filter(
      (task) => task.status === "Done"
    ).length;

    const remainingTasks = totalTasks - completedTasks;

    const progress =
      totalTasks === 0
        ? 0
        : Math.round((completedTasks / totalTasks) * 100);

    const status =
      totalTasks === 0 || completedTasks === 0
        ? "Pending"
        : completedTasks === totalTasks
          ? "Completed"
          : "In Progress";

    return (
      <div
        key={project.id}
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold text-[var(--foreground)]">
              {project.name}
            </h3>

            <p className="mt-1 text-sm text-[var(--muted)]">
              {totalTasks} total tasks
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
              status === "Completed"
                ? "bg-green-100 text-green-700"
                : status === "In Progress"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-amber-100 text-amber-700"
            }`}
          >
            {status}
          </span>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-[var(--muted)]">Project progress</span>
            <span className="font-semibold text-[var(--foreground)]">
              {progress}%
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[var(--background)] p-3">
            <p className="text-xs text-[var(--muted)]">Completed</p>
            <p className="mt-1 text-xl font-bold text-[var(--foreground)]">
              {completedTasks}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--background)] p-3">
            <p className="text-xs text-[var(--muted)]">Remaining</p>
            <p className="mt-1 text-xl font-bold text-[var(--foreground)]">
              {remainingTasks}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <Link
            href={`/lesson2/projects/${project.id}`}
            className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Open Project →
          </Link>
        </div>
      </div>
    );
  })}
</div>


    </>

  )}

</section>

          </>

        )}

        {/* WORKSPACE MEMBERS */}

        <section className="mt-8 rounded-xl bg-white p-4 shadow-sm sm:p-6">

         <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
  <div>
    <h2 className="text-xl font-bold text-[var(--foreground)]">
      Workspace Members
    </h2>

    <p className="mt-1 text-sm text-[var(--muted)]">
      People who belong to your TeamFlow workspace.
    </p>
  </div>

  <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-sm font-semibold text-[var(--primary)]">
    {members.length} {members.length === 1 ? "Member" : "Members"}
  </span>
</div>
         {/* INVITE WORKSPACE MEMBER */}

        {(currentUserRole === "OWNER" || currentUserRole === "ADMIN") && (
          <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:p-5">

            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="10" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
              </div>

              <div>
                <h3 className="text-base font-bold text-[var(--foreground)]">
                  Invite a New Member
                </h3>

                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Create an invitation link and share it with someone you want
                  to add to your workspace.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">

              <input
                type="email"
                value={invitationEmail}
                onChange={(event) => setInvitationEmail(event.target.value)}
                placeholder="Enter email address"
                className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)] sm:col-span-1"
              />

              <select
                value={invitationRole}
                onChange={(event) =>
                  setInvitationRole(event.target.value as "ADMIN" | "MEMBER")
                }
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-muted)]"
              >
                <option value="MEMBER">Member</option>

                {currentUserRole === "OWNER" && (
                  <option value="ADMIN">Admin</option>
                )}
              </select>

              <button
                type="button"
                onClick={createWorkspaceInvitation}
                disabled={
                  invitationLoading ||
                  !invitationEmail.trim() ||
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invitationEmail.trim())
                }
                className="rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {invitationLoading ? "Creating..." : "Create Invitation"}
              </button>

            </div>

            {invitationError && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {invitationError}
              </p>
            )}

            {invitationLink && (
              <div className="mt-4 rounded-xl border border-[var(--primary-muted)] bg-[var(--primary-soft)] p-4">

                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-white">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>

                  <p className="text-sm font-bold text-[var(--primary)]">
                    Invitation created successfully!
                  </p>
                </div>

                <p className="mt-3 break-all rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--foreground)]">
                  {invitationLink}
                </p>

                <button
                  type="button"
                  onClick={copyInvitationLink}
                  className="mt-3 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                >
                  {invitationCopied ? "Copied!" : "Copy Invitation Link"}
                </button>

                <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
                  This invitation link expires after 7 days. Share it only
                  with the intended recipient.
                </p>

              </div>
            )}

          </div>
        )}

         
          {membersLoading ? (

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-5 text-sm text-[var(--muted)]">
              Loading workspace members...
            </div>

          ) : membersError ? (

            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-700">
                {membersError}
              </p>

              <button
                type="button"
                onClick={loadMembersFromApi}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Retry
              </button>
            </div>

          ) : members.length === 0 ? (

            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--foreground)]">
                No workspace members found.
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Invite someone to start collaborating with your team.
              </p>
            </div>

          ) : (
            <>
              {memberActionError && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <span>{memberActionError}</span>

                  <button
                    type="button"
                    onClick={() => setMemberActionError("")}
                    className="font-semibold underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
                <table className="w-full min-w-[600px] text-left">

                  <thead className="bg-[var(--surface-secondary)]">
                    <tr className="border-b border-[var(--border)] text-xs uppercase tracking-wide text-[var(--muted)]">
                      <th className="px-4 py-4 font-semibold">Name</th>
                      <th className="px-4 py-4 font-semibold">Email</th>
                      <th className="px-4 py-4 font-semibold">Role</th>
                      <th className="px-4 py-4 font-semibold">Joined</th>

                      {(currentUserRole === "OWNER" || currentUserRole === "ADMIN") && (
                        <th className="px-4 py-4 font-semibold">Actions</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[var(--border)]">

                    {members.map((member) => (
                      <tr
                        key={member.id}
                        className="transition hover:bg-[var(--surface-secondary)]"
                      >
                        <td className="px-4 py-4 font-semibold text-[var(--foreground)]">
                          {member.name}
                        </td>

                        <td className="px-4 py-4 text-sm text-[var(--muted)]">
                          {member.email}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                              member.role === "OWNER"
                                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                                : member.role === "ADMIN"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-[var(--surface-secondary)] text-[var(--muted)]"
                            }`}
                          >
                            {member.role}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-[var(--muted)]">
                          {new Date(member.joinedAt).toLocaleDateString()}
                        </td>

                        {(currentUserRole === "OWNER" || currentUserRole === "ADMIN") && (
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap items-center gap-2">

                              {currentUserRole === "OWNER" &&
                                member.role !== "OWNER" && (
                                  <select
                                    value={member.role}
                                    disabled={memberActionLoading === member.id}
                                    onChange={(event) =>
                                      updateWorkspaceMemberRole(
                                        member.id,
                                        event.target.value as "ADMIN" | "MEMBER"
                                      )
                                    }
                                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] disabled:opacity-50"
                                    aria-label={`Change role for ${member.name}`}
                                  >
                                    <option value="MEMBER">Member</option>
                                    <option value="ADMIN">Admin</option>
                                  </select>
                                )}

                              {(currentUserRole === "OWNER" ||
                                (currentUserRole === "ADMIN" && member.role === "MEMBER")) &&
                                member.role !== "OWNER" && (
                                  <button
                                    type="button"
                                    disabled={memberActionLoading === member.id}
                                    onClick={() =>
                                      removeWorkspaceMember(member.id, member.name)
                                    }
                                    className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-sm font-semibold text-[var(--danger)] transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {memberActionLoading === member.id
                                      ? "Processing..."
                                      : "Remove"}
                                  </button>
                                )}

                            </div>
                          </td>
                        )}

                      </tr>
                    ))}

                  </tbody>
                </table>
              </div>
            </>
          )}

        </section>

      </div>

    </main>

  );
}
