<template>
  <div
    class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-h-padding pb-[120px] pt-lg"
    role="dialog"
    aria-modal="true"
    aria-label="관심사 선택"
    @keydown.escape="handleEscape"
  >
    <div
      ref="panelRef"
      tabindex="-1"
      class="my-auto flex w-full max-w-3xl shrink-0 flex-col items-center outline-none"
    >
      <h2 class="mb-sm text-center font-display-hero text-display-hero text-grey-900 tracking-tight">
        어떤 주제로 대화할까요?
      </h2>
      <p class="mb-lg max-w-sm text-center font-body text-body leading-relaxed text-secondary">
        추천 주제를 고르면 준비된 영어 자료를 바로 열 수 있어요. 직접 주제를 적어 연습할 수도 있어요.
      </p>

      <div v-if="topicsUnavailable" class="flex flex-col items-center gap-sm text-center font-body-sm text-body-sm text-secondary">
        <p role="status">추천 주제를 불러오지 못했어요. 다시 시도하거나 직접 주제를 적어보세요.</p>
        <button type="button" class="min-h-11 rounded-lg px-md text-primary hover:bg-blue-light" @click="loadTopics">
          추천 주제 다시 불러오기
        </button>
      </div>
      <p v-else-if="!chips.length" class="font-body-sm text-body-sm text-secondary" role="status">
        추천 주제를 불러오는 중…
      </p>
      <div v-else class="flex w-full max-w-2xl flex-wrap justify-center gap-sm" role="listbox" aria-label="주제 선택">
        <button
          v-for="chip in chips"
          :key="chip"
          role="option"
          :aria-selected="selectedChip === chip"
          class="group flex h-[56px] w-[calc((100%_-_12px)/2)] items-center justify-center rounded-xl px-sm py-xs text-center shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-200 active:scale-95 sm:w-[180px]"
          :class="selectedChip === chip
            ? 'bg-blue-light text-primary ring-2 ring-primary'
            : 'bg-grey-50 text-grey-600 hover:bg-grey-100 hover:text-primary'"
          @click="handleChipSelect(chip)"
        >
          <span class="line-clamp-2 font-body-sm text-body-sm transition-colors">{{ chip }}</span>
        </button>
      </div>

      <div class="fixed bottom-8 left-0 z-40 flex w-full justify-center px-h-padding">
        <div class="flex w-full max-w-3xl items-end rounded-xl bg-grey-100 p-xs">
          <textarea
            ref="inputRef"
            v-model="customInput"
            rows="1"
            placeholder="직접 주제를 적어보세요"
            aria-label="직접 주제 입력"
            class="min-h-[56px] w-full resize-none rounded-lg border-0 bg-transparent px-md py-md font-body text-body text-grey-900 placeholder-grey-600 transition-all focus:bg-background focus:ring-2 focus:ring-primary"
            @focus="handleInputFocus"
            @input="handleInputChange"
            @keydown.enter.exact.prevent="handleStart"
          ></textarea>
          <button
            v-if="customInput"
            type="button"
            class="mb-xs mr-xs flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-grey-600 transition-colors hover:bg-grey-200"
            aria-label="입력값 지우기"
            @click="clearCustomInput"
          >
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
          <button
            type="button"
            :disabled="!finalTopic || isLoading"
            class="mb-xs flex h-12 min-w-[106px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-sm font-body-sm text-body-sm font-semibold text-white transition-all active:scale-95"
            :class="finalTopic && !isLoading
              ? 'bg-primary hover:bg-blue-hover'
              : 'bg-grey-400 cursor-not-allowed'"
            :aria-label="submitLabel"
            @click="handleStart"
          >
            <span v-if="isLoading" class="inline-flex items-center gap-1" aria-hidden="true">
              <i class="h-1.5 w-1.5 rounded-full bg-white" style="animation: connecting-bounce 1s ease-in-out infinite"></i>
              <i class="h-1.5 w-1.5 rounded-full bg-white" style="animation: connecting-bounce 1s ease-in-out infinite 0.14s"></i>
              <i class="h-1.5 w-1.5 rounded-full bg-white" style="animation: connecting-bounce 1s ease-in-out infinite 0.28s"></i>
            </span>
            <span v-else>{{ submitLabel }}</span>
          </button>
        </div>
      </div>

      <p v-if="errorMessage" class="mt-sm font-body-sm text-body-sm text-error" role="alert">
        {{ errorMessage }}
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, onMounted } from "vue";

const props = defineProps({
  apiBase: { type: String, default: "" },
  isLoading: { type: Boolean, default: false },
  errorMessage: { type: String, default: "" },
});

const emit = defineEmits(["start"]);

const panelRef = ref(null);
const inputRef = ref(null);

const chips = ref([]);
const catalogUpdatedAt = ref("");
const topicsUnavailable = ref(false);
let topicRequest = null;

const STORAGE_KEY = "talky:last_interest";

const selectedChip = ref("");
const customInput = ref("");

const finalTopic = computed(() => customInput.value.trim() || selectedChip.value);
const submitLabel = computed(() => selectedChip.value ? "자료 열기" : "수업 준비하기");

function handleChipSelect(chip) {
  selectedChip.value = chip;
  customInput.value = chip;
  inputRef.value?.focus();
}

function handleInputFocus() {
  if (!customInput.value.trim()) selectedChip.value = "";
}

function handleInputChange() {
  if (customInput.value.trim() !== selectedChip.value) {
    selectedChip.value = "";
  }
}

function clearCustomInput() {
  customInput.value = "";
  selectedChip.value = "";
  inputRef.value?.focus();
}

function handleStart() {
  const topic = finalTopic.value;
  if (!topic || props.isLoading) return;
  localStorage.setItem(STORAGE_KEY, topic);
  emit("start", topic, selectedChip.value ? catalogUpdatedAt.value : null);
}

function handleEscape() {
  // 팝업이 처음 진입 시 필수로 선택해야 하므로 취소 불가
  // 필요 시 emit('close') 추가 가능
}

function getRandomTopics(topics, count) {
  const shuffled = [...topics];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

async function loadTopics() {
  topicRequest?.abort();
  const request = new AbortController();
  topicRequest = request;
  topicsUnavailable.value = false;
  const timeout = window.setTimeout(() => request.abort(), 4000);
  try {
    const response = await fetch(`${props.apiBase}/api/topics`, {
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`Topic catalog unavailable (${response.status})`);
    const payload = await response.json();
    const topics = payload?.topics;
    if (
      payload?.hasLessonMaterials !== true ||
      typeof payload.updatedAt !== "string" || !payload.updatedAt ||
      !Array.isArray(topics) || topics.length !== 50 ||
      !topics.every((topic) => typeof topic === "string" && topic.trim()) ||
      new Set(topics).size !== topics.length
    ) {
      throw new Error("Prepared topics are unavailable");
    }
    if (topicRequest !== request) return;
    catalogUpdatedAt.value = payload.updatedAt;
    chips.value = getRandomTopics(topics, 8);
  } catch {
    if (topicRequest === request) topicsUnavailable.value = true;
  } finally {
    window.clearTimeout(timeout);
  }
}

onMounted(() => {
  panelRef.value?.focus();
  loadTopics();
});

onBeforeUnmount(() => {
  topicRequest?.abort();
  topicRequest = null;
});
</script>
