<script setup lang="ts">
import { t } from "../i18n";
defineProps<{ title: string }>();
const emit = defineEmits<{ close: [] }>();
</script>
<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="title">
      <div class="modal-head">
        <h2>{{ title }}</h2>
        <button
          type="button"
          class="icon-btn"
          :aria-label="t('close')"
          @click="emit('close')"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M2 2l10 10M12 2L2 12"
              stroke="currentColor"
              stroke-width="1.6"
            />
          </svg>
        </button>
      </div>
      <slot />
    </div>
  </div>
</template>
