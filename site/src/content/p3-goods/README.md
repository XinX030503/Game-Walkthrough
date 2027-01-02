# P3 谷子图鉴数据

页面在 `/p3-goods/`，由 `siteConfig.pages.p3Goods` 控制。默认开启。如需临时关闭，可在构建时设置环境变量 `PUBLIC_PAGES_P3GOODS=false`。

## 结构

一个**套系**（一个商品，或一整套盲盒）对应 `sets/` 下的一个 JSON 文件，文件名就是套系 id。套系里的每个角色或图案是一个**款式**（`variants`）。页面里列出的都是款式，角色页、作品页、类型页统计的也是款式数。

| 文件 | 内容 |
| --- | --- |
| `characters.json` | 角色：中、日、英文名，搜索别名，Bangumi 角色 id |
| `works.json` | 作品（Reload、Episode Aigis 等）。`parent` 表示附属关系，父作品的页面会包含子作品的款式 |
| `types.json` | 谷子类型，`group` 是大类 |
| `sets/*.json` | 套系和它的款式 |

字段定义在 `site/src/content.config.ts`（Zod schema），读取和校验在 `site/src/utils/p3-goods-utils.ts`，页面在 `site/src/pages/p3-goods/`。

## 添加一个套系

1. 在 `sets/` 新建 `<id>.json`。id 用小写字母、数字和连字符。
2. 填写套系字段和 `variants`。`name`、`work`、`type`、`source`、`variants` 必填。查不到的字段（价格、JAN、发售日）直接省略，不要猜；拿不准的地方写进 `note`。
3. 图片放在 `site/public/p3-goods/sets/<id>/`，WebP，长边不超过 1000px。套系图写进 `images`，款式自己的图写进款式的 `image`。款式没有单独的图时，用套系首图，卡片上会标「套系图」。
4. 跑一次 `astro build`。引用了不存在的角色、作品、类型，套系内款式 id 重复，图片路径找不到，都会在构建时报错并指出是哪个套系。

```json
{
  "name": "P3R 缶バッジセット",
  "nameZh": "P3R 吧唧套装（Episode Aigis）",
  "work": "p3r-ea",
  "type": "badge",
  "price": 1760,
  "release": "2024-09-26",
  "source": "https://p-ch.jp/news/15631/",
  "images": ["/p3-goods/sets/p3r-episode-aigis-can-badge-set/product.webp"],
  "variants": [{ "id": "set", "characters": ["aigis", "metis", "makoto-yuki"], "name": "套装（4 枚）" }]
}
```

## 数据来源

- 现有 153 个套系（616 个款式）全部来自官方或正版授权渠道，地址在每个套系的 `source` 里，包括：
  - Persona Channel（`p-ch.jp`）的官方周边新闻（覆盖 P3R、Episode Aigis、P3 20 周年、P3P 重制版、P3D 等）；
  - Good Smile Company（`goodsmile.info`）、Alter（`alter-web.jp`）、OrchidSeed（`orchidseed.co.jp`）的官方商品档案（覆盖 P3 原版、P3 FES、P3 剧场版、P3D 的手办、figma、黏土人与毛绒）；
  - AMNIBUS（`amnibus.com`）的正版授权谷子档案（覆盖 P3 原版、P3P、P3D 及 P3R × ROUND1 联动）。
- 商品名、价格、发售日、规格照官方原文（日文）抄录，中文说明写在 `nameZh`、`seller`、`note`；仅标税前价的旧作手办在 `priceNote` 中保留原标价。
- JAN 取自官方页面或 ebten / 寿屋 / 万代购买链接中的 13 位数字。
- 图片取自对应官方页面，转为 WebP（长边不超过 1000px）仅用于图鉴展示。
- 采集用项目根目录的 `./crawl`。

## 已知缺口

- 仅收录主角团（S.E.E.S. 10 人）与梅蒂斯相关款式；纯配角（如伊丽莎白、望月绫时、史特雷加）或纯非角色道具（如 1/1 召唤器、纯校徽日用品、攻略本/原声带/食品饮料）未录入。若某套系同时包含主角团与非主角团角色，已在 `note` 中说明。
- P3P 女主人公（汐见琴音）尚未加入 `characters.json`，因此 P3P 仅收录含结城理或主角团成员的款式。
- 早期 2006–2016 年间的非手办类线下/景品老谷子（如一番赏、剧场版影院物贩、早期游戏店特典等）仍有继续补充的空间。
- 部分盲盒/合影套系因官方未提供单品图，暂用套系首图并标注「套系图」。

## 浏览与收集

开启图鉴后，可从顶部导航栏独立分类「谷子图鉴」或首页置顶的「P3 谷子图鉴专区」进入。点击顶部数字可浏览角色、作品、套系和类型索引。手机上点「角色 / 作品 / 类型」展开筛选。

- 同组多选取并集，不同组取交集。按钮数量随其他组的选择更新。父作品包含全部下级作品。
- 选择套系或输入关键词可进一步缩小范围。空格分隔的关键词须全部匹配，支持中日英文名称、别名、厂商和 JAN。复制地址可分享筛选条件。
- 每款的收集标记以 `套系 id/款式 id` 为键，保存在当前浏览器的 `localStorage` 中。改名时请尽量保持这两个 id 稳定。清除站点数据会删除记录，记录不会在设备之间同步，也不会写入分享链接。
- 「已收集」「未收集」的数量基于当前筛选结果。再次点选会取消该筛选，重置筛选不会清除收集记录。
