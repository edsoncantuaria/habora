<script setup lang="ts">
import { X } from "lucide-vue-next";
import { t } from "../i18n";
import { dismissToast, toastState } from "../ui";

function act() {
  toastState.action?.();
  dismissToast();
}
</script>
<template>
  <!-- A região fica sempre no DOM para o leitor de tela anunciar o aviso. -->
  <div class="toast-region" aria-live="polite">
    <Transition name="toast">
      <div
        v-if="toastState.message"
        :key="toastState.turn"
        class="toast"
        :class="toastState.kind"
        :role="toastState.kind === 'error' ? 'alert' : 'status'"
      >
        <span>{{ toastState.message }}</span>
        <button
          v-if="toastState.action"
          type="button"
          class="toast-action"
          @click="act"
        >
          {{ toastState.actionLabel }}
        </button>
        <button
          type="button"
          class="toast-close"
          :aria-label="t('dismiss')"
          @click="dismissToast"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </div>
</template>
