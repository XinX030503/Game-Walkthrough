const storageKey = "p3-goods:owned:v1";
const facets = ["character", "work", "type"] as const;
type Facet = (typeof facets)[number];

function readOwned(): Set<string> {
	const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
	if (!Array.isArray(saved) || saved.some((key) => typeof key !== "string")) {
		throw new Error("Invalid P3 collection");
	}
	return new Set(saved);
}

function press(button: HTMLElement, active: boolean) {
	button.toggleAttribute("data-active", active);
	button.setAttribute("aria-pressed", String(active));
}

class P3CatalogElement extends HTMLElement {
	private lifecycle?: AbortController;
	private selected = {
		character: new Set<string>(),
		work: new Set<string>(),
		type: new Set<string>(),
	};
	private status = "";
	private owned = new Set<string>();

	connectedCallback() {
		this.lifecycle = new AbortController();
		const { signal } = this.lifecycle;
		// Swup 切页和整页流式加载都要等卡片完整后再读取。
		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", () => this.init(signal), {
				once: true,
				signal,
			});
		} else {
			this.init(signal);
		}
	}

	disconnectedCallback() {
		this.lifecycle?.abort();
	}

	private init(signal: AbortSignal) {
		this.restore(new URLSearchParams(location.search));
		const status = history.state?.p3Status;
		if (status === "owned" || status === "missing") this.status = status;
		this.refreshOwned();
		this.addEventListener("click", (event) => this.clickControl(event), {
			signal,
		});
		this.addEventListener("input", () => this.filter(), { signal });
		window.addEventListener(
			"storage",
			(event) => {
				if (event.key === storageKey || event.key === null) this.refreshOwned();
			},
			{ signal },
		);
		window.addEventListener(
			"pageshow",
			(event) => {
				if (event.persisted) this.refreshOwned();
			},
			{ signal },
		);
	}

	private restore(params: URLSearchParams) {
		this.status = "";
		// ?group=<分类> 选中整个角色分类；之后地址栏会改写成具体角色列表
		const group = params.get("group");
		for (const facet of facets) {
			const ids = params.get(facet)?.split(",") ?? [];
			this.selected[facet].clear();
			for (const button of this.querySelectorAll<HTMLElement>(
				`[data-facet="${facet}"]`,
			)) {
				const id = button.dataset.value;
				if (!id) continue;
				const inGroup = facet === "character" && group === button.dataset.group;
				if (ids.includes(id) || inGroup) this.selected[facet].add(id);
			}
		}
		const search = this.querySelector<HTMLInputElement>("[data-search]");
		if (search) search.value = params.get("q") ?? "";
		const set = this.querySelector<HTMLSelectElement>("[data-set]");
		if (set) {
			set.value = params.get("set") ?? "";
			if (set.selectedIndex < 0) set.selectedIndex = 0;
		}
	}

	private clickControl(event: MouseEvent) {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest("button");
		if (!button) return;
		const { facet, value, status } = button.dataset;
		if (button.hasAttribute("data-expand")) {
			button.setAttribute(
				"aria-expanded",
				String(button.getAttribute("aria-expanded") !== "true"),
			);
			return;
		}
		if (button.hasAttribute("data-collect")) {
			const key = button.closest<HTMLElement>("[data-key]")?.dataset.key;
			if (key) this.refreshOwned(key);
			return;
		}
		if (button.hasAttribute("data-reset")) {
			this.restore(new URLSearchParams());
		} else if (button.hasAttribute("data-group-toggle")) {
			// 分类名：整类没选全就全选，已全选就取消整类
			const ids = this.selected.character;
			const members = Array.from(
				this.querySelectorAll<HTMLElement>(
					"[data-facet=character][data-value]",
				),
			).filter((chip) => chip.dataset.group === button.dataset.groupToggle);
			const complete =
				members.length > 0 &&
				members.every((chip) => ids.has(chip.dataset.value ?? ""));
			for (const chip of members) {
				const id = chip.dataset.value ?? "";
				if (complete) ids.delete(id);
				else ids.add(id);
			}
		} else if (status) {
			this.status = status === this.status ? "" : status;
		} else if (facet) {
			const ids = this.selected[facet as Facet];
			if (!value) ids.clear();
			else if (!ids.delete(value)) ids.add(value);
		} else return;
		this.filter();
	}

	private refreshOwned(toggle?: string) {
		const error = this.querySelector<HTMLElement>(".p3-storage-error");
		try {
			const owned = readOwned();
			if (toggle) {
				if (!owned.delete(toggle)) owned.add(toggle);
				localStorage.setItem(storageKey, JSON.stringify([...owned]));
			}
			this.owned = owned;
			if (error) error.hidden = true;
		} catch {
			// 在存储被禁用或已满时不显示保存成功，也不覆盖无法解析的记录。
			if (error) error.hidden = false;
		}
		for (const button of this.querySelectorAll<HTMLElement>("[data-collect]")) {
			const key = button.closest<HTMLElement>("[data-key]")?.dataset.key;
			press(button, this.owned.has(key ?? ""));
		}
		this.filter();
	}

	private filter() {
		const panel = this.querySelector<HTMLElement>("[data-filters]");
		if (!panel) return;
		const search =
			panel.querySelector<HTMLInputElement>("[data-search]")?.value.trim() ??
			"";
		const terms = search
			.normalize("NFKC")
			.toLowerCase()
			.split(/\s+/)
			.filter(Boolean);
		const set = panel.querySelector<HTMLSelectElement>("[data-set]")?.value;
		const cards = this.querySelectorAll<HTMLElement>("[data-p3-card]");
		const counts = new Map<string, number>();
		let shown = 0;
		let owned = 0;
		let missing = 0;
		for (const card of cards) {
			const data = card.dataset;
			const values = {
				character: data.characters?.split(" ") ?? [],
				work: data.work?.split(" ") ?? [],
				type: [data.type ?? ""],
			};
			const collected = this.owned.has(data.key ?? "");
			const matchesStatus =
				!this.status || collected === (this.status === "owned");
			const matchesText =
				(!set || data.setId === set) &&
				terms.every((term) => data.search?.includes(term));
			// 同组取并集，跨组取交集；每个按钮的数量只受其他组的条件影响。
			const failed = facets.filter(
				(facet) =>
					this.selected[facet].size &&
					!values[facet].some((id) => this.selected[facet].has(id)),
			);
			if (matchesText && matchesStatus) {
				for (const facet of facets) {
					if (failed.length && !(failed.length === 1 && failed[0] === facet))
						continue;
					for (const value of values[facet]) {
						const key = `${facet}/${value}`;
						counts.set(key, (counts.get(key) ?? 0) + 1);
					}
				}
			}
			const match = matchesText && !failed.length;
			if (match && collected) owned++;
			if (match && !collected) missing++;
			card.hidden = !match || !matchesStatus;
			if (!card.hidden) shown++;
		}
		for (const button of panel.querySelectorAll<HTMLElement>("[data-facet]")) {
			const { facet, value } = button.dataset;
			const ids = this.selected[facet as Facet];
			press(button, value ? ids.has(value) : !ids.size);
			const count = button.querySelector(".pill-count");
			if (count)
				count.textContent = String(counts.get(`${facet}/${value}`) ?? 0);
		}
		for (const button of panel.querySelectorAll<HTMLElement>("[data-status]")) {
			press(button, this.status === button.dataset.status);
		}
		for (const button of panel.querySelectorAll<HTMLElement>(
			"[data-group-toggle]",
		)) {
			const members = Array.from(
				panel.querySelectorAll<HTMLElement>(
					"[data-facet=character][data-value]",
				),
			).filter((chip) => chip.dataset.group === button.dataset.groupToggle);
			press(
				button,
				members.length > 0 &&
					members.every((chip) =>
						this.selected.character.has(chip.dataset.value ?? ""),
					),
			);
		}
		const update = (selector: string, text: string) => {
			const el = panel.querySelector(selector);
			if (el) el.textContent = text;
		};
		const summary = panel.querySelector<HTMLElement>("[data-selection]");
		if (summary) {
			summary.dataset.default ??= summary.textContent ?? "";
			const labels = Array.from(
				panel.querySelectorAll<HTMLElement>("[data-label][data-active]"),
				(button) => button.dataset.label,
			);
			summary.textContent = labels.length
				? labels.join(" / ")
				: summary.dataset.default;
		}
		update("[data-owned-count]", String(owned));
		update("[data-missing-count]", String(missing));
		update("[data-count]", `${shown} / ${cards.length} ${panel.dataset.unit}`);
		const empty = this.querySelector<HTMLElement>(".p3-empty");
		if (empty) empty.hidden = shown !== 0;

		// 只分享公共筛选条件，收集进度留在当前浏览器。
		const next = new URL(location.href);
		for (const facet of facets) {
			const ids = this.selected[facet];
			if (ids.size) next.searchParams.set(facet, [...ids].join(","));
			else next.searchParams.delete(facet);
		}
		next.searchParams.delete("group");
		if (set) next.searchParams.set("set", set);
		else next.searchParams.delete("set");
		if (search) next.searchParams.set("q", search);
		else next.searchParams.delete("q");
		// Swup 后退时优先取 history.state.url。只更新地址栏会让返回的页面丢失筛选。
		if (
			next.href !== location.href ||
			this.status !== (history.state?.p3Status ?? "")
		) {
			const state = { ...history.state, p3Status: this.status };
			if (state.source === "swup") state.url = next.pathname + next.search;
			history.replaceState(state, "", next);
		}
	}
}

if (!customElements.get("p3-catalog"))
	customElements.define("p3-catalog", P3CatalogElement);
