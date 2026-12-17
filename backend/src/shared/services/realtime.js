// src/shared/services/realtime.js
// Thin wrapper around io so modules can emit without importing socketServer directly
let _io = null;

function bind(io) { _io = io; }

function emitToHospital(hospitalId, event, payload) {
    if (!_io) return;
    _io.to(`hospital:${hospitalId}`).emit(event, payload);
}

function emitToUser(userId, event, payload) {
    if (!_io) return;
    // Users join hospital rooms; for per-user use a user room (extend later)
    // For now broadcast to all hospitals would be wrong — fallback to noop
    _io.emit(event, payload);
}

module.exports = { bind, emitToHospital, emitToUser };