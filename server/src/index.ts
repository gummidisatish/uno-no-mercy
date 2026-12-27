import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { config } from './config.js';
import { initSocketServer } from './socket/index.js';

const app = createApp();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: config.clientOrigin,
    credentials: true,
  },
});

initSocketServer(io);

httpServer.listen(config.port, () => {
  console.log(`UNO No Mercy server listening on http://localhost:${config.port}`);
});
