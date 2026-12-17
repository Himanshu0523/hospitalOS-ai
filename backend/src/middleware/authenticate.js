const User = require('../modules/users/user.model');
const Role = require('../modules/roles/role.model');
const { verifyAccessToken } = require('../shared/utils/tokens');
const { UnauthorizedError } = require('../shared/errors');

async function authenticate(req, _res, next) {
    try {
        const header = req.headers.authorization || '';
        const [scheme, token] = header.split(' ');
        if (scheme !== 'Bearer' || !token) {
            throw new UnauthorizedError('Missing Bearer token');
        }

        let payload;
        try {
            payload = verifyAccessToken(token);
        } catch (e) {
            throw new UnauthorizedError('Invalid or expired token', 'INVALID_TOKEN');
        }

        const user = await User.findById(payload.sub).populate('roles');
        if (!user || user.status !== 'active') {
            throw new UnauthorizedError('User not active');
        }

        // Collect permission union across roles
        const permissions = new Set();
        for (const role of user.roles || []) {
            for (const p of role.permissions || []) permissions.add(p);
        }

        req.user = {
            id: user._id.toString(),
            hospitalId: user.hospitalId.toString(),
            name: user.name,
            email: user.email,
            roles: user.roles.map((r) => r.name),
            roleIds: user.roles.map((r) => r._id),
            departmentIds: (user.departmentIds || []).map((id) => id.toString()),
            permissions: Array.from(permissions),
        };
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = authenticate;