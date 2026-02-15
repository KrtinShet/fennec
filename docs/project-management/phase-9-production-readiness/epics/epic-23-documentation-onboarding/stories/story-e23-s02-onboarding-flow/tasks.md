# E23-S02: Tasks

## T1: Create first-time user onboarding wizard in web app

- [x] Create `OnboardingWizard` component with step navigation (progress indicator, back/next)
- [x] Create onboarding state table in database (`user_onboarding`: `userId`, `completedSteps`, `dismissed`, `completedAt`)
- [x] Create `GET /api/onboarding/status` route returning onboarding state
- [x] Create `POST /api/onboarding/complete-step` route to persist step completion
- [x] Show wizard automatically for users with no completed onboarding
- [x] Create `useGetOnboardingStatus` and `useCompleteOnboardingStep` hooks

## T2: Step 1: Create workspace with name and accent color

- [x] Create workspace creation step component with name input and color picker
- [x] Pre-fill with suggested workspace name (e.g., user's name + "'s Workspace")
- [x] Validate workspace name (required, unique)
- [x] On completion, create workspace via existing API and advance to next step
- [x] Show success state with created workspace name

## T3: Step 2: Connect GitHub (install GitHub App)

- [x] Create GitHub connection step component explaining the benefits of connecting
- [x] Add "Install GitHub App" button that opens GitHub App installation flow
- [x] Detect when GitHub App is installed and show connected repositories
- [x] Show "Connected" state with repository count
- [x] Allow skipping if user does not want to connect GitHub yet

## T4: Step 3: Create first project and link repository

- [x] Create project creation step with name and description inputs
- [x] If GitHub is connected, show repository selector dropdown
- [x] If GitHub is not connected, allow manual project creation without repo
- [x] On completion, create project via existing API and advance to next step
- [x] Show success state with created project name

## T5: Step 4: Create first thread -- guided walkthrough

- [x] Create thread creation step with message input and explanation of how threads work
- [x] Provide suggested first messages (e.g., "Set up a basic Express API with health check")
- [x] On submit, create thread and send message via existing API
- [x] Show thread response streaming in real-time within the wizard
- [x] On completion, navigate to the thread view

## T6: Skip/dismiss option at every step

- [x] Add "Skip this step" link on every step
- [x] Add "Dismiss wizard" option that hides the wizard entirely
- [x] Persist dismissed state so wizard does not reappear
- [x] Add "Resume onboarding" option in settings to restart dismissed wizard
- [x] Skipped steps are marked as skipped (not completed) in onboarding state
