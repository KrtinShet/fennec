# Getting Started with Fennec

## 1. Sign Up

1. Navigate to your Fennec instance (default: `http://localhost:3000`)
2. Click **Sign Up** and enter your name, email, and password
3. Alternatively, click **Continue with GitHub** for OAuth sign-in
4. You'll be redirected to the dashboard after successful signup

## 2. Create a Workspace

Workspaces are the top-level container for all your projects, threads, and team members.

1. After signing in, click **Create Workspace**
2. Enter a workspace **name** (e.g., "My Team" or your company name)
3. Optionally add a **description**
4. Choose an **accent color** for visual identity
5. Click **Create** — you're now the workspace owner

## 3. Install the GitHub App

Connecting GitHub enables automatic repository access for your agents.

1. Go to **Settings > GitHub** in your workspace
2. Click **Install GitHub App**
3. Select the GitHub organization or account
4. Choose which repositories to grant access to
5. Click **Install** — Fennec will sync your repositories

## 4. Create a Project

Projects group related work within a workspace.

1. Navigate to **Projects** in the sidebar
2. Click **New Project**
3. Enter a project **name** and **description**
4. If GitHub is connected, select a **repository** to link
5. Click **Create**

## 5. Create Your First Thread

Threads are conversations that become structured work.

1. Navigate to your project
2. Click **New Thread**
3. Type a message describing what you want to build — e.g., "Set up a REST API with user authentication"
4. Press **Send** — Fennec's AI agent will analyze your request and begin working
5. Follow the streaming output as the agent works in a sandboxed environment

## Troubleshooting

| Issue                    | Solution                                                                  |
| ------------------------ | ------------------------------------------------------------------------- |
| Can't sign in            | Verify email/password. Try password reset.                                |
| GitHub App not appearing | Ensure you have admin access to the GitHub org.                           |
| Thread not starting      | Check that the project has a linked repository and sandbox is configured. |
| Agent not responding     | Verify API keys are configured in workspace settings.                     |
