import React from "react";
export default function Notices(props) {
  const {
    fixed,
    lastUndo,
    pendingSync,

    toast,
    undoLastAction,
  } = props;
  return (
    <>
      {" "}
      {toast && (
        <div
          key={toast}
          role="status"
          className="feedback fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg whitespace-nowrap max-w-[92vw] flex items-center gap-2"
        >
          <span className="truncate">{toast}</span>
          {lastUndo && (
            <button
              onClick={undoLastAction}
              className="bg-white/20 px-2 py-1 rounded-lg shrink-0"
            >
              ↩ Отменить
            </button>
          )}
        </div>
      )}
      {props.volatile && (
        <div role="alert" className="storageAlert">
          Память заполнена. Изменения могут пропасть при закрытии.{" "}
          {pendingSync && (
            <button onClick={props.exportDraft}>Скачать черновик</button>
          )}
        </div>
      )}
      {pendingSync && (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-40 bg-rose-700 text-white text-xs font-bold p-3 rounded-xl shadow-lg w-80 max-w-[94vw]"
        >
          {props.conflict
            ? "Общий график изменился. Твои правки остались в черновике."
            : "Правки ждут отправки в облако."}
          <div className="flex justify-between mt-2">
            <button onClick={props.exportDraft}>Скачать черновик</button>
            {props.conflict ? (
              <button onClick={props.discardDraft}>Загрузить общий</button>
            ) : (
              <button onClick={() => props.pullFromCloudNow()}>
                Повторить
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
