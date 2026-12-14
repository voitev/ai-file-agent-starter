import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  TranscriptionError,
  getAudioTranscriptionModel,
  transcribeAudio,
} from "./transcription.js";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("getAudioTranscriptionModel", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the configured model", () => {
    vi.stubEnv("AUDIO_TRANSCRIPTION_MODEL", "qwen/qwen3-asr-1.7b");
    expect(getAudioTranscriptionModel()).toBe("qwen/qwen3-asr-1.7b");
  });

  it("throws a configuration error when the model is missing", () => {
    vi.stubEnv("AUDIO_TRANSCRIPTION_MODEL", "");
    expect(() => getAudioTranscriptionModel()).toThrowError(
      new TranscriptionError(
        "CONFIG_ERROR",
        "AUDIO_TRANSCRIPTION_MODEL is not configured.",
      ),
    );
  });
});

describe("transcribeAudio", () => {
  beforeEach(() => {
    vi.stubEnv("AUDIO_TRANSCRIPTION_MODEL", "test/model");
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("sends the expected request and returns the transcript", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        text: "  hello world  ",
        language: "en",
        duration: 9.2,
        usage: { seconds: 9.2, cost: 0.0005, total_tokens: 113 },
      }),
    );

    const result = await transcribeAudio({
      audio: Buffer.from([1, 2, 3]),
      format: "webm",
      language: "en",
      prompt: "colors",
    });

    expect(result).toMatchObject({
      text: "hello world",
      language: "en",
      durationSeconds: 9.2,
      model: "test/model",
      usage: { seconds: 9.2, cost: 0.0005, totalTokens: 113 },
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://openrouter.ai/api/v1/audio/transcriptions");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-key",
    );

    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: "test/model",
      input_audio: { data: "AQID", format: "webm" },
      language: "en",
      prompt: "colors",
    });
  });

  it("fails with CONFIG_ERROR when the model is missing", async () => {
    vi.stubEnv("AUDIO_TRANSCRIPTION_MODEL", "");

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "CONFIG_ERROR" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails with CONFIG_ERROR when the API key is missing", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "CONFIG_ERROR" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([400, 401, 402, 404, 429, 502])(
    "maps HTTP %i to PROVIDER_ERROR",
    async (status) => {
      fetchMock.mockResolvedValue(
        jsonResponse({ error: { message: "provider detail" } }, status),
      );

      await expect(
        transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
      ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
    },
  );

  it("maps a fetch timeout to TIMEOUT", async () => {
    const timeoutError = new Error("timeout");
    timeoutError.name = "TimeoutError";
    fetchMock.mockRejectedValue(timeoutError);

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  it("maps a network failure to PROVIDER_ERROR", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("rejects an invalid JSON response", async () => {
    fetchMock.mockResolvedValue(
      new Response("not json", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("rejects a response with an unexpected shape", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ text: 123 }));

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("rejects an empty transcript", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ text: "   " }));

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "EMPTY_TRANSCRIPT" });
  });

  it("rejects an oversized response by Content-Length", async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 200,
        headers: { "content-length": String(5 * 1024 * 1024 + 1) },
      }),
    );

    await expect(
      transcribeAudio({ audio: Buffer.from([1]), format: "webm" }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("rejects an oversized request before calling the provider", async () => {
    await expect(
      transcribeAudio({
        audio: Buffer.alloc(19 * 1024 * 1024),
        format: "webm",
      }),
    ).rejects.toMatchObject({ code: "TOO_LARGE" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
