const net = require('net');
const { sha1 } = require('../utils/crypto-utils');

class Protocol {
    /**
     * Build handshake message
     */
    static buildHandshake(infoHash, peerId) {
        const buf = Buffer.allocUnsafe(68);

        // Protocol string length
        buf.writeUInt8(19, 0);
        // Protocol string
        buf.write('BitTorrent protocol', 1);
        // Reserved bytes
        Buffer.alloc(8).copy(buf, 20);
        // Info hash
        infoHash.copy(buf, 28);
        // Peer ID
        peerId.copy(buf, 48);

        return buf;
    }

    /**
     * Parse handshake response
     */
    static parseHandshake(data) {
        if (data.length < 68) {
            return null;
        }

        return {
            protocol: data.slice(1, 20).toString(),
            infoHash: data.slice(28, 48),
            peerId: data.slice(48, 68)
        };
    }

    /**
     * Build message with type and payload
     */
    static buildMessage(type, payload) {
        const length = payload ? payload.length + 1 : 1;
        const buf = Buffer.allocUnsafe(4 + length);

        buf.writeUInt32BE(length, 0);
        buf.writeUInt8(type, 4);

        if (payload) {
            payload.copy(buf, 5);
        }

        return buf;
    }

    /**
     * Build interested message
     */
    static buildInterested() {
        return this.buildMessage(2, null);
    }

    /**
     * Build request message (piece, begin, length)
     */
    static buildRequest(pieceIndex, begin, length) {
        const payload = Buffer.allocUnsafe(12);
        payload.writeUInt32BE(pieceIndex, 0);
        payload.writeUInt32BE(begin, 4);
        payload.writeUInt32BE(length, 8);
        return this.buildMessage(6, payload);
    }

    /**
     * Parse message
     */
    static parseMessage(data) {
        if (data.length < 4) {
            return null;
        }

        const length = data.readUInt32BE(0);

        if (length === 0) {
            return { type: 'keep-alive' };
        }

        if (data.length < 4 + length) {
            return null;
        }

        const type = data.readUInt8(4);
        const payload = data.slice(5, 4 + length);

        const types = {
            0: 'choke',
            1: 'unchoke',
            2: 'interested',
            3: 'not interested',
            4: 'have',
            5: 'bitfield',
            6: 'request',
            7: 'piece',
            8: 'cancel'
        };

        const message = {
            type: types[type] || 'unknown',
            payload
        };

        if (type === 7) {
            // Piece message
            message.pieceIndex = payload.readUInt32BE(0);
            message.begin = payload.readUInt32BE(4);
            message.block = payload.slice(8);
        } else if (type === 4) {
            // Have message
            message.pieceIndex = payload.readUInt32BE(0);
        }

        return message;
    }
}

module.exports = Protocol;
