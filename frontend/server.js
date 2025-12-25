import express from 'express';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
console.log(import.meta.url);
const __dirname = dirname(__filename);

const PORT = process.env.PORT || 3000;

const app = express();

// Serve static files from the frontend directory
app.use(express.static(__dirname));

app.listen(PORT, () => {
  console.log(`Frontend server running on http://localhost:${PORT}`);
});

