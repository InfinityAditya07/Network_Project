module.exports = {
    // Download settings
    downloadPath: './downloads',

    // Network settings
    port: 6881,
    maxPeers: 50,
    timeout: 10000,

    // Piece settings
    blockSize: Math.pow(2, 14), // 16KB
    maxConcurrentRequests: 5,

    // Tracker settings
    trackerTimeout: 10000,
    retryTrackers: true,

    // Display settings
    progressUpdateInterval: 1000,
    enableColors: true,

    // Performance
    maxDownloadSpeed: 0, // 0 = unlimited (bytes/sec)
    maxUploadSpeed: 0    // 0 = unlimited (bytes/sec)
};
