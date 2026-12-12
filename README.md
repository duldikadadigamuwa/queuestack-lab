# QueueStack Lab

QueueStack Lab is an interactive teaching tool that shows how two FIFO queues implement a LIFO stack. Students can step through each Java statement while watching values move between the queues and the conceptual stack.

## Features

- **Two implementations.** Push-Friendly uses O(1) push and O(n) pop and peek. Pop-Friendly uses O(n) push and O(1) pop and peek.
- **Synchronized visualization.** Queue transfers, reference swaps, and changes to the stack follow the highlighted Java statement. FIFO and LIFO labels show how elements enter and leave each structure.
- **Step-by-step playback.** Push, pop, reset, step backward or forward, and set playback speed. Expand the current Java method to view and copy the full class.
- **Teaching resources.** Run built-in demos or write a custom sequence, explore interactive lessons, compare operation counts, and present the simulator in fullscreen.

## Getting started

Use Node.js 22.18 or later with npm. Install dependencies and start the server from the project directory.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). The simulator starts with `10`, `20`, and `30` already loaded. Select **Reset** to start with empty queues. The app runs entirely in the browser and needs no backend, credentials, or Java installation.

In Windows PowerShell, use `npm.cmd` if your execution policy blocks `npm.ps1`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check the project and build the static site in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the execution engine tests |
| `npm run test:browser` | Run the Playwright browser tests |

The browser tests default to Google Chrome. Set `PLAYWRIGHT_CHANNEL` to another installed channel, such as `msedge`, if needed.

## Technology

QueueStack Lab uses React, TypeScript, Vite, Tailwind CSS, Motion, and Lucide icons. The TypeScript engine models queue operations and emits a snapshot for each Java statement. The stack visualization derives its order from the two physical queues.
