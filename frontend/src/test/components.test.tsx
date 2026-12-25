import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Badge, EmptyState, ProgressBar, StatCard } from "../components/ui";
import Login from "../pages/Login";

describe("UI primitives", () => {
  it("renders a badge with its content", () => {
    render(<Badge>COMPATIBLE</Badge>);
    expect(screen.getByText("COMPATIBLE")).toBeInTheDocument();
  });

  it("clamps the progress bar width between 0 and 100 percent", () => {
    const { container, rerender } = render(<ProgressBar value={150} />);
    expect((container.firstChild?.firstChild as HTMLElement).style.width).toBe("100%");
    rerender(<ProgressBar value={-20} />);
    expect((container.firstChild?.firstChild as HTMLElement).style.width).toBe("0%");
    rerender(<ProgressBar value={42} />);
    expect((container.firstChild?.firstChild as HTMLElement).style.width).toBe("42%");
  });

  it("renders a stat card with label, value and subtitle", () => {
    render(<StatCard label="Average score" value="87" sub="Across 4 reports" />);
    expect(screen.getByText("Average score")).toBeInTheDocument();
    expect(screen.getByText("87")).toBeInTheDocument();
    expect(screen.getByText("Across 4 reports")).toBeInTheDocument();
  });

  it("renders an empty state with an optional action", () => {
    render(<EmptyState title="No builds yet" description="Start building." action={<button>Open builder</button>} />);
    expect(screen.getByText("No builds yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open builder" })).toBeInTheDocument();
  });
});

describe("Login page", () => {
  it("shows the sign-in form and switches to the registration form", () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("••••••••")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Your name")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(screen.getByPlaceholderText("Your name")).toBeInTheDocument();
    // The form submit button stays disabled until the password meets the policy.
    const buttons = screen.getAllByRole("button", { name: /create account/i });
    expect(buttons[buttons.length - 1]).toBeDisabled();
  });

  it("shows the forgot-password form", () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }));
    expect(screen.queryByPlaceholderText("••••••••")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /request password reset/i })).toBeInTheDocument();
  });
});
