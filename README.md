![Kouvola Cruising start menu: a teal 90s Corolla parked at Kouvola station on a summer night](docs/menu.jpg)

# Kouvola Cruising
> Late 90s small-town cruising in your browser

Drive a tuned teal Corolla, a Daihatsu sedan or an army lorry around real
places in Kouvola, Finland. The roads, terrain and buildings are modelled after
maps and photos of the real ones, and the whole game runs in the browser with
nothing to install.

## Getting started

Open https://kouvolacruising.jesse.games/, pick a track and a car, and press
Enter, A on an Xbox controller, or tap the start button.

| Key | Xbox controller | Action |
| --- | --- | --- |
| WASD or arrows | Left stick or D-pad to steer, RT to accelerate, LT to brake and reverse | Drive |
| Space | X or RB | Handbrake |
| R | View | Restart |
| T | Y | Back to the road |
| M | | Mute all sound |
| N | | Music on or off |
| Esc | Menu | Menu |
| Arrows, Tab and Enter | D-pad or left stick, A to choose, B to close the story | Use the menus |

On an iPad, pair the controller over Bluetooth and press any of its buttons to
wake it up in the browser. Touch the screen once if there is no sound.

On a phone or tablet the controls appear on the screen:

| Touch | Action |
| --- | --- |
| Slide the left thumb sideways | Steer |
| Kaasu | Throttle |
| Jarru | Brake and reverse |
| Käsijarru | Handbrake |
| Buttons at the top right | Back to the road, restart and menu |

## Developing

You need [Node.js](https://nodejs.org/) 24 or newer.

```shell
git clone https://github.com/jehna/kouvola-cruising.git
cd kouvola-cruising/
npm install
npm run dev
```

This installs the dependencies and starts a development server that reloads the
game when you change the code. The game is written in TypeScript on top of
[three.js](https://threejs.org/).

### Building

```shell
npm run build
```

This checks the types and builds the finished game into `dist/`.

### Deploying / Publishing

```shell
git push github main
```

Every push to `main` builds the game and publishes it to GitHub Pages. See
[the workflow](.github/workflows/pages.yml).

## Features

* Three tracks:
  * **Assa**: three laps around Kouvola railway station on a summer night
  * **Rantatie**: a riverside road along the Kymijoki under a full moon
  * **Tykkimäki**: from the amusement park gate to two laps of the raceway
* Three cars, each with its own handling, sound, medals and personal bests:
  * **Corolla**: a tuned Toyota Corolla 1.6 GLi
  * **Charade**: a four-door Daihatsu Charade 1.3i sedan
  * **Sisu SK 181**: an army lorry with four-wheel drive
* Medals, split times and personal bests, saved in your browser
* Wet asphalt with live reflections, passing trains and roadside life
* Engine, tyre and road sounds synthesised on the fly
* Separate volume controls for music and effects

## Contributing

If you'd like to contribute, please fork the repository and use a feature
branch. Pull requests are warmly welcome.

## Links

- Play the game: https://kouvolacruising.jesse.games/
- Repository: https://github.com/jehna/kouvola-cruising/
- Issue tracker: https://github.com/jehna/kouvola-cruising/issues

## Licensing

The code in this project is licensed under the
[PolyForm Noncommercial License 1.0.0](LICENSE.md). You may use, change and share
it for noncommercial purposes. Commercial use is not allowed.

Third-party material keeps its own terms:

- Map data © OpenStreetMap contributors (ODbL)
- Forest data © Finnish Forest Centre (CC BY 4.0)
- Tykkimäki terrain traced from aerial imagery © Esri, Maxar
- Surface textures from [Poly Haven](https://polyhaven.com/) (CC0)
- Fonts: Archivo Black, Fira Sans, Kaushan Script, Lilita One and Michroma (SIL OFL)
- Music made with Suno
