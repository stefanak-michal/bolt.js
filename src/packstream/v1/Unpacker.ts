import IStructure from '../../protocol/structures/IStructure';
import Signature from '../../enum/Signature';
import { IUnpacker } from '../IUnpacker';

const TEXT_DECODER = new TextDecoder();

export class Unpacker implements IUnpacker {
    protected data!: Uint8Array;
    protected view!: DataView;
    protected offset = 0;

    constructor(public structuresMap = new Map<number, new (...args: any[]) => IStructure>()) {}

    unpack(data: Uint8Array): [Signature, unknown[]] {
        this.data = data;
        this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        this.offset = 0;

        // First value is the message struct
        const marker = this.readByte();
        if ((marker & 0xf0) !== 0xb0) {
            throw new Error(`Expected struct marker, got 0x${marker.toString(16)}`);
        }
        const size = marker & 0x0f;
        const messageSig = this.readByte() as Signature;
        const fields: unknown[] = [];
        for (let i = 0; i < size; i++) fields.push(this.readValue());

        return [messageSig, fields];
    }

    protected readByte(): number {
        return this.view.getUint8(this.offset++);
    }

    protected readInt8(): number {
        return this.view.getInt8(this.offset++);
    }

    protected readUint8(): number {
        return this.view.getUint8(this.offset++);
    }

    protected readInt16(): number {
        const v = this.view.getInt16(this.offset, false);
        this.offset += 2;
        return v;
    }

    protected readUint16(): number {
        const v = this.view.getUint16(this.offset, false);
        this.offset += 2;
        return v;
    }

    protected readInt32(): number {
        const v = this.view.getInt32(this.offset, false);
        this.offset += 4;
        return v;
    }

    protected readUint32(): number {
        const v = this.view.getUint32(this.offset, false);
        this.offset += 4;
        return v;
    }

    protected readInt64(): bigint {
        const v = this.view.getBigInt64(this.offset, false);
        this.offset += 8;
        return v;
    }

    protected readFloat64(): number {
        const v = this.view.getFloat64(this.offset, false);
        this.offset += 8;
        return v;
    }

    protected readBytes(n: number): Uint8Array {
        if (this.offset + n > this.data.length) {
            throw new Error(
                `Unexpected end of PackStream data: needed ${n} bytes, have ${this.data.length - this.offset}`
            );
        }
        const v = this.data.subarray(this.offset, this.offset + n);
        this.offset += n;
        return v;
    }

    protected readValue(): unknown {
        const marker = this.readByte();
        return this.unpackValue(marker);
    }

    protected unpackValue(marker: number): unknown {
        // Tiny int: -16..+127
        if (marker >= 0xf0 || marker <= 0x7f) return this.view.getInt8(this.offset - 1);

        // Tiny string
        if ((marker & 0xf0) === 0x80) return this.readString(marker & 0x0f);
        // Tiny list
        if ((marker & 0xf0) === 0x90) return this.readList(marker & 0x0f);
        // Tiny dict
        if ((marker & 0xf0) === 0xa0) return this.readDict(marker & 0x0f);
        // Tiny struct
        if ((marker & 0xf0) === 0xb0) return this.readStruct(marker & 0x0f);

        switch (marker) {
            case 0xc0:
                return null;
            case 0xc1:
                return this.readFloat64();
            case 0xc2:
                return false;
            case 0xc3:
                return true;
            case 0xc8:
                return this.readInt8();
            case 0xc9:
                return this.readInt16();
            case 0xca:
                return this.readInt32();
            case 0xcb:
                return this.readInt64();
            case 0xcc:
                return this.readBytes(this.readUint8());
            case 0xcd:
                return this.readBytes(this.readUint16());
            case 0xce:
                return this.readBytes(this.readUint32());
            case 0xd0:
                return this.readString(this.readUint8());
            case 0xd1:
                return this.readString(this.readUint16());
            case 0xd2:
                return this.readString(this.readUint32());
            case 0xd4:
                return this.readList(this.readUint8());
            case 0xd5:
                return this.readList(this.readUint16());
            case 0xd6:
                return this.readList(this.readUint32());
            case 0xd8:
                return this.readDict(this.readUint8());
            case 0xd9:
                return this.readDict(this.readUint16());
            case 0xda:
                return this.readDict(this.readUint32());
            default:
                throw new Error(`Unknown PackStream marker: 0x${marker.toString(16)}`);
        }
    }

    protected readString(len: number): string {
        return TEXT_DECODER.decode(this.readBytes(len));
    }

    protected readList(len: number): unknown[] {
        const arr: unknown[] = [];
        for (let i = 0; i < len; i++) arr.push(this.readValue());
        return arr;
    }

    protected readDict(len: number): Record<string, unknown> {
        const obj: Record<string, unknown> = {};
        for (let i = 0; i < len; i++) {
            const key = this.readValue() as string;
            obj[key] = this.readValue();
        }
        return obj;
    }

    protected readStruct(size: number): IStructure | unknown {
        const sig = this.readByte();
        const fields: unknown[] = [];
        for (let i = 0; i < size; i++) fields.push(this.readValue());

        const structureConstructor = this.structuresMap.get(sig);
        if (structureConstructor) return new structureConstructor(...fields);

        // unknown struct — return raw
        return { signature: sig, fields };
    }
}
