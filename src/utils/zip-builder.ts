export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_DIRECTORY_HEADER_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;

const ZIP_VERSION_20 = 20;
const UTF8_FILENAME_FLAG = 0x0800;
const COMPRESSION_METHOD_STORE = 0;
const DEFAULT_DOS_TIME = 0x0000;
const DEFAULT_DOS_DATE = 0x0021; // 1980-01-01

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipBytes(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();

  interface PreparedEntry {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    localHeaderOffset: number;
  }

  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralDirectorySize = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const localHeaderOffset = localSectionSize;

    prepared.push({
      nameBytes,
      data,
      crc,
      localHeaderOffset,
    });

    localSectionSize += 30 + nameBytes.byteLength + data.byteLength;
    centralDirectorySize += 46 + nameBytes.byteLength;
  }

  const eocdSize = 22;
  const totalSize = localSectionSize + centralDirectorySize + eocdSize;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  let offset = 0;

  for (const item of prepared) {
    view.setUint32(offset, LOCAL_FILE_HEADER_SIGNATURE, true);
    view.setUint16(offset + 4, ZIP_VERSION_20, true);
    view.setUint16(offset + 6, UTF8_FILENAME_FLAG, true);
    view.setUint16(offset + 8, COMPRESSION_METHOD_STORE, true);
    view.setUint16(offset + 10, DEFAULT_DOS_TIME, true);
    view.setUint16(offset + 12, DEFAULT_DOS_DATE, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.byteLength, true);
    view.setUint32(offset + 22, item.data.byteLength, true);
    view.setUint16(offset + 26, item.nameBytes.byteLength, true);
    view.setUint16(offset + 28, 0, true);
    offset += 30;

    output.set(item.nameBytes, offset);
    offset += item.nameBytes.byteLength;

    output.set(item.data, offset);
    offset += item.data.byteLength;
  }

  const centralDirectoryOffset = offset;

  for (const item of prepared) {
    view.setUint32(offset, CENTRAL_DIRECTORY_HEADER_SIGNATURE, true);
    view.setUint16(offset + 4, ZIP_VERSION_20, true);
    view.setUint16(offset + 6, ZIP_VERSION_20, true);
    view.setUint16(offset + 8, UTF8_FILENAME_FLAG, true);
    view.setUint16(offset + 10, COMPRESSION_METHOD_STORE, true);
    view.setUint16(offset + 12, DEFAULT_DOS_TIME, true);
    view.setUint16(offset + 14, DEFAULT_DOS_DATE, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.byteLength, true);
    view.setUint32(offset + 24, item.data.byteLength, true);
    view.setUint16(offset + 28, item.nameBytes.byteLength, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    offset += 46;

    output.set(item.nameBytes, offset);
    offset += item.nameBytes.byteLength;
  }

  view.setUint32(offset, END_OF_CENTRAL_DIRECTORY_SIGNATURE, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralDirectorySize, true);
  view.setUint32(offset + 16, centralDirectoryOffset, true);
  view.setUint16(offset + 20, 0, true);

  return output;
}

export function createZipBlob(entries: ZipEntryInput[]): Blob {
  const bytes = createZipBytes(entries);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
}
