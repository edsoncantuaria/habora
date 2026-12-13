import { createApp } from "vue";
import "@fontsource-variable/plus-jakarta-sans";
import App from "./App.vue";
import { setLocale, localeState } from "./i18n";
import "./styles.css";

setLocale(localeState.locale);
createApp(App).mount("#app");
