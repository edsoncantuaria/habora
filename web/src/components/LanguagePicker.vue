<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Check, ChevronDown } from "lucide-vue-next";
import { vTip } from "../tooltip";
import flagBr from "../assets/flags/br.svg";
import flagUs from "../assets/flags/us.svg";
import flagEs from "../assets/flags/es.svg";

const props = defineProps<{ value: string; label: string; up?: boolean }>();
const emit = defineEmits<{ change: [value: string] }>();

const options = [
  { value: "pt-BR", code: "PT", name: "Português (Brasil)", flag: flagBr },
  { value: "en", code: "EN", name: "English (United States)", flag: flagUs },
  { value: "es", code: "ES", name: "Español (España)", flag: flagEs },
];
const open = ref(false);
const rootEl = ref<HTMLElement | null>(null);
const current = computed(
  () => options.find((o) => o.value === props.value) ?? options[0],
);

function closeOutside(e: MouseEvent) {
  if (rootEl.value && !rootEl.value.contains(e.target as Node))
    open.value = false;
}
function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") open.value = false;
}
onMounted(() => {
  document.addEventListener("mousedown", closeOutside);
  document.addEventListener("keydown", onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener("mousedown", closeOutside);
  document.removeEventListener("keydown", onKey);
});
function pick(value: string) {
  emit("change", value);
  open.value = false;
}
</script>

<template>
  <div ref="rootEl" class="lang-picker">
    <button
      type="button"
      class="lang-btn"
      :aria-label="`${label}: ${current.name}`"
      v-tip="current.name"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="open = !open"
    >
      <img class="lang-flag" :src="current.flag" alt="" aria-hidden="true" />
      <span>{{ current.code }}</span>
      <ChevronDown :size="13" aria-hidden="true" class="lang-chev" />
    </button>
    <div
      v-if="open"
      class="lang-menu"
      :class="{ 'lang-menu-up': up }"
      role="listbox"
      :aria-label="label"
    >
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        role="option"
        :aria-selected="o.value === value"
        :aria-label="o.name"
        v-tip="o.name"
        class="lang-opt"
        :class="{ active: o.value === value }"
        @click="pick(o.value)"
      >
        <img class="lang-flag" :src="o.flag" alt="" aria-hidden="true" />
        <span>{{ o.code }}</span>
        <Check
          v-if="o.value === value"
          :size="13"
          aria-hidden="true"
          class="lang-check"
        />
      </button>
    </div>
  </div>
</template>
