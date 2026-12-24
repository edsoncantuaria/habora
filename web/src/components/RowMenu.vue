<script setup lang="ts">
import { Ellipsis } from "lucide-vue-next";
import { t } from "../i18n";
import { useDropdown } from "../lib/dropdown";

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
const { open, anchor, menu, close } = useDropdown("end");
function pick(item: RowMenuItem) {
  close(true);
  item.run();
}
</script>
<template>
  <span class="menu-wrap">
    <button
      ref="anchor"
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
    <Teleport to="body">
      <span v-if="open" ref="menu" class="menu-pop floating">
        <button
          v-for="item in items"
          :key="item.label"
          type="button"
          :class="{ danger: item.danger }"
          @click="pick(item)"
        >
          {{ item.label }}
        </button>
      </span>
    </Teleport>
  </span>
</template>
