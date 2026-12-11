import { Unpacker as UnpackerV1 } from '../v1/Unpacker';
import { Uuid } from './Uuid';

export class Unpacker extends UnpackerV1 {
    protected override unpackValue(marker: number): unknown {
        if (marker === 0xe0) {
            return this.unpackUuid();
        }

        return super.unpackValue(marker);
    }

    private unpackUuid(): Uuid {
        const bytes = this.readBytes(16);
        let hex = '';
        for (let i = 0; i < 16; i++) {
            const b = bytes[i];
            hex += (b < 16 ? '0' : '') + b.toString(16);
        }
        return new Uuid(
            `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
        );
    }
}
