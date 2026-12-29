// 仅在构建产物中为特典下载按钮生成 PNG，预览和灯箱继续使用 WebP。
import fs from "node:fs/promises";
import path from "node:path";
import { glob } from "glob";
import sharp from "sharp";
import { resolveSiteRoot } from "./site-root";

const pages = await glob(`${resolveSiteRoot()}/bonus/*/index.html`);
// 发布模板使用相对路径，限制为作品目录的长图和 modules 下的分图。
const downloadLink =
	/<a\b(?=[^>]*\sdownload\b)[^>]*\shref="((?:[\w-]+-shop-bonus-long|modules\/[\w-]+)\.webp)"/g;

let count = 0;
for (const page of pages) {
	const dir = path.dirname(page);
	const html = await fs.readFile(page, "utf8");
	const sources = new Set<string>();
	const updated = html.replace(downloadLink, (match, source: string) => {
		sources.add(source);
		return match.replace(/\.webp"$/, '.png"');
	});

	// 逐张处理，避免同时解码多张长图占用大量内存。
	for (const source of sources) {
		const file = path.join(dir, source);
		await sharp(file)
			.png({ compressionLevel: 4, adaptiveFiltering: true })
			.toFile(file.replace(/\.webp$/, ".png"));
		count++;
	}
	if (updated !== html) await fs.writeFile(page, updated);
}
console.log(`Generated ${count} bonus PNG downloads.`);
