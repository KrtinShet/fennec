# E18-S02: Tasks

## T1: Create cost overview page with time-series chart (daily/weekly/monthly spend)

- [ ] Create cost page route at `/workspaces/:workspaceId/costs`
- [ ] Add time-series chart component using a charting library (e.g., recharts, Chart.js)
- [ ] Support toggling between daily, weekly, and monthly granularity
- [ ] Show cost on Y-axis (USD) and time on X-axis
- [ ] Add date range picker to filter the chart period
- [ ] Style chart with Fennec dark theme and orange accent

## T2: Show cost breakdown by project, by agent model, by thread

- [ ] Create `cost-breakdown.tsx` component with tabbed breakdown views
- [ ] "By Project" tab: bar chart or table showing cost per project
- [ ] "By Model" tab: pie chart or table showing cost per model (Opus, Sonnet, Haiku)
- [ ] "By Thread" tab: table showing cost per thread with thread title link
- [ ] Each breakdown view should be sortable by cost (descending)

## T3: Show top-spending threads and tasks

- [ ] Create a "Top Spending" section showing the top 10 threads by cost
- [ ] Show thread title, total cost, token count, and model used
- [ ] Create a similar list for top 10 tasks by cost
- [ ] Add links to navigate to the thread/task detail view
- [ ] Highlight any threads/tasks that exceeded a cost threshold

## T4: Add cost trend indicators (up/down vs previous period)

- [ ] Create `cost-trends.tsx` component showing period-over-period comparison
- [ ] Show total spend this period vs previous period with percentage change
- [ ] Use green arrow for decrease, red arrow for increase
- [ ] Show trend for: total cost, average cost per thread, average cost per task
- [ ] Support comparison periods: day-over-day, week-over-week, month-over-month

## T5: Export cost data as CSV

- [ ] Create `cost-export.tsx` component with export button
- [ ] Generate CSV with columns: date, threadId, threadTitle, taskId, model, inputTokens, outputTokens, costUsd
- [ ] Support filtering exports by date range, project, and model
- [ ] Trigger browser download of the CSV file
- [ ] Add filename with workspace name and date range
