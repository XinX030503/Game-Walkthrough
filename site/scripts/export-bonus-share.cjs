// Rebuild the six legacy guides from the editorial canvas only.
// node scripts/export-bonus-share.cjs /path/to/skill/scripts/export-bonus.cjs [slug]
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { parse, parseFragment, serialize } = require("parse5");
const sharp = require("sharp");
const catalog = require("../public/bonus/catalog.json").entries;
const titles = ["fate-extra-record", "meltyblood-twi-lumina", "wa2ve", "owen", "p4re", "oboro-muramasa-kaikitan"];

const attr = (node, key) => node.attrs?.find(a => a.name === key)?.value;
const has = (node, cls) => attr(node, "class")?.split(/\s+/).includes(cls);
const text = node => node.value ?? (node.childNodes ?? []).map(text).join("");
function find(node, predicate) {
	return (node.childNodes ?? []).flatMap(child =>
		[...(predicate(child) ? [child] : []), ...find(child, predicate)]);
}

// The legacy WA2 page also uses time-sensitive artwork placeholders.
function staticArtwork(canvas) {
	const captions = {
		"gamers-a5-plate": ["小木曾雪菜", "A5 亚克力板"],
		"sofmap-b2-premium": ["冬马和纱", "B2 挂轴"],
		"aquaplus-limited-set": ["A4 复制原画", "中村毅新绘"]
	};
	for (const img of find(canvas, n => ["img/shop/kakioroshi.webp", "img/now_printing.webp"].includes(attr(n, "src")))) {
		let card = img.parentNode;
		while (card && !attr(card, "data-card-key")) card = card.parentNode;
		const [title, detail] = captions[attr(card, "data-card-key")];
		const caption = parseFragment(`<div class="share-caption"><b>${title}</b><small>${detail}</small></div>`).childNodes[0];
		caption.parentNode = img.parentNode;
		img.parentNode.childNodes.splice(img.parentNode.childNodes.indexOf(img), 1, caption);
	}
	const [panel] = find(canvas, n => has(n, "tba-panel"));
	if (panel) panel.childNodes = parseFragment(
		'<div class="notice-head"><h3>店铺分组</h3><span class="notice-en">SHOP GUIDE</span></div>' +
		'<ul><li>共 23 家店铺，含全版本通用 19 家、豪华版限定 3 家，以及 Lammtarra 秋叶原。</li>' +
		'<li>参考图展示官方图稿，不代表特典的成品形态。</li></ul>').childNodes;
}

function shareSource(source, entry) {
	if (entry.slug === "wa2ve") source = source
		.replace("家·筹备中", "家·其他店铺")
		.replace("与筹备中店铺", "与其他店铺")
		.replace("筹备中 / 暂未公布", "其他收录店铺")
		.replaceAll(">待公布<", ">参考图稿<")
		.replace('<span class="status-pill sky">筹备中</span>', "")
		.replace("特典内容筹备中（适用版本未定）", "雪菜与和纱 · 官方参考图稿");
	if (entry.slug === "owen") source = source.replace(/日 *已发售/g, "日发售");
	const doc = parse(source);
	const style = find(doc, n => n.tagName === "style")[0];
	const canvas = find(doc, n => attr(n, "id") === "bw-canvas-box")[0];
	for (const n of find(canvas, n => has(n, "bw-stock-help") || has(n, "bw-stock-note") ||
		n.attrs?.some(a => a.name.startsWith("data-bonus-stock")))) {
		n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1);
	}
	if (entry.slug === "wa2ve") staticArtwork(canvas);
	const cards = find(canvas, n => attr(n, "data-card-key") !== undefined);
	if (cards.length !== entry.totalCards) throw Error(entry.slug + ": card count changed");
	for (const card of cards) {
		const [bar] = find(card, n => has(n, "bw-plat-bar"));
		// Disabled placeholders without an established edition do not imply eligibility.
		// A confirmed edition remains eligible even if unavailable or its link is broken.
		const names = new Set(find(bar, n => has(n, "bw-plat-pill") && !has(n, "is-coming-soon")
			&& attr(n, "data-share") !== "omit").map(n => attr(n, "data-plat")));
		const labels = entry.platforms.filter(name => names.has(name));
		if (labels.length !== names.size || labels.some(s => !/^[A-Za-z0-9 ]+$/.test(s)))
			throw Error("Unexpected platform: " + [...names]);
		const parent = bar.parentNode;
		const badges = labels.length ? parseFragment('<div class="share-platforms">' +
			labels.map(s => "<span>" + s + "</span>").join("") + "</div>").childNodes : [];
		for (const node of badges) node.parentNode = parent;
		parent.childNodes.splice(parent.childNodes.indexOf(bar), 1, ...badges);
	}
	for (const a of find(canvas, n => n.tagName === "a"))
		a.attrs = a.attrs.filter(x => !["href", "target", "rel"].includes(x.name));
	const stale = text(canvas).match(/筹备中|暂未公布|待公布|库存|待核|待确认|暂缺|缺货|余量|售[罄完]|有货|无货|已结束|可预约|可预订|可购买|维护|补货|核对日期|核对截至|核对至|实核|检索页|限时|折后|促销|404|403/);
	if (stale) throw Error(entry.slug + ": remove volatile copy: " + stale[0]);
	return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${entry.slug}</title>
<style>${text(style)}
body{font-family:"Microsoft YaHei","Noto Sans CJK SC",sans-serif}
.share-caption{display:grid;place-content:center;gap:12px;width:100%;height:100%;background:linear-gradient(135deg,#e1f1ff,#f9fcff 50%,#fbe6ec);text-align:center;color:#324a74}
.share-caption b{font-size:32px;letter-spacing:2px}
.share-caption small{font-size:20px;border-top:1px solid #a8bcd7;padding-top:10px}
.share-platforms{display:flex;flex-wrap:wrap;gap:7px;padding-top:12px;margin-top:auto}
.share-platforms span{font-size:17px;line-height:1.3;font-weight:800;border-radius:6px;border:1px solid currentColor;padding:3px 9px}
body.export-module:has([data-module-cover][data-module-hidden="false"]) #mod-bot-right{display:none}
</style><body>${serialize(canvas)}</body></html>`;
}

async function render(slug, script) {
	const entry = catalog.find(e => e.slug === slug);
	const dir = path.join(__dirname, "../public/bonus", slug);
	const source = await fs.readFile(path.join(dir, "index.html"), "utf8");
	const html = shareSource(source, entry);
	const stem = slug + "-share-shop-bonus-long";
	const tmp = await fs.mkdtemp(path.join(os.tmpdir(), slug + "-share-"));
	try {
		await fs.symlink(path.join(dir, "img"), path.join(tmp, "img"), "dir");
		const file = path.join(tmp, stem + ".html");
		await fs.writeFile(file, html);
		const result = spawnSync(process.execPath, [script, file], {
			cwd: path.dirname(path.dirname(script)), stdio: "inherit"
		});
		if (result.error || result.status) throw result.error || Error("Export failed: " + slug);
		const modules = (await fs.readdir(path.join(tmp, "modules"))).filter(f => f.endsWith(".png"));
		if (modules.length !== entry.moduleCount) throw Error("Unexpected module count");
		for (const file of [stem + ".png", ...modules.map(f => "modules/" + f)]) {
			const target = file.replace(/^modules\/(\d+)-/, "modules/$1-share-").replace(/\.png$/, ".webp");
			await sharp(path.join(tmp, file)).webp({ lossless: true }).toFile(path.join(dir, target));
		}
	} finally {
		if (!process.env.KEEP_SHARE_QA) await fs.rm(tmp, { recursive: true, force: true });
	}
}

async function main() {
	const [, , script, slug] = process.argv;
	if (!script || (slug && !titles.includes(slug))) throw Error("Specify export-bonus.cjs and optionally a supported title");
	for (const name of slug ? [slug] : titles) await render(name, path.resolve(script));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
