<script setup lang="ts">
import { computed } from "vue";
import { Check, ChevronDown } from "lucide-vue-next";
import { vTip } from "../tooltip";
import { useDropdown } from "../lib/dropdown";
import flagBr from "../assets/flags/br.svg";
import flagUs from "../assets/flags/us.svg";
import flagEs from "../assets/flags/es.svg";

const props = defineProps<{ value: string; label: string }>();
const emit = defineEmits<{ change: [value: string] }>();

const options = [
  { value: "pt-BR", code: "PT", name: "Português (Brasil)", flag: flagBr },
  { value: "en", code: "EN", name: "English (United States)", flag: flagUs },
  { value: "es", code: "ES", name: "Español (España)", flag: flagEs },
];
const { open, anchor, menu, close } = useDropdown("end");
const current = computed(
  () => options.find((o) => o.value === props.value) ?? options[0],
);

function pick(value: string) {
  emit("change", value);
  close(true);
}
</script>

<template>
  <div class="lang-picker">
    <button
      ref="anchor"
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
    <Teleport to="body">
      <div
        v-if="open"
        ref="menu"
        class="lang-menu floating"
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
    </Teleport>
  </div>
</template>
