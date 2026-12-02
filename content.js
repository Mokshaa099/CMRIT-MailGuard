
async function startMailGuard() {
    const Module = await MailGuardModule({
        locateFile: (path) => chrome.runtime.getURL(path)
    });

    console.log("CMRIT MailGuard is running!");

    function scanEmails() {
        const emails = document.querySelectorAll('span[email], span.go');

emails.forEach((element) => {
    const rect = element.getBoundingClientRect();

    // Ignore Gmail's hidden duplicate sender elements
    if (rect.width === 0 || rect.height === 0) return;

    const email = element.getAttribute("email") ||
                element.textContent.trim().match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];

            if (!email) return;

          const senderContainer = element.closest('.yW');

if (!senderContainer) return;

if (senderContainer.querySelector('.mailguard-badge')) return;

const container = senderContainer;

            const result = Module.ccall(
                "classify_email",
                "number",
                ["string"],
                [email]
            );

            const label = document.createElement("span");
            label.className = "mailguard-badge";

            if (result === 0) {
                label.textContent = "✓ CMRIT DOMAIN";
            } else if (result === 2) {
                label.textContent = "⚠ POSSIBLE LOOKALIKE";
            } else if (result === 1) {
                label.textContent = "• EXTERNAL DOMAIN";
            } else {
                label.textContent = "⚠ INVALID ADDRESS";
            }

            label.style.cssText = `
                display: inline-block;
                margin-left: 8px;
                padding: 3px 8px;
                border-radius: 12px;
                font-size: 10px;
                font-weight: 600;
                font-family: Arial, sans-serif;
                letter-spacing: 0.3px;
                white-space: nowrap;
                background: ${result === 0 ? "#e6f4ea" : result === 2 ? "#fce8e6" : "#fff4e5"};
                color: ${result === 0 ? "#137333" : result === 2 ? "#c5221f" : "#b06000"};
                border: 1px solid ${result === 0 ? "#c4e3cc" : result === 2 ? "#f5c6c6" : "#f5d6a3"};
            `;

            container.appendChild(label);

            console.log(email, "Classification:", result);
        });
    }

    scanEmails();

    const observer = new MutationObserver(scanEmails);

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}

startMailGuard().catch((error) => {
    console.error("CMRIT MailGuard error:", error);
});
