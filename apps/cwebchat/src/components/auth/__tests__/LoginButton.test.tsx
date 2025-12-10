import { render, screen, fireEvent } from "@testing-library/react";
import { signIn } from "next-auth/react";

import { LoginButton } from "../LoginButton";

// Mock next-auth
jest.mock("next-auth/react", () => ({
  signIn: jest.fn(),
}));

describe("LoginButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should render with default text", () => {
    render(<LoginButton />);
    expect(screen.getByTestId("login-button")).toHaveTextContent("Sign In");
  });

  it("should render with custom children", () => {
    render(<LoginButton>Custom Login Text</LoginButton>);
    expect(screen.getByTestId("login-button")).toHaveTextContent(
      "Custom Login Text"
    );
  });

  it("should apply custom className", () => {
    render(<LoginButton className="custom-class" />);
    const button = screen.getByTestId("login-button");
    expect(button).toHaveClass("custom-class");
  });

  it("should call signIn with keycloak provider when clicked", () => {
    render(<LoginButton />);
    const button = screen.getByTestId("login-button");
    fireEvent.click(button);

    expect(signIn).toHaveBeenCalledWith("keycloak", { callbackUrl: "/" });
  });

  it("should use custom callback URL", () => {
    render(<LoginButton callbackUrl="/dashboard" />);
    const button = screen.getByTestId("login-button");
    fireEvent.click(button);

    expect(signIn).toHaveBeenCalledWith("keycloak", {
      callbackUrl: "/dashboard",
    });
  });

  it("should be a button element", () => {
    render(<LoginButton />);
    const button = screen.getByTestId("login-button");
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
  });

  it("should handle multiple clicks", () => {
    render(<LoginButton />);
    const button = screen.getByTestId("login-button");

    fireEvent.click(button);
    fireEvent.click(button);

    expect(signIn).toHaveBeenCalledTimes(2);
  });
});
