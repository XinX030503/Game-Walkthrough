import { defineCollection } from "astro:content";
import type { CollectionConfig } from "astro/content/config";
import { file, glob } from "astro/loaders";
import { type ZodType, z } from "astro/zod";

type PostData = {
	title: string;
	published: Date;
	updated?: Date;
	draft: boolean;
	description: string;
	image: string;
	tags: string[];
	category: string | null;
	lang: string;
	pinned: boolean;
	author: string;
	sourceLink: string;
	licenseName: string;
	licenseUrl: string;
	comment: boolean;
	password: string;
	passwordHint: string;
	series: string;
	seriesOrder?: number;
	prevTitle: string;
	prevSlug: string;
	nextTitle: string;
	nextSlug: string;
};

type DynamicData = {
	published: Date;
	pinned: boolean;
	location: string;
};

type ProjectLink = {
	label: string;
	icon: string;
	value: string;
};

type ProjectData = {
	title: string;
	published: Date;
	draft: boolean;
	order?: number;
	description: string;
	image: string;
	tags: string[];
	link: ProjectLink[];
	status: string;
	lang: string;
};

type ContentCollection<T> = CollectionConfig<
	ZodType<T>,
	ReturnType<typeof glob>
>;

const postsCollection: ContentCollection<PostData> = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
	schema: z.object({
		title: z.string(),
		published: z.date(),
		updated: z.date().optional(),
		draft: z.boolean().optional().default(false),
		description: z.string().optional().default(""),
		image: z.string().optional().default(""),
		tags: z.array(z.string()).optional().default([]),
		category: z.string().optional().nullable().default(""),
		lang: z.string().optional().default(""),
		pinned: z.boolean().optional().default(false),
		author: z.string().optional().default(""),
		sourceLink: z.string().optional().default(""),
		licenseName: z.string().optional().default(""),
		licenseUrl: z.string().optional().default(""),
		comment: z.boolean().optional().default(true),
		password: z.string().optional().default(""),
		passwordHint: z.string().optional().default(""),
		series: z.string().optional().default(""),
		seriesOrder: z.number().optional(),

		/* For internal use */
		prevTitle: z.string().default(""),
		prevSlug: z.string().default(""),
		nextTitle: z.string().default(""),
		nextSlug: z.string().default(""),
	}),
});

const specCollection: ContentCollection<Record<string, never>> =
	defineCollection({
		loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/spec" }),
		schema: z.object({}),
	});

const dynamicCollection: ContentCollection<DynamicData> = defineCollection({
	loader: glob({ pattern: "**/*.md", base: "./src/content/dynamic" }),
	schema: z.object({
		published: z.date(),
		pinned: z.boolean().optional().default(false),
		location: z.string().optional().default(""),
	}),
});

const projectsCollection: ContentCollection<ProjectData> = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
	schema: z.object({
		title: z.string(),
		published: z.date(),
		draft: z.boolean().optional().default(false),
		order: z.number().optional(),
		description: z.string().optional().default(""),
		image: z.string().optional().default(""),
		tags: z.array(z.string()).optional().default([]),
		link: z
			.array(
				z.object({
					label: z.string(),
					icon: z.string().optional().default(""),
					value: z.string(),
				}),
			)
			.optional()
			.default([]),
		status: z.string().optional().default(""),
		lang: z.string().optional().default(""),
	}),
});

// ── P3 谷子图鉴（/p3-goods/）────────────────────────────────────────────
// 三个词表各是一个 JSON 数组（file 加载器把数组元素变成条目，id 取元素自身的 id 字段）；
// 套系一个文件一个 JSON，文件名即套系 id，款式（variants）内嵌在套系里。
// 字段说明见 src/content/p3-goods/README.md
const P3_GOODS_ROOT = "./src/content/p3-goods";

const p3Id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const p3CharactersCollection = defineCollection({
	loader: file(`${P3_GOODS_ROOT}/characters.json`),
	schema: z.object({
		id: p3Id,
		name: z.string(),
		nameJa: z.string(),
		nameEn: z.string().optional(),
		aliases: z.array(z.string()).default([]),
		// sees=S.E.E.S.；elizabeth=伊丽莎白（单独一类）；villain=反派团（Strega）；
		// coop=可发展社群的路人；velvet=天鹅绒房间的其他住人；other=其余
		group: z
			.enum(["sees", "elizabeth", "villain", "coop", "velvet", "other"])
			.default("sees"),
		order: z.number().default(0),
		bangumi: z.number().optional(),
	}),
});

const p3WorksCollection = defineCollection({
	loader: file(`${P3_GOODS_ROOT}/works.json`),
	schema: z.object({
		id: p3Id,
		name: z.string(),
		nameJa: z.string(),
		short: z.string(),
		kind: z.enum(["game", "anime", "event", "anniversary"]),
		date: z.string().optional(),
		parent: z.string().optional(),
		bangumi: z.number().optional(),
		order: z.number().default(0),
	}),
});

const p3TypesCollection = defineCollection({
	loader: file(`${P3_GOODS_ROOT}/types.json`),
	schema: z.object({
		id: p3Id,
		name: z.string(),
		nameJa: z.string(),
		group: z.string(),
		order: z.number().default(0),
	}),
});

const p3SetsCollection = defineCollection({
	loader: glob({ pattern: "*.json", base: `${P3_GOODS_ROOT}/sets` }),
	schema: z.object({
		name: z.string(),
		nameZh: z.string().optional(),
		work: z.string(),
		type: z.string(),
		maker: z.string().optional(),
		seller: z.string().optional(),
		jan: z
			.string()
			.regex(/^\d{13}$/)
			.optional(),
		price: z.number().nonnegative().optional(),
		priceNote: z.string().optional(),
		release: z.string().optional(),
		releaseNote: z.string().optional(),
		announced: z.string().optional(),
		source: z.url(),
		images: z.array(z.string()).default([]),
		spec: z.string().optional(),
		note: z.string().optional(),
		variants: z
			.array(
				z.object({
					id: p3Id,
					characters: z.array(z.string()).min(1),
					name: z.string().optional(),
					price: z.number().nonnegative().optional(),
					image: z.string().optional(),
					note: z.string().optional(),
					// 按角色分售时每个款式自己的 JAN
					jan: z
						.string()
						.regex(/^\d{13}$/)
						.optional(),
				}),
			)
			.min(1),
	}),
});

export const collections: {
	dynamic: typeof dynamicCollection;
	posts: typeof postsCollection;
	spec: typeof specCollection;
	projects: typeof projectsCollection;
	"p3-characters": typeof p3CharactersCollection;
	"p3-works": typeof p3WorksCollection;
	"p3-types": typeof p3TypesCollection;
	"p3-sets": typeof p3SetsCollection;
} = {
	dynamic: dynamicCollection,
	posts: postsCollection,
	spec: specCollection,
	projects: projectsCollection,
	"p3-characters": p3CharactersCollection,
	"p3-works": p3WorksCollection,
	"p3-types": p3TypesCollection,
	"p3-sets": p3SetsCollection,
};
