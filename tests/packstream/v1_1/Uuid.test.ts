import { describe, expect, test } from '@jest/globals';
import { Uuid } from '../../../src/packstream/v1_1/Uuid';
import { Packer as PackerV1_1 } from '../../../src/packstream/v1_1/Packer';
import { Unpacker as UnpackerV1_1 } from '../../../src/packstream/v1_1/Unpacker';
import { Unpacker as UnpackerV1 } from '../../../src/packstream/v1/Unpacker';
import Signature from '../../../src/enum/Signature';

const SAMPLE_UUID = '4288f64c-fcfa-432d-8535-c0d3a32b7d04';
const SAMPLE_UUID_BYTES = new Uint8Array([
    0xe0, 0x42, 0x88, 0xf6, 0x4c, 0xfc, 0xfa, 0x43, 0x2d, 0x85, 0x35, 0xc0, 0xd3, 0xa3, 0x2b, 0x7d, 0x04,
]);

describe('Uuid', () => {
    test('accepts valid lowercase and uppercase UUIDs', () => {
        const lower = new Uuid(SAMPLE_UUID);
        expect(lower.value).toBe(SAMPLE_UUID);
        expect(lower.toString()).toBe(SAMPLE_UUID);

        const upper = new Uuid(SAMPLE_UUID.toUpperCase());
        expect(upper.value).toBe(SAMPLE_UUID.toUpperCase());
    });

    test.each([
        'invalid',
        '',
        '4288f64cfcfa432d8535c0d3a32b7d04',
        '4288f64c-fcfa-432d-8535-c0d3a32b7d0',
        '4288f64c-fcfa-432d-8535-c0d3a32b7d045',
        'zzzzzzzz-fcfa-432d-8535-c0d3a32b7d04',
    ])('throws on invalid UUID format: %s', value => {
        expect(() => new Uuid(value)).toThrow('UUID has invalid format');
    });
});

describe('PackStream v1.1 Packer & Unpacker', () => {
    const packer = new PackerV1_1();
    const unpacker = new UnpackerV1_1();

    test('packs Uuid with 0xE0 marker and 16 big-endian bytes', () => {
        const packed = packer.pack(Signature.RECORD, new Uuid(SAMPLE_UUID));
        // 2-byte struct header + 17-byte UUID
        expect(packed.slice(2)).toEqual(SAMPLE_UUID_BYTES);
    });

    test('unpacks 0xE0 + 16 bytes into hyphenated Uuid', () => {
        const packed = packer.pack(Signature.RECORD, [new Uuid(SAMPLE_UUID)]);
        const [sig, fields] = unpacker.unpack(packed);

        expect(sig).toBe(Signature.RECORD);
        const record = fields[0] as unknown[];
        expect(record[0]).toBeInstanceOf(Uuid);
        expect((record[0] as Uuid).value).toBe(SAMPLE_UUID);
    });

    test('preserves leading zero bytes in UUID', () => {
        const zeroUuid = new Uuid('00010203-0405-0607-0809-0a0b0c0d0e0f');
        const packed = packer.pack(Signature.RECORD, [zeroUuid]);
        const [, fields] = unpacker.unpack(packed);
        const unpacked = (fields[0] as unknown[])[0] as Uuid;

        expect(unpacked).toBeInstanceOf(Uuid);
        expect(unpacked.value).toBe(zeroUuid.value);
    });

    test('roundtrips Uuid nested inside lists and dictionaries', () => {
        const uuid1 = new Uuid(SAMPLE_UUID);
        const uuid2 = new Uuid('00000000-0000-0000-0000-000000000000');
        const payload = { id: uuid1, items: [uuid2, { nested: uuid1 }] };

        const packed = packer.pack(Signature.RECORD, [payload]);
        const [, fields] = unpacker.unpack(packed);
        const result = (fields[0] as unknown[])[0] as { id: Uuid; items: [Uuid, { nested: Uuid }] };

        expect(result.id).toBeInstanceOf(Uuid);
        expect(result.id.value).toBe(uuid1.value);
        expect(result.items[0]).toBeInstanceOf(Uuid);
        expect(result.items[0].value).toBe(uuid2.value);
        expect(result.items[1].nested).toBeInstanceOf(Uuid);
        expect(result.items[1].nested.value).toBe(uuid1.value);
    });

    test('PackStream v1 Unpacker rejects 0xE0 marker', () => {
        const packed = packer.pack(Signature.RECORD, [new Uuid(SAMPLE_UUID)]);
        const unpackerV1 = new UnpackerV1();
        expect(() => unpackerV1.unpack(packed)).toThrow('Unknown PackStream marker: 0xe0');
    });
});
