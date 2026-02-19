# E42-S03 Task Breakdown

## T1. Build file search integration

- [ ] Create `apps/api/src/services/context-pipeline/codebase-snippet-injector.ts`
- [ ] Implement file pattern matching based on task description keywords
- [ ] Search project file tree for relevant files (by path, extension, name)
- [ ] Rank files by relevance to the current task description

## T2. Implement symbol lookup

- [ ] Extract function/class/variable names mentioned in thread messages or task details
- [ ] Search codebase for definitions of referenced symbols
- [ ] Include surrounding context (function body, class definition) not just the line
- [ ] Handle cases where symbols are ambiguous (multiple definitions)

## T3. Implement diff injection

- [ ] Fetch recent git diffs for files related to the current task
- [ ] Prioritize uncommitted changes and recent commits
- [ ] Format diffs as readable code fragments with file path metadata
- [ ] Cap diff size to prevent token budget overruns

## T4. Implement token-aware code truncation

- [ ] Count tokens accurately for code content (not naive char/4)
- [ ] Truncate at logical boundaries (end of function, end of block) not mid-line
- [ ] When a file exceeds budget, include imports + relevant functions only
- [ ] Produce `ContextFragment[]` with accurate `tokenCount` per fragment

## T5. Write unit tests

- [ ] Test file search with mock project tree
- [ ] Test symbol extraction from sample thread messages
- [ ] Test diff formatting and truncation
- [ ] Test token budget enforcement across multiple files

---

Total Estimate: 10 hours
