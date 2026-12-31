# Kumain Ka Na Ba?

Maikling kuwentong stickman, 97 segundo, 1080x1920. Sariling kuwento, tauhan, guhit, musika at tunog.

1. `for k in 0 1 2 3; do KOKORO=<folder> python3 mk.py $k; done` gumagawa ng boses bawat linya (kailangan: numpy, onnxruntime)
2. `python3 mix.py` naghahalo ng boses, musika at tunog, at isinusulat ang oras sa `tl.json`
3. `npm i @napi-rs/canvas`, tapos `node film.cjs sheet` para sa preview ng lahat ng eksena
4. `node film.cjs r 0 2328 film.mp4`, tapos `ffmpeg -i film.mp4 -i mix.wav -c:v copy -c:a aac out.mp4`

Baguhin ang kuwento sa `story.py`. Ang ikatlong hanay ang pagbigkas: lagyan ng tuldik ang pantig na may diin (á é í ó ú).
Ang mga eksena ay nasa `K` sa `film.cjs`. Ang mga font ay SIL Open Font License.
