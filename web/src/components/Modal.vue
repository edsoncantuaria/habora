<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { X } from "lucide-vue-next";
import { t } from "../i18n";
import { pushLayer } from "../lib/layers";

const props = defineProps<{ title: string; alert?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const box = ref<HTMLElement | null>(null);
const opener = document.activeElement as HTMLElement | null;
let release: () => void = () => undefined;
let pressedBackdrop = false;

const FOCUSABLE =
  "button:not(:disabled), input:not(:disabled):not([type=file]), textarea, a[href]";
const focusables = () => [
  ...(box.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []),
];

function trap(event: KeyboardEvent) {
  if (event.key !== "Tab") return;
  const list = focusables();
  if (list.length === 0) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
// Arrastar uma seleção de texto para fora não pode fechar o formulário.
function onPress(event: PointerEvent) {
  pressedBackdrop = event.target === event.currentTarget;
}
function onBackdrop() {
  if (pressedBackdrop) emit("close");
}

onMounted(() => {
  release = pushLayer(() => emit("close"));
  document.documentElement.classList.add("modal-open");
  const target =
    box.value?.querySelector<HTMLElement>(
      props.alert ? ".form-actions button" : "form input:not([type=file])",
    ) ?? focusables()[0];
  target?.focus({ preventScroll: true });
});
onBeforeUnmount(() => {
  release();
  if (document.querySelectorAll(".modal-backdrop").length <= 1)
    document.documentElement.classList.remove("modal-open");
  if (opener?.isConnected) opener.focus({ preventScroll: true });
});
</script>
<template>
  <Teleport to="body">
    <div class="modal-backdrop" @pointerdown="onPress" @click.self="onBackdrop">
      <div
        ref="box"
        class="modal"
        :role="alert ? 'alertdialog' : 'dialog'"
        aria-modal="true"
        :aria-label="title"
        @keydown="trap"
      >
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
        <div class="modal-body">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
