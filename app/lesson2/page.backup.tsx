
"use client";

import { useEffect, useState } from "react";

type Project = {
  id: number;
  name: string;
  tasks: number;
  completedTasks: number;
};

type ProjectCardProps = {
  project: Project;
  onCompleteTask: (id: number) => void;
};

const initialProjects: Project[] = [
  {
    id: 1,
    name: "TeamFlow",
    tasks: 20,
    completedTasks: 12,
  },
  {
    id: 2,
    name: "Website Redesign",
    tasks: 15,
    completedTasks: 15,
  },
  {
    id: 3,
    name: "Mobile Application",
    tasks: 10,
    completedTasks: 0,
  },
];

function ProjectCard({
  project,
  onCompleteTask,
}: ProjectCardProps) {
  const progress =
    project.tasks === 0
      ? 0
      : Math.round(
          (project.completedTasks / project.tasks) * 100
        );

  const status =
    progress === 100
      ? "Completed"
      : progress === 0
        ? "Pending"
        : "In Progress";

  return (
    <div className="rounded-xl border border-slate-100 p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-900">
            {project.name}
          </h3>
          <p className="text-sm text-slate-500">{status}</p>
        </div>

        <span className="font-bold text-blue-600">
          {progress}%
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {project.completedTasks} of {project.tasks} tasks completed
      </p>

      <button
        onClick={() => onCompleteTask(project.id)}
        disabled={project.completedTasks >= project.tasks}
        className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Complete One Task
      </button>
    </div>
  );
}

function validateProjectName(name: string): string | null {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return "Project name is required.";
  }

  if (trimmedName.length < 3) {
    return "Project name must contain at least 3 characters.";
  }

  if (trimmedName.length > 50) {
    return "Project name cannot exceed 50 characters.";
  }

  return null;
}

export default function LessonTwoPage() {
  const [projects, setProjects] =
    useState<Project[]>(initialProjects);

  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");

  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved projects from browser storage.
  useEffect(() => {
    try {
      const savedProjects = localStorage.getItem(
        "teamflow-projects"
      );

      if (savedProjects !== null) {
        const parsed: unknown = JSON.parse(savedProjects);

        if (
          Array.isArray(parsed) &&
          parsed.every(
            (project: unknown) =>
              typeof project === "object" &&
              project !== null &&
              "id" in project &&
              "name" in project &&
              "tasks" in project &&
              "completedTasks" in project &&
              typeof project.id === "number" &&
              typeof project.name === "string" &&
              typeof project.tasks === "number" &&
              typeof project.completedTasks === "number" &&
              Number.isInteger(project.id) &&
              Number.isInteger(project.tasks) &&
              Number.isInteger(project.completedTasks) &&
              project.name.trim().length > 0 &&
              project.tasks >= 0 &&
              project.completedTasks >= 0 &&
              project.completedTasks <= project.tasks
          )
        ) {
          setProjects(parsed as Project[]);
        }
      }
    } catch {
      console.error("Unable to load saved projects.");
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save projects whenever the project list changes.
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

  const totalProjects = projects.length;

  const totalTasks = projects.reduce(
    (total, project) => total + project.tasks,
    0
  );

  const completedTasks = projects.reduce(
    (total, project) => total + project.completedTasks,
    0
  );

  function addProject() {
    const validationError = validateProjectName(projectName);

    if (validationError) {
      setError(validationError);
      return;
    }

    const newProject: Project = {
      id: Date.now(),
      name: projectName.trim(),
      tasks: 5,
      completedTasks: 0,
    };

    setProjects((currentProjects) => [
      ...currentProjects,
      newProject,
    ]);

    setProjectName("");
    setError("");
  }

  function completeTask(projectId: number) {
    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === projectId &&
        project.completedTasks < project.tasks
          ? {
              ...project,
              completedTasks: project.completedTasks + 1,
            }
          : project
      )
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 md:p-8">
      <div className="mx-auto max-w-5xl">

        <h1 className="text-3xl font-bold text-slate-900">
          TeamFlow Dashboard
        </h1>

        <p className="mb-8 mt-2 text-slate-500">
          Manage your projects and monitor your team's progress.
        </p>

        {!isLoaded ? (
          <p className="text-slate-500">Loading projects...</p>
        ) : (
          <>
            <div className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-3">

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">
                  Total Projects
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                  {totalProjects}
                </h2>
              </div>

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">
                  Total Tasks
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                  {totalTasks}
                </h2>
              </div>

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-sm text-slate-500">
                  Completed Tasks
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                  {completedTasks}
                </h2>
              </div>

            </div>

            <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">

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
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />

                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700"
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

            <section className="rounded-xl bg-white p-6 shadow-sm">

              <h2 className="mb-5 text-xl font-bold">
                My Projects
              </h2>

              <div className="grid gap-5 md:grid-cols-2">

                {projects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onCompleteTask={completeTask}
                  />
                ))}

              </div>

            </section>
          </>
        )}

      </div>
    </main>
  );
}
