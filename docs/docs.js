const search = document.querySelector("#docs-search");
const sections = [...document.querySelectorAll(".doc-section")];
const navLinks = [...document.querySelectorAll("#docs-nav a[href^='#']")];
const guideLinks = [...document.querySelectorAll("#docs-nav a:not([href^='#'])")];
const navGroups = [...document.querySelectorAll("#docs-nav .ui-sidebar__group")];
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

	// Guides live on other pages: they match by their own title.
	for (const link of guideLinks) {
		link.classList.toggle("hidden-by-search", Boolean(query) && !normalize(link.textContent ?? "").includes(query));
	}

	// A group with no link left shows no lonely heading.
	for (const group of navGroups) {
		const links = [...group.querySelectorAll("a")];
		group.classList.toggle("hidden-by-search", links.every((link) => link.classList.contains("hidden-by-search")));
	}

	emptyState.hidden = visible !== 0;
	updateCurrent();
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

// The current section is the last one whose top has passed under the top
// bar. Worked out from every section on each scroll (once per frame), so a
// tall section stays current while it is being read.
const topbar = document.querySelector(".docs-topbar");
let currentLink = null;
let pending = false;

function updateCurrent() {
	pending = false;

	const line = (topbar?.getBoundingClientRect().bottom ?? 0) + 24;
	const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
	let current = null;

	for (const section of sections) {
		if (!section.id || section.classList.contains("hidden-by-search")) {
			continue;
		}

		if (!current || section.getBoundingClientRect().top <= line || atEnd) {
			current = section;
		}

		if (!atEnd && section.getBoundingClientRect().top > line) {
			break;
		}
	}

	const link = current
		? navLinks.find((candidate) => candidate.getAttribute("href") === `#${current.id}`) ?? null
		: null;

	if (link === currentLink) {
		return;
	}

	currentLink?.removeAttribute("aria-current");
	link?.setAttribute("aria-current", "true");
	currentLink = link;

	// Keep the current link in sight inside the sidebar, without moving the page.
	const nav = link?.closest("nav");

	if (link && nav) {
		const box = link.getBoundingClientRect();
		const view = nav.getBoundingClientRect();

		if (box.top < view.top || box.bottom > view.bottom) {
			nav.scrollTop += box.top - view.top - view.height / 2 + box.height / 2;
		}
	}
}

function scheduleCurrent() {
	if (pending) {
		return;
	}

	pending = true;
	requestAnimationFrame(updateCurrent);
}

window.addEventListener("scroll", scheduleCurrent, { passive: true });
window.addEventListener("resize", scheduleCurrent);
updateCurrent();

// On small screens the sidebar is an overlay: close it after a jump.
const sidebarToggle = document.querySelector("#docs-sidebar-toggle");

for (const link of navLinks) {
	link.addEventListener("click", () => {
		if (sidebarToggle) sidebarToggle.checked = false;
	});
}
