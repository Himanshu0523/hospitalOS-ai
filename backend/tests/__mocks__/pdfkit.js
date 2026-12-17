const { EventEmitter } = require('events');

class MockPDFDocument extends EventEmitter {
    constructor() {
        super();
        this.y = 50;
        this.page = { height: 842, width: 595 };
    }

    fontSize() { return this; }
    fillColor() { return this; }
    moveTo() { return this; }
    lineTo() { return this; }
    stroke() { return this; }

    text() {
        this.y += 14;
        return this;
    }

    moveDown(lines = 1) {
        this.y += 12 * lines;
        return this;
    }

    end() {
        this.emit('data', Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'));
        this.emit('end');
    }
}

module.exports = MockPDFDocument;