class PieceTracker {
    constructor(numPieces) {
        this.numPieces = numPieces;
        this.pieces = new Array(numPieces).fill(false);
        this.requested = new Array(numPieces).fill(false);
        this.data = {};
    }

    /**
     * Check if we have a piece
     */
    hasPiece(index) {
        return this.pieces[index] === true;
    }

    /**
     * Check if piece is requested
     */
    isRequested(index) {
        return this.requested[index] === true;
    }

    /**
     * Mark piece as requested
     */
    markRequested(index) {
        this.requested[index] = true;
    }

    /**
     * Mark piece as received
     */
    markReceived(index, data) {
        this.pieces[index] = true;
        this.requested[index] = false;
        this.data[index] = data;
    }

    /**
     * Get next piece to request
     */
    getNextPiece() {
        for (let i = 0; i < this.numPieces; i++) {
            if (!this.pieces[i] && !this.requested[i]) {
                return i;
            }
        }
        return null;
    }

    /**
     * Get number of pieces downloaded
     */
    getDownloaded() {
        return this.pieces.filter(p => p === true).length;
    }

    /**
     * Get download progress (0-1)
     */
    getProgress() {
        return this.getDownloaded() / this.numPieces;
    }

    /**
     * Check if download is complete
     */
    isComplete() {
        return this.getDownloaded() === this.numPieces;
    }

    /**
     * Get piece data
     */
    getPieceData(index) {
        return this.data[index];
    }

    /**
     * Get all data in order
     */
    getAllData() {
        const allData = [];
        for (let i = 0; i < this.numPieces; i++) {
            if (this.data[i]) {
                allData.push(this.data[i]);
            }
        }
        return Buffer.concat(allData);
    }
}

module.exports = PieceTracker;
