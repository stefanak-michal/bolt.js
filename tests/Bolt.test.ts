import { jest, expect, test, afterEach } from '@jest/globals';
import { Bolt } from '../src/Bolt';
import { WebSocketChannel } from '../src/connection/WebSocketChannel';
import { V6 } from '../src/protocol/V6';
import { V6_1 } from '../src/protocol/V6_1';

afterEach(() => {
    jest.restoreAllMocks();
});

test('connect() uses default WebSocketChannel, host and port and proposes Bolt 6.1..6.0', async () => {
    const connectSpy = jest.spyOn(WebSocketChannel.prototype, 'connect').mockResolvedValue();
    const writeSpy = jest.spyOn(WebSocketChannel.prototype, 'write').mockImplementation(() => undefined);
    const setHandshakeDoneSpy = jest
        .spyOn(WebSocketChannel.prototype, 'setHandshakeDone')
        .mockImplementation(() => undefined);

    jest.spyOn(WebSocketChannel.prototype, 'readRaw').mockResolvedValue(new Uint8Array([0, 0, 0, 6]));

    const protocol = await Bolt.connect();

    expect(protocol).toBeInstanceOf(V6);
    expect(protocol).not.toBeInstanceOf(V6_1);
    expect(connectSpy).toHaveBeenCalledWith('127.0.0.1', 7687, false);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    const handshake = writeSpy.mock.calls[0][0] as Uint8Array;
    // First proposal after 4-byte magic: [reserved=0, range=1, minor=1, major=6]
    expect(Array.from(handshake.slice(4, 8))).toEqual([0, 1, 1, 6]);
    expect(setHandshakeDoneSpy).toHaveBeenCalledTimes(1);
});

test('connect() returns V6_1 when server negotiates Bolt 6.1', async () => {
    jest.spyOn(WebSocketChannel.prototype, 'connect').mockResolvedValue();
    jest.spyOn(WebSocketChannel.prototype, 'write').mockImplementation(() => undefined);
    jest.spyOn(WebSocketChannel.prototype, 'setHandshakeDone').mockImplementation(() => undefined);
    jest.spyOn(WebSocketChannel.prototype, 'readRaw').mockResolvedValue(new Uint8Array([0, 0, 1, 6]));

    const protocol = await Bolt.connect();

    expect(protocol).toBeInstanceOf(V6_1);
});
