const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}
const haptic = (type = "light") => {
  try {
    tg?.HapticFeedback?.impactOccurred(type);
  } catch (e) {}
};

const currentTelegramId = Number(
  window.DutyNative?.user() || tg?.initDataUnsafe?.user?.id || 0,
);
const unlockAdminAccess = () =>
  alert(
    "Для редактирования откройте приложение через Telegram с учётной записью редактора.",
  );
const INITIAL_MEMBERS = [];
const SUPA_URL = DUTY_CLIENT.url ?? "https://example.invalid";
const SUPA_KEY = DUTY_CLIENT.key ?? "demo";
const ROOM_CODE = DUTY_CLIENT.room ?? "demo_room";
export {
  tg,
  haptic,
  INITIAL_MEMBERS,
  currentTelegramId,
  unlockAdminAccess,
  SUPA_URL,
  SUPA_KEY,
  ROOM_CODE,
};
