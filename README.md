# Gokul D.

[My portfolio](https://iamgokuld.github.io/) brings together three browser projects from my time studying mathematics at the University of Delhi.

- [DDUC Campus 3D](https://iamgokuld.github.io/dduc-campus-3d/) explores Deen Dayal Upadhyaya College from above, at street level and floor by floor. [Case study](https://iamgokuld.github.io/showcases/dduc-campus-3d/)
- [ClipVault](https://iamgokuld.github.io/clipvault/) is a mobile-friendly utility for saving public Instagram Reels you own or have permission to download.
- [KeyPrint](https://iamgokuld.github.io/keyprint/) compares typing rhythms using key holds and gaps. [Case study](https://iamgokuld.github.io/showcases/keyprint/)

## Local preview

Run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open [localhost](http://127.0.0.1:8000/). GitHub Pages serves the root of main directly. There is no build step.

## How it works

The homepage and case studies share style.css. The eye uses two pre-rendered layers of curves, stippling and radial lines. Only the iris moves. The site keeps a static view for reduced motion, data saving and low-memory devices where the browser reports those preferences.

The homepage typing experiment measures paired key events inside its input. The graph shows the latest 20 measured keys. Averages use the entire session until reset. Unmeasurable input does not contribute invented samples. No typing data is sent or persisted.

Fonts are served locally. The corresponding licenses are in assets/fonts.
