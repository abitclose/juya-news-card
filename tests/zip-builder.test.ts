import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32, createZipBlob, createZipBytes } from '../src/utils/zip-builder';

test('crc32 matches IEEE 802.3 standard test vector', () => {
  const input = new TextEncoder().encode('123456789');
  assert.equal(crc32(input), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test('createZipBytes writes valid PKZIP STORE archive with UTF-8 Chinese filenames', () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const entries = [
    {
      name: '01-科技巨头.png',
      data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]),
    },
    {
      name: '02-财报摘要.png',
      data: encoder.encode('mock-png-payload-for-second-card'),
    },
  ];

  const zipBytes = createZipBytes(entries);
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);

  // Parse local file headers sequentially
  let offset = 0;
  const localOffsets: number[] = [];

  for (const expected of entries) {
    localOffsets.push(offset);
    assert.equal(view.getUint32(offset, true), 0x04034b50);
    assert.equal(view.getUint16(offset + 4, true), 20);
    assert.equal(view.getUint16(offset + 6, true) & 0x0800, 0x0800);
    assert.equal(view.getUint16(offset + 8, true), 0);
    assert.equal(view.getUint32(offset + 14, true), crc32(expected.data));
    assert.equal(view.getUint32(offset + 18, true), expected.data.byteLength);
    assert.equal(view.getUint32(offset + 22, true), expected.data.byteLength);

    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    assert.equal(extraLen, 0);

    const nameBytes = zipBytes.subarray(offset + 30, offset + 30 + nameLen);
    assert.equal(decoder.decode(nameBytes), expected.name);

    const dataStart = offset + 30 + nameLen;
    const payload = zipBytes.subarray(dataStart, dataStart + expected.data.byteLength);
    assert.deepEqual(payload, expected.data);

    offset = dataStart + expected.data.byteLength;
  }

  // Parse central directory headers
  const cdStart = offset;
  for (let i = 0; i < entries.length; i++) {
    const expected = entries[i];
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    assert.equal(view.getUint16(offset + 8, true) & 0x0800, 0x0800);
    assert.equal(view.getUint16(offset + 10, true), 0);
    assert.equal(view.getUint32(offset + 16, true), crc32(expected.data));
    assert.equal(view.getUint32(offset + 20, true), expected.data.byteLength);
    assert.equal(view.getUint32(offset + 24, true), expected.data.byteLength);

    const nameLen = view.getUint16(offset + 28, true);
    assert.equal(view.getUint32(offset + 42, true), localOffsets[i]);

    const nameBytes = zipBytes.subarray(offset + 46, offset + 46 + nameLen);
    assert.equal(decoder.decode(nameBytes), expected.name);

    offset += 46 + nameLen;
  }

  const cdSize = offset - cdStart;

  // Parse End of Central Directory Record (EOCD)
  assert.equal(view.getUint32(offset, true), 0x06054b50);
  assert.equal(view.getUint16(offset + 8, true), entries.length);
  assert.equal(view.getUint16(offset + 10, true), entries.length);
  assert.equal(view.getUint32(offset + 12, true), cdSize);
  assert.equal(view.getUint32(offset + 16, true), cdStart);
  assert.equal(view.getUint16(offset + 20, true), 0);
  assert.equal(offset + 22, zipBytes.byteLength);
});

test('createZipBlob returns application/zip Blob with matching byte size', async () => {
  const entries = [
    { name: 'hello.txt', data: new TextEncoder().encode('hello zip') },
  ];
  const expectedBytes = createZipBytes(entries);
  const blob = createZipBlob(entries);

  assert.equal(blob.type, 'application/zip');
  assert.equal(blob.size, expectedBytes.byteLength);
  const actualBytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual(actualBytes, expectedBytes);
});
