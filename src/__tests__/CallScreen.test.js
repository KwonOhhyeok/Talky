import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/vue";
import { flushPromises } from "@vue/test-utils";
import CallScreen from "../components/CallScreen.vue";

const tutor = vi.hoisted(() => ({
  callbacks: null,
  connect: vi.fn(),
  sendText: vi.fn(),
  setMuted: vi.fn(),
  stop: vi.fn(),
  resumeHandle: null,
}));

vi.mock("../services/geminiLive", async (importOriginal) => {
  class GeminiLiveSession {
    constructor(options) {
      tutor.callbacks = options;
    }

    setSystemInstruction = vi.fn();
    startMic = vi.fn().mockResolvedValue(undefined);
    connect = tutor.connect;
    sendText = tutor.sendText;
    setMuted = tutor.setMuted;
    stop = tutor.stop;
    get resumeHandle() { return tutor.resumeHandle; }
  }
  return { ...await importOriginal(), GeminiLiveSession };
});

vi.mock("../services/sessionArchive", () => {
  class SessionArchive {
    createSession = vi.fn().mockResolvedValue(undefined);
    ingestTranscript = vi.fn();
    ingestModelAudio = vi.fn();
    finalize = vi.fn().mockResolvedValue(undefined);
    playLastModelAudio = vi.fn().mockResolvedValue(false);
  }
  return { SessionArchive };
});

const INTEREST_POPUP_TITLE = "어떤 주제로 대화할까요?";
const CHIP_TOPIC = "가상 아이돌 팬덤, 진짜 사랑일까?";
const UPDATED_AT = "2026-12-06T05:18:28.622484Z";
const PUBLISHED_TOPICS = [CHIP_TOPIC, ...Array.from({ length: 49 }, (_, index) => `회화 주제 ${index}를 어떻게 생각하세요?`)];
const LESSON_BODY = "Fans can form meaningful connections with virtual performers.";
const lessonResponse = vi.fn();
const feedbackResponse = vi.fn();

async function submitTopic(topic, minutes = 5) {
  await fireEvent.update(screen.getByPlaceholderText("직접 주제를 적어보세요"), topic);
  await fireEvent.click(screen.getByRole("button", { name: "수업 준비하기" }));
  if (minutes) await fireEvent.click(screen.getByRole("button", { name: `${minutes}분` }));
}

describe("CallScreen", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "");
    tutor.connect.mockReset().mockResolvedValue(undefined);
    tutor.sendText.mockClear();
    tutor.setMuted.mockClear();
    tutor.stop.mockClear();
    tutor.resumeHandle = null;
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    feedbackResponse.mockReset();
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    lessonResponse.mockReset().mockResolvedValue({
      ok: true,
      json: async () => ({ lessonMaterial: `The Appeal of Virtual Idols\n${LESSON_BODY}` }),
    });
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      if (url.endsWith("/api/topics")) {
        return { ok: true, json: async () => ({ topics: PUBLISHED_TOPICS, updatedAt: UPDATED_AT, hasLessonMaterials: true }) };
      }
      if (url.endsWith("/api/ephemeral-token")) {
        return { ok: true, json: async () => ({ token: "auth_tokens/test" }) };
      }
      if (url.endsWith("/api/conversation-feedback")) {
        return feedbackResponse();
      }
      return lessonResponse();
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("renders idle screen with InterestPopup", () => {
    render(CallScreen);

    expect(screen.getByRole("heading", { name: "Talky" })).toBeInTheDocument();
    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(screen.getByText(INTEREST_POPUP_TITLE)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("직접 주제를 적어보세요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "시작하기" })).not.toBeInTheDocument();
  });

  it("loads a recommendation from its published catalog without requesting generation", async () => {
    render(CallScreen);

    await fireEvent.click(await screen.findByRole("option", { name: CHIP_TOPIC }));
    await fireEvent.click(screen.getByRole("button", { name: "자료 열기" }));
    expect(screen.getByRole("dialog", { name: "얼마나 대화할까요?" })).toBeInTheDocument();
    expect(await screen.findByText("영어 수업 자료가 준비됐어요.")).toBeInTheDocument();
    expect(screen.queryByText(LESSON_BODY, { exact: false })).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "10분" }));

    expect(await screen.findByText(LESSON_BODY, { exact: false })).toBeInTheDocument();
    expect(screen.getByText("10:00")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      `/api/topics/lesson?${new URLSearchParams({ interest: CHIP_TOPIC, updatedAt: UPDATED_AT })}`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(vi.mocked(fetch).mock.calls.some(([url]) => url.endsWith("/api/generate-lesson"))).toBe(false);
    expect(localStorage.getItem("talky:last_interest")).toBe(CHIP_TOPIC);
    expect(screen.queryByText(INTEREST_POPUP_TITLE)).not.toBeInTheDocument();
  });

  it("opens with a tutor greeting and changes Start to a microphone control", async () => {
    let finishConnecting;
    tutor.connect.mockReturnValueOnce(new Promise((resolve) => { finishConnecting = resolve; }));
    render(CallScreen);
    await submitTopic(CHIP_TOPIC);
    const startButton = await screen.findByRole("button", { name: "시작하기" });
    expect(tutor.connect).not.toHaveBeenCalled();
    await fireEvent.click(startButton);

    await waitFor(() => expect(tutor.connect).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "시작하기" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "마이크 켜기" })).toBeDisabled();
    expect(tutor.setMuted).toHaveBeenCalledWith(true);
    expect(tutor.sendText).not.toHaveBeenCalled();

    finishConnecting();
    await waitFor(() => expect(tutor.sendText).toHaveBeenCalledWith(expect.stringContaining("Greet the learner briefly in English")));
    expect(screen.getByRole("button", { name: "통화 종료" })).toBeInTheDocument();
    expect(tutor.setMuted).not.toHaveBeenCalledWith(false);

    tutor.callbacks.onAudioStart();
    const muteButton = await screen.findByRole("button", { name: "마이크 끄기" });
    expect(muteButton).toBeEnabled();
    await fireEvent.click(muteButton);
    expect(tutor.setMuted).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("button", { name: "마이크 켜기" })).toBeEnabled();
  });

  it("generates a fresh lesson after going back from the material screen", async () => {
    render(CallScreen);
    await submitTopic(CHIP_TOPIC);
    await screen.findByText(LESSON_BODY, { exact: false });

    window.history.back();
    await screen.findByText(INTEREST_POPUP_TITLE);
    expect(screen.queryByText(LESSON_BODY, { exact: false })).not.toBeInTheDocument();

    let resolveLesson;
    lessonResponse.mockReturnValueOnce(new Promise((resolve) => { resolveLesson = resolve; }));
    const nextTopic = "여행지에서 일하기, 자유일까 자기착취일까?";
    const nextBody = "Working while travelling offers flexibility, but rest takes planning.";
    await submitTopic(nextTopic, null);

    expect(screen.getByText("입력한 주제로 영어 수업 자료를 만들고 있어요.")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "5분" }));
    expect(screen.getByRole("dialog", { name: "수업 준비 중" })).toBeInTheDocument();
    expect(screen.getByText("입력한 주제로 영어 수업 자료를 만들고 있어요.")).toBeInTheDocument();
    expect(screen.queryByText("Today's Scenario")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/generate-lesson$/),
      expect.objectContaining({ body: JSON.stringify({ interest: nextTopic }) }),
    );

    resolveLesson({ ok: true, json: async () => ({ lessonMaterial: `Working While Travelling\n${nextBody}` }) });
    expect(await screen.findByText(nextBody, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(nextTopic)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "주제 선택으로 돌아가기" }));
    await screen.findByText(INTEREST_POPUP_TITLE);
  });

  it("ignores an earlier response that arrives during generation for a different topic", async () => {
    let resolveFirst;
    let resolveSecond;
    lessonResponse
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockReturnValueOnce(new Promise((resolve) => { resolveSecond = resolve; }));
    render(CallScreen);
    await submitTopic(CHIP_TOPIC);

    window.history.back();
    await waitFor(() => expect(screen.getByRole("button", { name: "수업 준비하기" })).toBeEnabled());
    const nextTopic = "러닝 크루, 운동일까 인맥 관리일까?";
    await submitTopic(nextTopic);
    resolveFirst({ ok: true, json: async () => ({ lessonMaterial: `Virtual Idols\n${LESSON_BODY}` }) });
    await flushPromises();

    expect(screen.getByText("입력한 주제로 영어 수업 자료를 만들고 있어요.")).toBeInTheDocument();
    expect(screen.queryByText(LESSON_BODY, { exact: false })).not.toBeInTheDocument();
    resolveSecond({ ok: true, json: async () => ({ lessonMaterial: "Running Clubs\nA run can be both social and healthy." }) });
    expect(await screen.findByText(nextTopic)).toBeInTheDocument();
  });

  it("keeps the topic available for retry after a failed lesson request", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const topic = "사이드잡, 미래 준비일까 번아웃 지름길일까?";
    const lessonBody = "A side job can build new skills, but it can also leave less time to rest.";
    lessonResponse.mockResolvedValueOnce({
      ok: false, status: 502, text: async () => "Failed to generate lesson",
    }).mockResolvedValueOnce({
      ok: true, json: async () => ({ lessonMaterial: `Side Jobs and Burnout\n${lessonBody}` }),
    });
    render(CallScreen);

    const input = screen.getByPlaceholderText("직접 주제를 적어보세요");
    await fireEvent.update(input, topic);
    await fireEvent.click(screen.getByRole("button", { name: "수업 준비하기" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("수업 자료를 만들지 못했어요.");
    expect(screen.getByText(INTEREST_POPUP_TITLE)).toBeInTheDocument();
    expect(input).toHaveValue(topic);
    expect(screen.queryByText(/Will A\.I\. Kill Translation Jobs/)).not.toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "수업 준비하기" }));
    await fireEvent.click(screen.getByRole("button", { name: "5분" }));

    expect(await screen.findByText(lessonBody, { exact: false })).toBeInTheDocument();
    const requests = vi.mocked(fetch).mock.calls.filter(([url]) => url.endsWith("/api/generate-lesson"));
    expect(requests.map(([, options]) => JSON.parse(options.body))).toEqual([
      { interest: topic },
      { interest: topic },
    ]);
  });

  it("reopens the duration picker after canceling a prepared lesson without opening the material", async () => {
    render(CallScreen);
    await submitTopic(CHIP_TOPIC, null);
    await fireEvent.click(screen.getByRole("button", { name: "주제 선택으로 돌아가기" }));
    expect(screen.getByPlaceholderText("직접 주제를 적어보세요")).toHaveValue(CHIP_TOPIC);
    expect(screen.queryByText("Today's Scenario")).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "수업 준비하기" }));
    await fireEvent.click(screen.getByRole("button", { name: "30분" }));
    expect(await screen.findByText("30:00")).toBeInTheDocument();
  });

  it.each([5, 10, 30])("stops the call at %i minutes and requests feedback only after confirming", async (minutes) => {
    localStorage.setItem("talky:last_session_id", "previous-session");
    localStorage.setItem("talky:session:previous-session", JSON.stringify([
      { speaker: "user", text: "This was a previous call.", ts: 1 },
    ]));
    const original = "I am agree with that.";
    const suggestion = "I agree with that.";
    let resolveFeedback;
    feedbackResponse.mockReturnValue(new Promise((resolve) => { resolveFeedback = resolve; }));
    render(CallScreen);
    await submitTopic(CHIP_TOPIC, minutes);
    const start = await screen.findByRole("button", { name: "시작하기" });

    vi.useFakeTimers();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(screen.getByText(`${String(minutes).padStart(2, "0")}:00`)).toBeInTheDocument();
    expect(tutor.connect).not.toHaveBeenCalled();
    await fireEvent.click(start);
    await flushPromises();
    tutor.callbacks.onTranscript({ speaker: "model", text: "Do you agree?", ts: Date.now() });
    tutor.callbacks.onTranscript({ speaker: "user", text: original, ts: Date.now() + 1000 });

    await vi.advanceTimersByTimeAsync(minutes * 60_000 - 1000);
    expect(screen.getByText("00:01")).toBeInTheDocument();
    expect(tutor.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(tutor.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("timer", { name: "남은 통화 시간" })).toHaveTextContent("00:00");
    expect(screen.getByRole("dialog", { name: "통화가 종료되었어요" })).toBeInTheDocument();
    expect(feedbackResponse).not.toHaveBeenCalled();
    expect(screen.queryByText("말하기 피드백")).not.toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(screen.getByText("이번 수업에서 말한 표현을 살펴보고 있어요.")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/conversation-feedback", expect.objectContaining({
      body: JSON.stringify({ utterances: [original] }),
    }));
    resolveFeedback({
      ok: true,
      json: async () => ({
        items: [{ kind: "correction", original, suggestion, explanation: "agree는 동사로 바로 써요." }],
      }),
    });
    await flushPromises();
    expect(screen.getByText(suggestion)).toBeInTheDocument();
  });

  it("keeps the remaining time and transcript when the voice connection resumes", async () => {
    feedbackResponse.mockResolvedValue({ ok: true, json: async () => ({ items: [] }) });
    render(CallScreen);
    await submitTopic(CHIP_TOPIC, 30);
    await fireEvent.click(await screen.findByRole("button", { name: "시작하기" }));
    const end = await screen.findByRole("button", { name: "통화 종료" });
    const start = Date.now();
    tutor.callbacks.onTranscript({ speaker: "user", text: "I like to work at home.", ts: start });
    tutor.resumeHandle = "resume-token";
    tutor.callbacks.onStatus("closed");
    await waitFor(() => expect(tutor.connect).toHaveBeenLastCalledWith({
      ephemeralToken: "auth_tokens/test",
      resumeHandle: "resume-token",
    }));
    expect(tutor.sendText).toHaveBeenCalledTimes(1);
    expect(tutor.stop).not.toHaveBeenCalled();
    expect(screen.queryByText("통화가 종료되었어요")).not.toBeInTheDocument();
    tutor.callbacks.onTranscript({ speaker: "user", text: "The office is too loud.", ts: start + 6000 });
    await fireEvent.click(end);
    await fireEvent.click(screen.getByRole("button", { name: "종료" }));
    await fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(fetch).toHaveBeenCalledWith("/api/conversation-feedback", expect.objectContaining({
      body: JSON.stringify({ utterances: ["I like to work at home.", "The office is too loud."] }),
    }));
  });
});
