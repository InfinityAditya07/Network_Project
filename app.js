#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const TorrentFileHandler = require('./core/file-handler');
const TrackerClient = require('./core/tracker-client');
const PeerManager = require('./core/peer-manager');
const PieceTracker = require('./core/piece-tracker');
const { generatePeerId } = require('./utils/crypto-utils');
const { formatBytes, formatSpeed, formatPercent, createProgressBar } = require('./utils/format');
const config = require('./config/settings');

console.log(`
╔══════════════════════════════════════════╗
║                                          ║
║          TorrentStream v1.0.0            ║
║     Modern BitTorrent Client             ║
║                                          ║
╚══════════════════════════════════════════╝
`);

// Check command line arguments
if (process.argv.length < 3) {
    console.log('Usage: node app.js <torrent-file>');
    console.log('Example: node app.js myfile.torrent');
    process.exit(1);
}

const torrentFile = process.argv[2];

// Verify file exists
if (!fs.existsSync(torrentFile)) {
    console.log(`❌ Error: File '${torrentFile}' not found`);
    process.exit(1);
}

// Main download function
async function download() {
    try {
        // Load torrent file
        console.log('📂 Loading torrent file...');
        const torrentHandler = new TorrentFileHandler(torrentFile);
        torrentHandler.load();

        const info = torrentHandler.getInfo();

        console.log('\n📋 Torrent Information:');
        console.log(`   Name: ${info.name}`);
        console.log(`   Size: ${formatBytes(info.totalSize)}`);
        console.log(`   Pieces: ${info.numPieces}`);
        console.log(`   Files: ${info.files.length}`);
        console.log(`   Trackers: ${info.trackers.length}`);

        // Generate peer ID
        const peerId = generatePeerId();
        console.log(`\n🆔 Peer ID: ${peerId.toString('utf8')}`);

        // Get peers from tracker
        const trackerClient = new TrackerClient(torrentHandler, peerId);
        const { peers, interval } = await trackerClient.getPeers();

        if (peers.length === 0) {
            console.log('\n❌ No peers found. Cannot download.');
            process.exit(1);
        }

        // Initialize piece tracker
        const pieceTracker = new PieceTracker(info.numPieces);

        // Initialize peer manager
        const peerManager = new PeerManager(torrentHandler, peerId, pieceTracker);

        // Connect to peers
        await peerManager.connectToPeers(peers);

        // Monitor progress
        const startTime = Date.now();
        let lastDownloaded = 0;
        let lastTime = startTime;

        const progressInterval = setInterval(() => {
            const downloaded = pieceTracker.getDownloaded();
            const total = pieceTracker.numPieces;
            const progress = pieceTracker.getProgress();
            const bytesDownloaded = downloaded * info.pieceLength;

            // Calculate speed
            const now = Date.now();
            const timeDiff = (now - lastTime) / 1000;
            const bytesDiff = (downloaded - lastDownloaded) * info.pieceLength;
            const speed = timeDiff > 0 ? bytesDiff / timeDiff : 0;
            lastDownloaded = downloaded;
            lastTime = now;

            // Calculate ETA
            const remaining = info.totalSize - bytesDownloaded;
            const eta = speed > 0 ? remaining / speed : 0;

            // Display progress
            const bar = createProgressBar(downloaded, total, 40);
            const percent = formatPercent(downloaded, total);
            const speedStr = formatSpeed(speed);
            const downloadedStr = formatBytes(bytesDownloaded);
            const totalStr = formatBytes(info.totalSize);
            const activePeers = peerManager.getActivePeerCount();

            process.stdout.write(`\r${bar} ${percent} | ⬇️  ${speedStr} | 👥 ${activePeers} peers | ${downloadedStr} / ${totalStr}`);

            // Check if complete
            if (pieceTracker.isComplete()) {
                clearInterval(progressInterval);
                console.log('\n\n✅ Download complete!');

                // Save file
                const outputPath = path.join(config.downloadPath, info.name);

                // Create downloads directory
                if (!fs.existsSync(config.downloadPath)) {
                    fs.mkdirSync(config.downloadPath, { recursive: true });
                }

                console.log(`\n💾 Saving to: ${outputPath}`);
                const allData = pieceTracker.getAllData();
                fs.writeFileSync(outputPath, allData);

                console.log('✅ File saved successfully!\n');

                const totalTime = (Date.now() - startTime) / 1000;
                const avgSpeed = info.totalSize / totalTime;

                console.log(`📊 Statistics:`);
                console.log(`   Time: ${Math.floor(totalTime)}s`);
                console.log(`   Average speed: ${formatSpeed(avgSpeed)}`);
                console.log(`   Pieces: ${total}`);

                process.exit(0);
            }
        }, config.progressUpdateInterval);

        // Handle exit
        process.on('SIGINT', () => {
            clearInterval(progressInterval);
            console.log('\n\n⚠️  Download interrupted by user');
            process.exit(0);
        });

    } catch (error) {
        console.error(`\n❌ Error: ${error.message}`);
        process.exit(1);
    }
}

// Run
download();
