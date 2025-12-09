/**
 * Format bytes to human readable string
 */
function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 B';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Format speed (bytes/sec) to human readable
 */
function formatSpeed(bytesPerSecond) {
    return formatBytes(bytesPerSecond) + '/s';
}

/**
 * Format time (seconds) to human readable
 */
function formatTime(seconds) {
    if (!seconds || seconds === Infinity) return '--';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
        return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${secs}s`;
    } else {
        return `${secs}s`;
    }
}

/**
 * Format percentage
 */
function formatPercent(value, total) {
    if (total === 0) return '0.0%';
    return ((value / total) * 100).toFixed(1) + '%';
}

/**
 * Create progress bar
 */
function createProgressBar(current, total, width = 50) {
    const percent = total > 0 ? current / total : 0;
    const filled = Math.floor(percent * width);
    const empty = width - filled;

    return '[' + '█'.repeat(filled) + '░'.repeat(empty) + ']';
}

module.exports = {
    formatBytes,
    formatSpeed,
    formatTime,
    formatPercent,
    createProgressBar
};
