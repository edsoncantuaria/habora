<script setup lang="ts">
import { ref } from "vue";
import { Ellipsis } from "lucide-vue-next";
import { t } from "../i18n";

defineProps<{ user: { name: string; email: string }; up?: boolean }>();
const emit = defineEmits<{ plan: []; logout: [] }>();
const open = ref(false);
</script>
<template>
  <span class="menu-wrap">
    <button
      type="button"
      class="btn ghost account-btn"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="t('accountActions')"
      @click="open = !open"
    >
      <strong>{{ user.name }}</strong>
      <Ellipsis :size="15" aria-hidden="true" />
    </button>
    <span v-if="open" class="menu-pop" :class="{ 'menu-up': up }" role="menu">
      <span class="menu-note">{{ user.email }}</span>
      <button
        type="button"
        role="menuitem"
        @click="
          open = false;
          emit('plan');
        "
      >
        {{ t("tabPlan") }}
      </button>
      <button type="button" role="menuitem" @click="emit('logout')">
        {{ t("logout") }}
      </button>
    </span>
  </span>
</template>
