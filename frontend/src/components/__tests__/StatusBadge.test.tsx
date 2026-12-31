import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "../StatusBadge";

describe("StatusBadge", () => {
  it("renders human-friendly labels for case statuses", () => {
    render(
      <div>
        <StatusBadge status="NEEDS_REVIEW" />
        <StatusBadge status="ESCALATED" />
        <StatusBadge status="COMPLETED" />
      </div>
    );

    expect(screen.getByText("Needs review")).toBeInTheDocument();
    expect(screen.getByText("Escalated")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });
});
