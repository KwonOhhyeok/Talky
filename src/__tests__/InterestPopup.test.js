import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/vue";
import InterestPopup from "../components/InterestPopup.vue";

const PLACEHOLDER = "직접 주제를 적어보세요";
const CHIP_TOPIC = "가상 아이돌 팬덤, 진짜 사랑일까?";
const UPDATED_AT = "2026-12-06T05:18:28.622484Z";
const PUBLISHED_TOPICS = [CHIP_TOPIC, ...Array.from({ length: 49 }, (_, index) => `회화 주제 ${index}를 어떻게 생각하세요?`)];

function publishedCatalog(topics = PUBLISHED_TOPICS) {
  return { ok: true, json: async () => ({ topics, updatedAt: UPDATED_AT, hasLessonMaterials: true }) };
}

function renderPopup(props = {}) {
  const onStart = vi.fn();
  render(InterestPopup, {
    props: {
      ...props,
      onStart,
    },
  });
  return { onStart };
}

describe("InterestPopup", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(publishedCatalog()));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("starts with empty input and disabled start button", () => {
    renderPopup();
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    const startButton = screen.getByRole("button", { name: "수업 준비하기" });

    expect(input).toHaveValue("");
    expect(startButton).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "입력값 지우기" })
    ).not.toBeInTheDocument();
  });

  it("keeps custom topics available and allows retry when prepared topics are unavailable", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ topics: PUBLISHED_TOPICS }) });
    renderPopup();

    const retry = await screen.findByRole("button", { name: "추천 주제 다시 불러오기" });
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toBeEnabled();
    await fireEvent.click(retry);
    expect(await screen.findAllByRole("option")).toHaveLength(8);
    expect(screen.getByRole("option", { name: CHIP_TOPIC })).toBeInTheDocument();
  });

  it("shows eight topics from the published catalog", async () => {
    const topics = Array.from({ length: 50 }, (_, index) => `새 회화 주제 ${index}에 대해 어떻게 생각하세요?`);
    vi.mocked(fetch).mockResolvedValue(publishedCatalog(topics));
    renderPopup({ apiBase: "https://talky-api.example" });

    const chips = await screen.findAllByRole("option");
    expect(fetch).toHaveBeenCalledWith(
      "https://talky-api.example/api/topics",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(chips.map((chip) => chip.textContent.trim())).toEqual(topics.slice(0, 8));
  });

  it("applies selected chip topic to the input and starts with that topic", async () => {
    const { onStart } = renderPopup();
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    const chipButton = await screen.findByRole("option", { name: CHIP_TOPIC });

    await fireEvent.update(input, "임시 입력");
    await fireEvent.click(chipButton);

    expect(input).toHaveValue(CHIP_TOPIC);
    expect(document.activeElement).toBe(input);
    expect(chipButton).toHaveAttribute("aria-selected", "true");

    await fireEvent.click(screen.getByRole("button", { name: "자료 열기" }));
    expect(onStart).toHaveBeenCalledWith(CHIP_TOPIC, UPDATED_AT);
    expect(localStorage.getItem("talky:last_interest")).toBe(CHIP_TOPIC);
  });

  it("clears chip selection when input is edited to empty", async () => {
    renderPopup();
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    const chipButton = await screen.findByRole("option", { name: CHIP_TOPIC });
    const startButton = screen.getByRole("button", { name: "수업 준비하기" });

    await fireEvent.click(chipButton);
    expect(chipButton).toHaveAttribute("aria-selected", "true");

    await fireEvent.update(input, "");
    expect(chipButton).toHaveAttribute("aria-selected", "false");
    expect(startButton).toBeDisabled();
  });

  it("emits custom input topic on Enter key", async () => {
    const { onStart } = renderPopup();
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    const topic = "영어 면접 준비";

    await fireEvent.focus(input);
    await fireEvent.update(input, topic);
    await fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(onStart).toHaveBeenCalledWith(topic, null);
    expect(localStorage.getItem("talky:last_interest")).toBe(topic);
  });

  it("treats a selected recommendation as custom after the input is edited", async () => {
    const { onStart } = renderPopup();
    await fireEvent.click(await screen.findByRole("option", { name: CHIP_TOPIC }));
    await fireEvent.update(screen.getByPlaceholderText(PLACEHOLDER), "인공지능과 직장 생활");
    await fireEvent.click(screen.getByRole("button", { name: "수업 준비하기" }));
    expect(onStart).toHaveBeenCalledWith("인공지능과 직장 생활", null);
  });

  it("clears input via X button and keeps input focused", async () => {
    renderPopup();
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    const startButton = screen.getByRole("button", { name: "수업 준비하기" });

    await fireEvent.update(input, "토픽");
    const clearButton = screen.getByRole("button", { name: "입력값 지우기" });
    await fireEvent.click(clearButton);

    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
    expect(startButton).toBeDisabled();
  });

  it("keeps start button disabled while loading", async () => {
    const { onStart } = renderPopup({ isLoading: true });
    const input = screen.getByPlaceholderText(PLACEHOLDER);
    await fireEvent.update(input, "주제 있음");

    const startButton = screen.getByRole("button", { name: "수업 준비하기" });

    expect(startButton).not.toBeNull();
    expect(startButton).toBeDisabled();
    await fireEvent.click(startButton);
    expect(onStart).not.toHaveBeenCalled();
  });
});
