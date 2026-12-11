import { V6 } from './V6';
import { Packer } from '../packstream/v1_1/Packer';
import { Unpacker } from '../packstream/v1_1/Unpacker';
import { IConnection } from '../connection/IConnection';
import { unpackStructureMap } from './structures/v6';

export class V6_1 extends V6 {
    constructor(connection: IConnection) {
        super(connection, new Packer(), new Unpacker(unpackStructureMap));
    }
}
