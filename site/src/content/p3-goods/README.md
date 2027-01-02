# P3 谷子图鉴数据

页面在 `/p3-goods/`，由 `siteConfig.pages.p3Goods` 控制。默认开启。如需临时关闭，可在构建时设置环境变量 `PUBLIC_PAGES_P3GOODS=false`。

## 结构

一个**套系**（一个商品，或一整套盲盒）对应 `sets/` 下的一个 JSON 文件，文件名就是套系 id。套系里的每个角色或图案是一个**款式**（`variants`）。页面里列出的都是款式，角色页、作品页、类型页统计的也是款式数。

| 文件 | 内容 |
| --- | --- |
| `characters.json` | 角色：中、日、英文名，搜索别名，所属分类 `group`，Bangumi 角色 id |
| `works.json` | 作品和主题（Reload、Episode Aigis、25 / 30 周年、P5X 联动等）。`parent` 表示附属关系，父作品的页面会包含子作品的款式 |
| `types.json` | 谷子类型，`group` 是大类 |
| `sets/*.json` | 套系和它的款式 |

字段定义在 `site/src/content.config.ts`（Zod schema），读取和校验在 `site/src/utils/p3-goods-utils.ts`，页面在 `site/src/pages/p3-goods/`。

### 角色分类

`characters.json` 的 `group` 把角色分成六类，顺序和显示名定义在 `p3-goods-utils.ts` 的 `CHARACTER_GROUPS`：

| `group` | 显示名 | 收录范围 |
| --- | --- | --- |
| `sees` | S.E.E.S. | 主角团 10 人、P3P 女主人公（汐见琴音）、梅蒂斯 |
| `elizabeth` | 伊丽莎白 | 单独一类 |
| `villain` | 反派团 | Strega：榊贵隆也、白户阵、吉野千鸟 |
| `coop` | CoOp 路人 | 可发展社群（コミュニティ）的角色：望月绫时、法洛斯和 16 位社群对象。目前只有望月绫时和法洛斯核实到了官方周边，其余 17 人在索引页显示「暂无收录」 |
| `velvet` | 天鹅绒房间 | 伊格尔、希奥多 |
| `other` | 其他 | 几月修司 |

中文名取自 Bangumi 角色条目的信息框。法洛斯在 Bangumi 是望月绫时的别名，没有独立条目。

## 添加一个套系

1. 在 `sets/` 新建 `<id>.json`。id 用小写字母、数字和连字符。套系 id 和款式 id 是浏览器里收集记录的键，发布后不要再改。
2. 填写套系字段和 `variants`。`name`、`work`、`type`、`source`、`variants` 必填。查不到的字段（价格、JAN、发售日）直接省略，不要猜；拿不准的地方写进 `note`。
3. 图片放在 `site/public/p3-goods/sets/<id>/`，WebP，长边不超过 1000px。套系图写进 `images`，款式自己的图写进款式的 `image`。款式没有单独的图时，用套系首图，卡片上会标「套系图」。
4. 跑一次 `astro build`。引用了不存在的角色、作品、类型，套系内款式 id 重复，图片路径找不到，都会在构建时报错并指出是哪个套系。

```json
{
  "name": "P30th 主人公アクリルスタンド 8種",
  "nameZh": "P30th 历代主人公亚克力立牌（8 种）",
  "work": "p30",
  "type": "acrylic-stand",
  "price": 1980,
  "priceNote": "各1,980円（税込）",
  "source": "https://p-ch.jp/news/21781/",
  "images": ["/p3-goods/sets/p30-acrylic-stand-protagonists/lineup.webp"],
  "variants": [
    { "id": "makoto-yuki", "characters": ["makoto-yuki"], "jan": "4984995908946" },
    { "id": "p3p-heroine", "characters": ["p3p-heroine"], "jan": "4984995908953" }
  ]
}
```

- 一个套系有多种款式、只收其中几种时（例如历代主人公 8 种里只收 P3 的两种），在 `note` 里写明完整阵容。
- 按角色分售、每个款式有自己 JAN 的商品，把 JAN 写进款式的 `jan`（13 位数字），套系页的卡片上会显示；款式级的价格和备注用 `price`、`note`。
- 商品名、价格、发售日、规格照官方原文（日文）抄录，中文说明写在 `nameZh`、`seller`、`note`。

## 数据来源

地址在每个套系的 `source` 里，全部是官方或正版授权渠道：

- **Persona Channel**（`p-ch.jp`）的官方周边新闻，覆盖 P3R、Episode Aigis、P3 20 周年、P3P 重制版、P3D、25 / 30 周年的历代主人公商品、P3P × 楽天コレクション抽选等。
- **ATLUS D SHOP（カドスト，`store.kadokawa.co.jp`）**：30 周年官方周边和 P5X 实装纪念周边的商品页，JAN 取自页面或商品链接里的 13 位数字。
- **AMNIBUS**（`amnibus.com`）的正版授权谷子档案，覆盖 P3 原版、P3P、P3D 及 P3R × ROUND1 联动。
- **Good Smile Company**（`goodsmile.info`、`goodsmile.com`）、Alter（`alter-web.jp`）、OrchidSeed（`orchidseed.co.jp`）、壽屋的官方商品档案。
- **ヴィレッジヴァンガード**（`vvstore.jp`）：竹内龙介 × P30th 的商品页，含每款的 JAN 和尺寸。
- 图片取自对应官方页面，转为 WebP（长边不超过 1000px）仅用于图鉴展示。
- 采集用项目根目录的 `./crawl`。

## 已知缺口

- CoOp 路人分类里，除望月绫时和法洛斯外的 17 位社群对象还没有核实到官方周边，页面显示「暂无收录」。
- 只收有角色出现的商品。纯非角色道具（1/1 召唤器、纯校徽日用品、攻略本、原声带、食品饮料）不录。
- AMNIBUS 上还有未录入的商品：「描き下ろし アクティビティver.」的特大 / BIG 立牌和海报，以及 P3 原版 Ani-Art 的部分单品（T 恤、马克杯、按角色分售的文件夹和备忘板等）。
- P3P × 楽天コレクション抽选的 B 赏（3 种）和 D 赏（塔罗色纸 11 种）从官方图上认不出每个款对应哪个角色，没有收录。
- 30 周年威化饼干的 16 种角色卡没有逐张公布，只收了主视觉里能确认的 Reload 主人公。
- 2006–2016 年的非手办类老谷子（一番赏、影院物贩、早期通贩）仍有补充空间。
- 部分盲盒、合影套系官方未提供单品图，暂用套系图并标注「套系图」。

## 浏览与收集

从顶部导航栏「谷子图鉴」或首页置顶的「P3 谷子图鉴专区」进入。点击顶部数字可浏览角色、作品、套系和类型索引。手机上点「角色 / 作品 / 类型」展开筛选。

- 同组多选取并集，不同组取交集。按钮数量随其他组的选择更新。父作品包含全部下级作品。
- 角色按钮按分类分段。点分类名（S.E.E.S.、伊丽莎白、反派团……）全选或取消整类；地址 `/p3-goods/?group=villain` 可以直接带出整类。
- 选择套系或输入关键词可进一步缩小范围。空格分隔的关键词须全部匹配，支持中日英文名称、别名、分类名、厂商和 JAN（套系和款式都可以）。复制地址可分享筛选条件。
- 每款的收集标记以 `套系 id/款式 id` 为键，保存在当前浏览器的 `localStorage` 中。清除站点数据会删除记录，记录不会在设备之间同步，也不会写入分享链接。
- 「已收集」「未收集」的数量基于当前筛选结果。再次点选会取消该筛选，重置筛选不会清除收集记录。
