import { afterEach, expect, it, vi } from "vitest";
import { GeminiLiveSession } from "../services/geminiLive";

afterEach(() => vi.unstubAllGlobals());

it("uses the ephemeral-token endpoint and waits for setup before sending microphone audio", async () => {
  class MockSocket {
    static OPEN = 1;
    readyState = 0;
    send = vi.fn();
    close = vi.fn();

    constructor(url) {
      this.url = new URL(url);
    }
  }
  vi.stubGlobal("WebSocket", MockSocket);
  const session = new GeminiLiveSession({ systemInstruction: "Practice English.", debug: false });
  const connection = session.connect({ ephemeralToken: "auth_tokens/test" });
  const socket = session.socket;

  expect(socket.url.pathname).toBe(
    "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained",
  );
  expect(socket.url.searchParams.get("access_token")).toBe("auth_tokens/test");
  socket.readyState = MockSocket.OPEN;
  socket.onopen();

  session.inputCaptureActive = true;
  session.sendAudioChunk(new ArrayBuffer(2048));
  expect(() => session.sendText("Say hello first.")).toThrow("Live session is not ready");
  expect(socket.send).toHaveBeenCalledTimes(1);
  expect(JSON.parse(socket.send.mock.calls[0][0])).toMatchObject({
    setup: {
      model: "models/gemini-4-live",
      systemInstruction: { parts: [{ text: "Practice English." }] },
    },
  });

  socket.onmessage({ data: JSON.stringify({ setupComplete: {} }) });
  await connection;
  session.setMuted(true);
  session.sendText("Say hello first.");
  session.sendAudioChunk(new ArrayBuffer(2048));
  expect(socket.send).toHaveBeenCalledTimes(2);
  expect(JSON.parse(socket.send.mock.calls[1][0])).toMatchObject({
    realtimeInput: { text: "Say hello first." },
  });

  session.setMuted(false);
  session.sendAudioChunk(new ArrayBuffer(2048));
  expect(socket.send).toHaveBeenCalledTimes(3);
  expect(JSON.parse(socket.send.mock.calls[2][0])).toMatchObject({
    realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000" } },
  });
  session.stop();
});

it("requests echo cancellation when opening the microphone", async () => {
  const session = new GeminiLiveSession({ debug: false });

  try {
    await session.startMic();

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      audio: { echoCancellation: true },
    });
  } finally {
    session.stop();
  }
});
