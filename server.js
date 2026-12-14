const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

let waitingUser = null;
const partners = new Map();

io.on('connection', (socket) => {
  socket.on('find_partner', () => {
    if (waitingUser && waitingUser.id !== socket.id) {
      const partner = waitingUser;
      waitingUser = null;

      partners.set(socket.id, partner.id);
      partners.set(partner.id, socket.id);

      socket.emit('matched');
      partner.emit('matched');
    } else {
      waitingUser = socket;
      socket.emit('waiting');
    }
  });

  socket.on('chat_message', (msg) => {
    const partnerId = partners.get(socket.id);
    if (partnerId && typeof msg === 'string' && msg.trim() !== '') {
      io.to(partnerId).emit('chat_message', msg.trim());
    }
  });

  socket.on('skip_partner', () => {
    disconnectFromPartner(socket.id, true);
  });

  socket.on('disconnect', () => {
    if (waitingUser && waitingUser.id === socket.id) {
      waitingUser = null;
    }
    disconnectFromPartner(socket.id, false);
  });

  function disconnectFromPartner(userId, notifySelf) {
    const partnerId = partners.get(userId);
    if (partnerId) {
      partners.delete(userId);
      partners.delete(partnerId);
      io.to(partnerId).emit('partner_left');
      if (notifySelf) {
        io.to(userId).emit('skipped');
      }
    }
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
