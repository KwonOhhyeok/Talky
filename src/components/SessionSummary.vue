<template>
  <div class="mx-auto flex min-h-[calc(100dvh-192px)] w-full max-w-md flex-col items-center">
    <section class="mb-xl flex w-full flex-col items-center">
      <h2 class="mb-lg text-center font-heading-lg text-heading-lg text-on-surface">말하기 피드백</h2>
      <p v-if="lessonTopic" class="mb-md text-center font-body text-body text-secondary">
        {{ lessonTopic }}
      </p>
      <div class="grid w-full grid-cols-2 gap-sm">
        <div class="flex flex-col items-center justify-center rounded-xl border border-grey-200 bg-background-layered p-lg">
          <span class="mb-xs font-body text-body text-secondary">Duration</span>
          <div class="font-number-display text-number-display text-on-surface">{{ durationFormatted }}</div>
          <span class="mt-xs font-body-sm text-body-sm text-grey-600">{{ durationKorean }}</span>
        </div>
        <div class="flex flex-col items-center justify-center rounded-xl border border-grey-200 bg-background-layered p-lg">
          <span class="mb-xs font-body text-body text-secondary">Exchanges</span>
          <div class="font-number-display text-number-display text-on-surface">{{ turnCount }}</div>
          <span class="mt-xs font-body-sm text-body-sm text-grey-600">턴</span>
        </div>
      </div>
    </section>

    <section class="mb-lg grid w-full gap-md" aria-label="추천 영어 표현">
      <p v-if="feedbackState === 'loading'" class="rounded-xl bg-blue-light p-md text-on-surface" role="status">
        이번 수업에서 말한 표현을 살펴보고 있어요.
      </p>
      <div v-else-if="feedbackState === 'error'" class="rounded-xl border border-grey-200 bg-background-layered p-md" role="alert">
        <p>피드백을 불러오지 못했어요.</p>
        <button class="mt-sm font-semibold text-primary hover:underline" @click="$emit('retryFeedback')">
          피드백 다시 요청
        </button>
      </div>
      <p v-else-if="feedbackState === 'empty'" class="rounded-xl bg-blue-light p-md text-on-surface">
        이번 통화에서 피드백을 만들 수 있는 영어 발화가 잡히지 않았어요. 다음에는 영어로 한 문장 이상 말해 보세요.
      </p>
      <article
        v-for="item in feedbackItems"
        :key="item.original"
        class="rounded-xl border border-grey-200 bg-background-layered p-md shadow-sm"
      >
        <h3 class="font-subtitle text-subtitle text-on-surface">{{ item.kind === 'correction' ? '더 자연스럽게' : '자주 쓰는 표현' }}</h3>
        <dl class="mt-sm space-y-sm">
          <div>
            <dt class="text-sm text-secondary">내가 말한 표현</dt>
            <dd class="mt-1 break-words text-on-surface" lang="en">{{ item.original }}</dd>
          </div>
          <div class="rounded-lg bg-blue-light p-sm">
            <dt class="text-sm text-secondary">이렇게 말해 보세요</dt>
            <dd class="mt-1 break-words font-semibold text-on-surface" lang="en">{{ item.suggestion }}</dd>
          </div>
        </dl>
        <p class="mt-sm break-words font-body-sm text-body-sm text-secondary">{{ item.explanation }}</p>
      </article>
    </section>

    <div class="mt-auto flex w-full flex-col gap-sm">
      <button
        class="w-full rounded-xl bg-primary px-lg py-md font-subtitle text-subtitle text-on-primary transition-colors hover:bg-blue-hover active:opacity-80"
        @click="$emit('viewChat')"
      >
        대화 기록 보기
      </button>
      <button
        class="w-full rounded-xl bg-grey-100 px-lg py-md font-subtitle text-subtitle text-on-surface transition-colors hover:bg-grey-200 active:bg-grey-200"
        @click="$emit('practiceAgain')"
      >
        같은 주제로 다시 연습
      </button>
      <button
        class="w-full px-lg py-md font-body-lg text-body-lg text-secondary transition-colors active:text-on-surface"
        @click="$emit('newTopic')"
      >
        새 주제 시작
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  durationSeconds: { type: Number, default: 0 },
  turnCount: { type: Number, default: 0 },
  lessonTopic: { type: String, default: "" },
  feedbackState: { type: String, default: "loading" },
  feedbackItems: { type: Array, default: () => [] },
});

defineEmits(["viewChat", "practiceAgain", "newTopic", "retryFeedback"]);

const durationFormatted = computed(() => {
  const m = Math.floor(props.durationSeconds / 60);
  const s = props.durationSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
});

const durationKorean = computed(() => {
  const m = Math.floor(props.durationSeconds / 60);
  const s = props.durationSeconds % 60;
  return `${m}분 ${String(s).padStart(2, "0")}초`;
});
</script>
