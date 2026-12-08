import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/vue";
import ControlBar from "../components/ControlBar.vue";

describe("ControlBar", () => {
  it("renders three buttons", () => {
    render(ControlBar, { props: { callActive: false } });

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);
  });

  it("renders chat, call, and settings buttons with correct aria labels", () => {
    render(ControlBar, { props: { callActive: false } });

    expect(screen.getByLabelText("Toggle chat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "시작하기" })).toBeInTheDocument();
    expect(screen.getByLabelText("Settings")).toBeInTheDocument();
  });

  it("shows a disabled microphone during connection", () => {
    render(ControlBar, { props: { connecting: true, micWaiting: true } });

    expect(screen.queryByRole("button", { name: "시작하기" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "마이크 켜기" })).toBeDisabled();
  });

  it("shows separate microphone and end-call buttons during a call", () => {
    render(ControlBar, { props: { callActive: true } });

    expect(screen.getByRole("button", { name: "마이크 끄기" })).toHaveTextContent("mic");
    expect(screen.getByRole("button", { name: "통화 종료" })).toHaveTextContent("call_end");
  });

  it("emits toggleChat when chat button is clicked", async () => {
    const { emitted } = render(ControlBar, { props: { callActive: false } });

    await fireEvent.click(screen.getByLabelText("Toggle chat"));

    expect(emitted()).toHaveProperty("toggleChat");
    expect(emitted().toggleChat).toHaveLength(1);
  });

  it("emits toggleCall when call button is clicked", async () => {
    const { emitted } = render(ControlBar, { props: { callActive: false } });

    await fireEvent.click(screen.getByRole("button", { name: "시작하기" }));

    expect(emitted()).toHaveProperty("toggleCall");
    expect(emitted().toggleCall).toHaveLength(1);
  });

  it("emits separate events for microphone and call controls", async () => {
    const { emitted } = render(ControlBar, { props: { callActive: true } });

    await fireEvent.click(screen.getByRole("button", { name: "마이크 끄기" }));
    expect(emitted().toggleMic).toHaveLength(1);
    expect(emitted().toggleCall).toBeUndefined();
    await fireEvent.click(screen.getByRole("button", { name: "통화 종료" }));
    expect(emitted().toggleCall).toHaveLength(1);
  });

  it("emits toggleMenu when settings button is clicked", async () => {
    const { emitted } = render(ControlBar, { props: { callActive: false } });

    await fireEvent.click(screen.getByLabelText("Settings"));

    expect(emitted()).toHaveProperty("toggleMenu");
    expect(emitted().toggleMenu).toHaveLength(1);
  });

  it("applies primary background when callActive is false", () => {
    render(ControlBar, { props: { callActive: false } });

    const callButton = screen.getByRole("button", { name: "시작하기" });
    expect(callButton.className).toContain("bg-primary");
  });

  it("applies error background when callActive is true", () => {
    render(ControlBar, { props: { callActive: true } });

    const callButton = screen.getByRole("button", { name: "통화 종료" });
    expect(callButton.className).toContain("bg-error");
  });
});
