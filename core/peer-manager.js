const net = require('net');
const Protocol = require('./protocol');
const config = require('../config/settings');

class PeerManager {
    constructor(torrentHandler, peerId, pieceTracker) {
        this.torrentHandler = torrentHandler;
        this.peerId = peerId;
        this.pieceTracker = pieceTracker;
        this.peers = [];
        this.activePeers = new Map();
    }

    /**
     * Connect to peers
     */
    async connectToPeers(peerList) {
        this.peers = peerList.slice(0, config.maxPeers);

        console.log(`\n🔗 Connecting to ${this.peers.length} peers...\n`);

        for (const peer of this.peers) {
            this.connectToPeer(peer);
        }
    }

    /**
     * Connect to a single peer
     */
    connectToPeer(peer) {
        const socket = new net.Socket();

        socket.setTimeout(config.timeout);

        socket.on('error', (err) => {
            // Silently ignore connection errors
        });

        socket.on('timeout', () => {
            socket.destroy();
        });

        socket.connect(peer.port, peer.ip, () => {
            // Send handshake
            const handshake = Protocol.buildHandshake(
                this.torrentHandler.infoHash,
                this.peerId
            );
            socket.write(handshake);
        });

        let buffer = Buffer.alloc(0);
        let handshakeReceived = false;
        let choked = true;

        socket.on('data', (data) => {
            buffer = Buffer.concat([buffer, data]);

            if (!handshakeReceived && buffer.length >= 68) {
                const handshake = Protocol.parseHandshake(buffer);
                if (!handshake) {
                    socket.destroy();
                    return;
                }

                handshakeReceived = true;
                buffer = buffer.slice(68);

                // Send interested message
                socket.write(Protocol.buildInterested());

                this.activePeers.set(peer.ip, socket);
            }

            // Process messages
            while (buffer.length >= 4) {
                const message = Protocol.parseMessage(buffer);

                if (!message) break;

                const messageLength = message.type === 'keep-alive' ? 4 : buffer.readUInt32BE(0) + 4;
                buffer = buffer.slice(messageLength);

                if (message.type === 'unchoke') {
                    choked = false;
                    this.requestNextPiece(socket);
                } else if (message.type === 'piece') {
                    this.handlePieceReceived(message, socket);
                }
            }
        });

        socket.on('close', () => {
            this.activePeers.delete(peer.ip);
        });
    }

    /**
     * Request next piece from peer
     */
    requestNextPiece(socket) {
        const pieceIndex = this.pieceTracker.getNextPiece();

        if (pieceIndex === null) {
            return;
        }

        this.pieceTracker.markRequested(pieceIndex);

        const pieceLength = this.torrentHandler.getPieceSize(pieceIndex);
        const request = Protocol.buildRequest(pieceIndex, 0, pieceLength);

        socket.write(request);
    }

    /**
     * Handle received piece
     */
    handlePieceReceived(message, socket) {
        const { pieceIndex, block } = message;

        // Verify piece hash
        const expectedHash = this.torrentHandler.getPieceHash(pieceIndex);
        const { sha1 } = require('../utils/crypto-utils');
        const actualHash = sha1(block);

        if (expectedHash.equals(actualHash)) {
            this.pieceTracker.markReceived(pieceIndex, block);

            // Request next piece
            this.requestNextPiece(socket);
        } else {
            console.log(`❌ Hash mismatch for piece ${pieceIndex}`);
        }
    }

    /**
     * Get number of active peers
     */
    getActivePeerCount() {
        return this.activePeers.size;
    }
}

module.exports = PeerManager;
