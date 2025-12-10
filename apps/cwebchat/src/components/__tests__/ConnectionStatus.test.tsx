import { render, screen } from "@testing-library/react";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

import { ConnectionStatus } from "../ConnectionStatus";

describe("ConnectionStatus", () => {
  it("should display connected status when socket is connected", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    expect(screen.getByText("Connected")).toBeInTheDocument();
    const element = container.querySelector(".text-green-800");
    expect(element).toBeInTheDocument();
  });

  it("should display disconnected status when socket is not connected", () => {
    const mockContextValue: SocketContextValue = {
      socket: null,
      isConnected: false,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    expect(screen.getByText("Disconnected")).toBeInTheDocument();
    const element = container.querySelector(".text-red-800");
    expect(element).toBeInTheDocument();
  });

  it("should apply correct styling for connected state", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    const statusDiv = container.firstChild as HTMLElement;
    expect(statusDiv).toHaveClass("bg-green-100");
    expect(statusDiv).toHaveClass("text-green-800");
  });

  it("should apply correct styling for disconnected state", () => {
    const mockContextValue: SocketContextValue = {
      socket: null,
      isConnected: false,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    const statusDiv = container.firstChild as HTMLElement;
    expect(statusDiv).toHaveClass("bg-red-100");
    expect(statusDiv).toHaveClass("text-red-800");
  });

  it("should render indicator dot with correct color when connected", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    const dot = container.querySelector(".bg-green-500");
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveClass("w-2", "h-2", "rounded-full");
  });

  it("should render indicator dot with correct color when disconnected", () => {
    const mockContextValue: SocketContextValue = {
      socket: null,
      isConnected: false,
      invoke: jest.fn(),
    };

    const { container } = render(
      <SocketContext.Provider value={mockContextValue}>
        <ConnectionStatus />
      </SocketContext.Provider>
    );

    const dot = container.querySelector(".bg-red-500");
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveClass("w-2", "h-2", "rounded-full");
  });
});
