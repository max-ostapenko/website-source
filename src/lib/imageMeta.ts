import fs from 'node:fs';
import path from 'node:path';

export interface ImageSize {
  width: number;
  height: number;
}

function parsePngSize(buf: Buffer): ImageSize | null {
  if (buf.length < 24) return null;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width <= 0 || height <= 0) return null;
  return { width, height };
}

function parseJpegSize(buf: Buffer): ImageSize | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 8 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    // SOF0 (0xC0) or SOF2 (0xC2)
    if (marker === 0xc0 || marker === 0xc2) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      if (width > 0 && height > 0) return { width, height };
      return null;
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) return null;
    offset += 2 + segmentLength;
  }
  return null;
}

export function getImageSize(publicPath: string): ImageSize | null {
  if (!publicPath || publicPath.startsWith('http://') || publicPath.startsWith('https://')) {
    return null;
  }
  const cleanPath = publicPath.replace(/^\/+/, '');
  const fullPath = path.resolve(process.cwd(), 'public', cleanPath);
  if (!fs.existsSync(fullPath)) return null;

  try {
    const buf = fs.readFileSync(fullPath);
    return parsePngSize(buf) || parseJpegSize(buf);
  } catch {
    return null;
  }
}
