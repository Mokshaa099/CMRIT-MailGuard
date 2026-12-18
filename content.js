
async function startMailGuard() {

    console.log("MailGuard is running!");

    // Identify the main domain and its suffix.
    function getDomainParts(domain) {

        const labels = domain.toLowerCase().split(".");

        const compoundSuffixes = [
            "ac.in", "co.in", "org.in", "edu.in", "gov.in",
            "res.in", "net.in", "com.au", "net.au", "org.au",
            "co.uk", "org.uk", "ac.uk", "gov.uk"
        ];

        let suffixLength = 1;

        if (labels.length >= 3) {
            const lastTwo = labels.slice(-2).join(".");

            if (compoundSuffixes.includes(lastTwo)) {
                suffixLength = 2;
            }
        }

        if (labels.length <= suffixLength) return null;

        return {
            name: labels[labels.length - suffixLength - 1],
            suffix: labels.slice(-suffixLength).join(".")
        };
    }

    // Check whether two domain names differ by one edit.
    // Also recognizes two adjacent characters being swapped.
    function isOneEditAway(a, b) {

        if (a === b) return false;

        if (Math.abs(a.length - b.length) > 1) {
            return false;
        }

        let i = 0;
        let j = 0;
        let edits = 0;

        while (i < a.length && j < b.length) {

            if (a[i] === b[j]) {
                i++;
                j++;
                continue;
            }

            edits++;

            if (edits > 1) return false;

            // Check an adjacent character swap.
            if (
                a.length === b.length &&
                i + 1 < a.length &&
                a[i] === b[j + 1] &&
                a[i + 1] === b[j]
            ) {
                i += 2;
                j += 2;
                continue;
            }

            if (a.length > b.length) {
                i++;
            } else if (b.length > a.length) {
                j++;
            } else {
                i++;
                j++;
            }
        }

        if (i < a.length || j < b.length) {
            edits++;
        }

        return edits === 1;
    }

    // Check whether the sender resembles an approved domain.
    function isPossibleLookalike(email, approvedDomains) {

        const senderDomain = email.split("@")[1]?.toLowerCase();

        if (!senderDomain) return false;

        const senderParts = getDomainParts(senderDomain);

        if (!senderParts) return false;

        return approvedDomains.some((approvedDomain) => {

            // Exact approved domains and their subdomains
            // are not lookalikes.
            if (
                senderDomain === approvedDomain ||
                senderDomain.endsWith("." + approvedDomain)
            ) {
                return false;
            }

            const approvedParts = getDomainParts(approvedDomain);

            if (!approvedParts) return false;

            // Compare only domains with the same suffix.
            if (senderParts.suffix !== approvedParts.suffix) {
                return false;
            }

            // Ignore very short names to reduce false positives.
            if (
                senderParts.name.length < 5 ||
                approvedParts.name.length < 5
            ) {
                return false;
            }

            return isOneEditAway(
                senderParts.name,
                approvedParts.name
            );
        });
    }

    function scanEmails() {

        chrome.storage.local.get(
            { approvedDomains: [] },
            (data) => {

                const approvedDomains = (
                    Array.isArray(data.approvedDomains)
                        ? data.approvedDomains
                        : []
                )
                .filter(domain => typeof domain === "string")
                .map(domain => domain.toLowerCase());

                const emails = document.querySelectorAll(
                    'span[email], span.go'
                );

                emails.forEach((element) => {

                    const rect = element.getBoundingClientRect();

                    if (rect.width === 0 || rect.height === 0) return;

                    const email = (
                        element.getAttribute("email") ||
                        element.textContent.trim().match(
                            /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
                        )?.[0]
                    )?.toLowerCase();

                    if (!email) return;

                    const senderContainer = element.closest(".yW");

                    if (!senderContainer) return;

                    let badge = senderContainer.querySelector(
                        ".mailguard-badge"
                    );

                    if (!badge) {

                        badge = document.createElement("span");
                        badge.className = "mailguard-badge";

                        senderContainer.appendChild(badge);
                    }

                    const approved = approvedDomains.some(domain => {

                        const senderDomain = email.split("@")[1];

                        return senderDomain === domain ||
                            senderDomain.endsWith("." + domain);
                    });

                    const lookalike = !approved &&
                        isPossibleLookalike(email, approvedDomains);

                    let label;
                    let background;
                    let color;
                    let border;

                    if (approved) {

                        label = "✓ APPROVED DOMAIN";
                        background = "#e6f4ea";
                        color = "#137333";
                        border = "#c4e3cc";

                    } else if (lookalike) {

                        label = "⚠ POSSIBLE LOOKALIKE";
                        background = "#fce8e6";
                        color = "#c5221f";
                        border = "#f5c6c6";

                    } else {

                        label = "• EXTERNAL DOMAIN";
                        background = "#fff4e5";
                        color = "#b06000";
                        border = "#f5d6a3";
                    }

                    if (badge.textContent !== label) {
    badge.textContent = label;
}

                    badge.style.cssText = `
                        display: inline-block;
                        margin-left: 8px;
                        padding: 3px 8px;
                        border-radius: 12px;
                        font-size: 10px;
                        font-weight: 600;
                        font-family: Arial, sans-serif;
                        letter-spacing: 0.3px;
                        white-space: nowrap;
                        background: ${background};
                        color: ${color};
                        border: 1px solid ${border};
                    `;

                    console.log(
                        email,
                        "Approved:", approved,
                        "Lookalike:", lookalike
                    );

                });
            }
        );
    }

    // Initial Gmail scan.
    scanEmails();

    // Detect Gmail interface changes.
   let scanTimeout;

const observer = new MutationObserver(() => {
    clearTimeout(scanTimeout);

    scanTimeout = setTimeout(() => {
        scanEmails();
    }, 200);
});

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Reclassify when the user changes approved domains.
    chrome.storage.onChanged.addListener((changes, area) => {

        if (area === "local" && changes.approvedDomains) {
            scanEmails();
        }
    });
}

startMailGuard().catch((error) => {
    console.error("MailGuard error:", error);
});
