import { RuleOptions } from "./Reports";
import React from "react";
export default function Rules(props) {
  const {
    maxShiftsPerWeek,
    newTplCount,
    newTplTitle,
    pushToCloudNow,
    setMaxShiftsPerWeek,
    setNewTplCount,
    setNewTplTitle,
    setTaskTemplates,
    showToast,
    taskTemplates,
    value,
  } = props;
  return (
    <>
      {props.teamEnabled && <RuleOptions key={JSON.stringify(props.hub.rules)} model={props} />}
      <div className="p-3 space-y-3 fade-in">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2">
          <h2 className="text-sm font-extrabold">⚙️ Правила генерации</h2>
          <small>
            Баланс в шапке показывает фактические смены за 30 дней по сегодня
            включительно. Перед назначением расчёт ведётся за 30 дней до
            выбранной даты.
          </small>
          <p className="text-sm">
            Очередь за предыдущие 30 дней. Обычная задача и наряд дают по одной
            смене. Штрафные не влияют на очередь. Отделение не учитывается.
          </p>
          <small>
            После наряда по батарее — сутки отдыха. Два обычных дежурства подряд
            допускаются только при нехватке людей. За дни отсутствия учитываем
            среднюю нагрузку, чтобы не создавать долг. При равной нагрузке
            сравниваем отдых, повторы задачи и очередь.
          </small>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Макс. смен в неделю{!props.teamEnabled && " на устройстве"}:</span>
            <select
              value={maxShiftsPerWeek}
              onChange={(e) => setMaxShiftsPerWeek(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg border dark:border-slate-700 dark:bg-slate-800 font-bold"
            >
              <option value={0}>Без лимита</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
              <option value={5}>5</option>
            </select>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-extrabold">Ежедневные задачи</h2>
          <div className="space-y-2">
            {taskTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold">{tpl.title}</div>
                  <div className="text-[11px] text-slate-500">
                    Людей: <b>{tpl.count}</b>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const nextTpls = taskTemplates.filter(
                      (x) => x.id !== tpl.id,
                    );
                    setTaskTemplates(nextTpls);
                    pushToCloudNow({ taskTemplates: nextTpls });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 dark:border-rose-800 text-xs font-bold"
                >
                  Убрать
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTplTitle.trim()) return;
              const nextTpls = [
                ...taskTemplates,
                {
                  id: `tpl_${Date.now()}`,
                  title: newTplTitle.trim(),
                  count: Number(newTplCount) || 1,
                },
              ];
              setTaskTemplates(nextTpls);
              pushToCloudNow({ taskTemplates: nextTpls });
              setNewTplTitle("");
              showToast("Добавлено");
            }}
            className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2"
          >
            <input
              type="text"
              placeholder="Название"
              value={newTplTitle}
              onChange={(e) => setNewTplTitle(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-slate-800 dark:border-slate-700"
            />
            <input
              type="number"
              min="1"
              max="10"
              value={newTplCount}
              onChange={(e) => setNewTplCount(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-xl text-xs dark:bg-slate-800 dark:border-slate-700"
            />
            <button
              type="submit"
              className="w-full py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl"
            >
              + Добавить
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
