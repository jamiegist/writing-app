# Foolscap

A clean, distraction-free writing app for long manuscripts, built with React Native and Expo. Formerly "Scribbles."


<p align="center">
    <img src="./screenshots/projects.jpg" alt="Projects" width="45%">
    <img src="./screenshots/project_overview.jpg" alt="Projects Overview" width="45%">
</p>

> **Status:** Preparing for TestFlight

## Why I built it

I wanted a simple, clean writing app that stays fast on long work. Google Docs starts to lag on big manuscripts and makes it hard to navigate and reorder a long piece. Scrivener handles this well by splitting a manuscript into many small pieces, but its interface is heavy, especially on a phone. Foolscap keeps the part I like, a binder of folders and documents around a minimalist editor.

The long-term goal is to move seamlessly between devices: edit on the train, in the waiting room, and then pick up the same project at a computer when I get home.

## How it works

A manuscript is a tree of small documents. Folders hold chapters and scenes, and you can nest them as deeply as you like. The app only loads what's on screen:

- The binder shows titles and word counts and never loads document bodies.
- The editor loads one document at a time.
- The reader stitches the whole tree together in order, using a virtualized list.

### Performance

The reader shows a whole project or folder as one continuous piece. I tested it with a 60,000-word project to check that scrolling stays quick, since that's where Google Docs tends to start lagging.

<p align="center">
  <img src="./screenshots/reader_1.jpg" alt="Reading Mode 1" width="45%">
  <img src="./screenshots/reader_2.jpg" alt="Reading Mode 2" width="45%">
</p>


## Features

- Projects with nested folders and documents
- Autosave waits for a short pause in typing instead of writing on every keystroke
- Offline storage in SQLite, so it works with no connection
- Rename, move to any folder, and reorder
- Word counts per document, folder, and project
- Reader view for a whole project or folder
- Export to Markdown
- Trash with restore and permanent delete
- Dark minimalist theme, with a light theme, and options to match your device preference
- Focus mode: the interface fades while you type

## Design decisions

- **Many small documents instead of one big one.** This is the core performance idea.
- **UUID IDs, soft deletes, and `updated_at` on every row**, so sync can be added later without rewriting the data model.
- **Gap-based ordering.** Items use `sort_order` values spaced 10 apart, so a reorder updates one row. A level is renumbered only when a gap runs out.
- **Versioned migrations** using SQLite's `PRAGMA user_version`, so schema changes never wipe a user's writing.
- **Recursive SQL (CTEs)** for folder stats, delete, and restore, so nested folders stay correct at any depth.
- **Autosave that never writes stale state.** The save logic reads the latest text from refs, and the editor stays read-only until the document has loaded.

## Tech stack

React Native, Expo (SDK 58.1.4), Expo Router, TypeScript, expo-sqlite

## Run it locally

```bash
npm install
npx expo start
```

Open it in Expo Go, or make a development build with `npx expo run:ios`.

## Features that don't exist yet, but will

- **Sync between devices**, the main goal, so a project edited on a phone is waiting on a computer. The data model is already designed for it.
- **Web/desktop version** with a persistent sidebar binder
- **Search** across a whole manuscript
- **Drag to reorder** and drag a document into a folder
- A working, tested Android version

## Known limitations

- iPhone-first. Rename uses an iOS-only prompt, and Android isn't tested yet.
- Reordering uses a Move up / Move down menu, not dragging.
- Data lives on one device until sync is built.

## License

Copyright © 2026 Jamie Gist. All rights reserved.  
This source code is made publicly available for portfolio review only and may not be copied, modified, or redistributed without permission.