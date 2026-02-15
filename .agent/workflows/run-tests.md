---
description: Run the test suite to verify changes before committing or merging
---

# Run Tests Workflow

## Run all tests
// turbo
1. Run the full test suite:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && npm test
```

2. Check the output for failures. If there are failures:
   - Read the error messages carefully
   - Fix the failing tests or the code that causes them
   - Re-run the tests

## Run specific test file
// turbo
3. To run a specific test file:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && npx vitest run <path-to-test-file>
```

## Run tests in watch mode (during development)
4. To run tests in watch mode while developing:
```
cd /Users/dev7/zworkspace/Projects/ssttAPP/2version/repair-tracker && npx vitest --watch
```

## Before merging checklist
- [ ] All tests pass (`npm test`)
- [ ] No console errors in the test output
- [ ] New code has tests if it's a new feature or bug fix
