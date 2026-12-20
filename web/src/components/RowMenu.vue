<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { Ellipsis } from "lucide-vue-next";
import { t } from "../i18n";

export interface RowMenuItem {
  label: string;
  danger?: boolean;
  run: () => void;
}
const props = withDefaults(
  defineProps<{
    items: RowMenuItem[];
    label?: string;
    buttonClass?: string;
  }>(),
  { buttonClass: "btn ghost small" },
);
const open = ref(false);
const root = ref<HTMLElement | null>(null);
function onDocClick(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node))
    open.value = false;
}
document.addEventListener("click", onDocClick);
onBeforeUnmount(() => document.removeEventListener("click", onDocClick));
</script>
<template>
  <span ref="root" class="menu-wrap">
    <button
      type="button"
      :class="props.buttonClass"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="props.label ?? t('moreActions')"
      @click="open = !open"
    >
      <span v-if="props.label">{{ props.label }}</span>
      <Ellipsis v-else :size="15" aria-hidden="true" />
    </button>
    <span v-if="open" class="menu-pop">
      <button
        v-for="item in items"
        :key="item.label"
        type="button"
        :class="{ danger: item.danger }"
        @click="
          open = false;
          item.run();
        "
      >
        {{ item.label }}
      </button>
    </span>
  </span>
</template>
