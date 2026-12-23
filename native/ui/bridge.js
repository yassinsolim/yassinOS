const statusLine = document.querySelector("#status");
const detail = document.querySelector("#detail");
const confirmRow = document.querySelector("#confirm");
const confirmNo = document.querySelector("#confirm-no");
const launchButton = document.querySelector("#launch");
const saveButton = document.querySelector("#save");
const fields = {
  app: document.querySelector("#app"),
  host: document.querySelector("#host"),
  label: document.querySelector("#label"),
};

let pending = "";
let poll = 0;
let saved = {};

const invoke = (command, args) => {
  const internals = window.__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== "function") {
    return Promise.reject(
      new Error("This page is not inside the desktop wrapper.")
    );
  }
  return internals.invoke(command, args || {});
};

// `#detail` is a live region, so a poll that repeats itself must not rewrite it
const show = (text) => {
  if (detail.textContent !== text) detail.textContent = text;
};

// Tauri rejects with the command's `Err(String)`, not with an Error
const explain = (error, fallback) => {
  const reason = error instanceof Error ? error.message : error;
  return typeof reason === "string" && reason ? reason : fallback;
};

const refresh = async () => {
  const bridge = await invoke("bridge_status");
  const lab = await invoke("lab_status");
  statusLine.textContent = bridge.installed
    ? `Moonlight: ${bridge.executable}`
    : "Moonlight is not installed on this computer.";
  saved = (await invoke("load_target")) || {};
  fields.label.value = saved.hostLabel || "";
  fields.host.value = saved.host || "";
  fields.app.value = saved.app || "";
  show(lab.reason || "");
};

const stopPoll = () => {
  if (poll) window.clearInterval(poll);
  poll = 0;
};

const watch = () => {
  stopPoll();
  const current = window.setInterval(() => {
    invoke("launch_status")
      .then((report) => {
        // cancelled or relaunched while this report was on its way
        if (poll !== current) return;
        const code =
          report.code === null || report.code === undefined
            ? ""
            : ` (${report.code})`;
        show(`${report.message}${code}`);
        if (!report.running) stopPoll();
      })
      .catch((error) => {
        if (poll !== current) return;
        show(explain(error, "Could not read the launch."));
        stopPoll();
      });
  }, 1000);
  poll = current;
};

document.querySelector("#preview").addEventListener("click", () => {
  invoke("preview_launch", {
    args: { appName: fields.app.value, host: fields.host.value },
  })
    .then((preview) => {
      show(`${preview.program}\n${preview.args.join(" ")}`);
    })
    .catch((error) => show(explain(error, "Could not preview.")));
});

const arm = (action) => {
  pending = action;
  confirmRow.hidden = false;
  confirmNo.focus();
};

const disarm = () => {
  const action = pending;
  pending = "";
  confirmRow.hidden = true;
  (action === "save" ? saveButton : launchButton).focus();
  return action;
};

saveButton.addEventListener("click", () => {
  arm("save");
});

launchButton.addEventListener("click", () => {
  arm("launch");
});

confirmNo.addEventListener("click", disarm);

document.querySelector("#confirm-yes").addEventListener("click", () => {
  const action = disarm();
  if (action === "save") {
    const args = {
      appName: fields.app.value,
      confirmed: true,
      host: fields.host.value,
      hostLabel: fields.label.value,
    };
    invoke("save_target", { args })
      .then(() => {
        saved = { app: args.appName, host: args.host };
        show("Saved the host and app. No password was stored.");
      })
      .catch((error) => show(explain(error, "Could not save.")));
    return;
  }
  if (action === "launch") {
    // the bridge launches the saved target, which may not be the one on screen
    if (
      fields.host.value !== (saved.host || "") ||
      fields.app.value !== (saved.app || "")
    ) {
      show("The host or app has changed. Save the target before launching.");
      return;
    }
    invoke("launch_stream", { args: { confirmed: true } })
      .then(() => {
        show("Started Moonlight.");
        watch();
      })
      .catch((error) => show(explain(error, "Moonlight did not start.")));
  }
});

document.querySelector("#cancel").addEventListener("click", () => {
  stopPoll();
  invoke("cancel_launch")
    .then(() => show("Cancelled the launch."))
    .catch((error) => show(explain(error, "Could not cancel.")));
});

try {
  await refresh();
} catch (error) {
  statusLine.textContent = explain(error, "The bridge did not answer.");
}
