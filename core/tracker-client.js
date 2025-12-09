const dgram = require('dgram');
const axios = require('axios');
const { URL } = require('url');
const { encode } = require('../utils/encoder');
const { randomBytes } = require('../utils/crypto-utils');
const config = require('../config/settings');

class TrackerClient {
    constructor(torrentHandler, peerId) {
        this.torrentHandler = torrentHandler;
        this.peerId = peerId;
        this.downloaded = 0;
        this.uploaded = 0;
        this.left = torrentHandler.getTotalSize();
    }

    /**
     * Get peers from tracker
     */
    async getPeers() {
        const trackers = this.torrentHandler.getAllAnnounceUrls();

        for (const trackerUrl of trackers) {
            try {
                console.log(`\n📡 Trying tracker: ${trackerUrl}`);

                if (trackerUrl.startsWith('udp://')) {
                    return await this.getUdpPeers(trackerUrl);
                } else if (trackerUrl.startsWith('http://') || trackerUrl.startsWith('https://')) {
                    return await this.getHttpPeers(trackerUrl);
                }
            } catch (error) {
                console.log(`❌ Failed: ${error.message}`);
                if (!config.retryTrackers) break;
                continue;
            }
        }

        throw new Error('Failed to connect to any tracker');
    }

    /**
     * Get peers from HTTP/HTTPS tracker
     */
    async getHttpPeers(trackerUrl) {
        const params = {
            info_hash: this.torrentHandler.infoHash.toString('binary'),
            peer_id: this.peerId.toString('binary'),
            port: config.port,
            uploaded: this.uploaded,
            downloaded: this.downloaded,
            left: this.left,
            compact: 1,
            event: 'started'
        };

        // Build query string manually for binary data
        const url = new URL(trackerUrl);
        url.searchParams.append('info_hash', this.escapeInfoHash(this.torrentHandler.infoHash));
        url.searchParams.append('peer_id', this.escapeInfoHash(this.peerId));
        url.searchParams.append('port', config.port);
        url.searchParams.append('uploaded', this.uploaded);
        url.searchParams.append('downloaded', this.downloaded);
        url.searchParams.append('left', this.left);
        url.searchParams.append('compact', 1);
        url.searchParams.append('event', 'started');

        const response = await axios.get(url.toString(), {
            responseType: 'arraybuffer',
            timeout: config.trackerTimeout
        });

        const bencode = require('bencode');
        const data = bencode.decode(Buffer.from(response.data));

        if (data['failure reason']) {
            throw new Error(data['failure reason'].toString());
        }

        const peers = this.parsePeers(data.peers);
        const interval = data.interval || 1800;

        console.log(`✅ Found ${peers.length} peers (interval: ${interval}s)`);

        return { peers, interval };
    }

    /**
     * Get peers from UDP tracker
     */
    async getUdpPeers(trackerUrl) {
        return new Promise((resolve, reject) => {
            const socket = dgram.createSocket('udp4');
            const url = new URL(trackerUrl);
            const port = parseInt(url.port) || 6969;
            const host = url.hostname;

            let connectionId = null;
            const transactionId = randomBytes(4);

            // Timeout
            const timeout = setTimeout(() => {
                socket.close();
                reject(new Error('UDP tracker timeout'));
            }, config.trackerTimeout);

            socket.on('message', (response) => {
                const action = response.readUInt32BE(0);

                if (action === 0) {
                    // Connect response
                    connectionId = response.slice(8, 16);
                    const announceReq = this.buildUdpAnnounce(connectionId, transactionId);
                    socket.send(announceReq, 0, announceReq.length, port, host);
                } else if (action === 1) {
                    // Announce response
                    clearTimeout(timeout);
                    const interval = response.readUInt32BE(8);
                    const leechers = response.readUInt32BE(12);
                    const seeders = response.readUInt32BE(16);
                    const peers = this.parseUdpPeers(response.slice(20));

                    console.log(`✅ Found ${peers.length} peers (${seeders} seeders, ${leechers} leechers)`);

                    socket.close();
                    resolve({ peers, interval });
                }
            });

            socket.on('error', (err) => {
                clearTimeout(timeout);
                socket.close();
                reject(err);
            });

            // Send connect request
            const connectReq = this.buildUdpConnect(transactionId);
            socket.send(connectReq, 0, connectReq.length, port, host);
        });
    }

    /**
     * Build UDP connect request
     */
    buildUdpConnect(transactionId) {
        const buf = Buffer.allocUnsafe(16);
        buf.writeUInt32BE(0x417, 0);
        buf.writeUInt32BE(0x27101980, 4);
        buf.writeUInt32BE(0, 8); // action: connect
        transactionId.copy(buf, 12);
        return buf;
    }

    /**
     * Build UDP announce request
     */
    buildUdpAnnounce(connectionId, transactionId) {
        const buf = Buffer.allocUnsafe(98);

        connectionId.copy(buf, 0);
        buf.writeUInt32BE(1, 8); // action: announce
        transactionId.copy(buf, 12);
        this.torrentHandler.infoHash.copy(buf, 16);
        this.peerId.copy(buf, 36);

        // downloaded
        buf.writeBigUInt64BE(BigInt(this.downloaded), 56);
        // left
        buf.writeBigUInt64BE(BigInt(this.left), 64);
        // uploaded
        buf.writeBigUInt64BE(BigInt(this.uploaded), 72);

        buf.writeUInt32BE(0, 80); // event: none
        buf.writeUInt32BE(0, 84); // IP address
        randomBytes(4).copy(buf, 88); // key
        buf.writeInt32BE(-1, 92); // num_want
        buf.writeUInt16BE(config.port, 96);

        return buf;
    }

    /**
     * Parse compact peers format (HTTP)
     */
    parsePeers(peersData) {
        if (Buffer.isBuffer(peersData)) {
            return this.parseUdpPeers(peersData);
        }

        // Dictionary model (not compact)
        if (Array.isArray(peersData)) {
            return peersData.map(peer => ({
                ip: peer.ip.toString(),
                port: peer.port
            }));
        }

        return [];
    }

    /**
     * Parse UDP compact peers (6 bytes each: 4 IP + 2 port)
     */
    parseUdpPeers(buffer) {
        const peers = [];
        for (let i = 0; i < buffer.length; i += 6) {
            peers.push({
                ip: `${buffer[i]}.${buffer[i + 1]}.${buffer[i + 2]}.${buffer[i + 3]}`,
                port: buffer.readUInt16BE(i + 4)
            });
        }
        return peers;
    }

    /**
     * Escape info hash for URL
     */
    escapeInfoHash(buffer) {
        let escaped = '';
        for (let i = 0; i < buffer.length; i++) {
            escaped += '%' + ('0' + buffer[i].toString(16)).slice(-2);
        }
        return escaped;
    }
}

module.exports = TrackerClient;
