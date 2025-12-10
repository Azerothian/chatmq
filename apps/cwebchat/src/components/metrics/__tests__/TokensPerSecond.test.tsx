import { render, screen } from "@testing-library/react";

import { TokensPerSecond } from "../TokensPerSecond";

describe("TokensPerSecond", () => {
  it("should render tokens per second value", () => {
    render(<TokensPerSecond value={150.5} />);

    expect(screen.getByText("Processing Rate")).toBeInTheDocument();
    expect(screen.getByText("150.50")).toBeInTheDocument();
    expect(screen.getByText("tokens/sec")).toBeInTheDocument();
  });

  it("should format value to 2 decimal places", () => {
    render(<TokensPerSecond value={100.123456} />);

    expect(screen.getByText("100.12")).toBeInTheDocument();
  });

  it("should render zero value", () => {
    render(<TokensPerSecond value={0} />);

    expect(screen.getByText("0.00")).toBeInTheDocument();
  });

  it("should render large numbers", () => {
    render(<TokensPerSecond value={9999.99} />);

    expect(screen.getByText("9999.99")).toBeInTheDocument();
  });

  it("should render small decimal values", () => {
    render(<TokensPerSecond value={0.01} />);

    expect(screen.getByText("0.01")).toBeInTheDocument();
  });
});
