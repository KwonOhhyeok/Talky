<template>
  <dialog
    ref="dialog"
    class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-grey-200 bg-background-layered p-lg text-on-surface shadow-xl backdrop:bg-navy/40 backdrop:backdrop-blur-sm"
    aria-labelledby="call-dialog-title"
    aria-describedby="call-dialog-description"
    @cancel.prevent="$emit('cancel')"
  >
    <h2 id="call-dialog-title" class="font-heading-lg text-heading-lg">{{ title }}</h2>
    <p id="call-dialog-description" class="mt-xs font-body-sm text-body-sm text-secondary">{{ description }}</p>
    <slot />
  </dialog>
</template>

<script setup>
import { onMounted, ref } from "vue";

defineProps({
  title: { type: String, required: true },
  description: { type: String, required: true },
});
defineEmits(["cancel"]);

const dialog = ref(null);
onMounted(() => dialog.value.showModal());
</script>
