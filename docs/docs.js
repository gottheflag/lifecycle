const search = document.querySelector("#docs-search");
const sections = [...document.querySelectorAll(".doc-section")];
const navLinks = [...document.querySelectorAll("#docs-nav a[href^='#']")];
const emptyState = document.querySelector("#empty-state");

function normalize(value) {
	return value.toLowerCase().trim();
}

function applySearch() {
	const query = normalize(search.value);
	let visible = 0;

	for (const section of sections) {
		const haystack = normalize(
			`${section.dataset.search ?? ""} ${section.textContent ?? ""}`,
		);
		const matches = !query || haystack.includes(query);
		section.classList.toggle("hidden-by-search", !matches);
		if (matches) visible++;
	}

	for (const link of navLinks) {
		const target = document.querySelector(link.getAttribute("href"));
		link.classList.toggle("hidden-by-search", Boolean(query) && target?.classList.contains("hidden-by-search"));
	}

	emptyState.hidden = visible !== 0;
}

search.addEventListener("input", applySearch);

document.addEventListener("keydown", (event) => {
	if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
		event.preventDefault();
		search.focus();
		search.select();
	}

	if (event.key === "Escape" && document.activeElement === search) {
		search.value = "";
		applySearch();
		search.blur();
	}
});

async function copyText(text) {
	if (navigator.clipboard && window.isSecureContext) {
		await navigator.clipboard.writeText(text);
		return true;
	}

	const textarea = document.createElement("textarea");
	textarea.value = text;
	textarea.setAttribute("readonly", "");
	textarea.style.position = "fixed";
	textarea.style.opacity = "0";
	document.body.append(textarea);
	textarea.select();

	try {
		return document.execCommand("copy");
	} finally {
		textarea.remove();
	}
}

function selectInstallCommand(button) {
	const code = button.closest("tr")?.querySelector("code");
	if (!(code instanceof HTMLElement)) return;

	const selection = window.getSelection();
	if (!selection) return;

	const range = document.createRange();
	range.selectNodeContents(code);
	selection.removeAllRanges();
	selection.addRange(range);
}

for (const button of document.querySelectorAll("[data-copy]")) {
	button.addEventListener("click", async () => {
		const text = button.dataset.copy;
		let copied = false;

		try {
			copied = await copyText(text);
		} catch {
			copied = false;
		}

		if (!copied) selectInstallCommand(button);

		button.textContent = copied ? "Copied" : "Selected";
		setTimeout(() => { button.textContent = "Copy"; }, 1000);
	});
}

const observer = new IntersectionObserver((entries) => {
	const visible = entries
		.filter((entry) => entry.isIntersecting)
		.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];

	if (!visible) return;

	const id = `#${visible.target.id}`;
	for (const link of navLinks) {
		if (link.getAttribute("href") === id) {
			link.setAttribute("aria-current", "true");
		} else {
			link.removeAttribute("aria-current");
		}
	}
}, {
	rootMargin: "-90px 0px -70% 0px",
	threshold: 0,
});

for (const section of sections) {
	if (section.id) observer.observe(section);
}

// On small screens the sidebar is an overlay: close it after a jump.
const sidebarToggle = document.querySelector("#docs-sidebar-toggle");

for (const link of navLinks) {
	link.addEventListener("click", () => {
		if (sidebarToggle) sidebarToggle.checked = false;
	});
}
