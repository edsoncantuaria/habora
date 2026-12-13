<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api } from "./api";
import Auth from "./Auth.vue";
import Landing from "./Landing.vue";
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import { localeState, setLocale, t, type Locale } from "./i18n";
import Accounts from "./panels/Accounts.vue";
import Assemblies from "./panels/Assemblies.vue";
import Condos from "./panels/Condos.vue";
import Dashboard from "./panels/Dashboard.vue";
import Fees from "./panels/Fees.vue";
import Gate from "./panels/Gate.vue";
import Plan from "./panels/Plan.vue";
import Tickets from "./panels/Tickets.vue";
import type { Condo, Me } from "./types";
import { toastState } from "./ui";

const me = ref<Me | null>(null);
const view = ref<"landing" | "auth" | "app">("landing");
const authMode = ref<"login" | "register" | "forgot" | "reset">("login");
const resetToken = ref("");
const tab = ref("home");
const condos = ref<Condo[]>([]);
const selectedCondoId = ref(localStorage.getItem("mevra-condo") ?? "");
const moreOpen = ref(false);
const accountOpen = ref(false);

const TABS = [
  "home",
  "condos",
  "fees",
  "assemblies",
  "tickets",
  "gate",
  "accounts",
  "plan",
] as const;
const tabLabel = (key: string) =>
  t(
    {
      home: "tabHome",
      condos: "tabCondos",
      fees: "tabFees",
      assemblies: "tabAssemblies",
      tickets: "tabTickets",
      gate: "tabGate",
      accounts: "tabAccounts",
      plan: "tabPlan",
    }[key] ?? key,
  );
const needsCondo = computed(() =>
  ["fees", "assemblies", "tickets", "gate", "accounts"].includes(tab.value),
);

async function loadCondos() {
  const data = await api<{ condos: Condo[] }>("/api/condos");
  condos.value = data.condos;
  if (!condos.value.some((c) => c.id === selectedCondoId.value))
    selectedCondoId.value = condos.value[0]?.id ?? "";
}
async function enterApp(payload: Me) {
  me.value = payload;
  view.value = "app";
  await loadCondos();
}
async function refreshMe() {
  me.value = await api<Me>("/api/me");
  await loadCondos();
}
function selectCondo(id: string) {
  selectedCondoId.value = id;
  localStorage.setItem("mevra-condo", id);
}
function go(key: string) {
  tab.value = key;
  moreOpen.value = false;
}
async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  me.value = null;
  view.value = "landing";
  tab.value = "home";
}
onMounted(async () => {
  const params = new URLSearchParams(location.search);
  const reset = params.get("reset");
  if (reset) {
    resetToken.value = reset;
    authMode.value = "reset";
    view.value = "auth";
    return;
  }
  try {
    await enterApp(await api<Me>("/api/me"));
  } catch {
    view.value = "landing";
  }
});
</script>
<template>
  <Landing
    v-if="view === 'landing'"
    @register="
      authMode = 'register';
      view = 'auth';
    "
    @login="
      authMode = 'login';
      view = 'auth';
    "
  />
  <Auth
    v-else-if="view === 'auth'"
    :mode="authMode"
    :reset-token="resetToken"
    @done="enterApp"
    @switch="(m) => (authMode = m)"
  />
  <div v-else-if="me">
    <header class="topbar">
      <div class="topbar-row">
        <span class="brand">
          <Logo /> Mevra
          <span class="company-name">{{ me.company.name }}</span>
        </span>
        <span class="topbar-spacer" />
        <div v-if="condos.length" class="condo-picker">
          <Picker
            :model-value="selectedCondoId"
            :label="t('selectCondo')"
            :options="condos.map((c) => ({ value: c.id, label: c.name }))"
            @update:model-value="selectCondo"
          />
        </div>
        <div class="locale-picker">
          <LanguagePicker
            :value="localeState.locale"
            :label="t('language')"
            @change="(v: string) => setLocale(v as Locale)"
          />
        </div>
        <span class="menu-wrap">
          <button
            type="button"
            class="btn ghost"
            aria-haspopup="menu"
            :aria-expanded="accountOpen"
            :aria-label="t('accountActions')"
            @click="accountOpen = !accountOpen"
          >
            <strong>{{ me.user.name }}</strong> …
          </button>
          <span v-if="accountOpen" class="menu-pop" role="menu">
            <span class="menu-note">{{ me.user.email }}</span>
            <button
              type="button"
              role="menuitem"
              @click="
                accountOpen = false;
                go('plan');
              "
            >
              {{ t("tabPlan") }}
            </button>
            <button type="button" role="menuitem" @click="logout">
              {{ t("logout") }}
            </button>
          </span>
        </span>
      </div>
      <nav class="tabs" aria-label="Mevra">
        <button
          v-for="key in TABS"
          :key="key"
          type="button"
          class="tab"
          :class="{ active: tab === key }"
          @click="go(key)"
        >
          {{ tabLabel(key) }}
        </button>
      </nav>
    </header>

    <main class="page">
      <Dashboard v-if="tab === 'home'" @go="go" />
      <Condos
        v-else-if="tab === 'condos'"
        :condos="condos"
        :selected-id="selectedCondoId"
        @changed="loadCondos"
        @select="selectCondo"
      />
      <div v-else-if="needsCondo && !selectedCondoId" class="panel empty">
        <p>{{ t("noCondoYet") }}</p>
        <p style="margin-top: 12px">
          <button type="button" class="btn primary" @click="go('condos')">
            {{ t("goCondos") }}
          </button>
        </p>
      </div>
      <Fees v-else-if="tab === 'fees'" :condo-id="selectedCondoId" />
      <Assemblies
        v-else-if="tab === 'assemblies'"
        :condo-id="selectedCondoId"
      />
      <Tickets v-else-if="tab === 'tickets'" :condo-id="selectedCondoId" />
      <Gate v-else-if="tab === 'gate'" :condo-id="selectedCondoId" />
      <Accounts v-else-if="tab === 'accounts'" :condo-id="selectedCondoId" />
      <Plan v-else-if="tab === 'plan'" :me="me" @changed="refreshMe" />
    </main>

    <div v-if="moreOpen" class="more-sheet">
      <button
        v-for="key in ['tickets', 'gate', 'accounts', 'plan']"
        :key="key"
        type="button"
        @click="go(key)"
      >
        {{ tabLabel(key) }}
      </button>
    </div>
    <nav class="bottom-bar" aria-label="Mevra">
      <button
        v-for="key in ['home', 'condos', 'fees', 'assemblies']"
        :key="key"
        type="button"
        :class="{ active: tab === key }"
        @click="go(key)"
      >
        {{ tabLabel(key) }}
      </button>
      <button
        type="button"
        :class="{ active: moreOpen }"
        @click="moreOpen = !moreOpen"
      >
        {{ t("more") }}
      </button>
    </nav>
  </div>

  <div
    v-if="toastState.message"
    class="toast"
    :class="toastState.kind"
    role="status"
  >
    <span>{{ toastState.message }}</span>
    <button
      v-if="toastState.action"
      type="button"
      class="toast-action"
      @click="
        toastState.action?.();
        toastState.message = '';
      "
    >
      {{ toastState.actionLabel }}
    </button>
  </div>
</template>
