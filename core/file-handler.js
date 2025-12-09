const fs = require('fs');
const { decode, encode } = require('../utils/encoder');
const { sha1 } = require('../utils/crypto-utils');

class TorrentFileHandler {
    constructor(filepath) {
        this.filepath = filepath;
        this.metadata = null;
        this.infoHash = null;
    }

    /**
     * Load and parse the torrent file
     */
    load() {
        try {
            const data = fs.readFileSync(this.filepath);
            this.metadata = decode(data);
            this.infoHash = this.calculateInfoHash();
            return true;
        } catch (error) {
            throw new Error(`Failed to load torrent file: ${error.message}`);
        }
    }

    /**
     * Calculate info hash (SHA1 of bencoded info dictionary)
     */
    calculateInfoHash() {
        const info = encode(this.metadata.info);
        return sha1(info);
    }

    /**
     * Get announce URL (tracker)
     */
    getAnnounceUrl() {
        return this.metadata.announce.toString('utf8');
    }

    /**
     * Get all announce URLs (including announce-list)
     */
    getAllAnnounceUrls() {
        const urls = [];

        // Primary announce
        if (this.metadata.announce) {
            urls.push(this.metadata.announce.toString('utf8'));
        }

        // Announce list (array of arrays)
        if (this.metadata['announce-list']) {
            this.metadata['announce-list'].forEach(tier => {
                if (Array.isArray(tier)) {
                    tier.forEach(url => {
                        const urlStr = url.toString('utf8');
                        if (!urls.includes(urlStr)) {
                            urls.push(urlStr);
                        }
                    });
                }
            });
        }

        return urls;
    }

    /**
     * Get file name
     */
    getFileName() {
        return this.metadata.info.name.toString('utf8');
    }

    /**
     * Get total size in bytes
     */
    getTotalSize() {
        if (this.metadata.info.files) {
            // Multi-file torrent
            return this.metadata.info.files.reduce((total, file) => {
                return total + file.length;
            }, 0);
        } else {
            // Single-file torrent
            return this.metadata.info.length;
        }
    }

    /**
     * Get piece length
     */
    getPieceLength() {
        return this.metadata.info['piece length'];
    }

    /**
     * Get number of pieces
     */
    getNumPieces() {
        return this.metadata.info.pieces.length / 20; // Each hash is 20 bytes
    }

    /**
     * Get piece hash at index
     */
    getPieceHash(index) {
        const start = index * 20;
        const end = start + 20;
        return this.metadata.info.pieces.slice(start, end);
    }

    /**
     * Get length of a specific piece
     */
    getPieceSize(pieceIndex) {
        const totalSize = this.getTotalSize();
        const pieceLength = this.getPieceLength();
        const lastPieceIndex = Math.floor(totalSize / pieceLength);

        if (pieceIndex === lastPieceIndex) {
            const lastPieceLength = totalSize % pieceLength;
            return lastPieceLength || pieceLength;
        }

        return pieceLength;
    }

    /**
     * Get file list (for multi-file torrents)
     */
    getFiles() {
        if (this.metadata.info.files) {
            return this.metadata.info.files.map(file => ({
                path: file.path.map(p => p.toString('utf8')).join('/'),
                length: file.length
            }));
        } else {
            return [{
                path: this.getFileName(),
                length: this.getTotalSize()
            }];
        }
    }

    /**
     * Get torrent info as object
     */
    getInfo() {
        return {
            name: this.getFileName(),
            infoHash: this.infoHash.toString('hex'),
            totalSize: this.getTotalSize(),
            pieceLength: this.getPieceLength(),
            numPieces: this.getNumPieces(),
            files: this.getFiles(),
            trackers: this.getAllAnnounceUrls()
        };
    }
}

module.exports = TorrentFileHandler;
