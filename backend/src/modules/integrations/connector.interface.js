
// Base class. Concrete connectors implement `send` / `pull` etc.

class Connector {
    constructor({ hospitalId, connection, config }) {
        this.hospitalId = hospitalId;
        this.connection = connection;
        this.config = config || connection.config || {};
        this.credentials = connection.credentials || {};
    }

    async healthCheck() { return { ok: true }; }
    async send() { throw new Error('send() not implemented'); }
    async pull() { return { items: [] }; }
}

module.exports = { Connector };