# One Car, One View · 一车一景

[![Build & Pages](https://github.com/weihong-me/scenery/actions/workflows/pages.yml/badge.svg)](https://github.com/weihong-me/scenery/actions/workflows/pages.yml)

[Open the simulator](https://wei-hong.me/scenery/) · [中文](README.md) · [Contributing](CONTRIBUTING.md)

[![A winter drone show over the elevated railway](docs/city.jpg)](https://wei-hong.me/scenery/?fireworks=city&festival=xmas)

Park by a lake in the rain, meet a ginger cat, or wait for the train under the city lights. Three.js renders each scene in real time. Night shows bring together moving drone formations, layered fireworks, reflections and a spatial Web Audio mix.

## Pick a moment

- [Lunar New Year](https://wei-hong.me/scenery/?fireworks=lake&festival=lunar) follows a golden thread from a carp to a lantern and a dragon.
- [Qixi Festival](https://wei-hong.me/scenery/?fireworks=lake&festival=qixi) brings two stars together above a bridge of silver sparks.
- [Christmas](https://wei-hong.me/scenery/?fireworks=city&festival=xmas) follows a star up a tree and across the skyline.
- [Rain by the lake](https://wei-hong.me/scenery/?cat=lake&moment=rain) and [a passing train](https://wei-hong.me/scenery/?listen=rail) offer quieter scenes.

The interface is in Chinese. Select **声音** to enable audio, **车库** to choose a vehicle and **静赏** to hide the interface. Drag to orbit in the studio. Swipe horizontally outdoors to switch shots. The public edition includes the SU7, SU7 Max, SU7 Ultra, YU7 and YU7 GT.

Use a modern browser with WebGL 2 and hardware acceleration. Landscape orientation is recommended. The renderer adapts up to 2048 × 1280. On in-car displays, use only while safely parked.

## Run locally

```sh
git clone --depth 1 https://github.com/weihong-me/scenery.git
cd scenery
python -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://127.0.0.1:8080/). The source works directly over HTTP. No API keys are needed. The optional production build uses Python 3.10+, Node.js 22+ and esbuild 0.25.12.

```sh
npm install
npm test
npm run build
python -m http.server 8081 --bind 127.0.0.1 --directory dist
```

The show test covers 15,000 seeded programs and 1,560 weather and settings combinations. The asset check verifies the runtime manifest. For rendering changes, test in a browser as well.

Explore [the render loop](js/main.js), [vehicle materials](js/car-system.js), [the outdoor world](js/waterfront.js), [the choreography](js/symphony.js) and [the audio mix](js/sky-sound.js).

## Credits and rights

Original application code is available under [MIT](LICENSE). Models, textures, recordings, music and other media have separate terms. Some assets are restricted to noncommercial use. Read [the licensing notice](NOTICE.md) before redistributing the project.

This is an independent, noncommercial fan project. It has no official affiliation with Xiaomi or any vehicle manufacturer. Vehicle specifications and finishes are visual approximations.
