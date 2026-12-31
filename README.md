<div align="center">

# 一车一景 · One Car, One View

**选一辆车，听一场雨，等一只橘猫走近。**

[进入风景浏览器](https://wei-hong.me/scenery/)　·　[看春节焰火](https://wei-hong.me/scenery/?fireworks=lake&festival=lunar)　·　[English](README.en.md)　·　[参与开发](CONTRIBUTING.md)

[![柳岸古镇，锦鲤越过灯火，金色焰火映上 YU7](assets/preview.jpg)](https://wei-hong.me/scenery/?fireworks=lake&festival=lunar)

实时三维车景　·　Three.js / WebGL 2　·　浏览器直接运行

[![Build & Pages](https://github.com/weihong-me/scenery/actions/workflows/pages.yml/badge.svg)](https://github.com/weihong-me/scenery/actions/workflows/pages.yml)

</div>

你可以把车停在湖边看天色变暗，听雨点落在车顶和石板上，或者去云轨新城等一班晚车。夜空里的灯阵、烟花和车漆上的倒影随镜头实时绘制。打开「声音」能听到不同场景的配乐、环境声与烟花回响。点「静赏」让界面隐去。

<table>
<tr><td width="33%"><a href="https://wei-hong.me/scenery/"><img src="docs/studio.jpg" alt="星尘展厅的 YU7"></a></td><td width="33%"><a href="https://wei-hong.me/scenery/?cat=lake&amp;moment=rain"><img src="docs/rain.jpg" alt="柳岸古镇的雨天"></a></td><td width="33%"><a href="https://wei-hong.me/scenery/?fireworks=city&amp;festival=xmas"><img src="docs/city.jpg" alt="云轨新城冬夜的星光"></a></td></tr>
<tr><td align="center">星尘展厅 · 环视车身</td><td align="center">柳岸古镇 · 檐下听雨</td><td align="center">云轨新城 · 冬夜归星</td></tr>
</table>

## 先去哪里

| 直达体验 | 值得留意 |
| --- | --- |
| [锦鲤衔灯 · 春节](https://wei-hong.me/scenery/?fireworks=lake&festival=lunar) | 金线从鱼身飞出，低空焰火铺开，灯阵让出天空中央 |
| [星河相逢 · 七夕](https://wei-hong.me/scenery/?fireworks=lake&festival=qixi) | 冷暖双翼遥相呼应，银雨落在鹊桥上 |
| [一颗回家的星 · 圣诞](https://wei-hong.me/scenery/?fireworks=city&festival=xmas) | 一颗星盘旋而上，点亮城市上空的树梢 |
| [找大橘 · 雨天](https://wei-hong.me/scenery/?cat=lake&moment=rain) | 在湖边找到橘猫，观察它如何回应天气与触碰 |
| [云轨新城 · 听列车](https://wei-hong.me/scenery/?listen=rail) | 打开声音，听列车从身旁经过 |
| [冬日湖岸 · 积雪](https://wei-hong.me/scenery/?snow=lake) | 换到侧面镜头，观察车窗、树枝和车身上的雪 |

## 如何体验

- **车库**提供 SU7、SU7 Max、SU7 Ultra、YU7 与 YU7 GT 五款展示车。车色、内饰、轮圈和细节选项因车型而异。
- **镜头**在展厅可拖动环视，户外左右滑动切换车头、侧面与车尾视角。点时光面板调整四季、昼夜、天气与节日。
- **夜空**在节日的晴夜和多云夜自动演出，清明保持静景。平日可手动选「浪漫」或「盛典」。每场约 54 秒，随后有一段安静时间。个人祝福优先。
- **运行环境**建议使用支持 WebGL 2 和硬件加速的现代浏览器，横屏观看。画幅上限 2048 × 1280，会随负载调整。车机请在安全驻车后使用，资源紧张时可开启节能模式。

首次访问按需加载模型、光照与声音。请等待当前场景加载完成。浏览器会在本机保留部分偏好和近期演出记录。

## 在本机运行

克隆后即可用 Python 启动静态服务。运行网页无需 API 密钥或生成服务。

```sh
git clone --depth 1 https://github.com/weihong-me/scenery.git
cd scenery
python -m http.server 8080 --bind 127.0.0.1
```

访问 [localhost:8080](http://127.0.0.1:8080/)。直接双击 HTML 会受到浏览器对模块和本地资源加载的限制。

### 构建与检查

使用 Python 3.10+、Node.js 22+ 和 esbuild 0.25.12。可用 npm 安装构建工具，也可以直接把 esbuild 可执行文件路径传给 `python tools/build.py`。

```sh
npm install
npm test
npm run build
python -m http.server 8081 --bind 127.0.0.1 --directory dist
```

[场次测试](tools/check-shows.mjs) 覆盖 15,000 组编排及 1,560 组天气与开关条件。[资源检查](tools/check-assets.py) 核对运行资源清单和摘要。测试不替代真实浏览器验收。

## 从这些模块开始读

| 入口 | 负责内容 |
| --- | --- |
| [main.js](js/main.js) · [climate.js](js/climate.js) | 渲染循环、机位、时光和天气 |
| [garage.js](js/garage.js) · [car-system.js](js/car-system.js) | 车型切换、车漆、光照与反射 |
| [waterfront.js](js/waterfront.js) · [ecology.js](js/ecology.js) | 户外世界、水面、植被与小动物 |
| [sky-program.js](js/sky-program.js) · [symphony.js](js/symphony.js) | 从曲目、造型和近期记录编排五段式演出 |
| [night-flight.js](js/night-flight.js) · [celebration.js](js/celebration.js) | 灯阵、弧光、火星、烟雾和反射 |
| [audio-engine.js](js/audio-engine.js) · [sky-sound.js](js/sky-sound.js) | Web Audio 混音、距离延迟与资源回收 |

## 参与和许可

欢迎在 [Issues](https://github.com/weihong-me/scenery/issues) 分享浏览器兼容性问题和创意。提交前请阅读[贡献说明](CONTRIBUTING.md)。

原创程序按 [MIT](LICENSE) 开源。**模型、录音、音乐和其他素材独立授权**，其中部分仅限非商业用途。详见[许可范围](NOTICE.md)、[车型与修改](assets/fleet/CREDITS.txt)、[场景](assets/scene-credit.txt)及[声音](assets/sound-credit.txt)。

本项目为非商业车友作品，与小米汽车及其他厂商无官方关联。车型和选配为视觉模拟，实际信息以厂商资料为准。
