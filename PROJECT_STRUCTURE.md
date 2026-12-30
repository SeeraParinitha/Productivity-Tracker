# Trackly – Project Folder Structure

## 1. Root Directory

The root directory contains the main project configuration files and the frontend and backend folders.

## 2. Backend

The `backend/` folder contains the server-side implementation.

- `server.js` – Main backend server.
- `package.json` – Backend dependencies and scripts.
- `package-lock.json` – Records dependency versions.

## 3. Frontend

The `frontend/` folder contains the user interface.

- `index.html` – Main application page.
- `styles.css` – Application styling.
- `js/` – JavaScript modules for different application features.
- `public/` – Public frontend assets.
- `src/` – React-related source files.

## 4. Frontend JavaScript Modules

The `frontend/js/` directory contains modules for:

- `app.js` – Application initialization.
- `auth.js` – Authentication.
- `tasks.js` – Task management.
- `pomodoro.js` – Pomodoro timer.
- `habits.js` – Habit tracking.
- `calendar.js` – Calendar management.
- `journal.js` – Journaling.
- `analytics.js` – Productivity analytics.
- `eisenhower.js` – Eisenhower matrix.
- `settings.js` – Application settings.
- `utils.js` – Shared utility functions.
- `config.js` – Application configuration.