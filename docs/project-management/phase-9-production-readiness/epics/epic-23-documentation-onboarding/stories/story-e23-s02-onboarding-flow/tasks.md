# E23-S02: Tasks

## T1: Create first-time user onboarding wizard in web app

- [ ] Create `OnboardingWizard` component with step navigation (progress indicator, back/next)
- [ ] Create onboarding state table in database (`user_onboarding`: `userId`, `completedSteps`, `dismissed`, `completedAt`)
- [ ] Create `GET /api/onboarding/status` route returning onboarding state
- [ ] Create `POST /api/onboarding/complete-step` route to persist step completion
- [ ] Show wizard automatically for users with no completed onboarding
- [ ] Create `useGetOnboardingStatus` and `useCompleteOnboardingStep` hooks

## T2: Step 1: Create workspace with name and accent color

- [ ] Create workspace creation step component with name input and color picker
- [ ] Pre-fill with suggested workspace name (e.g., user's name + "'s Workspace")
- [ ] Validate workspace name (required, unique)
- [ ] On completion, create workspace via existing API and advance to next step
- [ ] Show success state with created workspace name

## T3: Step 2: Connect GitHub (install GitHub App)

- [ ] Create GitHub connection step component explaining the benefits of connecting
- [ ] Add "Install GitHub App" button that opens GitHub App installation flow
- [ ] Detect when GitHub App is installed and show connected repositories
- [ ] Show "Connected" state with repository count
- [ ] Allow skipping if user does not want to connect GitHub yet

## T4: Step 3: Create first project and link repository

- [ ] Create project creation step with name and description inputs
- [ ] If GitHub is connected, show repository selector dropdown
- [ ] If GitHub is not connected, allow manual project creation without repo
- [ ] On completion, create project via existing API and advance to next step
- [ ] Show success state with created project name

## T5: Step 4: Create first thread -- guided walkthrough

- [ ] Create thread creation step with message input and explanation of how threads work
- [ ] Provide suggested first messages (e.g., "Set up a basic Express API with health check")
- [ ] On submit, create thread and send message via existing API
- [ ] Show thread response streaming in real-time within the wizard
- [ ] On completion, navigate to the thread view

## T6: Skip/dismiss option at every step

- [ ] Add "Skip this step" link on every step
- [ ] Add "Dismiss wizard" option that hides the wizard entirely
- [ ] Persist dismissed state so wizard does not reappear
- [ ] Add "Resume onboarding" option in settings to restart dismissed wizard
- [ ] Skipped steps are marked as skipped (not completed) in onboarding state
