import { V6 } from '../../src/protocol/V6';
import { V6_1 } from '../../src/protocol/V6_1';
import { Uuid } from '../../src/packstream/v1_1/Uuid';
import { Packer as PackerV1_1 } from '../../src/packstream/v1_1/Packer';
import { MockConnection, packSuccess } from './helpers';
import ServerState from '../../src/enum/ServerState';
import Signature from '../../src/enum/Signature';
import Message from '../../src/enum/Message';
import { describe, beforeEach, expect, test } from '@jest/globals';

const AUTH = { scheme: 'basic', principal: 'neo4j', credentials: 'pass' };
const SAMPLE_UUID = '4288f64c-fcfa-432d-8535-c0d3a32b7d04';

describe('V6_1', () => {
    let conn: MockConnection;
    let protocol: V6_1;

    beforeEach(() => {
        conn = new MockConnection();
        protocol = new V6_1(conn);
    });

    test('extends V6 and starts in NEGOTIATION state', () => {
        expect(protocol).toBeInstanceOf(V6);
        expect(protocol).toBeInstanceOf(V6_1);
        expect(protocol.serverState).toBe(ServerState.NEGOTIATION);
    });

    test('packs Uuid parameter using PackStream v1.1 marker 0xE0', () => {
        protocol.run('RETURN $uuid', { uuid: new Uuid(SAMPLE_UUID) });

        expect(conn.write).toHaveBeenCalledTimes(1);
        const written = conn.write.mock.calls[0][0] as Uint8Array;
        // Look for 0xE0 followed by first two bytes of SAMPLE_UUID (0x42, 0x88)
        let found = false;
        for (let i = 0; i < written.length - 2; i++) {
            if (written[i] === 0xe0 && written[i + 1] === 0x42 && written[i + 2] === 0x88) {
                found = true;
                break;
            }
        }
        expect(found).toBe(true);
    });

    test('unpacks Uuid from RECORD response', async () => {
        const packerV1_1 = new PackerV1_1();
        conn.queueResponses(
            packSuccess({ server: 'Neo4j/2026.09.0' }),
            packSuccess(),
            packSuccess({ fields: ['uuid'] }),
            packerV1_1.pack(Signature.RECORD, [new Uuid(SAMPLE_UUID)]),
            packSuccess({ type: 'r' })
        );

        protocol.hello({});
        await protocol.getResponse();
        protocol.logon(AUTH);
        await protocol.getResponse();

        protocol.run('RETURN $uuid AS uuid', { uuid: new Uuid(SAMPLE_UUID) });
        await protocol.getResponse();
        protocol.pull();

        const recordResp = await protocol.getResponse();
        expect(recordResp.isRecord).toBe(true);
        expect(recordResp.message).toBe(Message.PULL);
        const value = (recordResp.content as unknown as unknown[])[0];
        expect(value).toBeInstanceOf(Uuid);
        expect((value as Uuid).value).toBe(SAMPLE_UUID);

        const doneResp = await protocol.getResponse();
        expect(doneResp.isSuccess).toBe(true);
    });
});
