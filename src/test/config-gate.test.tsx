import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ConfigGate } from "@/components/app/config-gate";
import { DataModeIndicator } from "@/components/app/data-mode-indicator";
import { parseAppConfig, type RawEnv } from "@/lib/config/env";

function renderGate(env: RawEnv) {
  return render(
    <ConfigGate result={parseAppConfig(env)}>
      <p>application content</p>
      <DataModeIndicator />
    </ConfigGate>,
  );
}

describe("ConfigGate", () => {
  it("renders the application and a mock indicator in mock mode", () => {
    renderGate({ VITE_DATA_MODE: "mock" });

    expect(screen.getByText("application content")).toBeInTheDocument();
    expect(screen.getByTestId("data-mode-indicator")).toHaveTextContent("Mock data");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders the application and the API host in api mode", () => {
    renderGate({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: "http://localhost:8080/api" });

    expect(screen.getByText("application content")).toBeInTheDocument();
    expect(screen.getByTestId("data-mode-indicator")).toHaveTextContent("API: localhost:8080");
  });

  it("blocks the application when the data mode is missing", () => {
    renderGate({});

    const alert = screen.getByRole("alert");
    expect(within(alert).getByRole("heading", { name: "Configuration error" })).toBeInTheDocument();
    expect(within(alert).getByTestId("config-issue")).toHaveTextContent("VITE_DATA_MODE");
    expect(within(alert).getByTestId("config-issue")).toHaveTextContent("Missing");
    expect(within(alert).getByTestId("config-issue")).toHaveTextContent("(not set)");
    expect(screen.queryByText("application content")).not.toBeInTheDocument();
    expect(screen.queryByTestId("data-mode-indicator")).not.toBeInTheDocument();
  });

  it("blocks the application and shows the received value when the data mode is invalid", () => {
    renderGate({ VITE_DATA_MODE: "demo" });

    const issue = within(screen.getByRole("alert")).getByTestId("config-issue");
    expect(issue).toHaveTextContent("VITE_DATA_MODE");
    expect(issue).toHaveTextContent("Invalid");
    expect(issue).toHaveTextContent('"demo"');
    expect(screen.queryByText("application content")).not.toBeInTheDocument();
  });

  it("blocks the application in api mode without a base URL and never shows mock data", () => {
    renderGate({ VITE_DATA_MODE: "api" });

    const issue = within(screen.getByRole("alert")).getByTestId("config-issue");
    expect(issue).toHaveTextContent("VITE_API_BASE_URL");
    expect(issue).toHaveTextContent("Missing");
    expect(screen.queryByText("application content")).not.toBeInTheDocument();
    expect(screen.queryByText("Mock data")).not.toBeInTheDocument();
  });
});
