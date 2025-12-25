let Y;
(async () => {
    try {
        const yjsModule = await import('https://cdn.jsdelivr.net/npm/yjs@13.6.28/+esm');
        if (yjsModule.default) {
            Y = yjsModule.default;
        } else {
            Y = yjsModule;
        }
        window.Y = Y;
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initConnection);
        } else {
            initConnection();
        }
    } catch (error) {
        console.error(error);
    }
})();

let ws = null;
let isConnected = false;

let currentRoomId = null;
const roomDocs = new Map(); // roomId -> { doc, map }

const BACKEND_WS_PORT = 8080;
const BACKEND_WS_HOST = window.location.hostname;

//initialize websocket connection
function initConnection() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${BACKEND_WS_HOST}:${BACKEND_WS_PORT}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        isConnected = true;
        updateStatus(true);
        console.log('Connected to backend server');
    };
    
    ws.onmessage = (event) => {
        if (event.data instanceof ArrayBuffer) {
            handleYjsUpdate(new Uint8Array(event.data));
        } else if (event.data instanceof Uint8Array) {
            handleYjsUpdate(event.data);
        } else if (event.data instanceof Blob) {
            event.data.arrayBuffer().then(buffer => {
                handleYjsUpdate(new Uint8Array(buffer));
            });
        }
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };
    
    ws.onclose = () => {
        isConnected = false;
        updateStatus(false);
        console.log('Disconnected from backend server');
        setTimeout(initConnection, 2000);
    };
}

//update connection status in ui
function updateStatus(connected) {
    const statusEl = document.getElementById('status');
    if (connected) {
        statusEl.textContent = 'Connected';
        statusEl.className = 'status connected';
    } else {
        statusEl.textContent = 'Disconnected';
        statusEl.className = 'status disconnected';
    }
}


function joinRoom() {
    const roomInput = document.getElementById('roomInput');
    const roomId = roomInput.value.trim();
    
    if (!roomId) {
        alert('Please enter a room ID');
        return;
    }
    
    if (!isConnected || !ws || ws.readyState !== WebSocket.OPEN) {
        alert('Not connected to server');
        return;
    }
    
    console.log('Joining room:', roomId);
    
    if (!roomDocs.has(roomId)) {
        if (!Y || !Y.Doc) {
            alert('Yjs library not loaded yet. Please wait a moment and try again.');
            console.error('Y is:', Y);
            return;
        }
        
        const doc = new Y.Doc();
        const map = doc.getMap('data');
        
        doc.on('update', (update, origin) => {
            if (origin !== 'remote') {
                sendUpdate(roomId, update);
            }
            updateDisplay(roomId);
        });
        
        roomDocs.set(roomId, { doc, map });
        console.log('Created local document for room:', roomId);
    }
    
    currentRoomId = roomId;
    updateRoomsList();
    document.getElementById('currentRoom').textContent = roomId;
    
    try {
        ws.send(JSON.stringify({
            type: 'join',
            roomId: roomId
        }));
        console.log('Sent join message for room:', roomId);
    } catch (error) {
        console.error('Error sending join message:', error);
        alert('Error joining room: ' + error.message);
    }
    
    updateDisplay(roomId);
    
    roomInput.value = '';
}

function leaveRoom(roomId) {
    if (!isConnected) return;
    
    ws.send(JSON.stringify({
        type: 'leave',
        roomId: roomId
    }));
    
    if (currentRoomId === roomId) {
        currentRoomId = null;
        document.getElementById('currentRoom').textContent = 'None';
        document.getElementById('docDisplay').textContent = 'No room selected';
    }
    
    updateRoomsList();
}

//update the list of rooms in ui
function updateRoomsList() {
    const roomsListEl = document.getElementById('roomsList');
    roomsListEl.innerHTML = '';
    
    roomDocs.forEach((roomData, roomId) => {
        const badge = document.createElement('div');
        badge.className = 'room-badge' + (roomId === currentRoomId ? ' active' : '');
        badge.textContent = roomId;
        badge.style.cursor = 'pointer';
        badge.onclick = () => {
            document.getElementById('roomInput').value = roomId;
            joinRoom();
        };
        roomsListEl.appendChild(badge);
    });
}

//send yjs update to server
function sendUpdate(roomId, update) {
    if (!isConnected) return;
    
    ws.send(JSON.stringify({
        type: 'update',
        roomId: roomId,
        update: Array.from(new Uint8Array(update))
    }));
}

//handle incoming yjs update
function handleYjsUpdate(data) {
    const update = new Uint8Array(data);
    
    if (currentRoomId) {
        const roomData = roomDocs.get(currentRoomId);
        if (roomData) {
            try {
                Y.applyUpdate(roomData.doc, update, 'remote');
                updateDisplay(currentRoomId);
                console.log('Applied update to room:', currentRoomId);
                return;
            } catch (e) {
                console.error('Error applying update to current room:', e);
            }
        }
    }
    roomDocs.forEach((roomData, roomId) => {
        try {
            Y.applyUpdate(roomData.doc, update, 'remote');
            if (roomId === currentRoomId) {
                updateDisplay(roomId);
            }
            console.log('Applied update to room:', roomId);
        } catch (e) {
            // ignore
        }
    });
}

//display current state of document in json
function updateDisplay(roomId) {
    if (roomId !== currentRoomId) return;
    
    const roomData = roomDocs.get(roomId);
    if (!roomData) return;
    
    const docDisplay = document.getElementById('docDisplay');
    const data = roomData.map.toJSON();
    
    if (Object.keys(data).length === 0) {
        docDisplay.textContent = '{}';
    } else {
        docDisplay.textContent = JSON.stringify(data, null, 2);
    }
}

//execute the json query that user wrote
function executeQuery() {
    const queryInput = document.getElementById('queryInput');
    const query = queryInput.value.trim();
    
    if (!query) {
        alert('Please enter a query');
        return;
    }
    
    if (!currentRoomId) {
        alert('Please join a room first');
        return;
    }
    
    const roomData = roomDocs.get(currentRoomId);
    if (!roomData) return;
    
    try {
        const map = roomData.map;
        
        const match = query.match(/^doc\.(\w+)\s*=\s*(.+)$/);
        
        if (match) {
            const key = match[1];
            let value = match[2].trim();
            
            if ((value.startsWith('"') && value.endsWith('"')) ||
                (value.startsWith("'") && value.endsWith("'"))) {
                value = value.slice(1, -1);
            } else {
                const numValue = parseFloat(value);
                if (!isNaN(numValue) && isFinite(value)) {
                    value = numValue;
                } else if (value === 'true') {
                    value = true;
                } else if (value === 'false') {
                    value = false;
                } else if (value === 'null') {
                    value = null;
                }
            }
            
            map.set(key, value);
            queryInput.value = '';
        } else if (query.startsWith('doc.delete(')) {
            const deleteMatch = query.match(/^doc\.delete\(["'](\w+)["']\)$/);
            if (deleteMatch) {
                map.delete(deleteMatch[1]);
                queryInput.value = '';
            } else {
                alert('Invalid delete syntax. Use: doc.delete("key")');
            }
        } else {
            alert('Invalid query format. Use: doc.key=value or doc.key="value"');
        }
    } catch (error) {
        console.error('Error executing query:', error);
        alert('Error executing query: ' + error.message);
    }
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        executeQuery();
    }
}


window.joinRoom = joinRoom;
window.executeQuery = executeQuery;
window.handleKeyPress = handleKeyPress;

