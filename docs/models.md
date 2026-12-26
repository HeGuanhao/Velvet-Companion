# 模型与衣柜资源指南

克隆仓库后，按 [README 的开发步骤](../README.md#开发与扩展)启动即可在浏览器中试穿。完整模型数据放在 `public/human/`，运行时的造型和着色器在 `src/`。预览和 Windows 发行包使用同一套代码。

## 从角色到画面

| 内容 | 入口 | 说明 |
| --- | --- | --- |
| 角色预设 | [looks.js](../src/looks.js) | `presets[0]` 为伊芙，`presets[1]` 为祁川。每个角色的 `clothes` 顺序为上衣、下装、鞋履。 |
| 身体与变形 | [资源清单](../public/human/manifest.json)、[actors.js](../src/actors.js) | `body.glb.gz` 存放身体网格，`shapes.bin.gz` 存放形变数据。`Actor.dress` 将设置应用到身体并装配各部件。 |
| 面部与眼睛 | [portrait.js](../src/portrait.js)、[materials.js](../src/materials.js) | 脸部细分、表情、妆容和虹膜着色。皮肤与眼睛纹理分别在 `skins/` 和 `eyes/`。 |
| 发型 | [hair.js](../src/hair.js)、[barber.js](../src/barber.js)、[layers.js](../src/layers.js)、[grooms.js](../src/grooms.js) | `sculptHair` 分派发型。男款中分、碎盖、三七分、背头对应 `flow_mid`、`flow_crop`、`flow_37`、`flow_back`。女款大波浪、马尾、锁骨卷对应 `flow_glam`、`flow_tail`、`flow_lob`。 |
| 发丝渲染 | [filaments.js](../src/filaments.js)、[fibres.js](../src/fibres.js) | 根据引导曲线生成发丝实例。引导点以毫米计，原点取双眼中线、眼高和眼球网格前沿，X 轴沿左右方向，Y 轴向上，Z 轴朝向面部前方。 |
| 穿搭与体型 | [catalog.js](../src/catalog.js)、[fit.js](../src/fit.js)、[textiles.js](../src/textiles.js) | 目录定义 ID 和默认色。装配时按体型调整网格和遮罩，再应用材质与印花。 |
| 鞋履与配饰 | [footwear.js](../src/footwear.js)、[jewelry.js](../src/jewelry.js) | 运行时生成几何体并随骨骼定位。 |
| 动作与镜头 | [poses.js](../src/poses.js)、[studio.js](../src/studio.js) | 骨骼姿势、点击互动、灯光与镜头。 |

## 查看基础网格

`public/human/proxies/` 中的 `.glb.gz` 是经 gzip 压缩的 GLB。以下命令把基础身体解压到本地工作目录，方便在支持 glTF 的软件中查看。替换输入文件和输出文件名即可查看服装分件。

```powershell
node -e "const f=require('node:fs'), z=require('node:zlib'); f.mkdirSync('.work',{recursive:true}); f.writeFileSync('.work/body.glb',z.gunzipSync(f.readFileSync('public/human/body.glb.gz')))"
```

基础网格在运行时才会叠加体型、发丝、鞋履和着色器。编辑网格时保留原始顶点对应关系、索引、骨骼权重、UV 和自定义属性。身体的 `_MH` 属性用于映射原始顶点。单独打开一个 GLB 时，游戏中的程序化部件由对应的 JavaScript 模块提供。

## 衣物分件与缩略图

仓库已经包含分件和缩略图。只有在改动相关资产时才需要重新生成。

1. 在 [tailor.js](../tools/tailor.js) 的 `options` 里配置基础套装、上衣和下装的 ID。执行 `npm.cmd run tailor` 会重写 [pieces.json](../public/human/pieces.json) 和相应的 `proxies/top_*.glb.gz`、`proxies/bottom_*.glb.gz`。直接编辑这些生成文件时，请先保留源文件副本。
2. 在 [catalog.js](../src/catalog.js) 注册可选项目。保持已有 ID 稳定，便于读取本机搭配。默认穿搭和商品分别在 [looks.js](../src/looks.js) 与 [game.js](../src/game.js)。
3. 执行 `npm.cmd run dev`。在终端给出的本地地址后加 `/tools/thumbs.html`，等待全部预览生成，点击「导出衣柜缩略图」。在项目根目录执行 `npm.cmd run thumbs -- "下载的 thumbs.json 路径"`，生成的 WebP 保存在 `public/thumbs/`。
4. 执行 `npm.cmd test` 检查装配和交互，执行 `npm.cmd run portable` 校验 [离线资源打包](../tools/portable.js)。用浏览器打开 `preview/Velvet.html` 可查看离线结果。

模型、纹理和依赖的来源见[素材记录](../ASSETS.md)与[第三方声明](THIRD-PARTY.txt)。
