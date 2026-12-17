
const { Server } = require('socket.io');
const config = require('../config/env');
const socketAuth = require('./socketAuth');

function initSocket(server) {
    const io = new Server(server, {
        cors: { origin: config.cors.origin, credentials: true },
    });

    io.use(socketAuth);

    io.on('connection', (socket) => {
        const { hospitalId } = socket.data.user;
        socket.join(`hospital:${hospitalId}`);
        socket.emit('connected', { ok: true, user: socket.data.user });

        socket.on('disconnect', () => {
        // noop
        });
    });

    return io;
}

module.exports = { initSocket };
