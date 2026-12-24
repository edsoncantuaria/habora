<script setup lang="ts">
import { Ellipsis } from "lucide-vue-next";
import { t } from "../i18n";
import { useDropdown } from "../lib/dropdown";

defineProps<{ user: { name: string; email: string } }>();
const emit = defineEmits<{ plan: []; logout: [] }>();
const { open, anchor, menu, close } = useDropdown("end");
</script>
<template>
  <span class="menu-wrap">
    <button
      ref="anchor"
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
    <Teleport to="body">
      <span v-if="open" ref="menu" class="menu-pop floating" role="menu">
        <span class="menu-note">{{ user.email }}</span>
        <button
          type="button"
          role="menuitem"
          @click="
            close(true);
            emit('plan');
          "
        >
          {{ t("tabPlan") }}
        </button>
        <button
          type="button"
          role="menuitem"
          @click="
            close();
            emit('logout');
          "
        >
          {{ t("logout") }}
        </button>
      </span>
    </Teleport>
  </span>
</template>
