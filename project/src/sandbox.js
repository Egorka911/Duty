export const tg = null,
  haptic = () => {},
  currentTelegramId = 0,
  isUserAdmin = true,
  unlockAdminAccess = () => {},
  SUPA_URL = "",
  SUPA_KEY = "",
  ROOM_CODE = "",
  supabaseClient = null;
export const INITIAL_MEMBERS =
  "Орлов Соколов Смирнов Волков Андреев Попов Зайцев Фомин Егоров Серов Лебедев Марков Крылов Котов Миронов"
    .split(" ")
    .map((fullName, i) => ({
      fullName,
      id: "test" + i,
      status: "ACTIVE",
      squad: (i % 3) + 1,
      absences: [],
    }));
