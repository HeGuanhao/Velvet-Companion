# 角色导出与验证

0.4.9 把定版的角色网格与原衣柜分开保存。游戏直接读取 `public/studio/cast-F.vlt` 和 `cast-M.vlt`，开发网页或构建 Windows 安装包均无需 Blender。两份角色包与 `wardrobe.vlt`、`public/human` 一起使用。素材授权见 [ASSETS.md](../../../ASSETS.md)。

## 从角色工程导出

输入为工作室保存的 `Eve-Body.blend`、`Eve-Low.blend`、`Qichuan-Body.blend`、`Qichuan-Low.blend`。保留命名对象、局部坐标、形态键、顶点组和发束引导线。请使用同一版的 Body 和 Low。工程原件、测试存档、转盘帧和临时数组都不在发行仓库内。单独克隆仓库可以运行游戏和测试，重新导出角色需要这四个工程。

在仓库根目录安装 npm 依赖，准备 Blender 5.3.1 和装有 NumPy、SciPy 的 Python。以下命令在 PowerShell 中运行，将 `$models` 指向工程目录。

```powershell
$models = (Resolve-Path '..\Studio\Models').Path
npm.cmd run models:cast
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender/live/extract.py -- --models $models
python tools/blender/live/pack.py --output .work/live/candidate
Get-FileHash .work/live/candidate/cast-*.vlt, public/studio/cast-*.vlt
```

1. [cage.mjs](cage.mjs) 从原版型导出衣柜基准点、三角形、眼睛原点和 43 组捏脸范围。单位为毫米。
2. [extract.py](extract.py) 读取定版头部、眼部、毛发及形态键，核对高低两套的头部基准位置，提取用于实时蒙皮和服装贴合的身体。预览服装和当前动作不进入角色包。
3. [register.py](register.py) 对齐旧版型，绑定新身体并保持颈部边界一致。[pack.py](pack.py) 写入分区网格、骨骼、稀疏形变、眉睫和引导线。导出记录中的 `rim error` 应为零。
4. 若工程未改动，先比较两份候选文件和仓库文件的 SHA-256。若有改动，在开发副本中将候选的两份文件一起复制到 `public/studio` 后测试。单独执行 `npm.cmd run models` 只更新衣柜制作链路。

## 实机验收

- 运行 `npm.cmd run test:cast` 快速检查。发布前跑 `npm.cmd run test:cast:all`，覆盖三组形体下所有上装、下装、鞋履组合及八种姿势，并检查捏脸端点、发型、动作和工作服。
- 用 `npm.cmd run test:motion` 检查动作连续性，`npm.cmd run test:skirts` 检查裙摆遮挡。全衣柜数值检查无法替代对衣服轮廓、穿插和动作中间帧的目视检查。
- 在[浏览器测试环境](../../../docs/blender.md#准备环境)运行 `npm.cmd run test:studio` 和 `npm.cmd run test:finish`。在试衣间拉近再拉远，转到正侧面检查眼睑、发际线、颈根和领口。换穿深浅两色上衣，试戴项链，并在透明桌面和双人模式复测。
- [player.js](../../../src/cast/player.js) 按投影尺寸选择三档面部网格。[portrait.js](../../../src/cast/portrait.js) 在捏脸结果上做四边面细分，边界与颈部相接。眨眼、视线与骨骼动作沿用同一组控制数据。
