const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Create a valid 32x32 uncompressed PNG
function createTemplePng(width = 32, height = 32) {
  // Simple PNG chunk builder
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcVal = crc32(Buffer.concat([typeBuf, data]));
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crcVal, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  // Table-based CRC32
  const crcTable = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c;
  }
  function crc32(buf) {
    let crc = -1;
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xff];
    }
    return (crc ^ (-1)) >>> 0;
  }

  // 1. Signature
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // 2. IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const ihdrChunk = chunk('IHDR', ihdr);

  // 3. IDAT (RGBA pixels)
  // Temple Maroon (#7B1113 -> 123, 17, 19, 255) and Gold (#FFB703 -> 255, 183, 3, 255)
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const scale = width / 32;
      const isGopuram = (y >= 4 * scale && y <= 26 * scale && x >= (width / 2) - (y - 3 * scale) * 0.55 && x <= (width / 2) + (y - 3 * scale) * 0.55);
      if (isGopuram) {
        rawData[pxOffset] = 255;     // R
        rawData[pxOffset + 1] = 183; // G
        rawData[pxOffset + 2] = 3;   // B
        rawData[pxOffset + 3] = 255; // A
      } else {
        rawData[pxOffset] = 123;     // R
        rawData[pxOffset + 1] = 17;  // G
        rawData[pxOffset + 2] = 19;  // B
        rawData[pxOffset + 3] = 255; // A
      }
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idatChunk = chunk('IDAT', compressed);

  // 4. IEND
  const iendChunk = chunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
}

function createIcoFile(outPath) {
  const size = 256;
  const pngBuf = createTemplePng(size, size);

  // ICONDIR (6 bytes)
  const dir = Buffer.alloc(6);
  dir.writeUInt16LE(0, 0); // reserved
  dir.writeUInt16LE(1, 2); // type 1 = icon
  dir.writeUInt16LE(1, 4); // 1 image

  // ICONDIRENTRY (16 bytes)
  // For 256x256, width and height byte values are 0 in ICO spec
  const entry = Buffer.alloc(16);
  entry[0] = 0; // width 256 -> 0
  entry[1] = 0; // height 256 -> 0
  entry[2] = 0;  // palette count
  entry[3] = 0;  // reserved
  entry.writeUInt16LE(1, 4);  // color planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuf.length, 8); // image size
  entry.writeUInt32LE(22, 12); // image offset (6 + 16)

  const icoBuf = Buffer.concat([dir, entry, pngBuf]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, icoBuf);
  console.log(`[ICON] Successfully generated valid 256x256 Windows icon at ${outPath}`);
}

const buildIconPath = path.join(__dirname, '../build/icon.ico');
createIcoFile(buildIconPath);
