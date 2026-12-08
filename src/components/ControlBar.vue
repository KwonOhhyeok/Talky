<template>
  <nav class="fixed bottom-0 left-0 z-50 flex h-[100px] w-full items-start justify-around bg-surface/80 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
    <div class="mx-auto grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-start">
      <button
        class="mt-[12px] flex h-14 w-14 items-center justify-center justify-self-center rounded-full text-on-surface-variant transition-all hover:bg-surface-container-high active:scale-95"
        @click="$emit('toggleChat')"
        aria-label="Toggle chat"
      >
        <span class="material-symbols-outlined">history</span>
      </button>

      <div class="mt-[4px] flex h-[72px] w-28 items-center justify-center">
        <button
          v-if="callActive || connecting"
          type="button"
          class="flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition-all active:scale-90 disabled:opacity-70"
          :class="micMuted || micWaiting ? 'bg-surface-container-high text-on-surface' : 'bg-primary text-on-primary'"
          :disabled="connecting || micWaiting"
          :aria-label="micMuted || micWaiting ? '마이크 켜기' : '마이크 끄기'"
          @click="$emit('toggleMic')"
        >
          <span class="material-symbols-outlined text-3xl" style="font-variation-settings: 'FILL' 1" aria-hidden="true">
            {{ micMuted || micWaiting ? 'mic_off' : 'mic' }}
          </span>
        </button>
        <button
          v-else
          type="button"
          class="flex h-14 w-full items-center justify-center rounded-full bg-primary font-subtitle text-subtitle text-on-primary shadow-lg transition-all hover:bg-blue-hover active:scale-95"
          @click="$emit('toggleCall')"
        >
          시작하기
        </button>
      </div>

      <div class="mt-[12px] flex min-w-0 items-center justify-center">
        <button
          class="flex h-14 w-14 items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-surface-container-high active:scale-95"
          @click="$emit('toggleMenu')"
          aria-label="Settings"
        >
          <span class="material-symbols-outlined">settings</span>
        </button>
        <button
          v-if="callActive"
          type="button"
          class="flex h-12 w-12 items-center justify-center rounded-full bg-error text-on-primary transition-all active:scale-95"
          aria-label="통화 종료"
          @click="$emit('toggleCall')"
        >
          <span class="material-symbols-outlined text-2xl" aria-hidden="true">call_end</span>
        </button>
      </div>
    </div>
  </nav>
</template>

<script setup>
defineProps({
  callActive: Boolean,
  connecting: Boolean,
  micMuted: Boolean,
  micWaiting: Boolean,
});

defineEmits(["toggleCall", "toggleMic", "toggleChat", "toggleMenu"]);
</script>
