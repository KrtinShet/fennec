# E05-S03 Tasks — Ideas + Proposals + Elaboration

**Estimate**: 10 hours (1.5 days)

---

## T1. Ideas Page

Create `app/projects/[id]/ideas/page.tsx`.

- List ideas with status badges: open, elaborating, proposal_created, completed, closed
- Create idea form (title + description) -> `POST /api/ideas`
- Click on an idea opens the `IdeaWizardPanel` in the universal context panel
- Filterable by status
- Data from `GET /api/ideas?projectId=X`

---

## T2. Idea Wizard Panel

Port `IdeaWizardPanel` to Next.js as panel content for the universal context panel.

- Wizard flow with step indicator at the top: Create -> Elaborate -> Propose -> Review
- Auto-positions to the correct step based on the idea's current status:
  - `open` -> Create step (edit title/description)
  - `elaborating` -> Elaborate step (Q&A)
  - `proposal_created` -> Propose step (view/edit proposal)
  - `completed`/`closed` -> Review step (final state)
- Navigation between steps (only forward when conditions met)

---

## T3. Elaboration Step

Port `ElaborationStep` for the interactive Q&A flow.

- Questions displayed as cards with option pill buttons
- Start elaboration: `POST /api/ideas/:id/elaborate` with questions
- Answer questions: `POST /api/ideas/:id/elaboration/:roundId/answer`
- Get elaboration state: `GET /api/ideas/:id/elaboration`
- Validate answers before proceeding
- Support for multiple elaboration rounds
- Free-text answers alongside option selection

---

## T4. Proposals Page

Create `app/projects/[id]/proposals/page.tsx`.

- List proposals with status badges: draft, pending, approved, rejected
- Filterable by status
- Click navigates to proposal detail page
- Data from `GET /api/proposals?projectId=X`

---

## T5. Proposal Detail

Create `app/projects/[id]/proposals/[proposalId]/page.tsx`.

- Show proposal content (title, description, linked idea)
- Show review notes if present
- Action buttons based on status:
  - `draft` -> "Submit for Review" button (`POST /api/proposals/:id/submit`)
  - `pending` -> "Approve" and "Reject" buttons (`POST /api/proposals/:id/approve`, `POST /api/proposals/:id/reject`)
  - `approved`/`rejected` -> Read-only status display

---

## T6. Verification

- Ideas list and create works, filtered by status
- Idea wizard panel flows through all steps correctly
- Elaboration wizard shows questions with option pills and accepts answers
- Proposals list with status filtering works
- Proposal detail shows content and allows submit/approve/reject actions
- All connected to daemon API with proper error handling
