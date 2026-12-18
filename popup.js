
const form = document.getElementById("domain-form");
const input = document.getElementById("domain-input");
const domainList = document.getElementById("domain-list");
const domainCount = document.getElementById("domain-count");
const emptyState = document.getElementById("empty-state");
const message = document.getElementById("message");

const exportBtn = document.getElementById("export-btn");
const importBtn = document.getElementById("import-btn");
const importFile = document.getElementById("import-file");

let approvedDomains = [];

function showMessage(text, success) {
    message.textContent = text;
    message.style.color = success ? "#16834b" : "#c5221f";
}

function normalizeDomain(value) {
    let domain = value.trim().toLowerCase();

    if (
        !domain ||
        domain.includes("@") ||
        domain.includes("/") ||
        domain.includes(":") ||
        domain.includes("*") ||
        domain.includes(" ")
    ) {
        return null;
    }

    domain = domain.replace(/\.$/, "");

    const domainRegex =
        /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

    if (!domainRegex.test(domain)) {
        return null;
    }

    return domain;
}

function saveDomains(callback) {
    chrome.storage.local.set(
        { approvedDomains: approvedDomains },
        () => {
            if (chrome.runtime.lastError) {
                showMessage("Could not save domains.", false);
                return;
            }

            renderDomains();

            if (callback) callback();
        }
    );
}

function renderDomains() {
    domainList.innerHTML = "";

    domainCount.textContent = approvedDomains.length;

    emptyState.style.display =
        approvedDomains.length === 0 ? "block" : "none";

    approvedDomains.forEach((domain, index) => {
        const item = document.createElement("div");
        item.className = "domain-item";

        const info = document.createElement("div");

        const name = document.createElement("span");
        name.className = "domain-name";
        name.textContent = domain;

        const status = document.createElement("span");
        status.className = "approved";
        status.textContent = "✓ APPROVED";

        info.appendChild(name);
        info.appendChild(status);

        const removeButton = document.createElement("button");
        removeButton.className = "remove-btn";
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", () => {
            approvedDomains.splice(index, 1);

            saveDomains(() => {
                showMessage("Domain removed.", true);
            });
        });

        item.appendChild(info);
        item.appendChild(removeButton);

        domainList.appendChild(item);
    });
}

// Load saved domains.
chrome.storage.local.get(
    { approvedDomains: [] },
    (data) => {
        approvedDomains = Array.isArray(data.approvedDomains)
            ? data.approvedDomains
                .map(normalizeDomain)
                .filter(Boolean)
            : [];

        approvedDomains = [...new Set(approvedDomains)];

        renderDomains();
    }
);

// Add a domain.
form.addEventListener("submit", (event) => {
    event.preventDefault();

    const domain = normalizeDomain(input.value);

    if (!domain) {
        showMessage("Enter a valid domain, e.g. college.edu", false);
        return;
    }

    if (approvedDomains.includes(domain)) {
        showMessage("This domain is already approved.", false);
        return;
    }

    approvedDomains.push(domain);

    saveDomains(() => {
        showMessage("Domain added successfully!", true);
    });

    input.value = "";
});

// Export approved domains.
exportBtn.addEventListener("click", () => {

    const backup = {
        app: "MailGuard",
        version: 1,
        approvedDomains: approvedDomains
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "mailguard-domains.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showMessage("Domains exported successfully!", true);
});

// Open the file picker.
importBtn.addEventListener("click", () => {
    importFile.click();
});

// Import and validate domains.
importFile.addEventListener("change", () => {

    const file = importFile.files[0];

    if (!file) return;

    if (file.size > 1024 * 1024) {
        showMessage("File is too large.", false);
        importFile.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {

        try {

            const backup = JSON.parse(reader.result);

            if (
                !backup ||
                backup.app !== "MailGuard" ||
                !Array.isArray(backup.approvedDomains)
            ) {
                throw new Error("Invalid MailGuard backup.");
            }

            const importedDomains = backup.approvedDomains
                .filter(domain => typeof domain === "string")
                .map(normalizeDomain)
                .filter(Boolean);

            const mergedDomains = [
                ...new Set([
                    ...approvedDomains,
                    ...importedDomains
                ])
            ];

            if (mergedDomains.length > 500) {
                showMessage("Maximum of 500 domains allowed.", false);
                return;
            }

            const addedCount =
                mergedDomains.length - approvedDomains.length;

            approvedDomains = mergedDomains;

            saveDomains(() => {
                showMessage(
                    `${addedCount} new domain(s) imported successfully!`,
                    true
                );
            });

        } catch (error) {

            showMessage("Invalid or unreadable backup file.", false);

        }

        importFile.value = "";
    };

    reader.onerror = () => {
        showMessage("Could not read the selected file.", false);
        importFile.value = "";
    };

    reader.readAsText(file);
});
