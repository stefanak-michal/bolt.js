import { Packer as PackerV1 } from '../v1/Packer';
import { Uuid } from './Uuid';

export class Packer extends PackerV1 {
    protected override packValue(value: unknown): Uint8Array {
        if (value instanceof Uuid) {
            return this.packUuid(value);
        }

        return super.packValue(value);
    }

    private packUuid(uuid: Uuid): Uint8Array {
        const hex = uuid.value.replace(/-/g, '');
        const bytes = new Uint8Array(17);
        bytes[0] = 0xe0;
        for (let i = 0; i < 16; i++) {
            bytes[i + 1] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
        }
        return bytes;
    }
}
