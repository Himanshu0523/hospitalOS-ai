
const { verifyAccessToken } = require('../shared/utils/tokens');
const User = require('../modules/users/user.model');

async function socketAuth(socket, next) {
    try {
        const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
        if (!token) return next(new Error('Unauthorized: no token'));
        const payload = verifyAccessToken(token);
        const user = await User.findById(payload.sub).populate('roles');
        if (!user || user.status !== 'active') return next(new Error('Unauthorized: user inactive'));
        socket.data.user = {
            id: user._id.toString(),
            hospitalId: user.hospitalId.toString(),
            roles: user.roles.map(r => r.name),
        };
        next();
    } catch (e) {
        next(new Error('Unauthorized: ' + e.message));
    }
}

module.exports = socketAuth;