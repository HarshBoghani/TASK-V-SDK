# Yjs Multi-Room Collaboration App

A WebSocket-based collaborative JSON document editor using Yjs for conflict-free replicated data types (CRDT). Multiple users can work on multiple rooms simultaneously, with each room containing one JSON document.

## Features

- Multiple users can collaborate in real-time
- Each user can join multiple rooms
- One JSON document per room
- Automatic conflict resolution using Yjs CRDT
- Simple query interface to update documents
- Separate frontend and backend modules running on different ports

## Project Structure

```
Yjs-app/
├── backend/
│   ├── server.js          # WebSocket server (port 8080)
│   └── package.json
├── frontend/
│   ├── index.html         # Frontend HTML
│   ├── client.js          # Client-side JavaScript
│   ├── server.js          # Static file server (port 3000)
│   └── package.json
└── README.md
```

## Installation

### Backend

```bash
cd backend
npm install
```

### Frontend

```bash
cd frontend
npm install
```

## Running the Application

You need to run both the backend and frontend servers in separate terminals.

### Terminal 1 - Backend Server

```bash
cd backend
npm start
```

The backend WebSocket server will start on `http://localhost:8080`

### Terminal 2 - Frontend Server

```bash
cd frontend
npm start
```

The frontend server will start on `http://localhost:3000`

## Usage

1. Make sure both backend and frontend servers are running
2. Open `http://localhost:3000` in your browser
3. Wait for "Connected" status (this indicates connection to the backend WebSocket server)
4. Enter a room ID and click "Join Room"
5. Update documents using queries like:
   - `doc.name="harsh"`
   - `doc.enroll=9`
   - `doc.delete("key")`

## Testing Multi-User Collaboration

1. Open multiple browser tabs
2. Navigate to `http://localhost:3000` in each tab
3. Join the same room in each tab
4. Make updates simultaneously
5. Watch changes sync in real-time

## Port Configuration

- **Backend**: Port 8080 (WebSocket server)
- **Frontend**: Port 3000 (HTTP server)

You can change these ports by setting environment variables:
- Backend: `PORT=8080` (default)
- Frontend: `PORT=3000` (default)

If you change the backend port, make sure to update the `BACKEND_WS_PORT` constant in `frontend/client.js`.

## Technologies Used

- Node.js
- Express (serves static files)
- ws (WebSocket)
- Yjs (CRDT for collaboration)
