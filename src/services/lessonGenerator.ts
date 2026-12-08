const LESSON_GENERATE_TIMEOUT_MS = 32_000;
const LESSON_LOOKUP_TIMEOUT_MS = 8000;

type GenerateLessonResponse = {
  lessonMaterial?: unknown;
};

export async function generateLesson(
  interest: string,
  options: { apiBase?: string } = {}
): Promise<string> {
  const topic = interest.trim();
  if (!topic) throw new Error("Lesson topic is required");

  return requestLesson(`${options.apiBase ?? ""}/api/generate-lesson`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ interest: topic }),
  }, LESSON_GENERATE_TIMEOUT_MS);
}

export function loadPublishedLesson(
  interest: string,
  updatedAt: string,
  options: { apiBase?: string } = {},
): Promise<string> {
  const query = new URLSearchParams({ interest: interest.trim(), updatedAt });
  return requestLesson(`${options.apiBase ?? ""}/api/topics/lesson?${query}`, {}, LESSON_LOOKUP_TIMEOUT_MS);
}

async function requestLesson(endpoint: string, init: RequestInit, timeoutMs: number): Promise<string> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      ...init,
      signal: controller.signal,
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      throw new Error(
        `Lesson request failed (${response.status}): ${bodyText || "empty response"}`
      );
    }

    const payload = (await response.json()) as GenerateLessonResponse | null;
    const lessonMaterial =
      typeof payload?.lessonMaterial === "string" ? payload.lessonMaterial.trim() : "";
    if (!lessonMaterial) {
      throw new Error("Lesson request failed: empty lessonMaterial in response");
    }
    return lessonMaterial;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
