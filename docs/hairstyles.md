# 绮遇 · 发型图鉴

在衣帽间点「发型」，可切到正面、左右两侧、背面和发顶。拖动角色可连续旋转，滚轮可以切换半身和面部特写。切换同一角色的发型会保留观察角度，方便比较。发色支持混色、挑染和渐变。

[打开发布页](https://github.com/HeGuanhao/Velvet-Companion/releases/tag/v0.3.0) 下载离线图鉴。图鉴的九个角度均由游戏渲染，公开造型照只作轮廓参考，原图留在来源网站。

## 祁川

| 发型 | 造型细节 | 参考 |
| --- | --- | --- |
| 分缝微卷 | 分缝错开，额前两段松卷连着鬓角 | [StyleMap](https://style-map.com/article/590) |
| 弧线中分 | 额前分成两道 C 弧，左右尖端错开 | [favoritehairstyles.com](https://favoritehairstyles.com/korean-wavy-hairstyles-for-men/) |
| 微分碎盖 | 发梢分段打薄，后颈保留中段厚度 | [Hiro Ginza](https://www.hiroginza.com/salon/kyoto/blog/23267/) |
| 三七侧分 | 高低两侧分开，主刘海朝眉心回钩 | [美发站](https://www.meifazhan.com/boyfx/hanshi/193809.html) |
| 后梳背头 | 额角向后收，侧面发束贴耳扫向后颈 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000302842/style/L003740234.html) |
| 复古背头 | 较高的侧向卷和明确的偏分 | [www.goodmanfinecut.com](https://www.goodmanfinecut.com/post/side-part-with-long-trim) |
| 自然短发 | 短刘海轻扫，耳上收薄，后颈渐短 | [www.ezday.co.kr](https://www.ezday.co.kr/bbs/view_board.html?q_sq_board=6274415) |
| 层次碎发 | 顶层短发交错，外侧碎发分组 | [minimo](https://minimodel.jp/room/mens/mens-hairstyle-refreshing-short) |
| 侧分刘海 | 刘海斜穿前额，发梢向太阳穴分散 | [mod’s hair](https://modshair.co.jp/salon/meguro/haircatalog/image/stylish/) |
| 束发 | 耳后和后颈向低位发结收拢，额角留细束 | [www.hairtical.com](https://www.hairtical.com/20-stylish-long-hairstyles-for-men/) |
| 松影卷烫 | 发际线附近内弯，顶层和耳上交错外卷 | [Gatsby](https://www.gatsbyglobal.com/en/technique/best-haircuts-men-top-mens-hairstyles-today/) |

## 伊芙

| 发型 | 造型细节 | 参考 |
| --- | --- | --- |
| 轻柔长发 | 偏分贴额，右耳挂发，长短两层向胸前内收 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000776330/style/L261147463.html) |
| 法式大波浪 | 前侧长弧连接胸前的 S 卷，发尾交错 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000564915/style/L172016816.html) |
| 飒爽高马尾 | 高位缠绕发结，耳后发束上提，马尾分层散开 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000578125/style/L175478206.html) |
| 锁骨层次卷 | 短一层留在锁骨上，外层转向肩头 | [ftn](https://ftnews.jp/_ct/17470765) |
| 低扎马尾 | 颧骨两侧留长弧，发结放低，发尾松散 | [bangs](https://bangs.jp/topics/article.php?id=2495) |
| 法式短发 | 弧形短刘海，波纹在下颌外翻 | [hairamaze.com](https://hairamaze.com/22-long-textured-bob-haircuts-for-round-faces/) |
| 低发髻 | 耳前留碎发，后颈交叉盘起 | [therighthairstyles.com](https://therighthairstyles.com/hairstyles-for-wedding-guests-20-ideas-of-chic-festive-hairstyles/) |
| 侧分长发 | 加深偏分，一侧耳后收拢，另一侧放长 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000563721/style/L181557127.html) |
| 斜刘海 | 斜向长刘海，短的一侧沿耳后往内扣 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/magazine/263162/) |
| 缎带半扎卷 | 上半束扭转到枕骨上方，缎带扣住长卷 | [Hot Pepper Beauty](https://beauty.hotpepper.jp/slnH000728868/style/L225694642.html) |

耳后与颈侧的收法另参考 [Hair＆Make OPSIS 的短发后视图](https://beauty.rakuten.co.jp/hs1066213/)、[Adam Richard Barbering 的剪裁图集](https://adamrichardbarbering.co.uk/gallery) 和 [Fønnesbek 的后梳造型](https://fonnesbekhair.dk/blog/langt-haar-til-maend-og-hvorfor-det-kan-vaere-fantastisk/)。

女款沿脸侧的层次参考 [Bonheur 的长发剪裁](https://beauty.hotpepper.jp/slnH000776330/style/L261147463.html)，低马尾的耳后收束参考 [ELEANOAH 的扎发示例](https://www.ozmall.co.jp/hairsalon/1334/blog/14124/)，侧分短发的内扣与露耳轮廓参考 [soso. 的短发示例](https://beauty.hotpepper.jp/slnH000689153/style/L212434609.html)。长发离开衣领后沿重力方向垂落，检查时注意发尾与外套下缘之间的空隙。

## 新增款式后如何检查

1. 在 `src/catalog.js` 添加稳定的编号与名称，在 `src/wardrobe.js` 填分组。男性和女性的同名编号分别计入衣柜。
2. 在 `src/barber.js` 或 `src/layers.js` 绘制发束引导线。坐标以双眼高度为零点，单位为毫米。沿用耳前碎发、后颈、发际线和内层遮挡。超过肩部的发型还要启用衣领避让。
   用 `grooms.js` 的 `sideburn` 标记耳前小束。耳后短发由 `barber.js` 的 `behindEar` 标记。左右各有独立的 `_MH` 定位点，`filaments.js` 用这些点在捏脸后修正发根位置。耳侧短束会减少蓬松度位移，垂在脸旁的长发保持原有弯曲。
3. 在本表填写名称、细节和参考链接。运行 `npm run dev`，用浏览器打开 `/tools/hairbook.html` 生成离线图鉴，复核鬓角、分线、发旋、耳饰和衣领。用 `/tools/thumbs.html` 重做衣柜缩略图。
4. 运行 `npm test` 检查轮廓覆盖、镜头范围、稀疏到精细各档的几何数量、发量滑杆和装饰挂点。最高细节的采样段数是几何回归指标，最终造型仍需从不同方向检查。
