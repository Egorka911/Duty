import { Device } from "./Android";
import { Binding, Requests } from "./Access";
import { History } from "./Reports";
import React from "react";
export default function Archive(props) {
  const {
    backupFilter,
    backups,
    cloudStatus,
    currentTelegramId,
    detail,
    isUserAdmin,
    logs,
    pullFromCloudNow,
    pushToCloudNow,
    resetAllData,
    restoreBackupSnapshot,
    runBuiltInUnitTests,
    setBackupFilter,
    testResults,
    value,
  } = props;
  return (
    <>
      <History model={props} />
      <div className="p-3 space-y-3 fade-in">
        {!DEMO && <Device />}
        {isUserAdmin && !DEMO && (
          <>
            {props.teamEnabled && (
              <Binding
                model={props}
                user={{
                  telegram_id: currentTelegramId,
                  is_editor: true,
                  member_id: props.profile?.memberId,
                }}
              />
            )}
            <Requests model={props} />
          </>
        )}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">☁️ Синхронизация (60с)</h2>
            <span className="text-[11px] font-mono text-indigo-500">
              ID: {currentTelegramId || "Браузер"}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border dark:border-slate-700 text-xs font-bold">
            {cloudStatus}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {isUserAdmin && (
              <button
                onClick={() => pushToCloudNow()}
                className="py-2 bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold rounded-xl"
              >
                Синхронизировать
              </button>
            )}
            <button
              onClick={() => pullFromCloudNow(false)}
              className="py-2 bg-indigo-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-slate-700 text-xs font-bold rounded-xl"
            >
              ⬇️ Обновить
            </button>
          </div>
          {isUserAdmin && (
            <button
              onClick={resetAllData}
              className="w-full py-2 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs font-bold rounded-xl"
            >
              ⚠ Сбросить все данные (с бэкапом)
            </button>
          )}
        </div>

        {isUserAdmin && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 11L11 4M4 11H15Q21 11 21 17V20M4 11L11 18" />
                </svg>{" "}
                Бэкапы ({backups.length})
              </h2>
              <select
                value={backupFilter}
                onChange={(e) => setBackupFilter(e.target.value)}
                className="px-2 py-1 border rounded-lg text-[10px] font-bold dark:bg-slate-800 dark:border-slate-700"
              >
                <option value="ALL">Все</option>
                <option value="ASSIGNMENT">Замены</option>
                <option value="RECALC">Пересчеты</option>
                <option value="BATTERY">Батарея</option>
                <option value="RESET">Сбросы</option>
              </select>
            </div>
            {backups.filter(
              (b) => backupFilter === "ALL" || b.type === backupFilter,
            ).length === 0 ? (
              <p className="text-xs text-slate-400">Пока нет</p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {backups
                  .filter(
                    (b) => backupFilter === "ALL" || b.type === backupFilter,
                  )
                  .map((bk) => (
                    <div
                      key={bk.id}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{bk.label}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {bk.time} • {bk.type}
                        </div>
                      </div>
                      <button
                        aria-label={"Восстановить · " + bk.label}
                        title="Восстановить"
                        onClick={() => restoreBackupSnapshot(bk)}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-[11px]"
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 11L11 4M4 11H15Q21 11 21 17V20M4 11L11 18" />
                        </svg>
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2">
          <h2 className="text-sm font-extrabold">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 3H19V21H5ZM8 8H16M8 12H16M8 16H13" />
            </svg>{" "}
            Журнал ({logs.length})
          </h2>
          <div className="space-y-1.5 max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((l) => (
              <div key={l.id} className="pt-1.5 text-xs">
                <div className="flex justify-between font-bold flex-wrap gap-1">
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {l.action}{" "}
                    <span className="text-[9px] px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {l.type}
                    </span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {l.time} • {l.author}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5">
                  {l.details}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M8 3H16M10 3V10L4 21H20L14 10V3M8 15H16" />
              </svg>{" "}
              Тесты
            </h2>
            <button
              onClick={runBuiltInUnitTests}
              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl"
            >
              ▶ Запустить
            </button>
          </div>
          {testResults && (
            <div className="space-y-1.5">
              {testResults.map((tr, i) => (
                <div
                  key={i}
                  className={`p-2 rounded-xl border text-xs ${tr.passed ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800" : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800"}`}
                >
                  <div className="font-extrabold">
                    {tr.passed ? "✅" : "❌"} {tr.name}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {tr.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
