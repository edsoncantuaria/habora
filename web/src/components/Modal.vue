<script setup lang="ts">
import { X } from "lucide-vue-next";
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
          <X :size="15" aria-hidden="true" />
        </button>
      </div>
      <slot />
    </div>
  </div>
</template>
