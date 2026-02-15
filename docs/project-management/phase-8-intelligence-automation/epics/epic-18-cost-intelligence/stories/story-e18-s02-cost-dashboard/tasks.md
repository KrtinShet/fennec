# E18-S02: Tasks

## T1: Create cost overview page with time-series chart (daily/weekly/monthly spend)

- [x] Create cost page route at `/workspaces/:workspaceId/costs`
- [x] Add time-series chart component using a charting library (e.g., recharts, Chart.js)
- [x] Support toggling between daily, weekly, and monthly granularity
- [x] Show cost on Y-axis (USD) and time on X-axis
- [x] Add date range picker to filter the chart period
- [x] Style chart with Fennec dark theme and orange accent

## T2: Show cost breakdown by project, by agent model, by thread

- [x] Create `cost-breakdown.tsx` component with tabbed breakdown views
- [x] "By Project" tab: bar chart or table showing cost per project
- [x] "By Model" tab: pie chart or table showing cost per model (Opus, Sonnet, Haiku)
- [x] "By Thread" tab: table showing cost per thread with thread title link
- [x] Each breakdown view should be sortable by cost (descending)

## T3: Show top-spending threads and tasks

- [x] Create a "Top Spending" section showing the top 10 threads by cost
- [x] Show thread title, total cost, token count, and model used
- [x] Create a similar list for top 10 tasks by cost
- [x] Add links to navigate to the thread/task detail view
- [x] Highlight any threads/tasks that exceeded a cost threshold

## T4: Add cost trend indicators (up/down vs previous period)

- [x] Create `cost-trends.tsx` component showing period-over-period comparison
- [x] Show total spend this period vs previous period with percentage change
- [x] Use green arrow for decrease, red arrow for increase
- [x] Show trend for: total cost, average cost per thread, average cost per task
- [x] Support comparison periods: day-over-day, week-over-week, month-over-month

## T5: Export cost data as CSV

- [x] Create `cost-export.tsx` component with export button
- [x] Generate CSV with columns: date, threadId, threadTitle, taskId, model, inputTokens, outputTokens, costUsd
- [x] Support filtering exports by date range, project, and model
- [x] Trigger browser download of the CSV file
- [x] Add filename with workspace name and date range
