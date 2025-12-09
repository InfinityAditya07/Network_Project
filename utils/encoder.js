const bencode = require('bencode');

/**
 * Encode data to bencode format
 */
function encode(data) {
    return bencode.encode(data);
}

/**
 * Decode bencode data
 */
function decode(data) {
    return bencode.decode(data);
}

/**
 * Safely convert buffer to string
 */
function bufferToString(buffer) {
    if (!buffer) return '';
    return buffer.toString('utf8');
}

/**
 * Convert object with buffer values to readable format
 */
function normalizeData(data) {
    if (Buffer.isBuffer(data)) {
        return bufferToString(data);
    }

    if (Array.isArray(data)) {
        return data.map(normalizeData);
    }

    if (typeof data === 'object' && data !== null) {
        const normalized = {};
        for (const key in data) {
            normalized[key] = normalizeData(data[key]);
        }
        return normalized;
    }

    return data;
}

module.exports = {
    encode,
    decode,
    bufferToString,
    normalizeData
};
