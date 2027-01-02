import { type CollectionEntry, getCollection } from "astro:content";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { url } from "@/utils/url-utils";

/**
 * P3 谷子图鉴的数据入口。
 *
 * 两层数据：套系（sets，一个商品 / 一套盲盒）和款式（variants，套系里的单个角色或图案）。
 * 词表有三张：角色（characters）、作品（works）、谷子类型（types）。
 * 页面里列出的都是「款式」，每个款式指回自己的套系。
 */

export type P3Character = CollectionEntry<"p3-characters">;
export type P3Work = CollectionEntry<"p3-works">;
export type P3Type = CollectionEntry<"p3-types">;
export type P3Set = CollectionEntry<"p3-sets">;
export type P3Variant = P3Set["data"]["variants"][number];

export interface P3VariantItem {
	/** 全站唯一：<套系 id>/<款式 id> */
	key: string;
	setId: string;
	set: P3Set;
	variant: P3Variant;
	characters: P3Character[];
	work: P3Work;
	/** 本作品及所有上级作品，静态页和浏览器筛选共用。 */
	workIds: string[];
	type: P3Type;
	/** 款式自己的图；没有就回退到套系首图 */
	image: string | undefined;
	usesSetImage: boolean;
	/** 款式价格，没有就用套系价格 */
	price: number | undefined;
	/** 款式自己的 JAN；没有就是套系的 JAN */
	jan: string | undefined;
}

export interface P3Catalog {
	characters: P3Character[];
	works: P3Work[];
	types: P3Type[];
	/** 已按时间从新到旧排好 */
	sets: P3Set[];
	/** 已按套系顺序排好 */
	variants: P3VariantItem[];
	characterById: Map<string, P3Character>;
	workById: Map<string, P3Work>;
	typeById: Map<string, P3Type>;
	setById: Map<string, P3Set>;
}

/** 有独立索引页和详情页的三个维度；套系有自己的详情页 */
export const P3_FACETS = ["characters", "works", "types"] as const;
export type P3Facet = (typeof P3_FACETS)[number];

/** 角色分类，按显示顺序。伊丽莎白视为主角团一员，但单独成一类 */
export const CHARACTER_GROUPS = [
	{ id: "sees", label: "S.E.E.S." },
	{ id: "elizabeth", label: "伊丽莎白" },
	{ id: "villain", label: "反派团" },
	{ id: "coop", label: "CoOp 路人" },
	{ id: "velvet", label: "天鹅绒房间" },
	{ id: "other", label: "其他" },
] as const;
export type P3CharacterGroup = (typeof CHARACTER_GROUPS)[number]["id"];

export function characterGroupLabel(id: string): string {
	return CHARACTER_GROUPS.find((group) => group.id === id)?.label ?? id;
}

// Astro 以站点目录为工作目录（本地 dev 和 Cloudflare Pages 构建都是），public 在它下面。
// 不能用 import.meta.url 推这个路径：打包后它指向 dist 里的 chunk。
const PUBLIC_DIR = join(process.cwd(), "public");

function byOrder<T extends { id: string; data: { order: number } }>(
	a: T,
	b: T,
) {
	return a.data.order - b.data.order || a.id.localeCompare(b.id);
}

/** 套系的时间依据：发售时间优先，没有就用公布日期 */
function setSortDate(set: P3Set): string {
	return set.data.release ?? set.data.announced ?? "";
}

/** 从新到旧；同一时间的按 id 排，保证顺序稳定 */
export function sortSets(a: P3Set, b: P3Set) {
	return (
		setSortDate(b).localeCompare(setSortDate(a)) || a.id.localeCompare(b.id)
	);
}

function assertImageExists(path: string, where: string) {
	if (
		!path.startsWith("/p3-goods/sets/") ||
		path.includes("..") ||
		path.includes("\\")
	) {
		throw new Error(
			`[p3-goods] ${where}: 图片路径必须在 /p3-goods/sets/ 下（${path}）`,
		);
	}
	if (!existsSync(join(PUBLIC_DIR, path))) {
		throw new Error(`[p3-goods] ${where}: 找不到图片 public${path}`);
	}
}

/** 读取全部数据并校验引用关系；数据有问题时在构建期直接报错 */
export async function getCatalog(): Promise<P3Catalog> {
	const [characters, works, types, sets] = await Promise.all([
		getCollection("p3-characters"),
		getCollection("p3-works"),
		getCollection("p3-types"),
		getCollection("p3-sets"),
	]);

	const characterById = new Map(characters.map((c) => [c.id, c]));
	const workById = new Map(works.map((w) => [w.id, w]));
	const typeById = new Map(types.map((t) => [t.id, t]));
	const sortedSets = [...sets].sort(sortSets);
	const setById = new Map(sortedSets.map((s) => [s.id, s]));

	const workPaths = new Map<string, string[]>();
	for (const work of works) {
		const ids = [work.id];
		let parent = work.data.parent;
		while (parent) {
			const entry = workById.get(parent);
			if (!entry || ids.includes(parent)) {
				throw new Error(
					`[p3-goods] 作品 ${work.id}: 上级作品不存在或循环引用 "${parent}"`,
				);
			}
			ids.push(parent);
			parent = entry.data.parent;
		}
		workPaths.set(work.id, ids);
	}

	const variants: P3VariantItem[] = [];
	for (const set of sortedSets) {
		const d = set.data;
		const where = `套系 ${set.id}`;
		const work = workById.get(d.work);
		if (!work) throw new Error(`[p3-goods] ${where}: 未知的作品 "${d.work}"`);
		const type = typeById.get(d.type);
		if (!type)
			throw new Error(`[p3-goods] ${where}: 未知的谷子类型 "${d.type}"`);
		for (const p of d.images) assertImageExists(p, where);

		const seen = new Set<string>();
		for (const variant of d.variants) {
			if (seen.has(variant.id)) {
				throw new Error(`[p3-goods] ${where}: 款式 id 重复 "${variant.id}"`);
			}
			seen.add(variant.id);
			for (const id of variant.characters) {
				if (!characterById.has(id)) {
					throw new Error(
						`[p3-goods] ${where}/${variant.id}: 未知的角色 "${id}"`,
					);
				}
			}
			if (variant.image)
				assertImageExists(variant.image, `${where}/${variant.id}`);
			variants.push({
				key: `${set.id}/${variant.id}`,
				setId: set.id,
				set,
				variant,
				characters: variant.characters.map(
					(id) => characterById.get(id) as P3Character,
				),
				work,
				workIds: workPaths.get(work.id) ?? [work.id],
				type,
				image: variant.image ?? d.images[0],
				// 款式没有自己的图、而且套系里有多个款式时，用套系首图顶替并标出来；
				// 只有一个款式的套系，套系图就是商品图，不用标
				usesSetImage: !variant.image && d.variants.length > 1,
				price: variant.price ?? d.price,
				jan: variant.jan ?? d.jan,
			});
		}
	}

	return {
		characters: [...characters].sort(byOrder),
		works: [...works].sort(byOrder),
		types: [...types].sort(byOrder),
		sets: sortedSets,
		variants,
		characterById,
		workById,
		typeById,
		setById,
	};
}

export function getSetUrl(id: string): string {
	return url(`/p3-goods/sets/${id}/`);
}

/** 款式没有独立页面，指向套系详情页里对应的锚点 */
export function getVariantUrl(item: P3VariantItem): string {
	return `${getSetUrl(item.setId)}#${encodeURIComponent(item.variant.id)}`;
}

export function getFacetUrl(facet: P3Facet | "sets", id?: string): string {
	return url(`/p3-goods/${facet}/${id ? `${id}/` : ""}`);
}

/** 款式标题：有自己的名字就用它，否则用角色名 */
export function variantTitle(item: P3VariantItem): string {
	return (
		item.variant.name ?? item.characters.map((c) => c.data.name).join(" × ")
	);
}

/** 供前端筛选用的搜索文本（已转小写） */
export function variantSearchText(item: P3VariantItem): string {
	const names = item.characters.flatMap((c) => [
		c.data.name,
		c.data.nameJa,
		c.data.nameEn ?? "",
		...c.data.aliases,
		// 分类名也能搜到，比如「反派团」「CoOp」
		characterGroupLabel(c.data.group),
	]);
	return [
		item.set.data.name,
		item.set.data.nameZh ?? "",
		item.set.data.maker ?? "",
		item.set.data.jan ?? "",
		item.variant.jan ?? "",
		item.variant.note ?? "",
		item.type.data.group,
		item.work.data.nameJa,
		item.variant.name ?? "",
		...names,
		item.work.data.name,
		item.work.data.short,
		item.type.data.name,
		item.type.data.nameJa,
	]
		.join(" ")
		.normalize("NFKC")
		.toLowerCase();
}

export function formatYen(price: number): string {
	return `¥${price.toLocaleString("ja-JP")}`;
}

/** 某角色的全部款式（合影类不归到单个角色，所以每个款式至少有一个角色） */
export function variantsForCharacter(
	catalog: P3Catalog,
	id: string,
): P3VariantItem[] {
	return catalog.variants.filter((v) => v.characters.some((c) => c.id === id));
}

/** 某作品的全部款式；父作品包含子作品（例如 Reload 包含 Episode Aigis） */
export function variantsForWork(
	catalog: P3Catalog,
	id: string,
): P3VariantItem[] {
	return catalog.variants.filter((v) => v.workIds.includes(id));
}

export function variantsForType(
	catalog: P3Catalog,
	id: string,
): P3VariantItem[] {
	return catalog.variants.filter((v) => v.type.id === id);
}
