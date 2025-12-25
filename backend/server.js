import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import express from 'express';
import * as Y from 'yjs';

const PORT = process.env.PORT || 8080;

//roomId -> doc:Y.Doc , clients:set<ws> 
const rooms = new Map();

//ws -> userId:string , rooms:set<string> 
const users = new Map();

function getRoomDoc(roomId) {
  if (!rooms.has(roomId)) {
    const doc = new Y.Doc();
    const map = doc.getMap('data');
    
    rooms.set(roomId, {
      doc,
      map,
      clients: new Set()
    });
  }
  return rooms.get(roomId);
}

function broadcastUpdate(roomId, update, sender) {
  const room = rooms.get(roomId);
  if (!room) return;

  for (const client of room.clients) {
    if (client === sender) continue;
    if (client.readyState !== 1) continue;

    client.send(update);
  }

}

function joinRoom(ws, roomId) {
  const room = getRoomDoc(roomId);
  const user = users.get(ws);
  
  if (!user) {
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    users.set(ws, {
      userId,
      rooms: new Set([roomId])
    });
  } else {
    user.rooms.add(roomId);
  }
  
  room.clients.add(ws);
  
  try {
    const state = Y.encodeStateAsUpdate(room.doc);
    ws.send(state);
  } catch (error) {
    console.error(`Error sending state to room ${roomId}:`, error);
  }
}

function leaveRoom(ws, roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  
  room.clients.delete(ws);
  const user = users.get(ws);
  if (user) {
    user.rooms.delete(roomId);
  }
}

const app = express();
const server = createServer(app);

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  console.log('New client connected');
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      
      if (message.type === 'join') {
        
        joinRoom(ws, message.roomId);

      } else if (message.type === 'leave') {

        leaveRoom(ws, message.roomId);

      } else if (message.type === 'update') {

        const { roomId, update } = message;
        const room = rooms.get(roomId);
        
        if (room && room.clients.has(ws)) {
          Y.applyUpdate(room.doc, new Uint8Array(update));
          broadcastUpdate(roomId, new Uint8Array(update), ws);
        }
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });
  
  ws.on('close', () => {
    const user = users.get(ws);
    if (user) {
      user.rooms.forEach(roomId => {
        leaveRoom(ws, roomId);
      });
      users.delete(ws);
    }
    console.log('Client disconnected');
  });
  
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

server.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
  console.log(`WebSocket server ready on ws://localhost:${PORT}`);
});

