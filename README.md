# 烟花秀 · 给徐志红的元旦烟花

一个 Three.js 互动烟花场景：凌晨的湖边小镇，可走动、开车，点地面放烟花；连点 7 次触发终场（齐放 + 心形烟花 + 名字字卡）。带湖面实时倒影、Bloom、WebAudio 合成爆炸声。

## 在线观看

国内访问（推荐）：https://env-d4glscao7caab50ac-1592336717.tcloudbaseapp.com/

备用（GitHub Pages，海外线路）：https://zero-zsx.github.io/xuzhihong-fireworks/

## 本地打开

下载后双击 `index.html`。终场视频 `fw_gala.mp4` 需要和它放在同一目录。

## 操作

- 鼠标拖动：转视角
- `WASD` / 方向键：走；`Shift`：跑；`Space`：跳
- `V`：第一 / 第三人称切换
- 靠近车按 `E`：上车 / 下车（车上 `W/S` 加速倒车，`A/D` 转向）
- 单击地面：朝那个位置放一发烟花；2.5 秒内连点 7 次：终场
- `F`：直接放终场
- 右上角「声音」：WebAudio 合成爆炸声
- 手机：左下虚拟摇杆 + 底部三个按钮

调试参数：`?demo`、`?burst`、`?finale`、`?heart`、`?lake`、`?fp`、`?car`，可组合。

## 目录

```
index.html      最新成品（单文件）
fw_gala.mp4     终场视频
source/         可编辑源码工程（Three.js + 本地化依赖）
  main.js       场景与玩法
  index.html    页面骨架
  vendor/       three@0.160.0 + 后处理 / Reflector
  build.sh      重新打包单文件
  README.md     工程说明
```

## 修改

改 `source/main.js`（顶部 `NAME` / `LINE` 是字卡文字，`TUNING` 是手感参数），然后：

```bash
cd source
./build.sh
```

## 说明

纯前端，无后端；除 `fw_gala.mp4` 外无外部资源，断网可运行。
