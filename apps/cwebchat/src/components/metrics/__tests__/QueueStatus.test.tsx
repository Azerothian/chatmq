import { render, screen } from "@testing-library/react";

import { QueueStatus } from "../QueueStatus";

describe("QueueStatus", () => {
  it("should render queue depth and active jobs", () => {
    render(<QueueStatus depth={10} active={3} />);

    expect(screen.getByText("Queue Status")).toBeInTheDocument();
    expect(screen.getByText("Queue Depth")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("Processing")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("should render zero values", () => {
    render(<QueueStatus depth={0} active={0} />);

    expect(screen.getAllByText("0")).toHaveLength(2);
  });

  it("should render large numbers", () => {
    render(<QueueStatus depth={999} active={50} />);

    expect(screen.getByText("999")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("should have correct structure", () => {
    const { container } = render(<QueueStatus depth={5} active={2} />);

    expect(container.querySelector(".metric")).toBeInTheDocument();
  });
});
