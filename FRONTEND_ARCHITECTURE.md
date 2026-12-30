# Trackly – Frontend Architecture

## 1. Overview

The frontend of Trackly is built using HTML, CSS, and JavaScript. It provides the user interface through which users interact with the application's productivity features.

## 2. Main Components

- **HTML:** Defines the structure of the application.
- **CSS:** Controls the visual appearance and layout.
- **JavaScript:** Handles user interactions and application functionality.

## 3. JavaScript Modules

The frontend uses separate JavaScript modules to organize different features:

- `app.js` – Initializes the application and manages navigation.
- `auth.js` – Handles user authentication.
- `tasks.js` – Manages tasks.
- `pomodoro.js` – Handles focus sessions.
- `habits.js` – Manages habits.
- `calendar.js` – Handles calendar activities.
- `journal.js` – Manages journal entries.
- `analytics.js` – Handles productivity analytics.
- `eisenhower.js` – Implements the Eisenhower matrix.
- `settings.js` – Manages application settings.
- `utils.js` – Provides shared utility functions.

## 4. Frontend and Backend Communication

The frontend communicates with the backend through API requests to exchange application data and perform operations.