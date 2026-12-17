import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { snapshot, validateBackup, restoreBackup } from "./data";
import s from "./paper.module.css";

type Backup = ReturnType<typeof validateBackup>;
function download(data: Backup) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "reading-lab-backup-" +
    new Date().toISOString().replace(/[:.]/g, "-") +
    ".json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function summary(data: Backup) {
  const all = Object.values(data.state.sessions);
  return (
    all.length +
    " 個閱讀批次、" +
    all.reduce((n, x) => n + x.marks.length, 0) +
    " 處標記、" +
    data.events.length +
    " 筆事件"
  );
}
export default function Transfer() {
  const file = useRef<HTMLInputElement>(null);
  const [message, note] = useState(""),
    [busy, lock] = useState(false);
  const [pending, preview] = useState<{ incoming: Backup; current: Backup }>();
  async function save() {
    lock(true);
    try {
      const data = await snapshot();
      download(data);
      note("已送出下載，請確認備份檔已儲存。" + summary(data) + "。");
    } catch {
      note("無法建立備份，請確認瀏覽器允許儲存資料。");
    } finally {
      lock(false);
    }
  }
  async function load(f: File) {
    lock(true);
    preview(undefined);
    note("");
    try {
      const incoming = validateBackup(JSON.parse(await f.text()));
      const current = await snapshot();
      preview({ incoming, current });
    } catch {
      note("無法還原。請確認備份格式、版本與內容完整。原有資料未變動。");
    } finally {
      lock(false);
    }
  }
  async function apply() {
    if (!pending) return;
    lock(true);
    try {
      await restoreBackup(pending.incoming, pending.current);
      location.reload();
    } catch {
      note("無法還原，資料可能已變動。請重新整理後再試。");
      preview(undefined);
      lock(false);
    }
  }
  return (
    <details className={s.transfer}>
      <summary>備份與還原</summary>
      <p>
        閱讀紀錄只保存在這個瀏覽器。換裝置時，請先匯出備份檔，再到新裝置還原。檔案含個人紀錄，請妥善保管。
      </p>
      <div>
        <button disabled={busy} onClick={save}>
          <Download size={16} />
          匯出備份
        </button>
        <button disabled={busy} onClick={() => file.current?.click()}>
          <Upload size={16} />
          選取備份檔
        </button>
      </div>
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void load(f);
        }}
      />
      {pending && (
        <section>
          <p>
            備份時間為{" "}
            {new Date(pending.incoming.createdAt).toLocaleString("zh-TW")}。
            <br />
            備份檔有 {summary(pending.incoming)}，字級{" "}
            {pending.incoming.state.size}。<br />
            此瀏覽器有 {summary(pending.current)}。
          </p>
          <p>
            <strong>
              還原將取代此瀏覽器的閱讀資料與設定，兩份紀錄不會合併。
            </strong>
            若要保留目前進度，請先匯出備份，並關閉其他閱讀分頁。
          </p>
          <div>
            <button
              disabled={busy}
              onClick={() => {
                preview(undefined);
                note("已取消還原。");
              }}
            >
              取消
            </button>
            <button disabled={busy} onClick={apply}>
              確認還原
            </button>
          </div>
        </section>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
