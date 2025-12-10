import { render, screen, waitFor } from "@testing-library/react";
import { useSession } from "next-auth/react";
import React from "react";

import { createSocket } from "../socket";
import { SocketProvider, SocketContext } from "../socket-context";

// Mock dependencies
jest.mock("next-auth/react");
jest.mock("../socket");

describe("SocketProvider", () => {
  const mockUseSession = useSession as jest.MockedFunction<typeof useSession>;
  const mockCreateSocket = createSocket as jest.MockedFunction<
    typeof createSocket
  >;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockSocket: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockSocket = {
      on: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      emitWithAck: jest.fn(),
    };

    mockCreateSocket.mockReturnValue(mockSocket);
  });

  it("should create socket when session is available", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    render(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    await waitFor(() => {
      expect(mockCreateSocket).toHaveBeenCalled();
      expect(mockSocket.connect).toHaveBeenCalled();
    });
  });

  it("should not create socket when session is not available", () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: jest.fn(),
    });

    render(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    expect(mockCreateSocket).not.toHaveBeenCalled();
  });

  it("should update isConnected state on connect event", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    const TestComponent = () => {
      const context = React.useContext(SocketContext);
      return <div>{context?.isConnected ? "Connected" : "Disconnected"}</div>;
    };

    render(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    // Initially disconnected
    expect(screen.getByText("Disconnected")).toBeInTheDocument();

    // Simulate connect event
    await waitFor(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const connectHandler = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === "connect"
      )?.[1];
      if (connectHandler) {
        connectHandler();
      }
    });

    await waitFor(() => {
      expect(screen.getByText("Connected")).toBeInTheDocument();
    });
  });

  it("should update isConnected state on disconnect event", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    const TestComponent = () => {
      const context = React.useContext(SocketContext);
      return <div>{context?.isConnected ? "Connected" : "Disconnected"}</div>;
    };

    const { rerender } = render(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    // Simulate connect then disconnect
    await waitFor(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const connectHandler = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === "connect"
      )?.[1];
      if (connectHandler) {
        connectHandler();
      }
    });

    rerender(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Connected")).toBeInTheDocument();
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const disconnectHandler = mockSocket.on.mock.calls.find(
      (call: any) => call[0] === "disconnect"
    )?.[1];
    if (disconnectHandler) {
      disconnectHandler();
    }

    rerender(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Disconnected")).toBeInTheDocument();
    });
  });

  it("should disconnect socket on unmount", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    const { unmount } = render(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    await waitFor(() => {
      expect(mockSocket.connect).toHaveBeenCalled();
    });

    unmount();

    expect(mockSocket.disconnect).toHaveBeenCalled();
  });

  it("should invoke emit correctly", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    mockSocket.emitWithAck.mockResolvedValue({ success: true });

    const TestComponent = () => {
      const context = React.useContext(SocketContext);
      const [result, setResult] = React.useState<string>("");

      const handleClick = async () => {
        try {
          if (context?.isConnected) {
            const data = await context.invoke("test-event", { foo: "bar" });
            setResult(JSON.stringify(data));
          }
        } catch {
          setResult("error");
        }
      };

      return (
        <div>
          <button onClick={handleClick}>Invoke</button>
          <div data-testid="result">{result}</div>
        </div>
      );
    };

    render(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    // Simulate connect
    await waitFor(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const connectHandler = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === "connect"
      )?.[1];
      if (connectHandler) {
        connectHandler();
      }
    });

    const button = screen.getByText("Invoke");
    button.click();

    await waitFor(() => {
      expect(mockSocket.emitWithAck).toHaveBeenCalledWith("test-event", {
        foo: "bar",
      });
      expect(screen.getByTestId("result")).toHaveTextContent(
        JSON.stringify({ success: true })
      );
    });
  });

  it("should throw error when invoking without socket", async () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: jest.fn(),
    });

    const TestComponent = () => {
      const context = React.useContext(SocketContext);
      const [error, setError] = React.useState<string>("");

      const handleClick = async () => {
        try {
          await context?.invoke("test-event");
        } catch (err: unknown) {
          setError((err as Error).message);
        }
      };

      return (
        <div>
          <button onClick={handleClick}>Invoke</button>
          <div data-testid="error">{error}</div>
        </div>
      );
    };

    render(
      <SocketProvider>
        <TestComponent />
      </SocketProvider>
    );

    const button = screen.getByText("Invoke");
    button.click();

    await waitFor(() => {
      expect(screen.getByTestId("error")).toHaveTextContent(
        "Socket not connected"
      );
    });
  });

  it("should use default CSERV_URL when not provided", async () => {
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "test-token",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    render(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    await waitFor(() => {
      expect(mockCreateSocket).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "http://localhost:8000",
        })
      );
    });
  });

  it("should reconnect when session token changes", async () => {
    // First session
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "token-1",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    const { rerender } = render(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    await waitFor(() => {
      expect(mockCreateSocket).toHaveBeenCalledTimes(1);
    });

    // Change token
    mockUseSession.mockReturnValue({
      data: {
        accessToken: "token-2",
        user: { id: "1", email: "test@example.com" },
        expires: "2024-12-31",
      },
      status: "authenticated",
      update: jest.fn(),
    });

    rerender(
      <SocketProvider>
        <div>Test Child</div>
      </SocketProvider>
    );

    await waitFor(() => {
      expect(mockCreateSocket).toHaveBeenCalledTimes(2);
      expect(mockSocket.disconnect).toHaveBeenCalled();
    });
  });
});
