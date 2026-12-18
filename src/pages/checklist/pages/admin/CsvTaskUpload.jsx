import { useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  Send,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  downloadModuleCsvTemplateApi,
  uploadModuleCsvApi,
} from "@/api/checklist/assignTaskApi.js";

const MODULE_META = {
  checklist: {
    title: "Checklist CSV Bulk Scheduler",
    subtitle:
      "Creates recurring rows in 'checklist' table (and 'one-time' rows in 'delegation' table) based on frequency & next_date.",
    requiredColumns: "department, doer_name, task_description, frequency, next_date",
    optionalColumns: "division, given_by, end_date, time, enable_reminder, require_attachment",
    accentBorder: "border-blue-200 bg-blue-50/70",
    accentBtn: "bg-blue-600 hover:bg-blue-700",
    accentOutline: "border-blue-600 text-blue-700 hover:bg-blue-50",
  },
  maintenance: {
    title: "Maintenance CSV Bulk Scheduler",
    subtitle:
      "Creates scheduled machine maintenance rows in 'maintenance_task_assign' table based on frequency & next_date.",
    requiredColumns: "machine_name, doer_name, description, frequency, next_date",
    optionalColumns:
      "division, serial_no, machine_area, part_name, machine_department, doer_department, given_by, task_type, end_date, time, priority, need_sound_test, temperature, enable_reminders, require_attachment",
    accentBorder: "border-purple-200 bg-purple-50/70",
    accentBtn: "bg-purple-600 hover:bg-purple-700",
    accentOutline: "border-purple-600 text-purple-700 hover:bg-purple-50",
  },
  housekeeping: {
    title: "Housekeeping CSV Bulk Scheduler",
    subtitle:
      "Creates scheduled housekeeping rows in 'assign_task' table based on frequency & next_date.",
    requiredColumns: "location (or department), task_description, frequency, next_date",
    optionalColumns:
      "division, given_by, doer_name, doer_name2, hod, end_date, time, remark, enable_reminder, require_attachment",
    accentBorder: "border-green-200 bg-green-50/70",
    accentBtn: "bg-green-600 hover:bg-green-700",
    accentOutline: "border-green-600 text-green-700 hover:bg-green-50",
  },
};

export default function CsvTaskUpload({ module = "checklist" }) {
  const meta = MODULE_META[module] || MODULE_META.checklist;

  const [file, setFile] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setResult(null);
    setError("");
  };

  const handleCancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      toast("Upload cancelled");
    }
    setLoadingPreview(false);
    setSubmitting(false);
    setFile(null);
    setResult(null);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      const { blob, filename } = await downloadModuleCsvTemplateApi(module);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to download template");
    } finally {
      setDownloading(false);
    }
  };

  const handleProcessCsv = async (previewOnly) => {
    if (!file) {
      setError("Please select a CSV or Excel file first.");
      return;
    }

    setError("");
    if (previewOnly) setLoadingPreview(true);
    else setSubmitting(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const data = await uploadModuleCsvApi({
        module,
        file,
        preview: previewOnly,
        signal: controller.signal,
      });
      setResult(data);
      if (previewOnly) {
        toast.success(
          `Preview ready: ${data?.scheduledCounts?.total || 0} rows will be scheduled`
        );
      } else {
        toast.success(
          `Scheduled ${data?.scheduledCounts?.total || 0} task rows successfully!`
        );
      }
    } catch (err) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
        return;
      }
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to process CSV file";
      setError(msg);
      toast.error(msg);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setLoadingPreview(false);
      setSubmitting(false);
    }
  };

  const counts = result?.scheduledCounts || {};

  return (
    <div className="space-y-5">
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border rounded-xl p-4 ${meta.accentBorder}`}
      >
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-gray-800">{meta.title}</h2>
          <p className="text-xs text-gray-600">{meta.subtitle}</p>
          <p className="text-[11px] text-gray-700 pt-1">
            <strong>Required columns:</strong> {meta.requiredColumns}
          </p>
          <p className="text-[11px] text-gray-500">
            <strong>Optional columns:</strong> {meta.optionalColumns}
          </p>
          <p className="text-[11px] text-amber-700">
            <strong>Note (Hindi/Unicode):</strong> Agar CSV me Hindi text hai toh Excel me <em>CSV UTF-8 (.csv)</em> ya <em>.xlsx</em> format me save karke upload karein.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          disabled={downloading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors shrink-0 disabled:opacity-50"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Download Sample CSV
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide">
          Upload {module} CSV / Excel File
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100 px-4 py-3 cursor-pointer transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="h-5 w-5 text-gray-600 shrink-0" />
            <span className="text-sm text-gray-700 truncate">
              {file ? file.name : "Choose .csv or .xlsx file..."}
            </span>
          </div>
          <span className="text-xs font-semibold text-blue-600 shrink-0">
            Browse
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => handleProcessCsv(true)}
          disabled={!file || loadingPreview || submitting}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border bg-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${meta.accentOutline}`}
        >
          {loadingPreview ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          Preview Schedule
        </button>

        <button
          type="button"
          onClick={() => handleProcessCsv(false)}
          disabled={!file || loadingPreview || submitting}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${meta.accentBtn}`}
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Confirm & Schedule Tasks
        </button>

        {(file || result || loadingPreview || submitting) && (
          <button
            type="button"
            onClick={handleCancelUpload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold transition-colors"
          >
            <X className="h-4 w-4" />
            {loadingPreview || submitting ? "Cancel Upload" : "Cancel / Clear"}
          </button>
        )}
      </div>

      {result && (
        <div className="space-y-4 pt-2">
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium border ${
              result.previewOnly
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-green-50 border-green-200 text-green-800"
            }`}
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              {result.previewOnly ? "Preview Mode: " : "Inserted into DB: "}
              {result.validCsvRows}/{result.totalCsvRows} CSV rows processed →{" "}
              <strong>{counts.total || 0}</strong> total scheduled rows.
              {module === "checklist" &&
                ` (Checklist: ${counts.checklist || 0}, Delegation: ${counts.delegation || 0})`}
            </span>
          </div>

          {Array.isArray(result.errors) && result.errors.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-1.5">
              <div className="text-xs font-semibold text-red-800 uppercase">
                Skipped Rows ({result.errors.length})
              </div>
              <ul className="text-xs text-red-700 space-y-1 list-disc list-inside">
                {result.errors.map((errItem, idx) => (
                  <li key={idx}>
                    Row {errItem.row}: {errItem.error}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(result.rowSummaries) &&
            result.rowSummaries.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200 text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        CSV Row
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        Target Table
                      </th>
                      {module === "maintenance" ? (
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                          Machine / Serial
                        </th>
                      ) : (
                        <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                          Department / Location
                        </th>
                      )}
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        Description
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        Doer
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        Frequency
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-gray-600">
                        Date Range
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold text-gray-600">
                        Rows
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {result.rowSummaries.map((item) => (
                      <tr key={item.row}>
                        <td className="px-3 py-2 text-gray-500">#{item.row}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-gray-700">
                          {item.targetTable}
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {module === "maintenance"
                            ? `${item.machineName} (${item.serialNo})`
                            : item.department}
                        </td>
                        <td className="px-3 py-2 text-gray-800 max-w-xs truncate">
                          {item.description}
                        </td>
                        <td className="px-3 py-2 text-gray-700">{item.doer}</td>
                        <td className="px-3 py-2 capitalize text-gray-700">
                          {item.frequency}
                        </td>
                        <td className="px-3 py-2 text-gray-600 whitespace-nowrap">
                          {item.firstDate} → {item.lastDate}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-gray-900">
                          {item.scheduledCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
