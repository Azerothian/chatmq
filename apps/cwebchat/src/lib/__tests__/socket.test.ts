import { io } from "socket.io-client";

import { createSocket, type SocketConfig } from "../socket";

// Mock socket.io-client
jest.mock("socket.io-client");

describe("createSocket", () => {
  const mockIo = io as jest.MockedFunction<typeof io>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should create a socket with correct configuration", () => {
    const config: SocketConfig = {
      url: "http://localhost:8000",
      getToken: jest.fn().mockResolvedValue("test-token"),
    };

    const mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockIo.mockReturnValue(mockSocket as any);

    const socket = createSocket(config);

    expect(mockIo).toHaveBeenCalledWith(config.url, {
      autoConnect: false,
      auth: expect.any(Function),
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    expect(socket).toBe(mockSocket);
  });

  it("should configure auth callback correctly", async () => {
    const mockToken = "test-jwt-token";
    const config: SocketConfig = {
      url: "http://localhost:8000",
      getToken: jest.fn().mockResolvedValue(mockToken),
    };

    const mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockIo.mockReturnValue(mockSocket as any);

    createSocket(config);

    // Get the auth callback
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const authCallback = mockIo.mock.calls[0][1].auth as (
      cb: (data: any) => void
    ) => Promise<void>;

    const callbackFn = jest.fn();
    await authCallback(callbackFn);

    expect(config.getToken).toHaveBeenCalled();
    expect(callbackFn).toHaveBeenCalledWith({ token: mockToken });
  });

  it("should handle null token from getToken", async () => {
    const config: SocketConfig = {
      url: "http://localhost:8000",
      getToken: jest.fn().mockResolvedValue(null),
    };

    const mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockIo.mockReturnValue(mockSocket as any);

    createSocket(config);

    // Get the auth callback
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const authCallback = mockIo.mock.calls[0][1].auth as (
      cb: (data: any) => void
    ) => Promise<void>;

    const callbackFn = jest.fn();
    await authCallback(callbackFn);

    expect(config.getToken).toHaveBeenCalled();
    expect(callbackFn).toHaveBeenCalledWith({ token: null });
  });

  it("should set autoConnect to false", () => {
    const config: SocketConfig = {
      url: "http://localhost:8000",
      getToken: jest.fn().mockResolvedValue("test-token"),
    };

    const mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockIo.mockReturnValue(mockSocket as any);

    createSocket(config);

    const callConfig = mockIo.mock.calls[0][1];
    expect(callConfig.autoConnect).toBe(false);
  });

  it("should configure reconnection settings", () => {
    const config: SocketConfig = {
      url: "http://localhost:8000",
      getToken: jest.fn().mockResolvedValue("test-token"),
    };

    const mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockIo.mockReturnValue(mockSocket as any);

    createSocket(config);

    const callConfig = mockIo.mock.calls[0][1];
    expect(callConfig.reconnection).toBe(true);
    expect(callConfig.reconnectionAttempts).toBe(10);
    expect(callConfig.reconnectionDelay).toBe(1000);
    expect(callConfig.reconnectionDelayMax).toBe(10000);
  });
});
