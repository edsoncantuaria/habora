<script setup lang="ts">
import { t } from "../i18n";
/** Carregando / erro com nova tentativa; o conteúdo só aparece com dado real. */
defineProps<{ ready: boolean; loading: boolean; error: string }>();
const emit = defineEmits<{ retry: [] }>();
</script>
<template>
  <div v-if="error" class="panel empty load-error" role="alert">
    <p>{{ error }}</p>
    <p class="empty-cta">
      <button
        type="button"
        class="btn ghost"
        :disabled="loading"
        @click="emit('retry')"
      >
        {{ t("retry") }}
      </button>
    </p>
  </div>
  <div v-else-if="!ready" class="panel empty" aria-live="polite">
    {{ t("loading") }}
  </div>
  <slot v-if="ready" />
</template>
