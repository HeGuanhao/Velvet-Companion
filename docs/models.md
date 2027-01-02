# 角色、衣柜与穿模检查

按 [README 的开发步骤](../README.md#开发与扩展)启动试衣间。网页和 Windows 使用相同的角色包。[伊芙](../public/studio/cast-F.vlt)和[祁川](../public/studio/cast-M.vlt)包含可见的身体、头部、眼睛、眉睫、默认发型引导线和形变。保留[适配网格和骨架](../public/human)用于旧衣柜、动作与体型控制。[衣柜包](../public/studio/wardrobe.vlt)提供衣物、发束、织物及动作数据。详见[角色导出](../tools/blender/live/README.md)和[衣柜回导](blender.md)。

## 已有版型的升级

0.4.9 沿用的衣柜包含 42 件上装、28 件下装，各自有静置布料形变和近距遮蔽。改现有款时保留款式 ID 与染色区，参照[逐件打版计划](../TODO.md)更新。共用版型依然控制尺寸和遮挡。独立部件按衣身重新绑定，参考 [M07 开衫](../src/knitwear.js)和[香槟裙外裙](../src/biasCut.js)。制作步骤在 [Blender 指南](blender.md)。

1. 修改衣身或衣片后运行 `npm.cmd run models`，核对新的 `contact_`、`drape_` 与 `shape_` 记录。更换面料时同时检查物理参数、织纹和染色，修改几何后重烘焙遮蔽。
2. 对试穿副本安装候选资源后，以 `npm.cmd run preview:finish` 检查正面、侧面、背面、近景和配色。在衣摆收入裙腰时特别检查坐姿的侧腰，见[裙腰测试](../tests/seatedHems.js)。
3. 运行 `npm.cmd run test:cast:all` 检查两位新角色的衣柜组合，运行 `npm.cmd test` 检查旧版型的贴合与游戏规则。用 `npm.cmd run test:finish` 和 `npm.cmd run test:studio` 复测实际渲染和操作。

## 新增款式

先看 [garments.js](../src/garments.js) 的 `blocks` 与 `collection`。相同剪裁只换颜色，优先在 [dyes.js](../src/dyes.js) 里提供自由配色或色组。颜色不生成商品，玩家已拥有的版型可重复换色。

如果新款沿用已有网格，在 `collection` 增加一个独立 ID，可复用骨骼、身体遮罩与接触算法。加入在售目录后需要重新烘焙，补齐预览图并重建客户端。例如下面的男款棉质长裤沿用西裤基础网格，改用直筒截面。这段示例没有加入在售目录。

```js
garment('bottom_city','都市直筒裤','#514c48',1,'trousers','cotton',{
  source:'bottom_tailored',leg:'straight',ease:[0,14],fold:.88,price:75,
  tags:['长裤','休闲']
}),
```

| 字段 | 如何选择 |
| --- | --- |
| `id`、`gender`、`source` | 上衣用 `top_`，下装用 `bottom_`。0 为伊芙，1 为祁川。基础分件见 [pieces.json](../public/human/pieces.json)。沿用原 ID 会影响现有存档和所有权，新增款要用唯一 ID。 |
| `cut`、`layer` | 从版型继承衣身和腰头的关系。`outer` 覆盖腰头，`tucked` 收入腰头，`short` 留出腰腹，`lower` 属于下装。 |
| `ease`、`fold`、`yarn` | 双值数组分别为衣身和袖管或裤管的放量，单位毫米。`fold` 调褶量，`yarn` 提供织纹、粗糙度和接触间距。新增面料时同时维护 [clearance.js](../src/clearance.js) 的面料参数。 |
| `wrist`、`sleeve` | 已有长袖可以像周五松领衬衫一样用 `wrist:{ease:2,taper:.125}`。前者是腕部放量（毫米），后者是按半径收窄的比例。袖口车线随手腕定位。需要把短袖接成长袖时，在 [sleeves.js](../src/sleeves.js) 复用袖口环并沿肘腕延伸，可选 `fitted`、`straight` 和 `lantern`。 |
| `hemInset`、`waistInset`、`hemSweep` | 下摆内收和腰省配合使用，单位为毫米。只放宽下摆时用 `hemSweep`。侧缝改动应在 [drape.js](../src/drape.js) 记录站、坐姿之前完成，避免切换动作后回到旧轮廓。 |
| `structured`、`poloCollar` | 短外套可用 `structured:true` 将胸省过渡到两侧袖窿，避免胸前局部隆起。网织衫用 `poloCollar:true` 沿领口做翻领。领座、驳领和肩线可参考 [collars.js](../src/collars.js)。 |
| `leg`、`aboveKnee` | 在 [trousers.js](../src/trousers.js) 中按裤脚、小腿、膝盖、大腿分别定义半宽和半深。`pressed` 是修身西裤，`parallel` 是垂感阔腿，`utility` 是工装，`track` 是束脚。`aboveKnee` 按膝关节上方的毫米数裁短。 |
| `openChest`、`cropBelow` | 开领可指定从颈部向下补回的身体表面深度，短外套可指定从颈部向下的裁切距离。两者单位为米。 |
| `finish`、`edge`、`lapel` | 指定面料细节和立体部件。平驳领用 `notch`，戗驳领用 `peak`。纽扣、门襟、翻领和袖口见 [trimmings.js](../src/trimmings.js)、[tailoring.js](../src/tailoring.js) 与 [edging.js](../src/edging.js)。 |
| `collar`、`notch` | 立领高度以米计。`notch` 的两个值分别是前领缺口的半宽和深度。棒球服采用 `[.017, .010]`，内外两层共用开口和骨骼权重。 |
| `sleevePanel` | 纵向拼袖设为 `true`，沿手臂的弯折方向插值。横条设为 `'band'`，用前臂局部平面。两者都从 [drape.js](../src/drape.js) 获取坐标，在 [collection.js](../src/collection.js) 里定义颜色与车线。 |
| 面料图案 | 所有有袖上衣都在绑定姿势下计算袖管坐标。袖子的两条径向轴决定环向角度，骨骼权重区分衣身和袖片，弯肘后仍沿用布料上的坐标。[textiles.js](../src/textiles.js) 按局部周长调整星光与蔷薇的宽度。新增交错印花时请用偶数列，使内侧接缝两边的大小和节奏连续。 |
| `zones`、`zoneNames` | 只向玩家展示已有几何或材质通道的区域。先在 [collection.js](../src/collection.js) 或部件材质中接入通道，再给默认色和中文名。自定义 `zones` 会替代版型默认区域。 |
| `match` | 上衣可指定推荐下装和主色，例如 `match:['bottom_wide','#343039']`。下装须属于同一角色。[按图搭配](../src/dyes.js) 在编辑器中只替换下装与主色，保留其他分区。用户可撤销，清单对未解锁单品分别计价。 |
| `tags`、`price` | 一个单品可属于多个分类。无标签时 [wardrobe.js](../src/wardrobe.js) 按版型和面料推导。未指定价格时按版型计价。初始穿搭与鞋履免费。 |

首尔系列的立体零件见 [seoulDetails.js](../src/seoulDetails.js)，布面花纹、缝线和颜色通道见 [seoulFinish.js](../src/seoulFinish.js)。给新系列的上衣和下装加上同名标签即可筛选。测试试穿时也要试一次从有自定义配色的下装切到推荐款，再撤销并保存。

若需要全新拓扑，保留身体顶点引用、骨骼权重、UV、遮罩与原始索引。按 [tailor.js](../tools/tailor.js) 的 `options` 组织基础套装，执行 `npm.cmd run tailor` 会重写分件清单和对应的压缩 GLB。改动前先保存源文件。新分件的 ID 应在清单中存在，派生款通过 `source` 复用它。

### 从版型到游戏

[scan.mjs](../tools/blender/scan.mjs) 在标准体型上提取服装基准点。[wardrobe.py](../tools/blender/wardrobe.py) 在 Blender 中生成衣片和形态键，在 [couture.js](../src/couture.js) 按版型传递到玩家的衣服上。袖口细分改变了顶点序号时，用附近的基准点插值。

暗夜衬衫与周五松领衬衫另用 [Friday 工程](../tools/blender/friday.py) 的实物裁片、领座和扣件。[shirts.js](../src/shirts.js) 按相邻锚点插值贴合，再接入原有的配色、图案和动作。若改变裁片、材质槽或骨架，请一起修改导出与装配代码。所有款式都要检查原色、浅色与自定义配色。

礼服的胸前衬片与立体领结共用领口定位。修改时请一起检查 [tailoring.js](../src/tailoring.js) 中的衬片、[trimmings.js](../src/trimmings.js) 中的领结与 [edging.js](../src/edging.js) 中的材质。分区 37 是衬片，38 是领结。两者沿各自的曲面走纹，染色跟随衬衫与领饰。用浅色衬衫配深色领结，分别检查正面、侧面、后颈以及坐下后的接缝。

## 共用的贴合与遮挡流程

1. [actors.js](../src/actors.js) 先还原姿势、装配人体和服装。[fit.js](../src/fit.js) 同步体型变化，按截面找到腰头，处理塞衣、外套覆盖和露肤边界。只移除确定被衣物覆盖的面，开领和裁短时恢复完整三角形。 [角色表面](../src/cast/surface.js)将衣柜的遮挡转换到新身体，按新头颈的接缝配重。
2. [subdivide.js](../src/subdivide.js) 与 [drape.js](../src/drape.js) 在弯折、裁口等位置细分并插值骨骼权重。织纹沿布片坐标走。肘、膝和坐姿产生的压缩交给局部形变，裤线、侧缝、口袋和脚口分别处理。[clothLOD.js](../src/clothLOD.js) 在近景细分衣片，关联 UV 切口两侧的同位顶点，保留各自的纹理坐标。检查低粗糙度面料时，旋转肩背和袖管，观察高光过渡。
3. [surface.js](../src/surface.js) 用空间索引在当前姿势上查询身体、腰头和腿部表面。[clearance.js](../src/clearance.js) 根据布料厚度确定间距，以放量限制最大位移，按软硬程度平滑邻点。立领增加一段从上胸指向颈部的采样轴，避免躯干轴向后穿出颈部。修正从姿势空间反算回衣片，附加部件按锚点跟随。换姿势前撤销前一份修正，同次装配按姿势缓存，重新装配时清空。
4. [contacts.js](../src/contacts.js) 分别处理掌心、手指、腰侧、膝盖和地面的接触。项链使用 [jewelry.js](../src/jewelry.js) 采样上衣和立体领片。新增突出领结或围巾时应检查它是否进入可采样的表面。
5. 裙装由 `closed` 启用不透明内衬与开口遮挡，`paired` 指示并腿坐姿。坐下会切换裙面和褶线，[lining.js](../src/lining.js) 同时约束全身与鞋履镜头。新裙装需要从正面、左右、后方和低位镜头验收。

这套方法是按姿势做近似接触。面料参数是造型用的间距和权重。长披风、悬空配件、极端动作和全新拓扑仍需检查自相交、动作中间帧和边界，现有测试只覆盖已定义的样本。

### 风衣、工作服和配饰

- **外层衣摆**。短款与长款共用 [tails.js](../src/tails.js)。站立时，[coatRoom.js](../src/coatRoom.js) 从实际下装和凸起的口袋采样，按高度和周向插值得到净空。在需要留量的位置放开衣片，保留其余区域的垂直轮廓。坐下时，[seatCoat.js](../src/seatCoat.js) 使用腿面、裙面与口袋的深度分布铺设衣摆，长出的部分顺地面弯折。长款敞开时，[coastDetails.js](../src/coastDetails.js) 记录左右门襟底端的网格顶点。衣摆跟随这些点的实际位置，修正幅度沿衣片逐渐减小。[接缝测试](../tests/fittings.js) 会检查站立、坐下再起身时的接点距离。新增风衣时同时测试宽裤、贴身裤和裙子。
- **独立佩戴栏**。在 [accessories.js](../src/accessories.js) 定义栏位和稳定编号，使用 [wearables.js](../src/wearables.js) 定位实物，按需在 [fitting.js](../src/fitting.js) 添加手部目标。腕表用 [wrist.js](../src/wrist.js) 测量手腕截面。换配饰要验证原款卸载、快速连点、坐姿、手持物共存，以及退出游戏重开后的状态。新栏位也要验证 Windows 存档的读取和过滤。
- **工作服**。[work.js](../src/work.js) 根据兼职编号及角色复制装扮，临时借用衣服与道具。工作中使用 [workMotion.js](../src/workMotion.js) 的动作，到期重新显示日常造型。请同时检查切换角色、跨次启动、到期未领取、工作预览退出。不要将借用的工作服写入玩家的付费清单或已购目录。
- **翻页**。[pages.js](../src/pages.js) 从当前角色的目录拼出上衣、下装、鞋履、商城套装及工作服，再筛选和分页。单品卡片保留未筛选目录中的原始索引，新款应在「全部」和对应分类中指向同一件衣服。

按 [Blender 文档](blender.md#准备环境) 安装 Playwright 和 Chrome 后，运行 `npm.cmd run test:studio` 即可单独检查试衣间操作。脚本用内存数据模拟 Windows 消息和兼职时钟，用真实 WebGL 场景检查目录、试戴、上班时重启、换人、双人对比、退出预览、下班换回和领取报酬。测试不需要启动 Windows 客户端或打开玩家存档。

## 发型、脸部和动作

- [默认造型](../src/looks.js)与[定妆](../src/faces.js)共用捏脸字段。[角色加载器](../src/cast/library.js)检查形变与网格数据，[角色装配](../src/cast/player.js)负责连接骨架、头部与身体。修改字段时同步检查网页存档、[Windows 规则](../desktop/ProfileRules.cs)和预览撤销。
- [面部细分](../src/cast/portrait.js)依据脸在屏幕上的大小切换三档细节，边界与颈部保持连接。[眼睑](../src/cast/lids.js)与[材质](../src/cast/finish.js)处理睑缘、肤色、妆容和眼睛。检查近景和远景的轮廓，特别留意眨眼、转头和极端捏脸值。
- [发束与眉毛](../src/cast/groom.js)处理两款定版发型和眉形。[hair.js](../src/hair.js) 读取衣柜发型，[earContour.js](../src/earContour.js) 追踪耳廓，[filaments.js](../src/filaments.js) 处理发梢、肩部接触与远景覆盖。见[发型图鉴](hairstyles.md)。
- [choreography.js](../src/choreography.js) 读取 Blender 的骨骼姿势与互动节奏。[poses.js](../src/poses.js)、[motion.js](../src/motion.js) 和 [standing.js](../src/standing.js) 将动作应用到实际身形。手掌、指尖和脚底的最终位置还受衣物与接触约束影响。测试默认与极限体型，留意动作中间帧、桌面窗口边缘和恢复待机的衔接。

## 查看基础网格

`public/human/proxies/` 中的 `.glb.gz` 是经 gzip 压缩的 GLB。以下命令把基础身体解压到本地工作目录，方便在支持 glTF 的软件中查看。替换输入文件和输出文件名即可查看服装分件。

```powershell
node -e "const f=require('node:fs'), z=require('node:zlib'); f.mkdirSync('.work',{recursive:true}); f.writeFileSync('.work/body.glb',z.gunzipSync(f.readFileSync('public/human/body.glb.gz')))"
```

基础网格在运行时才会叠加体型、发丝、鞋履和着色器。编辑网格时保留原始顶点对应关系、索引、骨骼权重、UV 和自定义属性。身体的 `_MH` 属性用于映射原始顶点。单独打开一个 GLB 时，游戏中的程序化部件由对应的 JavaScript 模块提供。

## 生成预览与验收

1. 执行 `npm.cmd run dev`，在本地地址打开 `/tools/thumbs.html`。等预览生成，点击「导出衣柜缩略图」，执行 `npm.cmd run thumbs -- "下载的 thumbs.json 路径"`。
2. [预览清单](../tools/thumbnail-keys.js) 由目录、发型、脸型、眉形和胡须生成，导入与离线打包共用。移除单品时同步处理旧存档迁移和废弃图片。运行 `npm.cmd test` 复查目录、游戏币、体型与穿搭。
3. [装配测试](../tests/fit.js) 覆盖 13,680 组搭配与体型、109,440 次定格姿势和 30,096 次互动检查。[版型检查](../tests/details.js)还会比较袖管收窄幅度、腰部和下摆间距，以及坐下再站起后的衣身轮廓。另有[躯干深度检查](../tests/visibility.js)、[裙摆视线检查](../tests/coverage.js)、[项链检查](../tests/pendant.js)与[手臂动作检查](../tests/motion.js)。[领口与拼袖测试](../tests/cloth.js)检查三档体型下的前领开口、斜口袋、白色袖条和平行拼片，并在八个定格姿势下比较后领与身体的深度。
4. 执行 `npm.cmd run portable`，离线打开 `preview/Velvet.html`。依次试男女两套捏脸、发型、服装、鞋履和动作。再按 [Windows 构建说明](windows.md) 测试桌面窗口。本机的购买和存档规则从目录生成，改过目录后要重建客户端。

## 造型参考

[男士西装](https://www.julesb.com/product/boss-virgin-wool-h-jeckson-2pcs-224-suit-844968)、[女款单排扣西装](https://www.marksandspencer.com/single-breasted-blazer-with-wool/p/clp60690151)和[戗驳领礼服](https://cadandthedandy.com/products/single-breasted-peak-lapel-dinner-suit-in-black-barthea-1)用于观察领面宽度、领尖方向和口袋位置。运动、夏日款参考了[打褶短裤](https://www.lyst.com/clothing/krost-pleated-shorts/)、[运动裤](https://www.nordstrom.com/s/loose-fit-nylon-track-pants/9041353)、[短袖翻领衫](https://www.neimanmarcus.com/p/onia-mens-linen-knit-short-sleeve-camp-shirt-prod287440171)与[罗纹背心](https://www.reddress.com/products/z-supply-white-cotton-jaidynn-whipstitch-rib-tank)的剪裁。

权重与遮挡的设计也参考了 ZEPETO 的[服装绑定](https://docs.zepeto.me/studio-guide/3d-rigging-clothing)和[遮罩指南](https://docs.zepeto.me/studio-guide/3d-masking)。这些公开资料用于观察和学习，发行包内的模型与素材来源见[素材记录](../ASSETS.md)和[第三方声明](THIRD-PARTY.txt)。

### 海岸衣橱参考

- 祁川的叶纹衬衫、罗纹背心与蓝色运动镜片参考 [Rockstar 公布的街景与穿搭画面](https://www.rockstargames.com/VI/media/screenshots)，分别观察翻领、领圈和镜腿的轮廓。
- 伊芙的两件风衣参考 [Vogue 的卡其短风衣搭配](https://www.vogue.com/article/kylie-jenner-trench-coat-fall-style)和 [Marie Claire 的长风衣造型](https://www.marieclaire.com/fashion/celebrity-style/kylie-jenner-hailey-bieber-khy-trench-coat-belted-bag/)。手包参考 [Vogue 的巴黎穿搭图片](https://www.vogue.com/article/kylie-jenner-minimalist-paris-wardrobe)。图像只作剪裁、材质和搭配参考，模型和纹样在项目内制作。

### 首尔系列第二辑

[服装定义](../src/seoulEdit.js)为每件单品记录 `edition`。上衣的 `match` 指向同编号的下装，`shoe` 指向同一角色的免费鞋。衣柜和[商城](../src/boutique.js)从同一组单品计算待支付金币。套装编号仅用于查找和试穿，不单独写入拥有记录。新增款需要同时覆盖[分页](../src/pages.js)、[实际结算](../tools/test-studio.mjs)、[存档校验](../tests/ProfileTests.cs)与[缩略图](../public/thumbs)。

M04 的腰间格衫是下装的一部分。M05 的帽口、F01 的褶裙与肩带在运行时跟随角色。改动造型后，除了正面还应检查腋下、背面、贴近身体的手臂、坐姿及体型滑杆两端。

以下为选款图册中的造型参考。游戏内的名称、剪裁、配色和材质以成品为准。

| 编号 | 造型参考 | 设计要点 |
| --- | --- | --- |
| M01 | [山栗短夹克](https://www.musinsa.com/snap/1302163241028141827) | 烟棕皮面、斜纹领带，衬衫下摆露出一小截。 |
| M04 | [格衫叠穿](https://global.musinsa.com/id/goods/5315141) | 拼肩短夹克，腰间格衫向一侧垂落。 |
| M05 | [连帽皮夹克](https://www.musinsa.com/snap/1231582562872565846) | 白色帽衫叠皮衣，配橄榄色立体口袋裤。 |
| M07 | [深蓝学院开衫](https://www.musinsa.com/snap/1423250574075113784) | 深蓝针织、衬衫和细领带，配炭蓝锥形西裤。 |
| F01 | [深蓝短外套](https://wear.jp/item/67085578/) | 白色内搭露出一点腰线，配百褶裙和短靴。 |
| F04 | [云朵一字肩](https://store.shopping.yahoo.co.jp/zozo/72551272.html) | 米白宽翻折领，修长袖口配高腰直筒裤。 |
| F05 | [可可斜领](https://www.musinsa.com/products/5581260) | 贴肩宽领和窄腰上衣，配落地深蓝阔腿裤。 |
| F12 | [桃粉娃娃领](https://wear.jp/item/88145366/) | 白色圆领、织纹开衫和浅色直筒牛仔。 |
| G01 | [大黑框](https://yoon.vn/collections/gentle-monster) | 上缘略翘，镜片留白充足，内缘圆角。 |
| G03 | [雾黑猫眼墨镜](https://kinhmats.com/gentle-monster-palette-01-auth/) | 外角上扬，深色镜面，眉尾轻轻露出。 |
| G05 | 银边半框 | 黑色眉框衔接细银色下缘。 |
| G08 | [窄方无框](https://paypayfleamarket.yahoo.co.jp/item/z514832816) | 小圆角、直线鼻桥，保留眉眼细节。 |
| P01 | [可可月牙挎包](https://voi.0101.co.jp/voi/wsg/wrt-5_mcd-CF020_cpg-556_pno-67_ino-01.html) | 柔软弧线，细长肩带，包底停在胯侧。 |
| P08 | [长款手拿包](https://www.bergdorfgoodman.com/p/savette-slim-leather-pochette-top-handle-bag-prod177311248) | 手掌贴住包身，窄翻盖配金色环扣。 |
| P05 | [黑色长法棍](https://stefanistudio.com.au/products/womens-2024-new-korean-niche-design-single-shoulder-large-capacity-cowhide-underarm-bag-long-red-baguette-bag-women) | 细长双提手、菱形连接片，包身横向展开。 |
| E01 | [奶茶卧蚕](https://www.powderroom.co.kr/board/88176731) | 下眼睑晕开暖棕，眼中点亮。 |
| E06 | [浅棕弧线](https://lipscosme.com/posts/7620354) | 浅棕勾画卧蚕，眼尾略深。 |
| B02 | [日落暖橘](https://www.spacenk.com/uk/inside-space/look-book/jamie-genevieve-makeup-masterclass.html) | 暖橘从颧骨轻扫到鼻背。 |
| B03 | [水光鼻尖](https://www.beauty321.com/post/69776) | 面中浅粉，鼻梁保留一线高光。 |

### 首尔衣橱参考

点击上衣名称可查看选款时参考的商品页。编号沿用选款图册。下装是游戏内的推荐搭配，图案和结构在项目内制作。

| 款式与参考 | 游戏内搭配 | 设计细节 |
| --- | --- | --- |
| [男01 夜行机车衣](https://www.cozi-ness.com/shop_view/?idx=2287) | 修身西裤 | 偏襟拉链、金属揿扣和黑色内搭 |
| [男05 周五松领衬衫](https://www.lookpin.co.kr/products/3054736) | 垂感阔腿裤 | 细条纹衬衫配松领带和银色领带夹 |
| [男09 雾蓝水洗夹克](https://www.musinsa.com/products/6154033) | 靛蓝原牛 | 水洗蓝短夹克，立领和胸前拉链 |
| [男11 奶油网织衫](https://global.musinsa.com/us/goods/4644611) | 垂感阔腿裤 | 小翻领，网眼织带和罗纹袖边 |
| [女01 月蚀斜肩衫](https://global.musinsa.com/jp/goods/5646796) | 月蚀叠片裙 | 偏肩镂空，侧排扣与斜向叠片 |
| [女04 黑金花呢外套](https://dunststudio.com/product/classic-tweed-jacket-black/7481) | 学院箱褶裙 | 短花呢外套配金边珠扣和贴袋 |
| [女05 香槟飘带上衣](https://www.babathe.com/goods/indexGoodsDetail?goodsId=GC58856041) | 香槟束腰裙 | 双层飘带、灯笼袖和宽摆束腰裙 |
| [女08 樱桃格纹衫](https://sttmall.hk/products/wa358) | 学院箱褶裙 | 细格纹泡泡袖，滚边和小珠扣 |
