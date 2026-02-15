---
description: Create a feature branch, make changes, commit, and prepare for merge
---

# Git Feature Branch Workflow

## Starting a new feature

1. Make sure you're on `main` (or `dev-antiG`) and it's clean:
// turbo
```
git checkout dev-antiG && git pull origin dev-antiG 2>/dev/null; git status
```

2. Create a new branch from the current base:
// turbo
```
git checkout -b feat/<feature-name>
```
Replace `<feature-name>` with a short kebab-case name like `fix-ai-measurement-response` or `add-order-number`.

## During development

3. After making changes, stage and commit with a conventional commit message:
```
git add -A && git commit -m "<type>(<scope>): <description>"
```

Commit types:
- `feat` — new feature
- `fix` — bug fix
- `refactor` — code restructuring without changing behavior
- `test` — adding or updating tests
- `docs` — documentation changes
- `chore` — build, config, dependencies

Examples:
- `feat(db): add repair_orders table with order_number`
- `fix(ai): auto-respond after measurement submission`
- `test(api): add repair CRUD endpoint tests`

## Merging back

4. Once the feature is complete and tests pass, merge into the base branch:
```
git checkout dev-antiG && git merge feat/<feature-name> --no-ff -m "merge: feat/<feature-name>"
```

5. Delete the feature branch after merge:
// turbo
```
git branch -d feat/<feature-name>
```

6. Push to GitHub:
```
git push origin dev-antiG
```

## Rules
- **Never commit directly to `main` or `dev-antiG`** — always use a feature branch
- **Each feature branch = one logical change** — keep branches small and focused
- **Run tests before merging** — `npm test` must pass
- **Commit often** — small commits are easier to debug if something breaks
