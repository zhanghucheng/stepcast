const btnStart = document.getElementById("btn-start");
const btnVault = document.getElementById("btn-open-vault");
const chkDevMode = document.getElementById("chk-dev-mode");
const listEl = document.getElementById("vault-list");
const countEl = document.getElementById("vault-count");
const badgeEl = document.getElementById("plan-badge");
const upBox = document.getElementById("up-box");

chrome.storage.local.get(["stepcast_vault", "stepcast_pro_license"], (res) => {
  const vault = Array.isArray(res.stepcast_vault) ? res.stepcast_vault : [];
  if (res.stepcast_pro_license?.active) {
    badgeEl.textContent = "PRO ACTIVE";
    badgeEl.classList.add("pro");
    upBox.style.display = "none";
  }
  countEl.textContent = `${vault.length} guide${vault.length === 1 ? "" : "s"}`;
  if (vault.length === 0) {
    listEl.innerHTML = `<div style="font-size:11.5px;color:#52514B;padding:8px 0;">No guides yet — record a 15s workflow or bug repro to start your local vault.</div>`;
    return;
  }
  listEl.innerHTML = vault
    .slice(0, 8)
    .map(
      (g) => `
      <div class="v-item" data-id="${g.id}">
        <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${g.title}</div>
        <div class="v-sub">${(g.steps || []).length} steps${
          g.diagnostics?.failedRequests?.length ? ` · ${g.diagnostics.failedRequests.length} API errs` : ""
        } · ${new Date(g.startedAt).toLocaleDateString()}</div>
      </div>`
    )
    .join("");

  listEl.querySelectorAll(".v-item").forEach((el) => {
    el.addEventListener("click", () => {
      chrome.tabs.create({
        url: chrome.runtime.getURL(`studio.html?id=${encodeURIComponent(el.dataset.id)}`),
      });
    });
  });
});

btnStart.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || /^(chrome|about|edge):\/\//.test(tab.url || "")) {
    btnStart.textContent = "Open any regular webpage first";
    return;
  }
  chrome.runtime.sendMessage(
    {
      type: "STEPCAST_START",
      tabId: tab.id,
      tabTitle: tab.title,
      tabUrl: tab.url,
      devMode: Boolean(chkDevMode?.checked),
    },
    () => window.close()
  );
});

btnVault.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("studio.html") });
});
