import { execFile } from "node:child_process";

export function wildsPayWorker(python, worker) {
  return (action, order, amount, currency) => new Promise((resolve, reject) => {
    const child = execFile(python, [worker], {
      windowsHide: true, timeout: 30000, maxBuffer: 16384,
    }, (failure, stdout) => {
      let response;
      try { response = JSON.parse(stdout); } catch {}
      if (!failure && response?.ok === true && response.result) return resolve(response.result);
      const code = typeof response?.error === "string" && /^[A-Z_]{3,80}$/.test(response.error)
        ? response.error : "WILDS_PAY_UNAVAILABLE";
      reject(new Error(code));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify({ action, order, amount, currency }));
  });
}
