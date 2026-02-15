---
description: Start working on the next task from the roadmap
---

# New Task Workflow

// turbo-all

1. Check current git state:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git status && git branch
```

2. Make sure you're on the base branch and it's clean:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git checkout dev-antiG
```

3. Create a feature branch for the task:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git checkout -b feat/<task-name>
```

4. After implementation, run tests:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && npm test
```

5. Commit the changes:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git add -A && git commit -m "<type>(<scope>): <description>"
```

6. Merge back:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git checkout dev-antiG && git merge feat/<task-name> --no-ff -m "merge: feat/<task-name>"
```

7. Clean up branch:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && git branch -d feat/<task-name>
```
