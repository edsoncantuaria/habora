<script setup lang="ts">
import { t } from "../i18n";
import { guarded } from "../guard";
import Modal from "./Modal.vue";

const props = defineProps<{
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => Promise<void>;
}>();
const emit = defineEmits<{ close: [] }>();
const { busy, run: confirm } = guarded(async () => {
  await props.run();
  emit("close");
});
</script>
<template>
  <Modal :title="title" alert @close="emit('close')">
    <p>{{ message }}</p>
    <div class="form-actions confirm-actions">
      <button type="button" class="btn ghost" @click="emit('close')">
        {{ t("back") }}
      </button>
      <button
        type="button"
        class="btn primary"
        :class="{ destructive: danger }"
        :disabled="busy"
        @click="confirm"
      >
        {{ confirmLabel }}
      </button>
    </div>
  </Modal>
</template>
