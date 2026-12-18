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
const SUPA_URL = "https://example.invalid";
const SUPA_KEY =
  "demo";
const ROOM_CODE = "demo_room";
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
