const crypto = require('crypto');

/**
 * Calculate SHA1 hash
 */
function sha1(data) {
    return crypto.createHash('sha1').update(data).digest();
}

/**
 * Generate random peer ID (20 bytes)
 * Format: -TS1000-<12 random chars>
 */
function generatePeerId() {
    const prefix = '-TS1000-';
    const random = crypto.randomBytes(12).toString('hex').substring(0, 12);
    return Buffer.from(prefix + random, 'utf8');
}

/**
 * Generate random bytes
 */
function randomBytes(length) {
    return crypto.randomBytes(length);
}

/**
 * Convert buffer to hex string
 */
function toHex(buffer) {
    return buffer.toString('hex');
}

module.exports = {
    sha1,
    generatePeerId,
    randomBytes,
    toHex
};
