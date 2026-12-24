<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { ApiError, UNAUTHORIZED_EVENT, api } from "./api";
import Auth from "./Auth.vue";
import Landing from "./Landing.vue";
import AccountMenu from "./components/AccountMenu.vue";
import BottomNav from "./components/BottomNav.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import LoadState from "./components/LoadState.vue";
import Logo from "./components/Logo.vue";
import Picker from "./components/Picker.vue";
import Toast from "./components/Toast.vue";
import Tooltip from "./components/Tooltip.vue";
import { tabLabel } from "./lib/nav";
import { NOTICE_TARGET, type NoticeKind } from "./lib/notices";
import CondoModal from "./panels/condos/CondoModal.vue";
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
import { START_KEY, fail, toast } from "./ui";

const me = ref<Me | null>(null);
const view = ref<"boot" | "offline" | "landing" | "auth" | "app">("boot");
const authMode = ref<"login" | "register" | "forgot" | "reset">("login");
const resetToken = ref("");
const tab = ref("home");
const condos = ref<Condo[]>([]);
const selectedCondoId = ref(localStorage.getItem("habora-condo") ?? "");
const addingCondo = ref(false);
/** Recorte pedido por um aviso; a visita remonta a tela mesmo já estando nela. */
const entry = ref("");
const visit = ref(0);
const condosReady = ref(false);
const condosError = ref("");
/** Muda quando um cadastro feito pelo casco precisa recarregar a tela atual. */
const version = ref(0);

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

const needsCondo = computed(() =>
  ["fees", "assemblies", "tickets", "gate", "accounts"].includes(tab.value),
);

async function loadCondos() {
  try {
    const data = await api<{ condos: Condo[] }>("/api/condos");
    condos.value = data.condos;
    condosReady.value = true;
    condosError.value = "";
    if (!condos.value.some((c) => c.id === selectedCondoId.value))
      selectedCondoId.value = condos.value[0]?.id ?? "";
  } catch (err) {
    // Sem lista não dá para dizer que não há condomínio: a tela pede nova tentativa.
    if (!condosReady.value)
      condosError.value = err instanceof Error ? err.message : String(err);
    else fail(err);
  }
}
async function enterApp(payload: Me) {
  me.value = payload;
  view.value = "app";
  if (sessionStorage.getItem(START_KEY) !== null) tab.value = "condos";
  await loadCondos();
}
async function refreshMe() {
  try {
    me.value = await api<Me>("/api/me");
  } catch (err) {
    fail(err);
    return;
  }
  await loadCondos();
}
function selectCondo(id: string) {
  selectedCondoId.value = id;
  entry.value = "";
  localStorage.setItem("habora-condo", id);
}
function go(key: string, view = "") {
  entry.value = view;
  if (view) visit.value += 1;
  tab.value = key;
}
/** Abre, no condomínio do aviso, a lista que ele contou. */
function openNotice(kind: NoticeKind, condoId: string) {
  selectCondo(condoId);
  go(NOTICE_TARGET[kind].tab, NOTICE_TARGET[kind].view);
}
function openAssembly(condoId: string) {
  selectCondo(condoId);
  go("assemblies");
}
async function onCondoCreated(id: string) {
  await loadCondos();
  selectCondo(id);
  version.value += 1;
}
function seePlans() {
  addingCondo.value = false;
  go("plan");
}
function leave(target: "landing" | "auth") {
  me.value = null;
  view.value = target;
  tab.value = "home";
  condos.value = [];
  condosReady.value = false;
  addingCondo.value = false;
}
async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
    leave("landing");
  } catch (err) {
    fail(err);
  }
}
function onUnauthorized() {
  if (view.value !== "app") return;
  authMode.value = "login";
  leave("auth");
  toast(t("sessionExpired"), "warn");
}
// Falha de rede ou do servidor não é sessão expirada: oferece tentar de novo.
async function boot() {
  view.value = "boot";
  try {
    await enterApp(await api<Me>("/api/me"));
  } catch (err) {
    view.value =
      err instanceof ApiError && err.status === 401 ? "landing" : "offline";
  }
}
onBeforeUnmount(() => {
  window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
});
onMounted(async () => {
  window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  const params = new URLSearchParams(location.search);
  const reset = params.get("reset");
  if (reset) {
    resetToken.value = reset;
    authMode.value = "reset";
    view.value = "auth";
    return;
  }
  await boot();
});
</script>
<template>
  <div v-if="view === 'boot'" class="boot" aria-live="polite">
    {{ t("loading") }}
  </div>
  <div v-else-if="view === 'offline'" class="boot" role="alert">
    <p>{{ t("networkError") }}</p>
    <button type="button" class="btn primary" @click="boot">
      {{ t("retry") }}
    </button>
  </div>
  <Landing
    v-else-if="view === 'landing'"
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
  <div v-else-if="me" class="shell">
    <header class="topbar">
      <div class="topbar-row">
        <span class="brand">
          <Logo :size="24" tone="rail" />
          Habora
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
        <button
          v-else
          type="button"
          class="btn primary condo-add"
          @click="addingCondo = true"
        >
          {{ t("goCondos") }}
        </button>
        <div class="locale-picker">
          <LanguagePicker
            :value="localeState.locale"
            :label="t('language')"
            @change="(v: string) => setLocale(v as Locale)"
          />
        </div>
        <AccountMenu :user="me.user" @plan="go('plan')" @logout="logout" />
      </div>
      <nav class="tabs" aria-label="Habora">
        <button
          v-for="key in TABS"
          :key="key"
          type="button"
          class="tab"
          :class="{ active: tab === key }"
          :aria-current="tab === key ? 'page' : undefined"
          @click="go(key)"
        >
          {{ tabLabel(key) }}
        </button>
      </nav>
    </header>

    <main class="page">
      <LoadState
        v-if="!condosReady && tab !== 'home' && tab !== 'plan'"
        :ready="false"
        :loading="!condosError"
        :error="condosError"
        @retry="loadCondos"
      />
      <Dashboard
        v-else-if="tab === 'home'"
        :key="version"
        @go="go"
        @notice="openNotice"
        @new-condo="addingCondo = true"
        @assembly="openAssembly"
      />
      <Condos
        v-else-if="tab === 'condos'"
        :condos="condos"
        :selected-id="selectedCondoId"
        @changed="loadCondos"
        @select="selectCondo"
        @plans="seePlans"
      />
      <div v-else-if="needsCondo && !selectedCondoId" class="panel empty">
        <p>{{ t("noCondoYet") }}</p>
        <p class="empty-cta">
          <button type="button" class="btn primary" @click="addingCondo = true">
            {{ t("goCondos") }}
          </button>
        </p>
      </div>
      <!-- A chave por condomínio descarta filtros, rascunhos e respostas do anterior. -->
      <Fees
        v-else-if="tab === 'fees'"
        :key="`fees-${selectedCondoId}-${visit}`"
        :condo-id="selectedCondoId"
        :start-view="entry === 'late' ? 'late' : 'month'"
        @condos="go('condos')"
      />
      <Assemblies
        v-else-if="tab === 'assemblies'"
        :key="`asm-${selectedCondoId}`"
        :condo-id="selectedCondoId"
      />
      <Tickets
        v-else-if="tab === 'tickets'"
        :key="`tkt-${selectedCondoId}-${visit}`"
        :start-filter="entry"
        :condo-id="selectedCondoId"
      />
      <Gate
        v-else-if="tab === 'gate'"
        :key="`gate-${selectedCondoId}-${visit}`"
        :start-view="entry"
        :condo-id="selectedCondoId"
      />
      <Accounts
        v-else-if="tab === 'accounts'"
        :key="`acc-${selectedCondoId}`"
        :condo-id="selectedCondoId"
      />
      <Plan v-else-if="tab === 'plan'" :me="me" @changed="refreshMe" />
    </main>

    <BottomNav :tab="tab" @go="go" />
  </div>

  <CondoModal
    v-if="addingCondo"
    @close="addingCondo = false"
    @saved="onCondoCreated"
    @plans="seePlans"
  />
  <Toast />
  <Tooltip />
</template>
