# Frontend Guidelines

## Stack
- React 18 (vendored UMD globals) with JSX, bundled by esbuild to `assets/bundle.js`
- Custom router in `commons/components/Router.jsx`, hooks come from the global: `const { useState } = React;`
- Local component state and hooks; React contexts in `commons/contexts/`

## Component Structure
- Use function components with hooks
- Main exported function/component should always be the top function unless there are hoisting issues
- Early returns for conditional rendering
- Sub-components defined in same file after main component
- Default export when a file has one main function (components, hooks, utilities); named exports when it has several

## Rendering Logic
- Keep complex logic out of JSX: work out loops and conditional elements in variables with if/else before the return. Simple calls like `{formatDate(updatedAt)}` and text fallbacks like `{file.title || file.name}` are fine

## State Management
- Use descriptive state names: `[notes, setNotes]`, `[isNotesLoading, setIsNotesLoading]`
- Local state with `useState`, prop drilling for shared state
- Functional updates for state dependent on previous state

## API Calls
- Use specific named methods (e.g., `ApiClient.createUser()`, `ApiClient.getTemplates()`, `ApiClient.getSimilarImages()`) rather than generic HTTP methods
- Promise chains with `.then()`, `.catch()`, `.finally()`
- Use trailing-slash API paths, matching the Go routes
- Consistent error handling with toast notifications
- Skip toast for expected errors using `skipCodes` array

## Naming
- Use `is` prefix for boolean props (`isActive`, `isLoading`)
- Use `has`, `can`, `should` prefixes for other boolean checks
- Handler naming: `handle{Action}Click` (e.g., `handleSaveClick`)

## Boolean Type Checking
- For values that may be `undefined`, `null`, `0`, or `""`, compare explicitly so the intent is visible and a falsy-but-valid value isn't silently treated as absent

```javascript
// Preferred: explicit checks when the value isn't a boolean
if (count === 0) { ... }
if (name === undefined) { ... }
if (items.length > 0) { ... }

// Avoid: truthy checks that hide a non-boolean
if (count) { ... }
if (name) { ... }
```

## Event Handling
- Keyboard shortcuts with `preventDefault()`
- Click outside patterns for modals using refs and event listeners

## Modal Patterns
- Open with `openModal(<X />)` from `commons/components/Modal.jsx`, which renders into its own root in `.modal-root`
- Modals stack: `openModal` while one is open shows the new one on top, `closeModal` closes the top one and `closeAllModals` closes them all
- Modals sit outside the app's context providers, so pass data and callbacks (`onSaved`, `onDeleted`) as props
- Build them from `ModalBackdrop`, `ModalContainer`, `ModalHeader`, `ModalContent`, `ModalFooter`

## Live Updates
- Merge pages, refetches and events with `mergeMessages` so nothing duplicates
- The service worker never touches `text/event-stream` requests
