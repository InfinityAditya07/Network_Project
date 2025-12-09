# TorrentStream

A modern BitTorrent client built with Node.js, supporting both HTTP/HTTPS and UDP trackers.

## Features

- ✅ HTTP/HTTPS tracker support
- ✅ UDP tracker support  
- ✅ Multi-tracker fallback
- ✅ Real-time progress monitoring
- ✅ Piece verification with SHA1 hashing
- ✅ Configurable settings
- ✅ Clean terminal UI with progress bars

## Installation

```bash
npm install
```

## Usage

```bash
node app.js <torrent-file>
```

Example:
```bash
node app.js ubuntu.torrent
```

## Configuration

Edit `config/settings.js` to customize:
- Download path
- Port number
- Maximum peers
- Timeouts
- Display settings

## Project Structure

```
TorrentStream/
├── app.js                    # Main entry point
├── package.json             # Dependencies
├── config/
│   └── settings.js          # Configuration
├── core/
│   ├── file-handler.js      # Torrent file parsing
│   ├── tracker-client.js    # Tracker communication
│   ├── peer-manager.js      # Peer connections
│   ├── protocol.js          # BitTorrent protocol
│   └── piece-tracker.js     # Piece management
└── utils/
    ├── encoder.js           # Bencode encoding/decoding
    ├── crypto-utils.js      # Hash calculations
    └── format.js            # Display formatting
```

## How It Works

1. **Parse Torrent**: Reads and decodes .torrent file
2. **Contact Tracker**: Gets list of peers from tracker
3. **Connect to Peers**: Establishes connections with peers
4. **Download Pieces**: Requests and downloads file pieces
5. **Verify & Save**: Verifies piece hashes and saves complete file

## Technologies

- **Node.js** - Runtime environment
- **bencode** - Torrent file parsing
- **axios** - HTTP tracker requests
- **dgram** - UDP tracker communication
- **net** - Peer TCP connections
- **crypto** - SHA1 hashing

## License

MIT

## Author

Created as an educational BitTorrent client implementation.
