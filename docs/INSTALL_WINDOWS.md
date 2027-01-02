# Paano i-install si Finn sa laptop (Windows 11)

Hindi pa ito nasubukan sa laptop. Kung may pulang error, i-copy at i-send kay Claude.

Kailangan: naka-install na ang Ollama at ang model na
`aisingapore/Gemma-SEA-LION-v4-4B-VL`. Maglaan ng ilang GB na libreng space.

1. Buksan ang PowerShell at i-install ang tatlong kailangan:

```powershell
winget install --id Git.Git -e
winget install --id astral-sh.uv -e
winget install --id OpenJS.NodeJS.LTS -e
```

2. Isara ang PowerShell at buksan ulit. Kunin si Finn:

```powershell
cd $HOME
git clone --depth 1 -b claude/gracious-cray-ngaai4 https://github.com/mykel0428/new.git finn
cd finn\app
uv sync --extra desktop --extra voice --extra ultron-desktop --extra browser
cd frontend
npx -y npm@11.19.0 install
cd ..
```

3. Paandarin:

```powershell
& ".\Start Finn.cmd"
```

Sa unang tanong, piliin ang **1) Local only**. Sa model, piliin ang SEA-LION.

4. Subukan: sabihin o i-type ang "Hey Finn, kumusta?"

## Dapat malaman

- Ang pag-iisip ni Finn ay nasa laptop. Ang **boses** niya ay galing sa Microsoft Edge
  TTS: kailangan ng internet at ipinapadala doon ang text na sasabihin niya.
- Sa Local only, usapan at mga simpleng utos lang ang aasahan. Ang Pilot at ibang
  tools ay maaaring mangailangan ng cloud AI key.
- Huwag ilagay ang API key sa GitHub. Sa laptop lang ito itinatago, sa
  `.openjarvis\cloud-keys.env` sa loob ng user folder.
