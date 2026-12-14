
"use client";

import { useEffect, useState } from "react";

// ==========================================
// 1. TYPESCRIPT DATA STRUCTURES
// ==========================================

type TaskPriority = "Low" | "Medium" | "High";
type TaskStatus = "To Do" | "In Progress" | "Done";

type Task = {
  id: number;
  title: string;
  completed: boolean;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
};

type Project = {
  id: number;
  name: string;
  tasks: Task[];
};

type ProjectStatus = "Pending" | "In Progress" | "Completed";

type ProjectCardProps = {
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

// Return a new sorted array so the original project task order is never mutated.
function getVisibleTasks(
  tasks: Task[],
  priorityFilter: "All" | TaskPriority,
  sortOrder: "Default" | "Priority" | "DueDate" | "Status"
): Task[] {
  const priorityRank: Record<TaskPriority, number> = {
    High: 1,
    Medium: 2,
    Low: 3,
  };

  const statusRank: Record<TaskStatus, number> = {
    "To Do": 1,
    "In Progress": 2,
    Done: 3,
  };

  const visibleTasks = tasks.filter(
    (task) => priorityFilter === "All" || task.priority === priorityFilter
  );

  if (sortOrder === "Default") return visibleTasks;

  return [...visibleTasks].sort((a, b) => {
    if (sortOrder === "Priority") {
      return priorityRank[a.priority] - priorityRank[b.priority];
    }

    if (sortOrder === "DueDate") {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }

    return statusRank[a.status] - statusRank[b.status];
  });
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

function ProjectCard({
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
  const [taskSortOrder, setTaskSortOrder] = useState<
    "Default" | "Priority" | "DueDate" | "Status"
  >("Default");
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
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}" and all its tasks? This action cannot be undone.`
    );

    if (confirmed) {
      onDeleteProject(project.id);
    }
  }

  return (
    <div className="min-w-0 rounded-xl border border-slate-100 p-3 sm:p-5">

      {/* PROJECT HEADER */}

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">

        <div className="min-w-0 flex-1">

          {isEditingProject ? (
            <form onSubmit={handleEditProject} className="space-y-2">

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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              {projectError && (
                <p className="text-xs text-red-600">
                  {projectError}
                </p>
              )}

              <div className="flex gap-2">

                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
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
                  className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-300"
                >
                  Cancel
                </button>

              </div>
            </form>
          ) : (
            <>
              <h3 className="break-words font-semibold text-slate-900">
                {project.name}
              </h3>

              <p className="text-sm text-slate-500">
                {status}
              </p>
            </>
          )}

        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1 sm:gap-2">

          <span className="font-bold text-blue-600">
            {progress}%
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
                className="min-h-8 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-100"
              >
                Edit
              </button>

              <button
                type="button"
                onClick={handleDeleteProject}
                className="min-h-8 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
              >
                Delete
              </button>
            </>
          )}

        </div>

      </div>

      {/* PROGRESS BAR */}

      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {completedTasks} of {totalTasks} tasks completed
      </p>

      {/* INDIVIDUAL TASKS */}

      <div className="mt-5">

        <h4 className="mb-3 text-sm font-semibold text-slate-700">
          Project Tasks
        </h4>

        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`priority-filter-${project.id}`}
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Filter tasks by priority
            </label>
            <select
              id={`priority-filter-${project.id}`}
              value={taskPriorityFilter}
              onChange={(event) =>
                setTaskPriorityFilter(event.target.value as "All" | TaskPriority)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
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
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Sort tasks by
            </label>
            <select
              id={`task-sort-${project.id}`}
              value={taskSortOrder}
              onChange={(event) =>
                setTaskSortOrder(
                  event.target.value as "Default" | "Priority" | "DueDate" | "Status"
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="Default">Default order</option>
              <option value="Priority">Priority: High to Low</option>
              <option value="DueDate">Due date: Earliest first</option>
              <option value="Status">Status: To Do first</option>
            </select>
          </div>
        </div>

        <div className="min-w-0 space-y-2">

          {getVisibleTasks(project.tasks, taskPriorityFilter, taskSortOrder).length === 0 && (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
              No tasks match this priority filter.
            </p>
          )}

          {getVisibleTasks(project.tasks, taskPriorityFilter, taskSortOrder)
            .map((task) => (

            <div
              key={task.id}
              className="rounded-lg bg-slate-50 p-3"
            >

              {editingTaskId === task.id ? (

                <form
                  onSubmit={(event) =>
                    handleEditTask(event, task.id)
                  }
                  className="flex flex-col gap-2"
                >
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />

                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Priority
                      </label>
                      <select
                        value={editingTaskPriority}
                        onChange={(event) =>
                          setEditingTaskPriority(event.target.value as TaskPriority)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Due date
                      </label>
                      <input
                        type="date"
                        value={editingTaskDueDate}
                        onChange={(event) =>
                          setEditingTaskDueDate(event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">

                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Save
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
                      className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-300"
                    >
                      Cancel
                    </button>

                  </div>
                </form>

              ) : (

                <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">

                  <span className="w-full min-w-0 break-words text-sm text-slate-700 sm:w-auto sm:flex-1">
                    {task.title}
                  </span>

                  <select
                    value={task.status}
                    onChange={(event) =>
                      onChangeTaskStatus(project.id, task.id, event.target.value as TaskStatus)
                    }
                    aria-label={`Change status for ${task.title}`}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs outline-none focus:border-blue-500 sm:w-auto sm:max-w-32 sm:py-1.5"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>

                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${getTaskStatusClasses(task.status)}`}>
                    {task.status}
                  </span>

                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${getPriorityClasses(task.priority)}`}
                  >
                    {task.priority}
                  </span>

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
                    className="min-h-8 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-100"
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
                    className="min-h-8 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
                  >
                    Delete
                  </button>

                </div>

              )}

              {editingTaskId !== task.id && (
                <div className="mt-2 pl-6 text-xs">
                  {task.dueDate ? (
                    <span className={isTaskOverdue(task) ? "font-semibold text-red-600" : "text-slate-500"}>
                      {isTaskOverdue(task) ? "Overdue · " : "Due · "}
                      {formatDueDate(task.dueDate)}
                    </span>
                  ) : (
                    <span className="text-slate-400">No due date</span>
                  )}
                </div>
              )}

            </div>

          ))}

        </div>

        {/* TASK ERROR */}

        {taskError && (
          <p className="mt-2 text-sm text-red-600">
            {taskError}
          </p>
        )}

        {/* ADD TASK FORM */}

        <form
          onSubmit={handleAddTask}
          className="mt-4 grid gap-2 sm:grid-cols-2"
        >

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
            className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:col-span-2"
          />

          <select
            value={newTaskPriority}
            onChange={(event) =>
              setNewTaskPriority(event.target.value as TaskPriority)
            }
            aria-label="New task priority"
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            <option value="Low">Low priority</option>
            <option value="Medium">Medium priority</option>
            <option value="High">High priority</option>
          </select>

          <input
            type="date"
            value={newTaskDueDate}
            onChange={(event) => setNewTaskDueDate(event.target.value)}
            aria-label="New task due date"
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
          />

          <button
            type="submit"
            className="min-h-10 w-full rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 sm:col-span-2"
          >
            + Add Task
          </button>

        </form>

      </div>

      {/* COMPLETE ONE TASK */}

      <button
        type="button"
        onClick={() => onCompleteTask(project.id)}
        disabled={completedTasks >= totalTasks}
        className="mt-4 min-h-10 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
      >
        Complete One Task
      </button>

    </div>
  );
}

// ==========================================
// 8. MAIN DASHBOARD
// ==========================================

export default function LessonTwoPage() {

  const [projects, setProjects] =
    useState<Project[]>(initialProjects);

  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notification, setNotification] = useState("");

  function showNotification(message: string) {
    setNotification(message);
  }

  const [isLoaded, setIsLoaded] = useState(false);

  // ========================================
  // 9. LOAD PROJECTS
  // ========================================

  useEffect(() => {
    try {
      const savedProjects = localStorage.getItem(
        "teamflow-projects"
      );

      if (savedProjects !== null) {
        const parsed: unknown = JSON.parse(savedProjects);

        const migrated = migrateProjects(parsed);

        if (migrated !== null) {
          setProjects(migrated);
        } else {
          console.error("Invalid saved project data.");
        }
      }
    } catch {
      console.error("Unable to load saved projects.");
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // ========================================
  // 10. SAVE PROJECTS
  // ========================================

  useEffect(() => {
    if (!isLoaded) return;

    try {
      localStorage.setItem(
        "teamflow-projects",
        JSON.stringify(projects)
      );
    } catch {
      console.error("Unable to save projects.");
    }
  }, [projects, isLoaded]);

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
  // 13. ADD PROJECT
  // ========================================

  function addProject() {
    const validationError = validateProjectName(projectName);

    if (validationError) {
      setError(validationError);
      return;
    }

    const newProjectId =
      projects.reduce(
        (maximum, project) => Math.max(maximum, project.id),
        0
      ) + 1;

    const newProject: Project = {
      id: newProjectId,
      name: projectName.trim(),
      tasks: Array.from({ length: 5 }, (_, index) => ({
        id: index + 1,
        title: `Task ${index + 1}`,
        completed: false,
        status: "To Do",
        priority: "Medium",
        dueDate: "",
      })),
    };

    setProjects((currentProjects) => [
      ...currentProjects,
      newProject,
    ]);

    setProjectName("");
    setError("");
    showNotification("Project created successfully.");
  }

  // ========================================
  // 14. EDIT PROJECT NAME
  // ========================================

  function editProject(projectId: number, name: string) {
    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === projectId
          ? { ...project, name }
          : project
      )
    );
    showNotification("Project name updated.");
  }

  // ========================================
  // 15. DELETE PROJECT
  // ========================================

  function deleteProject(projectId: number) {
    setProjects((currentProjects) =>
      currentProjects.filter(
        (project) => project.id !== projectId
      )
    );
    showNotification("Project deleted.");
  }

  // ========================================
  // 16. ADD INDIVIDUAL TASK
  // ========================================

  function addTask(
    projectId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) {
    setProjects((currentProjects) =>
      currentProjects.map((project) => {
        if (project.id !== projectId) {
          return project;
        }

        const nextId =
          project.tasks.reduce(
            (maximum, task) => Math.max(maximum, task.id),
            0
          ) + 1;

        return {
          ...project,
          tasks: [
            ...project.tasks,
            {
              id: nextId,
              title,
              completed: false,
              status: "To Do",
              priority,
              dueDate,
            },
          ],
        };
      })
    );
    showNotification("Task added successfully.");
  }

  // ========================================
  // 17. CHANGE TASK STATUS
  // ========================================

  function changeTaskStatus(
    projectId: number,
    taskId: number,
    status: TaskStatus
  ) {
    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === projectId
          ? {
              ...project,
              tasks: project.tasks.map((task) =>
                task.id === taskId
                  ? { ...task, status, completed: status === "Done" }
                  : task
              ),
            }
          : project
      )
    );
    showNotification(`Task status changed to ${status}.`);
  }

  // ========================================
  // 18. EDIT INDIVIDUAL TASK
  // ========================================

  function editTask(
    projectId: number,
    taskId: number,
    title: string,
    priority: TaskPriority,
    dueDate: string
  ) {
    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === projectId
          ? {
              ...project,
              tasks: project.tasks.map((task) =>
                task.id === taskId
                  ? { ...task, title, priority, dueDate }
                  : task
              ),
            }
          : project
      )
    );
    showNotification("Task updated successfully.");
  }

  // ========================================
  // 19. DELETE INDIVIDUAL TASK
  // ========================================

  function deleteTask(projectId: number, taskId: number) {
    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === projectId
          ? {
              ...project,
              tasks: project.tasks.filter(
                (task) => task.id !== taskId
              ),
            }
          : project
      )
    );
    showNotification("Task deleted.");
  }

  // ========================================
  // 20. COMPLETE ONE TASK
  // ========================================

  function completeTask(projectId: number) {
    setProjects((currentProjects) =>
      currentProjects.map((project) => {
        if (project.id !== projectId) {
          return project;
        }

        const nextTask = project.tasks.find(
          (task) => task.status !== "Done"
        );

        if (!nextTask) return project;

        return {
          ...project,
          tasks: project.tasks.map((task) =>
            task.id === nextTask.id
              ? { ...task, completed: true, status: "Done" }
              : task
          ),
        };
      })
    );
    showNotification("Next task marked as done.");
  }

  // ========================================
  // 21. DASHBOARD UI
  // ========================================

  return (
    <main className="min-h-screen overflow-x-hidden bg-slate-100 px-3 py-5 sm:px-5 sm:py-6 lg:px-8 lg:py-8">

      <div className="mx-auto w-full max-w-7xl">

        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl lg:text-4xl">
          TeamFlow Dashboard
        </h1>

        <p className="mb-6 mt-2 text-sm text-slate-500 sm:mb-8 sm:text-base">
          Manage your projects and monitor your team's progress.
        </p>

        {notification && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex flex-col items-start justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800 sm:flex-row sm:items-center sm:gap-3 sm:px-4"
          >
            <span>{notification}</span>
            <button
              type="button"
              onClick={() => setNotification("")}
              aria-label="Dismiss notification"
              className="rounded-md px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {!isLoaded ? (

          <p className="text-slate-500">
            Loading projects...
          </p>

        ) : (

          <>

            {/* DASHBOARD STATISTICS */}

            <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">

              <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5 lg:p-6">
                <p className="text-sm text-slate-500">
                  Total Projects
                </p>

                <h2 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                  {totalProjects}
                </h2>
              </div>

              <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5 lg:p-6">
                <p className="text-sm text-slate-500">
                  Total Tasks
                </p>

                <h2 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                  {totalTasks}
                </h2>
              </div>

              <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5 lg:p-6">
                <p className="text-sm text-slate-500">
                  Completed Tasks
                </p>

                <h2 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                  {completedTasks}
                </h2>
              </div>

              <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5 lg:p-6">
                <p className="text-sm text-slate-500">In Progress</p>
                <h2 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                  {projects.reduce((total, project) => total + project.tasks.filter((task) => task.status === "In Progress").length, 0)}
                </h2>
              </div>

              <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5 lg:p-6">
                <p className="text-sm text-slate-500">To Do</p>
                <h2 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                  {projects.reduce((total, project) => total + project.tasks.filter((task) => task.status === "To Do").length, 0)}
                </h2>
              </div>

            </div>

            {/* CREATE NEW PROJECT */}

            <section className="mb-6 rounded-xl bg-white p-4 shadow-sm sm:mb-8 sm:p-6">

              <h2 className="mb-4 text-xl font-bold">
                Create New Project
              </h2>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  addProject();
                }}
                className="flex flex-col gap-3 sm:flex-row"
              >

                <input
                  type="text"
                  value={projectName}
                  onChange={(event) => {
                    setProjectName(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter project name"
                  maxLength={50}
                  aria-label="New project name"
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />

                <button
                  type="submit"
                  className="min-h-11 w-full rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 sm:w-auto"
                >
                  + Add Project
                </button>

              </form>

              {error && (
                <p className="mt-2 text-sm text-red-600">
                  {error}
                </p>
              )}

              <p className="mt-2 text-xs text-slate-400">
                Each new project starts with 5 tasks.
              </p>

            </section>

            {/* PROJECT LIST */}

            <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">

              <h2 className="mb-5 text-xl font-bold">
                My Projects
              </h2>

              {/* SEARCH AND FILTER CONTROLS */}

              <div className="mb-6 grid gap-3 sm:grid-cols-2">

                <div>
                  <label
                    htmlFor="project-search"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Search Projects
                  </label>

                  <input
                    id="project-search"
                    type="search"
                    value={searchTerm}
                    onChange={(event) =>
                      setSearchTerm(event.target.value)
                    }
                    placeholder="Search by project name..."
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="project-status"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Filter by Status
                  </label>

                  <select
                    id="project-status"
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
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

                <p className="text-sm text-slate-500">
                  No projects yet. Create your first project above.
                </p>

              ) : filteredProjects.length === 0 ? (

                <div className="rounded-lg bg-slate-50 p-6 text-center">

                  <p className="font-medium text-slate-700">
                    No matching projects found.
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Try another search term or change the status filter.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("All");
                    }}
                    className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Clear Search and Filter
                  </button>

                </div>

              ) : (

                <>
                  <p className="mb-4 text-sm text-slate-500">
                    Showing {filteredProjects.length} of {totalProjects} projects
                  </p>

                  <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2 sm:gap-5">

                    {filteredProjects.map((project) => (

                      <ProjectCard
                        key={project.id}
                        project={project}
                        onCompleteTask={completeTask}
                        onAddTask={addTask}
                        onChangeTaskStatus={changeTaskStatus}
                        onEditTask={editTask}
                        onDeleteTask={deleteTask}
                        onEditProject={editProject}
                        onDeleteProject={deleteProject}
                      />

                    ))}

                  </div>
                </>

              )}

            </section>

          </>

        )}

      </div>

    </main>
  );
}
