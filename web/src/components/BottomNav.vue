<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { Ellipsis } from "lucide-vue-next";
import { t } from "../i18n";
import { pushLayer } from "../lib/layers";
import { ICONS, tabLabel } from "../lib/nav";

/** Barra inferior do celular com a folha "Mais". */
defineProps<{ tab: string }>();
const emit = defineEmits<{ go: [string] }>();
const moreOpen = ref(false);
let release: () => void = () => undefined;
watch(moreOpen, (open) => {
  release();
  release = open ? pushLayer(() => (moreOpen.value = false)) : () => undefined;
});
onBeforeUnmount(() => release());
function go(key: string) {
  moreOpen.value = false;
  emit("go", key);
}
</script>
<template>
  <div
    v-if="moreOpen"
    class="more-backdrop"
    aria-hidden="true"
    @click="moreOpen = false"
  />
  <div v-if="moreOpen" class="more-sheet">
    <button
      v-for="key in ['tickets', 'gate', 'accounts', 'plan']"
      :key="key"
      type="button"
      @click="go(key)"
    >
      <component :is="ICONS[key]" :size="16" aria-hidden="true" />
      {{ tabLabel(key) }}
    </button>
  </div>
  <nav class="bottom-bar" aria-label="Habora">
    <button
      v-for="key in ['home', 'condos', 'fees', 'assemblies']"
      :key="key"
      type="button"
      :class="{ active: tab === key }"
      @click="go(key)"
    >
      <component :is="ICONS[key]" :size="17" aria-hidden="true" />
      {{ tabLabel(key) }}
    </button>
    <button
      type="button"
      :class="{ active: moreOpen }"
      :aria-expanded="moreOpen"
      @click="moreOpen = !moreOpen"
    >
      <Ellipsis :size="17" aria-hidden="true" />
      {{ t("more") }}
    </button>
  </nav>
</template>
