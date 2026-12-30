// Rebuild this title's share images without copying the live stock presentation.
// Usage: node site/scripts/export-danganronpa-share.cjs /path/to/skill/scripts/export-bonus.cjs
const { spawnSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { parse, parseFragment, serializeOuter } = require("parse5");
const sharp = require("sharp");

const slug = "danganronpa-2x2";
const titleDir = path.join(__dirname, "../public/bonus", slug);
const stem = `${slug}-share-shop-bonus-long`;
const platforms = ["Switch 2", "Switch", "PS5", "Xbox", "Steam", "Epic"];
const badges = new Set(["3 店同款", "早期购买", "亚洲限定", "限量 1,000 份", "官店预购", "仅数字版"]);
const stableNotes = {
	amazon: "选带钥匙扣的版本",
	seven: "选「セブンネット\n限定特典付き」",
	rakuten: "选「楽天ブックス限定特典」",
	amiami: "选「あみあみ限定特典」",
	pao: "预约时勾选「いる」\n到店领取",
	furuhon: "网上预约，到店领取",
	"amiami-pack": "选「あみあみパック」。",
	"gamers-limited": "选「ゲーマーズ限定版」。",
	"rakuten-set": "选「楽天ブックス限定セット」。",
	"spike-dx": "角川商城角色 16 选 1。",
	"spike-dx-pin": "角川商城角色 16 选 1。",
	"wondergoo-badge": "标价含包装手续费。",
	"wondergoo-full": "标价含包装手续费。",
	early: "亚洲 Switch 及 Switch 2 版通过 Nintendo eShop 领取。",
	tmall: "需关注店铺并购买实体版。",
	tropical: "美区官店另有 Steam 兑换卡版。",
	digital: "不含实体店铺特典。",
};

function descendants(node, match) {
	return (node.childNodes ?? []).flatMap((child) =>
		[...(match(child) ? [child] : []), ...descendants(child, match)]);
}
const attr = (node, name) => node.attrs?.find((entry) => entry.name === name)?.value;
const hasClass = (node, name) => attr(node, "class")?.split(/\s+/).includes(name) ?? false;
const text = (node) => node.nodeName === "#text" ? node.value : (node.childNodes ?? []).map(text).join("");
const byClass = (root, name) => descendants(root, (node) => hasClass(node, name))[0];
function remove(node) {
	const siblings = node.parentNode.childNodes;
	siblings.splice(siblings.indexOf(node), 1);
}
function append(parent, html) {
	for (const child of parseFragment(html).childNodes) {
		child.parentNode = parent;
		parent.childNodes.push(child);
	}
}
function setText(node, value) {
	node.childNodes = [{ nodeName: "#text", value, parentNode: node }];
}

function shareSource(source) {
	const document = parse(source);
	const baseCss = text(descendants(document, (node) => node.tagName === "style")[0])
		.split(".bonus-web-mode")[0];
	const folio = byClass(document, "folio");
	for (const node of descendants(folio, (node) =>
		node.attrs?.some(({ name }) => name.startsWith("data-bonus-stock")) ||
		["bw-stock-help", "bw-stock-note", "bonus-stock-summary"].some((name) => hasClass(node, name)))) remove(node);

	for (const node of descendants(byClass(folio, "intro"), (node) => node.tagName === "b" && text(node) === "看库存")) {
		const siblings = node.parentNode.childNodes;
		const description = siblings.slice(siblings.indexOf(node) + 1).find((child) => child.tagName);
		remove(description);
		remove(node);
	}
	const picks = byClass(folio, "picks");
	const characterPick = descendants(picks, (node) => node.tagName === "p" && text(node).startsWith("想选角色"))[0];
	characterPick.childNodes = [];
	append(characterPick, "<b>想选角色</b>角川 ebten 的 DX 套装提供 16 款角色可选。");

	const cards = descendants(folio, (node) => attr(node, "data-card-key") !== undefined);
	for (const card of cards) {
		const key = attr(card, "data-card-key");
		const body = byClass(card, "cbody");
		const bar = byClass(card, "bw-plat-bar");
		// Keep out-of-stock editions in the platform list. Omit placeholders without a matching bonus edition.
		const listed = new Set(descendants(bar, (node) =>
			hasClass(node, "bw-plat-pill") && !hasClass(node, "is-coming-soon"))
			.map((node) => attr(node, "data-plat")));
		if ([...listed].some((platform) => !platforms.includes(platform))) {
			throw new Error(`Unknown platform on ${key}`);
		}
		remove(bar);
		for (const node of descendants(card, (node) => attr(node, "data-card-note") !== undefined)) remove(node);
		for (const node of descendants(byClass(card, "show"), (node) => node.tagName === "b")) {
			const label = text(node);
			if (!badges.has(label) && !/^\+?[\d,]+ 日元$|^美区 \$\d+\.\d{2}$/.test(label)) remove(node);
		}
		if (key === "tropical") {
			// The publisher artwork embeds a live preorder banner and an availability warning.
			const show = byClass(card, "show");
			const art = descendants(show, (node) => node.tagName === "img")[0];
			remove(art);
			append(show, '<div class="share-tropical-art"></div>');
			const frame = byClass(show, "share-tropical-art");
			art.parentNode = frame;
			frame.childNodes.push(art);
		}
		if (Object.hasOwn(stableNotes, key)) {
			append(body, '<div class="notice" data-card-note></div>');
			setText(byClass(body, "notice"), stableNotes[key]);
		}
		if (listed.size) append(body, `<div class="share-platforms">${platforms
			.filter((platform) => listed.has(platform))
			.map((platform) => `<span>${platform}</span>`).join("")}</div>`);
	}

	const memo = byClass(folio, "memo");
	const [, characterNote, stockNote] = descendants(memo, (node) => node.tagName === "p");
	characterNote.childNodes = [];
	append(characterNote, "<b>02　确认角色款式</b>角川 ebten 的角色周边套装为 16 款任选其一。");
	remove(stockNote);

	const footer = byClass(folio, "end");
	const [, credit] = descendants(footer, (node) => node.tagName === "p");
	setText(descendants(footer, (node) => node.tagName === "h2")[0], "资料来源");
	setText(credit, "特典图片为官方示意图。");
	setText(descendants(folio, (node) => attr(node, "id") === "mod-bot-note")[0],
		"Spike Chunsoft 官网及各店商品页");
	for (const node of descendants(folio, (node) => node.tagName === "a")) {
		node.attrs = node.attrs.filter(({ name }) => !["href", "rel", "target"].includes(name));
	}
	const stockCopy = /库存|待核|待确认|暂缺|缺货|余量|售[罄完]|结束销售|可预约|可预订|可购买|维护|未见特典版|补货|先到先得|仍有特典/;
	if (stockCopy.test(text(folio))) throw new Error(`Stock wording in share layout: ${text(folio).match(stockCopy)[0]}`);

	return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>弹丸论破2×2 店铺特典分享图</title>
<style>${baseCss}
body{font-family:"Microsoft YaHei","Noto Sans CJK SC",sans-serif}
.notice{white-space:pre-line}
[data-card-key="seven"] .detail h4 span{display:block}
.share-tropical-art{width:100%;aspect-ratio:1920/940;overflow:hidden;background:#100818}
.share-tropical-art img{width:100%;height:auto;clip-path:polygon(0 0,92% 0,92% 5.55%,100% 5.55%,100% 100%,0 100%)}
.share-platforms{display:flex;flex-wrap:wrap;gap:5px;margin-top:auto!important;padding-top:12px}
.share-platforms span{font-size:16px;font-weight:800;line-height:1.3;padding:3px 9px;border:1px solid #8192b7;border-radius:6px;background:#29354f;color:#fff}
body.export-module:has([data-module-cover][data-module-hidden="false"]) #mod-bot-right{display:none}
</style><body>${serializeOuter(folio)}</body></html>`;
}

async function main() {
	if (!process.argv[2]) throw new Error("Pass the path to shop-bonus-guide/scripts/export-bonus.cjs");
	const exportScript = path.resolve(process.argv[2]);
	const staging = await fs.mkdtemp(path.join(os.tmpdir(), `${slug}-share-`));
	try {
		await fs.symlink(path.join(titleDir, "img"), path.join(staging, "img"), "dir");
		const htmlPath = path.join(staging, stem + ".html");
		await fs.writeFile(htmlPath, shareSource(await fs.readFile(path.join(titleDir, "index.html"), "utf8")));
		const result = spawnSync(process.execPath, [exportScript, htmlPath], {
			cwd: path.join(path.dirname(exportScript), ".."), stdio: "inherit",
		});
		if (result.error) throw result.error;
		if (result.status !== 0) throw new Error("Share export failed");
		await sharp(path.join(staging, stem + ".png")).webp({ lossless: true }).toFile(path.join(titleDir, stem + ".webp"));
		for (const filename of await fs.readdir(path.join(staging, "modules"))) {
			const output = filename.replace(/^(\d+)-(.+)\.png$/, "$1-share-$2.webp");
			await sharp(path.join(staging, "modules", filename)).webp({ lossless: true })
				.toFile(path.join(titleDir, "modules", output));
		}
	} finally {
		await fs.rm(staging, { recursive: true, force: true });
	}
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
