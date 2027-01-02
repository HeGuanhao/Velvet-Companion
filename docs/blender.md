# 绮遇的 Blender 工程

玩家和网页开发者可以直接使用仓库里的角色包和衣柜包。**0.4.9 的角色工程单独导出**，详见[角色导出与验证](../tools/blender/live/README.md)。调整定版五官、颈肩连接、基础发型和体型时用这条流程。下文的独立构建用于衣柜、原始适配网格、其余发型和试衣间。它不会重建 `cast-F.vlt` 或 `cast-M.vlt`。

## 准备环境

0.4.8 在 Windows x64、Blender 5.3.1、Node.js 24.13 和 Chrome 上验证。Blender 使用自带 Python 和 NumPy。扫描工具用 Playwright 启动临时浏览器，只读取本机开发服务，和玩家存档分开。

```powershell
npm.cmd ci --legacy-peer-deps
npm.cmd install --no-save --package-lock=false --legacy-peer-deps playwright@1.62.1
$env:VELVET_BLENDER = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
npm.cmd run models -- --room
```

- 如果 `blender` 已加入 PATH，可省略环境变量。若使用已有的 Playwright 安装，跳过第二行，设置 `$env:VELVET_PLAYWRIGHT` 指向该安装的 `node_modules\playwright`。浏览器默认使用本机 Chrome，`VELVET_CHROME` 可替换成 Playwright 支持的已安装浏览器通道。
- 只做人物和衣服时省略 `--room`，保留已有背景。需要用 CPU 渲染场景时加 `--cpu`。
- 每次构建会生成独立的 `.work/bake-*`，控制台第一行 `Isolated build` 显示本次路径。不要把长期维护的改动只留在临时构建目录。

| 相对本次构建目录 | 内容 |
| --- | --- |
| `.work/blender/edit/` | 20 个可编辑文件，使用 `--room` 加场景共 21 个 |
| `.work/blender/scenes.json` | 逐个重开工程后记录的对象、形态键与动作统计 |
| `.work/blender/base/`、`.work/blender/bake/` | 提取的版型和按资源拆分的临时数据 |
| `public/studio/wardrobe.vlt` | 游戏读取的 297 项运行数据 |
| `public/atelier.png` | 按需生成的 2880 × 1800 试衣间背景 |

0.4.8 保留了已有的试衣间背景，重算了房间入射光与显示变换。使用 Blender 5.3.1 将 20 个未修改的工程整体回导后，297 项中有 294 项逐字节相同，几何保持一致。两张脸部贴图和房间光照探针在重复烘焙时有细微采样差异。交付时以发布的模型包为准。

## 修改一款眉毛

1. 把 `edit/Brows.blend` 复制到项目根目录的 `my-edits` 文件夹。只放需要覆盖的文件，同一目录可以混合多个类别。
2. 在 Blender 里找 `eyebrow012` 对应的英气眉。编辑引导曲线的点，沿皮肤表面轻推眉峰或眉梢。保存时保留物体名、曲线数量、每根毛的六个控制点和属性。左右两边独立编辑。
3. 运行下列命令。程序在新目录重做基准数据，再以本次提供的场景覆盖对应内容。回导眉毛时，导出器把控制点的变化投到皮肤表面，通过 UV 坐标让毛发跟随捏脸。

```powershell
npm.cmd run models -- --edits .\my-edits
```

确认控制台出现 `297 verified records` 后，复制生成的 `public/studio/wardrobe.vlt` 到仓库同名位置，再启动试衣间。也可在干净的工作区让构建工具在验证后直接安装候选资源。

```powershell
npm.cmd run models -- --edits .\my-edits --install
npm.cmd run dev
```

`--install` 只替换仓库中的运行资源。默认不覆盖现有文件。下一次重建要继续传入自己的 `--edits` 目录，或将设计写进对应制作脚本。若目录里有 `Atelier.blend`，会自动启用场景渲染。

## 哪些内容可以回导

文件名和大小写沿用表中所列。下表省略了 `.blend`。只使用自己信任的工程，保存为独立文件，打包贴图，不嵌入脚本。回导会禁用自动执行，拒绝有外部引用或文本脚本的工程。

| 工程 | 建议的编辑方法 | 保留的约束 |
| --- | --- | --- |
| Figures | 选中对应角色的形态键，分别雕刻眼眶、鼻、颌、唇、躯干或四肢 | 导出各键与 Basis 的差值。保留基础网格、顶点顺序及键名。整体权重由游戏中的立体塑形、眼窝深度与肌肉线条控制 |
| Anatomy | 修改男女细分网格的 Modelling 层，检查锁骨、手腕和膝踝 | 保留 Limit 投影层、顶点顺序、UV 与角色标记。原有骨架、表情和捏脸共用绑定 |
| Knitwear | 调整 M07 开衫领尖、领带、门襟、贴袋及其他独立部件 | 跟随 Wardrobe 的衣身重新投影，保留部件标识、顶点顺序、材质和绑定信息 |
| Satin | 对照平面纸样和缝合后的外裙，调整香槟束腰裙的垂坠 | 保留十片结构、点序、形态键、腰口与下摆环线 |
| Brows | 修改眉毛控制点与半径 | 保留投射属性及点序，过大的位移会被拒绝 |
| FacialHair | 梳理上下睫毛与胡须，按毛根附近的局部朝向微调 | 保留附着三角形、权重和分类。胡茬底色遮罩由 [groom_face.py](../tools/blender/groom_face.py) 生成 |
| Relief | 编辑并重新打包两张 1280 × 1280 的 Non-Color 图片 | RGBA 分别存放微表面起伏、细纹噪声、唇纹与风化遮罩。保留独立 Alpha 通道 |
| Hair-M、Hair-F | 在对应款式集合内梳理发根、发梢和耳侧过渡束 | 使用局部控制点，保留集合标识及 `width_mm`、`tone`、`anchor`、`end`、`shoulder`、`tie` 和 `fibre_finish`。对象摆放位置只用于排列样品 |
| Wardrobe-M-top、Wardrobe-F-top、Wardrobe-M-bottom、Wardrobe-F-bottom | 编辑带 `pattern` 标记的衣片和 `Fit and balance`、`Tension and press` 两个形态键 | 烘焙当前求值后的表面，保留点序。名字以 `construction` 结尾的是结构示意，附属零件会在游戏中按身形重新定位 |
| Friday | 修改暗夜衬衫和周五松领衬衫共用的裁片、袖片、领座、扣件 | 保留材质槽、骨骼权重和对象名。输出时临时禁用骨架变换，游戏随后对玩家身形重新放码 |
| Loom | 编辑棉布、罗纹、丹宁、花呢、羊毛、绞花、针织、丝缎和丝绒的经纬线路径及粗细 | 保持各条线的顺序、点数和连续性。旧工程没有丝绒样布时，回导会补建。颜色由衣柜染色分区提供 |
| Hardware | 调整腰头及口袋零件的局部顶点 | 保留原网格行列数、顺序和附着数据 |
| Lasts、Hosiery | 调整鞋楦、鞋面、鞋底或袜口 | 维持每双鞋左右对应、鞋口和小腿的连接。游戏按体型再贴合 |
| Jewels | 编辑耳饰、项链、发带、眼镜、包袋、腕表和咖啡杯 | 保留材质槽、对象名、局部原点及 `part` 标记。眼镜、表带、提手与杯身的定位在游戏中计算 |
| Stage | 为两副骨架编辑循环姿势与互动控制曲线 | 24 帧/秒，姿势循环的第 0 帧与第 288 帧需相同。保留角色、动作属性和通道。手、脚与衣物接触在游戏中求解 |
| Atelier | 编辑房间、道具、材质、光线和相机，重新渲染 | 按 16∶10 构图，左中部留给人物。游戏使用渲染好的静态背景 |

衣柜里的材质、动态配色、部件贴合、视线和裁口细节由游戏补全。导出器读取指定数据，移动整排展品、换预览材质或改工作区布局通常不会改变游戏。新拓扑或全新款式要同步修改制作脚本和运行端，具体见[新增款式与穿模检查](models.md)。

## 原衣柜的发顶和眼睑

制作旧衣柜时，伊芙的 10 款发型共用 [eve_crown.py](../tools/blender/eve_crown.py) 中的发根调整。梳理 `Hair-F.blend` 时，从发缝附近向外观察轮廓，也要检查扎发转向后脑的位置。导回后跑[发型检查](../tests/studio-grooms.js)。测试从前往后取三组截面，每隔 4 毫米记录一次发束高度。每个位置取第四高的独立发束，避免一根碎发掩盖凹陷。测试比较两侧各 12、20、28 毫米处的平均高度与中间高度，差距达到 4.5 毫米时报告位置。

原工程中，祁川的下睑到脸颊的起伏在 `Figures.blend`，睫毛的附着和弧度在 `FacialHair.blend`，褶线和卧蚕的细微起伏在 `Relief.blend`。上眼睑的明暗还受[皮肤材质](../src/complexion.js)和眨眼幅度控制。改动后在「眉眼 → 眼部特写」分别检查睁眼、半闭和闭眼，再拖动上、下眼睑滑杆确认睫毛仍贴合眼睑。[面部测试](../tests/studio-face.js)覆盖睑缘附着和局部起伏。 0.4.9 的可见角色改用[角色包的眼睑与眨眼](../src/cast/lids.js)，请另行运行 `npm.cmd run test:cast` 并在实机核对。

## 检查结果

这些命令使用仓库当前的运行资源。图片、转身检查表和 `review.json` 会写入 `.work/blender/qa/` 下第二个参数对应的目录。可以把末尾的款式编号换成目录里的其他款式，省略编号即检查整组。

```powershell
node tools/blender/review.mjs zoom face-lod
node tools/blender/review.mjs face close-eyes hq eyes
node tools/blender/review.mjs face close-lips hq lips
node tools/blender/review.mjs brows brow-study hq jpeg density=70 M12 F05
node tools/blender/review.mjs hair groom-check nine M04 F01
node tools/blender/review.mjs top shirt-check poses M12
node tools/blender/review.mjs bottom seated-check sit F
node tools/blender/review.mjs gesture hands-check seated M01 F01
npm.cmd test
```

`zoom` 单独输出 `zoom.json`。[缩放检查](../tools/blender/zoom.mjs) 按两位角色、三个角度、睁眼与闭眼等三个时刻往返缩放，共检查 504 帧。用同一镜头、同一时刻、同样 121 像素的头宽比较两种精度，检查面部色差、眉毛的渐隐、睫毛与发丝的细节档位，并核对存档参数没有变化。

在试衣间拉近和拉远检查眉梢、虹膜、睫毛与发丝，再试一次拖动滑杆、撤销和保存。游戏按投影头宽切换面部网格，进入特写的阈值是 138 个物理像素，退出阈值是 108 像素。拖动时先预览，松开再更新完整模型。两个精度共用同一个角色存档。

## 制作链路

[rebuild.mjs](../tools/blender/rebuild.mjs) 先提取人体和发型数据，完成角色雕形后再按新体型提取服装版型。制作脚本输出 Blender 工程和二进制记录。[edits.py](../tools/blender/edits.py) 按场景名回导指定修改，[bundle.py](../tools/blender/bundle.py) 打包并压缩记录，[audit.py](../tools/blender/audit.py) 重开全部工程检查依赖。[library.js](../src/library.js) 把资源加载到共享的只读数据区。捏脸、动作和穿衣时修改的是各自的实例。

0.4.1 重新生成了 17 个人物、衣物和动作工程，再用 `--edits` 整体回导。两次生成的 114 份记录和压缩模型包逐字节一致，试衣间沿用原来的 `Atelier.blend`。

0.4.0 验收时，18 个未修改的工程整体回导，模型包逐字节一致。单独上移英气眉的一根毛尖后，只有该眉形的记录变化。房间是独立渲染，重复出图会有细微的采样差异。

## 0.4.8 的烘焙和试穿

- [室内探针](../tools/blender/room_light.py)从试衣间场景得到半浮点全景和 64³ 的 AgX 显示查找表。已有背景保留原有显示变换。人物在[试衣间渲染器](../src/studioLight.js)中计算环境反射、两组投影、半分辨率屏幕空间遮蔽与色调映射。缺少所需缓冲区或恢复图形上下文时采用保守配置，透明桌宠使用轻量光照。
- [织物](../tools/blender/surface.py)、[衣身接触](../tools/blender/contact.py)和[面部材质](../tools/blender/skin_maps.py)在实际回导后烘焙。颜色在游戏中按原染色区指定。环境遮蔽只记录局部遮挡，旋转人物时直接照明和高光仍会变化。
- [人体](../tools/blender/anatomy.py)在原网格上焊接、细分并增加局部起伏。两位搭档各有 214,050 个可编辑的细分顶点。游戏按屏幕上的头部宽度和可见部位切换精度，捏脸、动作和手势沿用原绑定。
- [布料预解算](../tools/blender/drape_solve.py)为每件服装保存静置形变。运动时仍使用骨骼、接触和遮挡修正。M07 开衫的 [13 个独立部件](../tools/blender/knitwear.py)与香槟束腰裙的[十片外裙](../tools/blender/gores.py)提供两种制作示例。跟进整件独立打版时用[逐款待办](../TODO.md)记录验收。

运行 `npm.cmd run preview:finish` 后，在本地浏览器打开 `preview/Velvet-Bake-Studio.html`。用数字 1 到 4 依次切换参考效果、窗光、烘焙和完整样衣，按住空格可临时切回参考效果。参考效果由新版程序模拟，严格比较请使用[两个版本的同机位画面](showcase.md)。在网页游戏地址后加 `?compareLight=1` 可比较同一套资源在不同灯光下的效果。

用 `npm.cmd run test:finish` 检查真实 WebGL 输出、桌宠透明背景及上下文恢复。要复验旧包回退，可运行 `npm.cmd run test:finish -- --legacy "旧版 wardrobe.vlt 的路径"`。检查资源记录的名称、长度、纹理通道和网格范围用 [inspectFinish.mjs](../tools/blender/inspectFinish.mjs)，正常重建会在发布资源前自动执行。

## 0.4.7 的套装和配饰

[首尔系列](../src/seoulEdit.js)包含 8 件上衣和 8 件下装。建模时要保留各自的单品标识。M04 的格衫腰结跟随牛仔裤，M05 的帽边在领口采样后绑定，F01 的裙褶和内衬随坐姿变化。回导后请检查成套搭配、拆穿、着色分区和坐姿。商城图来自游戏引擎的实际试装，替换模型后需同步更新单品与整套缩略图。

本版为配饰目录加入 4 款眼镜和 3 款包。检查 G03 时从侧面看外角和镜腿，检查 P01 时分别搭配短衫和厚外套，检查 P05、P08 时切换坐姿和打工状态。E01、E06、B02 和 B03 在[局部妆容](../src/beautyEdit.js)与[着色器](../src/powder.js)中定义，无需额外烘焙面部网格。

### 配饰与试戴

[饰品目录](../src/accessories.js)定义眼镜、包袋、腕表、项链和耳饰。试衣间列表、缩略图和 Windows 存档校验都读取这份目录。沿用已有款式的标识符。项链和耳饰沿用开关加款式的结构，取下后仍能记住之前选中的款式。

[镜框](../tools/blender/optics.py)和[包袋](../tools/blender/bags.py)分别放在 `Jewels.blend` 的 `Optical frames` 和 `Leather goods` 集合里。使用旧工程时请合并这两个集合。大黑框、墨镜、半框和无框在 [wearables.js](../src/wearables.js) 中贴合捏脸后的鼻梁与太阳穴。手持包以提手或掌心为定位点，坐姿按各自包身高度落地。

暮蓝斜挎包的肩带由 [sling.js](../src/sling.js) 生成，两个端点取自包扣的局部坐标。改动扣环时同步核对端点。肩带沿穿搭表面越过肩部，再跟随姿势和躯干调整。试装时请检查不同厚度的上衣、坐下、转身和咖啡店工作动作。工作服与个人造型均通过 [work.js](../src/work.js) 生成临时副本，个人造型打工时会收起占用手的包。

## 0.4.5 的眉形和手腕

`brows.py` 生成 13 款眉形，浓度超过 100% 后逐步显示额外的眉毛。斜切断眉在角色右眉留出一道斜缝，缩略图也使用这一侧。

手腕辅助骨骼只在加载动作包后生成。建模时保留原始骨架与权重，给动作工程增加姿势时无需为辅助骨骼编写轨道。

## 0.4.4 的衣片和配饰

四件新上衣各有独立的版型记录。短风衣和长风衣的衣身在 `Wardrobe-F-top.blend`，腰部以下的活动衣摆由[游戏代码](../src/tails.js)沿玩家实际体型和内搭生成。编辑时先检查腰部接缝，再检查站立和坐下的侧面。

[配饰部件](../tools/blender/carry.py)由 [goldsmith.py](../tools/blender/goldsmith.py) 创建，保存在 `Jewels.blend` 的 `Accessories + café` 集合中。新增部件 `surf`、`ivory`、`classic` 和 `latte` 与原有饰品合成一份 `jewels` 记录。修改旧版工程时，先从当前模板保留新增的四个对象，再替换原来编辑过的部件。不要直接用旧版整份饰品工程覆盖新版。

换装手势由 [fitting.js](../src/fitting.js) 计算，工作动作由 [workMotion.js](../src/workMotion.js) 驱动。改模型后请同时检查抬腕、伸手提包、递杯和迈步，在不同体型下观察手掌与道具、表带与袖口、鞋底与地面的接触。

## 0.4.3 的发丝和袖肘检查

男发和女发分别从 [mens.py](../tools/blender/mens.py) 和 [eve.py](../tools/blender/eve.py) 生成。发根、鬓角和碎发的收尾逻辑见 [hair_finish.py](../tools/blender/hair_finish.py)。先确认整束的方向和发量，再检查边缘碎发。对照正面、两侧、斜后、背面和发顶，尤其留意耳朵大小变化后的间距。远景还需看 [filaments.js](../src/filaments.js) 中的发丝覆盖率。

长袖在试穿时由 [bindElbows](../src/sleeves.js) 根据上臂、前臂和袖管半径分配弯曲权重。连续裁片的西装在肘部局部平滑，独立袖片保留原有接缝。[近景细分](../src/clothLOD.js)同步限制弯折处的曲面偏移。调整时检查两个精度，避免只在特写下正常。

`npm test` 会运行[袖肘回归](../tests/sleeves.js)。带驳领的长袖自动参加，取三种体型、所有静态姿势、双臂和两档网格，检查肘部附近的布面是否因动作新增相交。测试排除共边三角形和静止时已有的接触，不能覆盖任意动作插值或所有配饰。
