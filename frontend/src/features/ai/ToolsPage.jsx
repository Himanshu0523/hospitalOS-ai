import { useEffect, useState } from "react";
import { Loader2, Wrench, Play } from "lucide-react";
import { toolsService } from "./ai.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function ToolsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [testName, setTestName] = useState(null);
  const [testInput, setTestInput] = useState("{}");
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    toolsService.list()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const runTest = async (name) => {
    setTesting(true); setTestResult(null); setError("");
    try {
      let payload;
      try { payload = JSON.parse(testInput || "{}"); }
      catch { setError("Invalid JSON input"); setTesting(false); return; }
      const res = await toolsService.test(name, payload);
      setTestResult(res);
    } catch (e) {
      setTestResult({ error: e.response?.data?.error || { message: e.message } });
    } finally { setTesting(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Tools</h1>
        <p className="text-sm text-slate-600 mt-1">{items.length} registered</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center"><Wrench className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No tools registered.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((t) => (
              <li key={t.name} className="px-4 py-4 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t.displayName || t.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{t.name} · {t.kind}</p>
                    {t.description && <p className="text-xs text-slate-600 mt-1">{t.description}</p>}
                    <p className="text-xs text-slate-500 mt-1">
                      Rate limit: {t.rateLimitPerMinute || "—"}/min · Calls: {t.totalCalls ?? 0} · Errors: {t.totalErrors ?? 0}
                    </p>
                  </div>
                  <button onClick={() => { setTestName(testName === t.name ? null : t.name); setTestInput("{}"); setTestResult(null); }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                    <Play className="h-3.5 w-3.5" /> Test
                  </button>
                </div>

                {testName === t.name && (
                  <div className="rounded-xl bg-slate-50 p-3 space-y-2">
                    <textarea rows={3} value={testInput} onChange={(e) => setTestInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono outline-none focus:border-[var(--hos-primary)]" />
                    <div className="flex gap-2">
                      <button onClick={() => runTest(t.name)} disabled={testing}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60">
                        {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Run test
                      </button>
                    </div>
                    {testResult && (
                      <pre className="text-xs text-slate-700 bg-white rounded-lg p-2 overflow-x-auto border border-slate-200">
                        {JSON.stringify(testResult, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}