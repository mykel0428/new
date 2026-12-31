# Kumain Ka Na Ba?

Maikling kuwentong stickman, 117 segundo, 1080x1920. Sariling kuwento, tauhan, guhit, musika at tunog.

1. Boses: kunin ang [VoxCPM](https://github.com/OpenBMB/VoxCPM) (Apache-2.0) at ang modelong `openbmb/VoxCPM2` mula sa Hugging Face, tapos
   `VOXCPM_SRC=<VoxCPM/src> VOXCPM_MODEL=<folder ng modelo> python3 speak.py lines.txt && python3 post.py`
2. `python3 mix.py` naghahalo ng boses, musika at tunog, at isinusulat ang oras sa `tl.json`
3. `npm i @napi-rs/canvas`, tapos `node film.cjs sheet` para sa preview ng lahat ng eksena
4. `node film.cjs r 0 2796 film.mp4`, tapos `ffmpeg -i film.mp4 -i mix.wav -c:v copy -c:a aac out.mp4`

Nasa `lines.txt` ang sasabihin at ang damdamin ng bawat linya. Nasa `story.py` ang captions at pahinga.
Nasa `voices/` ang tatlong boses. Likha ang mga ito ng AI mula sa paglalarawan, hindi kopya ng totoong tao.
Ang mga eksena ay nasa `K` sa `film.cjs`. Ang mga font ay SIL Open Font License.
