import { createApp } from "vue";
import "@fontsource-variable/plus-jakarta-sans";
import App from "./App.vue";
import { setLocale, localeState } from "./i18n";
import "./styles.css";
import "./shell.css";
import "./controls.css";

setLocale(localeState.locale);
createApp(App).mount("#app");
