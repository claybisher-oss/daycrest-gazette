/* Runs the computer's chess thinking off the main thread so the board stays smooth. */
importScripts('chess-engine.js');
self.onmessage = e => { const { fen, level, recent, id } = e.data; let res = null; try { res = self.DChess.think(fen, level, recent || []); } catch (x) {} self.postMessage({ id, res }); };
